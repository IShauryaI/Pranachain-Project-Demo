"""Train the heart model on the 2020 CDC heart survey and measure it on people it has never seen.

    python training/train_heart.py heart_2020_cleaned.csv
"""

import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ml_models.heart_predictor import HeartDiseasePredictor, to_numbers  # noqa: E402

GOAL = 0.80  # Share of people with heart disease the model should find


def main() -> None:
    data = pd.read_csv(sys.argv[1]).drop_duplicates()  # Copies would appear in both training and test
    answer = (data.HeartDisease == "Yes").astype(int)
    inputs = to_numbers(data)
    rest_x, test_x, rest_y, test_y = train_test_split(inputs, answer, test_size=0.2, stratify=answer, random_state=0)
    train_x, check_x, train_y, check_y = train_test_split(rest_x, rest_y, test_size=0.125, stratify=rest_y, random_state=0)
    model = HistGradientBoostingClassifier(learning_rate=0.05, max_iter=400, max_leaf_nodes=15, early_stopping=True, random_state=0)
    model.fit(train_x.to_numpy(), train_y)

    # The limit is chosen on separate people, never on the test people.
    sick = np.sort(model.predict_proba(check_x.to_numpy())[:, 1][check_y == 1])
    limit = float(round(sick[int(len(sick) * (1 - GOAL))], 3))

    chance = model.predict_proba(test_x.to_numpy())[:, 1]
    flagged = chance >= limit
    results = {
        "people": len(data),
        "test_people": len(test_x),
        "limit": limit,
        "roc_auc": round(roc_auc_score(test_y, chance), 3),
        "found_percent": round(recall_score(test_y, flagged) * 100, 1),
        "flagged_percent": round(float(flagged.mean()) * 100, 1),
        "flagged_who_have_it_percent": round(precision_score(test_y, flagged) * 100, 1),
        "accuracy_percent": round(accuracy_score(test_y, flagged) * 100, 1),
        "have_heart_disease_percent": round(float(test_y.mean()) * 100, 1),
    }
    joblib.dump({"model": model, "limit": limit}, HeartDiseasePredictor.path(), compress=3)
    (ROOT / "results" / "heart.json").write_text(json.dumps(results, indent=2) + "\n")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
