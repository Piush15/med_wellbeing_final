"""Run the complete synthetic-data, training, evaluation, and export pipeline."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ml.predict_students import generate_predictions
from ml.synthetic_data import DEFAULT_OUTPUT, generate_dataset
from ml.train_model import DEFAULT_METRICS, DEFAULT_MODEL, train_and_evaluate


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--n-students", type=int, default=2000)
    args = parser.parse_args()

    DEFAULT_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    dataset = generate_dataset(n_students=args.n_students, random_state=args.seed)
    dataset.to_csv(DEFAULT_OUTPUT, index=False)
    metrics = train_and_evaluate(seed=args.seed)
    predictions = generate_predictions()
    print(json.dumps({"dataset_rows": len(dataset), "evaluation": metrics["metrics"], "confusion_matrix": metrics["confusion_matrix"], "risk_category_counts": {name: sum(p["risk_category"] == name for p in predictions) for name in ("High", "Medium", "Low")}}, indent=2))
    print(f"Dataset: {DEFAULT_OUTPUT}")
    print(f"Evaluation: {DEFAULT_METRICS}")


if __name__ == "__main__":
    main()
