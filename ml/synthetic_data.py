"""Generate a reproducible, explicitly synthetic student activity dataset."""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "attendance_percentage",
    "attendance_change",
    "lms_login_count",
    "days_since_last_lms_login",
    "missed_assignments",
    "grade_change",
    "missed_support_appointments",
]
TARGET_COLUMN = "support_may_be_needed"
DEFAULT_OUTPUT = Path(__file__).resolve().parent / "data" / "synthetic_students.csv"


def generate_dataset(n_students: int = 2000, random_state: int = 42) -> pd.DataFrame:
    """Create synthetic activity values and a noisy simulated support label."""
    if n_students < 100:
        raise ValueError("n_students must be at least 100 for a useful train/test split")

    rng = np.random.default_rng(random_state)
    # Latent student profiles create plausible correlations while preserving noise.
    latent_strain = rng.normal(0.0, 1.0, n_students)
    attendance = np.clip(82 - 10 * latent_strain + rng.normal(0, 11, n_students), 35, 100)
    attendance_change = np.clip(-1.5 - 3.1 * latent_strain + rng.normal(0, 5, n_students), -25, 20)
    lms_login_count = np.clip(
        np.rint(rng.poisson(np.clip(18 - 4.5 * latent_strain, 2, 35))), 0, 60
    ).astype(int)
    days_since_login = np.clip(
        np.rint(rng.gamma(shape=1.8, scale=np.exp(np.clip(0.28 * latent_strain, -1, 1.5)), size=n_students)),
        0,
        45,
    ).astype(int)
    missed_assignments = np.clip(
        rng.poisson(np.exp(np.clip(-0.2 + 0.52 * latent_strain, -1.4, 2.0))), 0, 8
    ).astype(int)
    grade_change = np.clip(-1.0 - 2.8 * latent_strain + rng.normal(0, 5.5, n_students), -25, 20)
    missed_appointments = np.clip(
        rng.poisson(np.exp(np.clip(-1.2 + 0.48 * latent_strain, -2, 1.5))), 0, 6
    ).astype(int)

    # A synthetic data-generating process: noisy Bernoulli labels, not real outcomes.
    raw_log_odds = (
        -1.35
        + 0.035 * (75 - attendance)
        - 0.055 * attendance_change
        - 0.055 * lms_login_count
        + 0.055 * days_since_login
        + 0.42 * missed_assignments
        - 0.075 * grade_change
        + 0.42 * missed_appointments
        + rng.normal(0, 0.85, n_students)
    )
    probability = 1.0 / (1.0 + np.exp(-np.clip(raw_log_odds, -12, 12)))
    support_label = rng.binomial(1, probability, n_students).astype(int)

    data = pd.DataFrame(
        {
            "student_id": [f"SYN-{i:05d}" for i in range(1, n_students + 1)],
            "attendance_percentage": np.round(attendance, 1),
            "attendance_change": np.round(attendance_change, 1),
            "lms_login_count": lms_login_count,
            "days_since_last_lms_login": days_since_login,
            "missed_assignments": missed_assignments,
            "grade_change": np.round(grade_change, 1),
            "missed_support_appointments": missed_appointments,
            TARGET_COLUMN: support_label,
        }
    )
    return data


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--n-students", type=int, default=2000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    dataset = generate_dataset(args.n_students, args.seed)
    dataset.to_csv(args.output, index=False)
    prevalence = dataset[TARGET_COLUMN].mean()
    print(f"Saved {len(dataset)} synthetic student records to {args.output}")
    print(f"Synthetic positive-label rate: {prevalence:.1%}")


if __name__ == "__main__":
    main()
