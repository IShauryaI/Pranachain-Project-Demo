"""Run the three models on one report and save the results."""

import logging
from functools import lru_cache

import numpy as np
from django.db import transaction

from ml_models.ckd_predictor import FEATURES as KIDNEY_FEATURES
from ml_models.ckd_predictor import CKDPredictor, kidney_filter_rate
from ml_models.diabetes_predictor import DiabetesPredictor
from ml_models.heart_predictor import HeartDiseasePredictor, age_group
from predictions.access import access_chain
from predictions.charts import save_charts
from predictions.models import Prediction

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def load_models() -> dict:
    return {"ckd": CKDPredictor(), "diabetes": DiabetesPredictor(), "heart_disease": HeartDiseasePredictor()}


def heart_profile(user) -> dict:
    return {
        "BMI": user.bmi,
        "Smoking": int(user.is_smoker),
        "AlcoholDrinking": int(user.alcohol_drinking),
        "Stroke": int(user.previous_stroke),
        "PhysicalHealth": user.physical_health_days,
        "MentalHealth": user.mental_health_days,
        "DiffWalking": int(user.difficulty_walking),
        "Sex": user.sex,
        "AgeCategory": age_group(user.age),
        "Diabetic": int(user.is_diabetic),
        "PhysicalActivity": int(user.physical_activity),
        "GenHealth": user.overall_health,
        "SleepTime": user.sleep_hours,
        "Asthma": int(user.has_asthma),
        "KidneyDisease": int(user.has_kidney_disease),
        "SkinCancer": int(user.has_skin_cancer),
    }


def with_profile(indicators: dict, user) -> dict:
    """Add what the patient told us to what the report says."""
    known = {"age": user.age, "bmi": user.bmi, "dm": int(user.is_diabetic)}
    if "gfr" not in indicators and "sc" in indicators and user.age:
        known["gfr"] = round(kidney_filter_rate(indicators["sc"], user.age, user.sex), 1)
    return {**{name: value for name, value in known.items() if value is not None}, **indicators}


def ready_inputs(indicators: dict, user) -> tuple[dict, dict]:
    """Pick the inputs for each model. A model with too little to go on is skipped, not guessed."""
    values = with_profile(indicators, user)
    ready, skipped = {}, {}
    kidney = {name: values[name] for name in KIDNEY_FEATURES if name in values}
    if "sc" in indicators and sum(name in indicators for name in KIDNEY_FEATURES) >= 3:
        ready["ckd"] = kidney
    else:
        skipped["ckd"] = "The report needs creatinine and at least two more kidney values."
    if "hba1c" in indicators or "glucose_fasting" in indicators:
        ready["diabetes"] = values
    else:
        skipped["diabetes"] = "The report needs HbA1c or fasting glucose."
    if user.age:
        ready["heart_disease"] = heart_profile(user)
    else:
        skipped["heart_disease"] = "Add your age to your profile."
    return ready, skipped


def explain(disease: str, predictor, row: np.ndarray, report_id: str) -> dict:
    if disease == "ckd":
        return save_charts(predictor.model.named_estimators_["rf"], row, KIDNEY_FEATURES, f"ckd_{report_id}")
    if disease == "diabetes":
        return save_charts(predictor.model, row, predictor.features, f"diabetes_{report_id}")
    return save_charts(predictor.model, row.to_numpy(), list(row.columns), f"heart_{report_id}")


def predict_report(report) -> tuple[list[Prediction], dict]:
    patient = report.patient
    ready, skipped = ready_inputs(report.ocr_extracted_data, patient)
    saved = []
    for disease, inputs in ready.items():
        predictor = load_models()[disease]
        result = predictor.predict(inputs)
        try:
            charts = explain(disease, predictor, result["row"], str(report.id))
        except Exception:  # A missing picture must not hide the result
            logger.exception("Could not draw the %s chart", disease)
            charts = {"waterfall": "", "values": {}}
        with transaction.atomic():
            prediction = Prediction.objects.create(
                blood_report=report,
                patient=patient,
                disease_type=disease,
                prediction_result="positive" if result["positive"] else "negative",
                confidence_score=result["confidence"],
                risk_level=result["risk_level"],
                indicators={name: value for name, value in inputs.items() if value is not None},
                recommendation=result["recommendation"],
                shap_chart_path=charts["waterfall"],
                shap_values=charts["values"],
            )
            access_chain().record(str(patient.id), str(prediction.id))
        saved.append(prediction)
    return saved, skipped
