"""Read test values from a blood report.

A PDF made by a lab computer already contains its text, so that is used first. Tesseract
reads scans and photos.
"""

import logging
import re
import subprocess
from pathlib import Path

import cv2
import pytesseract
from pdf2image import convert_from_path

logger = logging.getLogger(__name__)
NOT_A_RESULT = re.compile(r"\b(?:morphology|clearance|ratio)\b", re.IGNORECASE)
NUMBER = re.compile(r"(?<![\w.<>-])(\d+(?:\.\d+)?)(?![\w]*[/^x]\d)")
RANGE = re.compile(r"\d+(?:\.\d+)?\s*[-\u2013]\s*\d+(?:\.\d+)?")  # Also a dot that a scan turned into a dash
MAX_PAGES = 30

# name: (how the line starts, lowest and highest value a person can have, normal range, unit)
TESTS = {
    "hemo": (r"(?:ha?emoglobin|hgb|hb)(?!\s*a1c)", 3, 25, 13, 17, "g/dL"),
    "pcv": (r"pcv|packed cell volume|ha?ematocrit|hct", 10, 70, 38, 50, "%"),
    "sg": (r"(?:urine )?specific gravity", 1.0, 1.04, 1.005, 1.03, ""),
    "gfr": (r"e?gfr|(?:estimated )?glomerular filtration rate", 2, 200, 90, 120, "mL/min"),
    "rbcc": (r"rbc(?: count)?|red blood cell(?:s| count)", 1, 9, 4.5, 6.0, "millions/cmm"),
    "al": (r"urine (?:albumin|protein)(?: grade)?", 0, 5, 0, 1, "0 to 5"),
    "sod": (r"(?:serum )?sodium", 100, 180, 135, 145, "mEq/L"),
    "bp": (r"systolic(?: blood pressure| bp)?|blood pressure|bp", 60, 260, 90, 130, "mmHg"),
    "sc": (r"(?:serum )?creatinine", 0.1, 25, 0.6, 1.3, "mg/dL"),
    "glucose_fasting": (r"fasting (?:blood )?(?:glucose|sugar)|(?:glucose|blood sugar)[ ,(-]*fasting", 30, 700, 70, 100, "mg/dL"),
    "glucose_postprandial": (r"post[ -]?prandial (?:blood )?(?:glucose|sugar)", 30, 900, 70, 140, "mg/dL"),
    "hba1c": (r"(?:hb|ha?emoglobin) ?a1c", 3, 20, 4.0, 5.6, "%"),
    "insulin_level": (r"(?:fasting |serum )?insulin", 0.1, 400, 2.6, 24.9, "uU/mL"),
    "cholesterol_total": (r"(?:total )?cholesterol(?!\s*oxidase)", 50, 900, 125, 200, "mg/dL"),
    "hdl_cholesterol": (r"hdl(?: cholesterol)?", 5, 200, 40, 100, "mg/dL"),
    "ldl_cholesterol": (r"(?:direct )?ldl(?: cholesterol)?", 5, 600, 0, 100, "mg/dL"),
    "triglycerides": (r"triglycerides?", 10, 5000, 0, 150, "mg/dL"),
}
LINES = {name: re.compile(rf"^\W*(?:{start})(?![\w/])(.*)$", re.IGNORECASE) for name, (start, *_) in TESTS.items()}


def find_values(text: str) -> dict[str, float]:
    """Take the first believable number on the line that starts with each test name."""
    found = {}
    for line in text.splitlines():
        for name, pattern in LINES.items():
            match = None if name in found else pattern.match(line.strip())
            if match is None or NOT_A_RESULT.search(line):
                continue
            low, high = TESTS[name][1:3]
            for number in NUMBER.finditer(RANGE.sub(" ", match.group(1))):
                if low <= float(number.group(1)) <= high:
                    found[name] = float(number.group(1))
                    break
    return found


def is_abnormal(name: str, value: float) -> bool:
    return not TESTS[name][3] <= value <= TESTS[name][4]


def read_image(path: Path) -> str:
    image = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    if image is None:
        return ""
    _, clean = cv2.threshold(image, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return pytesseract.image_to_string(clean, config="--psm 6", timeout=60)


def read_pdf(path: Path) -> str:
    text = subprocess.run(
        ["pdftotext", "-layout", "-l", str(MAX_PAGES), "--", str(path), "-"], capture_output=True, text=True, timeout=30, check=False
    ).stdout
    if find_values(text):
        return text
    pages = convert_from_path(path, dpi=200, last_page=MAX_PAGES, grayscale=True, timeout=60)
    return "\n".join(pytesseract.image_to_string(page, config="--psm 6", timeout=60) for page in pages)


def read_report(path: str | Path) -> dict[str, float]:
    path = Path(path)
    try:
        return find_values(read_pdf(path) if path.suffix.lower() == ".pdf" else read_image(path))
    except Exception:
        logger.exception("Could not read a report")
        return {}
