"""Export model probabilities with coefficient-based, per-student explanations."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))

from ml.synthetic_data import DEFAULT_OUTPUT, FEATURE_COLUMNS
from ml.train_model import DEFAULT_MODEL

DEFAULT_PREDICTIONS = ROOT / "artifacts" / "synthetic_student_risk_predictions.json"
DEFAULT_JSONL = ROOT / "artifacts" / "synthetic_student_risk_predictions.jsonl"

FEATURE_LABELS = {
    "attendance_percentage": "attendance percentage",
    "attendance_change": "attendance change",
    "lms_login_count": "LMS login count",
    "days_since_last_lms_login": "days since last LMS login",
    "missed_assignments": "missed assignments",
    "grade_change": "grade change",
    "missed_support_appointments": "missed support appointments",
}
FEATURE_UNITS = {
    "attendance_percentage": "%",
    "attendance_change": "percentage points",
    "lms_login_count": "logins",
    "days_since_last_lms_login": "days",
    "missed_assignments": "assignments",
    "grade_change": "percentage points",
    "missed_support_appointments": "appointments",
}


def risk_category(probability: float) -> str:
    if probability >= 0.70:
        return "High"
    if probability >= 0.40:
        return "Medium"
    return "Low"


def generate_predictions(
    dataset_path: Path = DEFAULT_OUTPUT,
    model_path: Path = DEFAULT_MODEL,
    predictions_path: Path = DEFAULT_PREDICTIONS,
    jsonl_path: Path = DEFAULT_JSONL,
) -> list[dict]:
    data = pd.read_csv(dataset_path)
    model = joblib.load(model_path)
    scaler = model.named_steps["scaler"]
    classifier = model.named_steps["classifier"]
    x = data[FEATURE_COLUMNS]
    scaled = scaler.transform(x)
    probabilities = model.predict_proba(x)[:, 1]

    # Exact additive contributions in the trained model's log-odds space:
    # intercept + sum((x - scaler.mean_) / scaler.scale_ * coefficient).
    coefficients = classifier.coef_[0]
    intercept = float(classifier.intercept_[0])
    contributions = scaled * coefficients
    reconstructed_log_odds = intercept + contributions.sum(axis=1)
    reconstructed_probability = 1.0 / (1.0 + np.exp(-reconstructed_log_odds))
    if not np.allclose(probabilities, reconstructed_probability, atol=1e-10):
        raise RuntimeError("Coefficient contribution check failed to reconstruct model probabilities")

    records: list[dict] = []
    for row_index, row in data.iterrows():
        ranked = sorted(
            range(len(FEATURE_COLUMNS)),
            key=lambda idx: abs(float(contributions[row_index, idx])),
            reverse=True,
        )[:3]
        top_factors = []
        for idx in ranked:
            feature = FEATURE_COLUMNS[idx]
            value = float(row[feature])
            contribution = float(contributions[row_index, idx])
            direction = "increases" if contribution > 0 else "decreases" if contribution < 0 else "does not change"
            top_factors.append(
                {
                    "indicator": feature,
                    "label": FEATURE_LABELS[feature],
                    "value": int(value) if value.is_integer() else round(value, 2),
                    "unit": FEATURE_UNITS[feature],
                    "standardized_value": round(float(scaled[row_index, idx]), 6),
                    "coefficient": round(float(coefficients[idx]), 6),
                    "contribution_log_odds": round(contribution, 6),
                    "direction": direction,
                }
            )

        probability = float(probabilities[row_index])
        category = risk_category(probability)
        factor_phrases = [
            f"{factor['label']} {factor['direction']} the model score"
            for factor in top_factors
        ]
        explanation = (
            f"The synthetic model estimates a {probability:.1%} probability that additional support may be needed "
            f"({category} simulation band). Its three largest absolute feature contributions in log-odds space are: "
            + "; ".join(factor_phrases)
            + ". This is an advisory simulation, not a diagnosis or a conclusion about an individual student."
        )
        records.append(
            {
                "student_id": row["student_id"],
                "risk_probability": round(probability, 6),
                "risk_category": category,
                "activity_metrics": {
                    feature: {
                        "label": FEATURE_LABELS[feature],
                        "value": int(float(row[feature])) if float(row[feature]).is_integer() else round(float(row[feature]), 2),
                        "unit": FEATURE_UNITS[feature],
                    }
                    for feature in FEATURE_COLUMNS
                },
                "top_contributing_indicators": top_factors,
                "explanation": explanation,
                "explanation_method": "Top three absolute additive Logistic Regression contributions in standardized-feature log-odds space; intercept plus all feature contributions reconstruct the probability.",
                "model_version": "synthetic-logreg-v1",
                "data_notice": "SYNTHETIC SIMULATION ONLY. Advisory for human review; not a mental-health diagnosis or real-world risk assessment.",
            }
        )

    predictions_path.parent.mkdir(parents=True, exist_ok=True)
    envelope = {
        "schema_version": "1.0",
        "data_notice": "SYNTHETIC SIMULATION ONLY. No real student records are included.",
        "model_version": "synthetic-logreg-v1",
        "risk_category_thresholds": {"high": ">= 0.70", "medium": ">= 0.40 and < 0.70", "low": "< 0.40"},
        "explanation_method": "Each contribution equals standardized feature value multiplied by the corresponding fitted Logistic Regression coefficient. All feature contributions plus the intercept reconstruct the model log-odds; the sigmoid gives the exported probability.",
        "predictions": records,
    }
    predictions_path.write_text(json.dumps(envelope, indent=2) + "\n", encoding="utf-8")
    jsonl_path.parent.mkdir(parents=True, exist_ok=True)
    with jsonl_path.open("w", encoding="utf-8") as output:
        for record in records:
            output.write(json.dumps(record, ensure_ascii=False) + "\n")
    return records


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--output", type=Path, default=DEFAULT_PREDICTIONS)
    parser.add_argument("--jsonl", type=Path, default=DEFAULT_JSONL)
    args = parser.parse_args()
    rows = generate_predictions(args.dataset, args.model, args.output, args.jsonl)
    print(f"Saved {len(rows)} synthetic risk predictions to {args.output} and {args.jsonl}")
    print("Category counts:", {name: sum(row["risk_category"] == name for row in rows) for name in ("High", "Medium", "Low")})


if __name__ == "__main__":
    main()
