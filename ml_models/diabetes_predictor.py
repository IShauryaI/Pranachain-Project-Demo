"""Estimate the risk of type 2 diabetes from blood test values.

Original model by Timothy Eric Dare, integrated by Shaurya Parshad.
"""

from pathlib import Path

import joblib
import numpy as np

MODELS = Path(__file__).resolve().parents[1] / "models"
# Typical healthy values, used only when a report leaves a value out.
TYPICAL = {
    "age": 45,
    "bmi": 25.0,
    "systolic_bp": 120,
    "diastolic_bp": 80,
    "cholesterol_total": 180,
    "hdl_cholesterol": 50,
    "ldl_cholesterol": 100,
    "triglycerides": 120,
    "glucose_fasting": 90,
    "glucose_postprandial": 120,
    "insulin_level": 10.0,
    "hba1c": 5.3,
}


class DiabetesPredictor:
    def __init__(self):
        self.model = joblib.load(MODELS / "random_forest_model.pkl")
        self.features = joblib.load(MODELS / "rf_features.pkl")

    def predict(self, indicators: dict) -> dict:
        missing = [name for name in self.features if indicators.get(name) is None]
        row = np.array([[float(TYPICAL[name] if name in missing else indicators[name]) for name in self.features]])
        chance = float(self.model.predict_proba(row)[0, 1])
        positive = chance >= 0.5
        risk = "critical" if chance >= 0.8 else "high" if chance >= 0.6 else "medium" if chance >= 0.4 else "low"
        advice = (
            "These values are similar to people with diabetes. Please see your doctor for a blood sugar check soon."
            if positive
            else "These values are not similar to people with diabetes. Keep up regular checkups."
        )
        if len(missing) > 6:
            advice += f" {len(missing)} of {len(self.features)} values were missing, so this result is less certain."
        return {
            "prediction": "diabetes" if positive else "no_diabetes",
            "positive": positive,
            "probability": chance,
            "confidence": chance if positive else 1 - chance,
            "risk_level": risk,
            "recommendation": advice,
            "row": row,
        }
