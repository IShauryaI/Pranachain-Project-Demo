from django.test import SimpleTestCase

from reports.reader import find_values, is_abnormal


class ReaderTests(SimpleTestCase):
    def test_skips_the_method_name_and_the_normal_range(self):
        text = "Hemoglobin   Colorimetric   14.5  g/dL   13.0 - 16.5\n  HbA1c   H 7.10  %  4 - 5.6\nFasting Blood Sugar  H 141.0 mg/dL 74 - 106"
        self.assertEqual(find_values(text), {"hemo": 14.5, "hba1c": 7.1, "glucose_fasting": 141.0})

    def test_albumin_in_blood_is_not_protein_in_urine(self):
        self.assertEqual(find_values("Albumin  4.20 g/dL  3.5 - 5.0"), {})
        self.assertEqual(find_values("Urine Protein  3"), {"al": 3.0})

    def test_ignores_sentences_and_impossible_numbers(self):
        self.assertEqual(find_values("The level of HbA1c is 7 in 2024\nSodium 14300\nCreatinine Clearance test\nRBC Morphology 3"), {})

    def test_sugar_on_hemoglobin_is_not_hemoglobin(self):
        self.assertEqual(find_values("Hb A1c (TURB)  3.8  %  2.9 - 4.2"), {"hba1c": 3.8})

    def test_a_missing_or_unclear_result_is_left_out(self):
        self.assertEqual(find_values("Hemoglobin  g/dL  13.0 - 16.5\nRBC Count  4-79 million  4.5-5.5"), {})

    def test_flags_values_outside_the_normal_range(self):
        self.assertTrue(is_abnormal("sc", 3.0))
        self.assertFalse(is_abnormal("sc", 0.9))
