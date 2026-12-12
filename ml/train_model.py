"""Train and evaluate the synthetic Logistic Regression model."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))

from ml.synthetic_data import DEFAULT_OUTPUT, FEATURE_COLUMNS, TARGET_COLUMN

DEFAULT_MODEL = ROOT / "artifacts" / "synthetic_wellbeing_logistic_regression.joblib"
DEFAULT_METRICS = ROOT / "artifacts" / "synthetic_model_evaluation.json"


def train_and_evaluate(
    dataset_path: Path = DEFAULT_OUTPUT,
    model_path: Path = DEFAULT_MODEL,
    metrics_path: Path = DEFAULT_METRICS,
    seed: int = 42,
) -> dict:
    data = pd.read_csv(dataset_path)
    required = {"student_id", TARGET_COLUMN, *FEATURE_COLUMNS}
    missing = sorted(required.difference(data.columns))
    if missing:
        raise ValueError(f"Dataset is missing required columns: {', '.join(missing)}")
    if data[TARGET_COLUMN].nunique() != 2:
        raise ValueError("Training target must contain both 0 and 1 classes")

    x_train, x_test, y_train, y_test = train_test_split(
        data[FEATURE_COLUMNS],
        data[TARGET_COLUMN].astype(int),
        test_size=0.2,
        random_state=seed,
        stratify=data[TARGET_COLUMN],
    )
    model = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced", random_state=seed)),
        ]
    )
    model.fit(x_train, y_train)
    probabilities = model.predict_proba(x_test)[:, 1]
    # 0.5 is the explicitly documented operating threshold for this simulation.
    predicted = (probabilities >= 0.5).astype(int)
    matrix = confusion_matrix(y_test, predicted, labels=[0, 1])
    metrics = {
        "data_notice": "SYNTHETIC SIMULATION ONLY; these results do not estimate real-world accuracy.",
        "model": "scikit-learn LogisticRegression with StandardScaler",
        "model_version": "synthetic-logreg-v1",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_file": dataset_path.name,
        "dataset_rows": int(len(data)),
        "positive_label_definition": "Synthetic indicator that additional support may be needed; not a diagnosis.",
        "split": {"train_rows": int(len(x_train)), "test_rows": int(len(x_test)), "test_fraction": 0.2, "random_state": seed},
        "threshold": 0.5,
        "positive_class": 1,
        "metrics": {
            "roc_auc": float(roc_auc_score(y_test, probabilities)),
            "precision": float(precision_score(y_test, predicted, zero_division=0)),
            "recall": float(recall_score(y_test, predicted, zero_division=0)),
            "f1_score": float(f1_score(y_test, predicted, zero_division=0)),
        },
        "confusion_matrix": {"labels": [0, 1], "rows_actual_columns_predicted": matrix.tolist()},
    }
    model_path.parent.mkdir(parents=True, exist_ok=True)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, model_path)
    metrics["model_file"] = model_path.name
    metrics["scikit_learn_version"] = sklearn.__version__
    metrics_path.write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
    return metrics


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--metrics", type=Path, default=DEFAULT_METRICS)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    result = train_and_evaluate(args.dataset, args.model, args.metrics, args.seed)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
