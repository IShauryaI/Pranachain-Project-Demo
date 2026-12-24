"""Train the kidney model on generated records plus real patients, and measure it on real patients.

    python training/train_kidney.py data/ckd_40k_with_creatinine.csv chronic_kidney_disease_full.arff

The generated file was made by a script. The real file is the UCI Chronic Kidney Disease
dataset with 400 hospital patients.
"""

import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, recall_score
from sklearn.model_selection import StratifiedKFold, train_test_split

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ml_models.ckd_predictor import FEATURES, CKDPredictor, build_model, kidney_filter_rate  # noqa: E402

COLUMNS = "age bp sg al su rbc pc pcc ba bgr bu sc sod pot hemo pcv wbcc rbcc htn dm cad appet pe ane class".split()
COPIES = 20  # Each real patient is used this many times, with different values hidden


def load_real(path: str) -> tuple[pd.DataFrame, pd.Series]:
    lines = Path(path).read_text().split("@data")[1].strip().splitlines()
    rows = [[value.strip() for value in line.split(",")][:25] for line in lines if line.strip()]
    data = pd.DataFrame([row for row in rows if len(row) == 25], columns=COLUMNS).replace("?", np.nan)
    for name in ("age", "sg", "al", "sc", "sod", "hemo", "pcv", "rbcc"):
        data[name] = pd.to_numeric(data[name], errors="coerce")
    for name in ("htn", "dm"):
        data[name] = data[name].map({"yes": 1.0, "no": 0.0})
    data["gfr"] = [
        kidney_filter_rate(sc, age, None) if pd.notna(sc) and pd.notna(age) else np.nan for sc, age in zip(data.sc, data.age, strict=True)
    ]
    data["bp"] = np.nan  # This file has the lower blood pressure number and the app uses the upper one
    return data[FEATURES].astype(float), (data["class"] == "ckd").astype(int)


def hide_values(x: np.ndarray, random: np.random.Generator) -> np.ndarray:
    """Hide up to 80% of the values in each row, because real reports are often short."""
    share = random.uniform(0, 0.8, len(x))[:, None]
    return np.where(random.random(x.shape) < share, np.nan, x)


def fit(made_x, made_y, real_x=None, real_y=None):
    random = np.random.default_rng(0)
    x, y, weight = [hide_values(made_x, random)], [made_y], [np.ones(len(made_y))]
    if real_x is not None:
        for _ in range(COPIES):
            x.append(hide_values(real_x, random))
            y.append(real_y)
            # Together the real patients count as much as the generated records
            weight.append(np.full(len(real_y), len(made_y) / (len(real_y) * COPIES)))
    return build_model().fit(np.vstack(x), np.concatenate(y), sample_weight=np.concatenate(weight))


def percent(answer, chance) -> dict:
    found = chance >= 0.5
    return {"accuracy_percent": round(accuracy_score(answer, found) * 100, 1), "found_percent": round(recall_score(answer, found) * 100, 1)}


def main() -> None:
    made = pd.read_csv(sys.argv[1])
    made_x, made_y = made[FEATURES].to_numpy(float), (made["class"] == "ckd").astype(int).to_numpy()
    real_x, real_y = (part.to_numpy() for part in load_real(sys.argv[2]))
    train_x, test_x, train_y, test_y = train_test_split(made_x, made_y, test_size=0.2, stratify=made_y, random_state=42)

    only_made = fit(train_x, train_y)
    # Each real patient is judged by a model that never saw that patient.
    chance = np.zeros(len(real_y))
    for train, test in StratifiedKFold(5, shuffle=True, random_state=0).split(real_x, real_y):
        chance[test] = fit(train_x, train_y, real_x[train], real_y[train]).predict_proba(real_x[test])[:, 1]
    final = fit(train_x, train_y, real_x, real_y)
    common = [name in ("hemo", "rbcc", "sod", "sc", "gfr") for name in FEATURES]
    short = np.where(common, test_x, np.nan)
    results = {
        "real_patients": len(real_y),
        "generated_records": len(made),
        "real_patients_5_fold": percent(real_y, chance),
        "real_patients_with_generated_training_only": percent(real_y, only_made.predict_proba(real_x)[:, 1]),
        "generated_records_held_back": percent(test_y, final.predict_proba(test_x)[:, 1]),
        "generated_records_with_five_common_values": percent(test_y, final.predict_proba(short)[:, 1]),
    }
    joblib.dump(final, CKDPredictor.path(), compress=3)
    (ROOT / "results" / "kidney.json").write_text(json.dumps(results, indent=2) + "\n")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
