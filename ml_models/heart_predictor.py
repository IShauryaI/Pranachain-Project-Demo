"""Estimate heart disease risk from a health profile."""

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

AGES = ["18-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80 or older"]
HEALTH = ["Poor", "Fair", "Good", "Very good", "Excellent"]
YES_NO = ["Smoking", "AlcoholDrinking", "Stroke", "DiffWalking", "Diabetic", "PhysicalActivity", "Asthma", "KidneyDisease", "SkinCancer"]
# Race is in the survey but is left out, so two people with the same health get the same answer.
FEATURES = ["BMI", "PhysicalHealth", "MentalHealth", "SleepTime", "AgeCategory", "GenHealth", "Sex", *YES_NO]


def to_numbers(data: pd.DataFrame) -> pd.DataFrame:
    """Turn survey answers into numbers. Unknown answers stay empty and the model handles them."""
    out = pd.DataFrame(index=data.index)
    for name in FEATURES:
        column = data[name] if name in data else pd.Series(np.nan, index=data.index)
        if name == "AgeCategory":
            out[name] = column.map({age: i for i, age in enumerate(AGES)})
        elif name == "GenHealth":
            out[name] = column.astype("string").str.capitalize().map({value: i for i, value in enumerate(HEALTH)})
        elif name == "Sex":
            out[name] = column.map({"Female": 0, "Male": 1, 0: 0, 1: 1})
        elif name in YES_NO:
            words = {"Yes": 1, "No": 0, "No, borderline diabetes": 0, "Yes (during pregnancy)": 1, 0: 0, 1: 1}
            out[name] = column.map(words)
        else:
            out[name] = pd.to_numeric(column)
    return out.astype(float)


def age_group(age: int | None) -> str | None:
    if age is None:
        return None
    return AGES[0] if age < 25 else AGES[min((age - 20) // 5, len(AGES) - 1)]


class HeartDiseasePredictor:
    @staticmethod
    def path() -> Path:
        return Path(__file__).resolve().parents[1] / "models" / "heart_model.pkl"

    def __init__(self):
        saved = joblib.load(self.path())
        self.model, self.limit = saved["model"], saved["limit"]

    def predict(self, profile: dict) -> dict:
        row = to_numbers(pd.DataFrame([profile]))
        chance = float(self.model.predict_proba(row.to_numpy())[0, 1])
        positive = chance >= self.limit
        # The survey average is 9%, so these limits are much lower than 50%.
        risk = "critical" if chance >= 0.4 else "high" if chance >= 0.2 else "medium" if positive else "low"
        advice = (
            "Your answers are similar to people who reported heart disease. Please talk to your doctor about a heart check."
            if positive
            else "Your answers are not similar to people who reported heart disease. Keep up regular checkups."
        )
        return {
            "prediction": "heart_disease" if positive else "no_heart_disease",
            "positive": positive,
            "probability": chance,
            "confidence": chance if positive else 1 - chance,
            "risk_level": risk,
            "recommendation": advice,
            "row": row,
        }
