# HealthBeacon

<img width="1600" height="379" alt="PranaChain logo" src="https://github.com/user-attachments/assets/618d7748-bf0c-406b-a617-6fc8fc083d3a" />

[![University of Windsor](https://img.shields.io/badge/University-of%20Windsor-003DA5)](https://www.uwindsor.ca/)
[![Tests](https://github.com/IShauryaI/Pranachain-Project-Demo/actions/workflows/test.yml/badge.svg)](https://github.com/IShauryaI/Pranachain-Project-Demo/actions/workflows/test.yml)
[![Python 3.13](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Django 5.2](https://img.shields.io/badge/Django-5.2-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)

A web app that reads a blood report, estimates the risk of three diseases, and lets the patient decide which doctors can see the results. It was built by a team of five for the Pranachain project at the University of Windsor in Fall 2025.

> This is a student project for learning. It is not a medical device and does not replace a doctor.

## What it does

1. A patient uploads a blood report as a PDF or photo.
2. The app reads the test values. It uses the text inside the PDF, or Tesseract for scans.
3. Three models estimate the risk of kidney disease, diabetes and heart disease. A chart shows which values mattered most.
4. The patient shares results with a doctor, and can stop sharing at any time.
5. The doctor sees only the shared results and can add notes.

## Results

Every number below comes from people or records the model did not see in training.

| Model | Tested on | Result |
| --- | --- | --- |
| Kidney disease | 400 real hospital patients (UCI), in 5 rounds | **94.5% accuracy**, finds 91.2% of the people who have it |
| Kidney disease | 8,000 records made by a script | 98.1% accuracy, finds 98.7% |
| Diabetes | 20,000 of 100,000 records | 92.0% accuracy, finds 86.6% |
| Heart disease | 60,344 of 301,717 people in a 2020 health survey | Finds 80.6%, ROC AUC 0.84 |

**About the heart model:** only 9% of people in the survey have heart disease, so a model that always says "healthy" is 91% accurate and useless. This model is set to find 80% of the people who have it. The cost is false alarms: it flags 33% of people, and 22% of those have the disease.

**About the kidney data:** 40,000 training records were made by a script in this project, not collected from patients. That is why the test on real patients matters more. A model trained only on the made records reaches 87.5% on real patients.

## Access control

Each time access is given or removed, the app adds a block to a small private chain. Every block holds the SHA-256 hash of the one before it.

- Only the patient who owns a result can change who sees it.
- If someone edits an old block, the hashes stop matching and doctors lose access until it is fixed.
- The chain lives on one server. It shows that a record was changed, but it is not a public blockchain.

## How it is built

```mermaid
graph LR
    A[React website] --> B[Django REST API]
    B --> C[Report reader]
    C --> D[Kidney, diabetes and heart models]
    D --> E[SHAP charts]
    B --> F[(PostgreSQL or SQLite)]
    B --> G[Access chain]
```

| Folder | What is inside |
| --- | --- |
| `accounts` | Sign up, login with JWT, health profile |
| `reports` | Upload and `reader.py`, which finds test values |
| `predictions` | Running the models, charts, notes and access rules |
| `ml_models`, `models` | Model code and trained files |
| `training`, `results` | Training scripts and the numbers above |
| `patient_blockchain.py` | The access chain |
| `frontend` | React website |

## Run it

You need Python 3.13, Node.js 20 or newer, [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html) and Poppler. On a Mac: `brew install tesseract poppler`.

```bash
git clone https://github.com/IShauryaI/Pranachain-Project-Demo.git
cd Pranachain-Project-Demo
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver
```

In a second terminal:

```bash
cd frontend
npm install
npm start
```

Open `http://localhost:3000`, create a patient account and upload one of the sample reports in `media/blood_reports`.

## Test it

```bash
DEBUG=True python manage.py test
cd frontend && CI=true npm test
```

The tests upload a sample lab report, check all three results, and make sure a doctor sees nothing before the patient shares it.

## Limits

- Anyone can sign up as a doctor. A real service would check medical licences.
- Uploaded files are served without a login when `DEBUG` is on. Use private file storage before putting this online.
- Scans can be misread. Values that look unclear are left out.
- The older heart models in `models` (`knn_model.pkl`, `dt_model.pkl`, `transformer.pkl`, `scaler.pkl`) are no longer used.

## Team

<img width="1226" height="698" alt="The five members of Team R.O.B.O.T.S, Group 16" src="https://github.com/user-attachments/assets/a3f6f28a-1a82-4c98-9785-34536e6b6ffe" />

| Name | Work |
| --- | --- |
| Rithish Ashwin Suresh Kumar | Team lead, access chain, backend integration |
| Shaurya Parshad | Website design, backend, kidney model |
| Timothy Eric Dare | Diabetes model, data preparation |
| Sandeep Kapoor | Diabetes and heart models |
| Ayeshkant Mallick | Heart model, SHAP charts |

The team built the first version. The report reader, access rules, kidney and heart models were rebuilt and tested by Shaurya in December 2026.

## Screenshots

The current version, with a made-up patient and a public sample report:

![What a doctor sees after the patient shares the results](docs/screenshots/doctor-dashboard.png)

*What a doctor sees after the patient shares the results*

![Which blood values raised or lowered the diabetes risk](docs/screenshots/what-moved-the-result.png)

*Which blood values raised or lowered the diabetes risk*

The first version, from November 2025:

**Patient Dashboard**

<img width="1147" height="994" alt="Screenshot 2025-11-20 at 9 24 53 AM" src="https://github.com/user-attachments/assets/48daa245-1f88-4f59-abf9-aabdc4659bb8" />

**SHAP Explainability (CKD)**

<img width="540" height="432" alt="image" src="https://github.com/user-attachments/assets/b1e65459-29b0-409e-b7a2-2781111745b8" />

**Blockchain Access Control**

<img width="968" height="532" alt="Screenshot 2025-11-20 at 9 25 22 AM" src="https://github.com/user-attachments/assets/b6d93b5c-ae9f-4ba9-8601-3edd0d3817c7" />

**Doctor Dashboard**

<img width="1501" height="764" alt="Screenshot 2025-11-20 at 9 29 31 AM" src="https://github.com/user-attachments/assets/84b28a5a-04a8-49e6-ae16-92316a15892d" />

## Data

- [UCI Chronic Kidney Disease](https://archive.ics.uci.edu/dataset/336/chronic+kidney+disease)
- CDC 2020 heart survey, cleaned version from Kaggle
- Diabetes dataset with 100,000 records from Kaggle
- The research files are in the [Pranachain repository](https://github.com/IShauryaI/Pranachain)
