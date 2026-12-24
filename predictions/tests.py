import json
import shutil
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from accounts.models import User
from ml_models.ckd_predictor import CKDPredictor, kidney_filter_rate
from ml_models.heart_predictor import HeartDiseasePredictor, age_group
from patient_blockchain import ChainError, PatientBlockchain
from predictions.models import Prediction

SAMPLE = Path(settings.BASE_DIR) / "media/blood_reports/2025/11/18/sterling-accuris-pathology-sample-report-unlocked.pdf"
HEALTHY = {"hemo": 15, "pcv": 45, "sg": 1.02, "gfr": 100, "rbcc": 5, "al": 0, "dm": 0, "htn": 0, "sod": 140, "bp": 118, "sc": 0.9}
SICK = {"hemo": 8, "pcv": 25, "sg": 1.01, "gfr": 15, "rbcc": 3, "al": 4, "dm": 1, "htn": 1, "sod": 133, "bp": 165, "sc": 5}


class ModelTests(SimpleTestCase):
    def test_kidney_model_separates_clear_cases(self):
        model = CKDPredictor()
        self.assertLess(model.predict(HEALTHY)["probability"], 0.1)
        self.assertGreater(model.predict(SICK)["probability"], 0.9)

    def test_missing_values_do_not_look_like_disease(self):
        short = {name: HEALTHY[name] for name in ("hemo", "sc", "gfr", "sod")}
        self.assertEqual(CKDPredictor().predict(short)["risk_level"], "low")

    def test_filter_rate_matches_the_published_formula(self):
        # Worked by hand from CKD-EPI 2021: 142 * (1/0.9)^-1.2 * 0.9938^50
        self.assertAlmostEqual(kidney_filter_rate(1.0, 50, "Male"), 91.7, delta=0.3)
        self.assertLess(kidney_filter_rate(1.0, 50, "Female"), kidney_filter_rate(1.0, 50, "Male"))

    def test_heart_risk_rises_with_age_and_illness(self):
        model = HeartDiseasePredictor()
        young = {"AgeCategory": age_group(25), "GenHealth": "Excellent", "Smoking": 0, "Stroke": 0, "Diabetic": 0, "Sex": "Female"}
        old = {"AgeCategory": age_group(82), "GenHealth": "Poor", "Smoking": 1, "Stroke": 1, "Diabetic": 1, "Sex": "Male"}
        self.assertEqual(model.predict(young)["risk_level"], "low")
        self.assertEqual(model.predict(old)["prediction"], "heart_disease")
        self.assertEqual(model.predict(old)["probability"], model.predict({**old, "Race": "Asian"})["probability"])

    def test_measured_results(self):
        folder = Path(settings.BASE_DIR) / "results"
        self.assertGreaterEqual(json.loads((folder / "kidney.json").read_text())["real_patients_5_fold"]["accuracy_percent"], 94)
        self.assertGreaterEqual(json.loads((folder / "heart.json").read_text())["found_percent"], 80)


class ChainTests(SimpleTestCase):
    def setUp(self):
        self.folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.folder)
        self.chain = PatientBlockchain(self.folder / "chain.json")
        self.chain.record("patient", "result")

    def test_give_and_remove_access(self):
        self.assertTrue(self.chain.grant("patient", "result", "doctor"))
        self.assertFalse(self.chain.grant("patient", "result", "doctor"))
        self.assertEqual(self.chain.visible_to("doctor"), {"result"})
        self.chain.revoke("patient", "result", "doctor")
        self.assertEqual(self.chain.visible_to("doctor"), set())
        self.assertEqual(len(self.chain.blocks()), 4)  # Start, record, grant, revoke

    def test_only_the_owner_can_change_access(self):
        for person in ("doctor", "other"):
            with self.assertRaises(PermissionError):
                self.chain.grant(person, "result", person)
        with self.assertRaises(PermissionError):
            self.chain.record("other", "result")

    def test_an_edited_chain_is_refused(self):
        blocks = json.loads(self.chain.path.read_text())
        blocks[1]["access"].append("doctor")
        self.chain.path.write_text(json.dumps(blocks))
        self.assertFalse(self.chain.is_valid())
        with self.assertRaises(ChainError):
            self.chain.visible_to("doctor")
        with self.assertRaises(ChainError):
            self.chain.grant("patient", "result", "other")


