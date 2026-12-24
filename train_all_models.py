"""Train the kidney and heart models again.

    python train_all_models.py chronic_kidney_disease_full.arff heart_2020_cleaned.csv
"""

import subprocess
import sys

if __name__ == "__main__":
    kidney, heart = sys.argv[1:]
    subprocess.run([sys.executable, "training/train_kidney.py", "data/ckd_40k_with_creatinine.csv", kidney], check=True)
    subprocess.run([sys.executable, "training/train_heart.py", heart], check=True)
