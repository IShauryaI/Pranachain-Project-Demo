"""Estimate the risk of chronic kidney disease (CKD) from blood test values."""

from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier, VotingClassifier

FEATURES = ["hemo", "pcv", "sg", "gfr", "rbcc", "al", "dm", "htn", "sod", "bp", "sc"]


def kidney_filter_rate(creatinine: float, age: float, sex: str | None) -> float:
    """Estimated GFR from the CKD-EPI 2021 formula. With no sex given, use the average of both."""

    def formula(limit: float, power: float, factor: float) -> float:
        ratio = creatinine / limit
        return 142 * min(ratio, 1) ** power * max(ratio, 1) ** -1.2 * 0.9938**age * factor

    female, male = formula(0.7, -0.241, 1.012), formula(0.9, -0.302, 1)
    return {"Female": female, "Male": male}.get(sex, (female + male) / 2)


def build_model() -> VotingClassifier:
    """Both models accept missing values, so nothing has to be guessed for a short report."""
    forest = RandomForestClassifier(n_estimators=150, max_depth=14, min_samples_leaf=5, n_jobs=-1, random_state=42)
    boosting = HistGradientBoostingClassifier(max_iter=200, learning_rate=0.06, random_state=42)
    return VotingClassifier([("rf", forest), ("gb", boosting)], voting="soft")


class CKDPredictor:
    @staticmethod
    def path() -> Path:
        return Path(__file__).resolve().parents[1] / "models" / "ckd_model.pkl"

    def __init__(self):
        self.model = joblib.load(self.path())

    def predict(self, indicators: dict) -> dict:
        row = np.array([[np.nan if indicators.get(name) is None else float(indicators[name]) for name in FEATURES]])
        chance = float(self.model.predict_proba(row)[0, 1])
        positive = chance >= 0.5
        risk = "critical" if chance >= 0.8 else "high" if chance >= 0.6 else "medium" if chance >= 0.4 else "low"
        advice = (
            "These values are similar to people with chronic kidney disease. Please see your doctor for a kidney check soon."
            if positive
            else "These values are not similar to people with chronic kidney disease. Keep up regular checkups."
        )
        missing = [name for name in FEATURES if indicators.get(name) is None]
        if len(missing) > 5:
            advice += f" {len(missing)} of {len(FEATURES)} values were missing, so this result is less certain."
        return {
            "prediction": "ckd" if positive else "not_ckd",
            "positive": positive,
            "probability": chance,
            "confidence": chance if positive else 1 - chance,
            "risk_level": risk,
            "recommendation": advice,
            "row": row,
        }
