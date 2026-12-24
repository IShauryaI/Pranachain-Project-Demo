"""Draw which values pushed a result up or down, using SHAP."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import numpy as np
import shap
from django.conf import settings
from matplotlib.figure import Figure

UP, DOWN = "#ff6b6b", "#4dabf7"


def shap_values(model, row: np.ndarray) -> np.ndarray:
    values = np.asarray(shap.TreeExplainer(model).shap_values(row))
    # Forests give one number for each answer. The last one is "has the disease".
    return values[0, :, -1] if values.ndim == 3 else values[0]


def _draw(names: list[str], values: np.ndarray, colors: list[str], title: str, label: str, path: Path) -> str:
    figure = Figure(figsize=(10, 6))
    axes = figure.subplots()
    axes.barh(names, values, color=colors)
    axes.axvline(0, color="black", linewidth=0.8)
    axes.set_title(title)
    axes.set_xlabel(label)
    axes.grid(axis="x", alpha=0.3)
    figure.tight_layout()
    figure.savefig(path, dpi=120, facecolor="white")
    return f"shap_charts/{path.name}"


def save_charts(model, row: np.ndarray, names: list[str], name: str) -> dict:
    folder = Path(settings.MEDIA_ROOT) / "shap_charts"
    folder.mkdir(parents=True, exist_ok=True)
    values = shap_values(model, row)
    order = np.argsort(np.abs(values))
    labels = [f"{names[i]} = {'missing' if np.isnan(row[0, i]) else f'{row[0, i]:g}'}" for i in order]
    colors = [UP if values[i] > 0 else DOWN for i in order]
    waterfall = _draw(labels, values[order], colors, "What moved this result", "Lower risk  |  Higher risk", folder / f"{name}_waterfall.png")
    _draw(labels, np.abs(values[order]), colors, "How much each value mattered", "Size of effect", folder / f"{name}_summary.png")
    return {"waterfall": waterfall, "values": {names[i]: float(values[i]) for i in order[::-1]}}