class WholeAppTests(APITestCase):
    def setUp(self):
        folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, folder)
        self.settings_change = override_settings(MEDIA_ROOT=folder, ACCESS_CHAIN_PATH=folder / "chain.json")
        self.settings_change.enable()
        self.addCleanup(self.settings_change.disable)
        self.patient, self.other, self.doctor = (self.person(*who) for who in (("ann", "patient"), ("bob", "patient"), ("cat", "doctor")))

    def person(self, name, kind):
        return User.objects.create_user(name, f"{name}@example.com", "a-long-passphrase", user_type=kind, age=45, bmi=27, first_name=name)

    def upload(self):
        self.client.force_authenticate(self.patient)
        return self.client.post("/api/reports/upload/", {"report_file": SimpleUploadedFile("report.pdf", SAMPLE.read_bytes())})

    def test_a_real_lab_report_from_upload_to_doctor(self):
        answer = self.upload()
        self.assertEqual(answer.status_code, 201, answer.data)
        self.assertEqual(answer.data["predictions_created"], 3)
        results = {p.disease_type: p for p in Prediction.objects.all()}
        self.assertEqual(results["ckd"].risk_level, "low")  # Creatinine 0.83 is healthy
        self.assertEqual(results["diabetes"].prediction_result, "positive")  # HbA1c 7.1 is high
        self.assertTrue(all((Path(settings.MEDIA_ROOT) / p.shap_chart_path).exists() for p in results.values()))

        page, report = f"/api/predictions/{results['ckd'].id}/", f"/api/reports/{results['ckd'].blood_report_id}/"
        notes = page + "clinical-notes/"
        self.client.force_authenticate(self.doctor)
        self.assertEqual([self.client.get(p).status_code for p in (page, report)], [404, 404])
        self.assertEqual(self.client.patch(notes, {"doctor_notes": "x"}).status_code, 404)
        self.assertEqual(self.client.get("/api/reports/").data["count"], 0)

        self.client.force_authenticate(self.patient)
        shared = self.client.post("/api/predictions/access/grant/", {"doctor_email": "cat@example.com"})
        self.assertEqual(shared.data["predictions_shared"], 3)
        self.assertEqual(self.client.get("/api/predictions/access/list/").data["total"], 1)

        self.client.force_authenticate(self.doctor)
        self.assertEqual([self.client.get(p).status_code for p in (page, report)], [200, 200])
        self.assertEqual(self.client.patch(notes, {"doctor_notes": "Looks fine", "reviewed": True}, format="json").status_code, 200)
        self.assertEqual(self.client.get("/api/predictions/").data["count"], 3)

        self.client.force_authenticate(self.patient)
        self.client.post("/api/predictions/access/revoke/", {"doctor_email": "cat@example.com"})
        self.client.force_authenticate(self.doctor)
        self.assertEqual([self.client.get(p).status_code for p in (page, report)], [404, 404])

    def test_patients_cannot_see_or_share_each_others_results(self):
        self.upload()
        result = Prediction.objects.first()
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f"/api/predictions/{result.id}/").status_code, 404)
        answer = self.client.post("/api/predictions/access/grant/", {"doctor_email": "cat@example.com", "prediction_ids": [str(result.id)]}, format="json")
        self.assertEqual(answer.status_code, 404)
        self.assertEqual(self.client.delete(f"/api/reports/{result.blood_report_id}/delete/").status_code, 404)

    def test_login(self):
        good = self.client.post("/api/token/", {"email": "ann@example.com", "password": "a-long-passphrase"})
        self.assertEqual(good.status_code, 200)
        bad = [self.client.post("/api/token/", {"email": e, "password": "wrong"}) for e in ("ann@example.com", "nobody@example.com")]
        self.assertEqual(bad[0].data, bad[1].data)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + good.data["access"])
        self.assertEqual(self.client.get("/api/auth/profile/").data["email"], "ann@example.com")
        self.assertEqual(list(self.client.get("/api/auth/doctors/").data["results"][0]), ["id", "first_name", "last_name", "email"])
