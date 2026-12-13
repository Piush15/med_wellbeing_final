# Wellbeing Notify

Wellbeing Notify is a React and TypeScript student support demo with Student, Advisor, and Counsellor portals. It includes the original ticket portal, advisor queue, messaging threads, and ticket-based risk summary, plus an Early Warning Radar powered by the synthetic Python model and a local demo support and appointment workflow.

### Run the web application

From the repository root, with Node.js and npm installed:

```bash
npm install
npm run dev
```

Vite serves the application at `http://localhost:3000`. The portals use prototype demo logins and browser `localStorage`; they are not production authentication or a shared backend. To validate the frontend, run `npm run lint` and `npm run build`.

## Synthetic student wellbeing ML prototype

**All generated data and predictions are synthetic simulations.** No real student data is used. The model estimates a synthetic label indicating whether additional support may be needed. It does not diagnose mental-health conditions, make student eligibility decisions, or establish real-world model accuracy. Treat its output as advisory and for human review only.

The prototype generates 2,000 synthetic students by default, trains a scaled Logistic Regression classifier, evaluates it on a stratified holdout set, saves the fitted model, and exports a JSON prediction file consumed by the React Early Warning Radar. The radar ranks and filters simulated risk predictions, shows additive model contributions and activity indicators, and supports local advisor check-ins and counsellor referrals.

### Features generated

- Student ID
- Attendance percentage and attendance change
- LMS login count and days since last LMS login
- Missed assignments
- Grade change
- Missed support appointments
- A noisy synthetic binary target label (`support_may_be_needed`)

The target is sampled from a synthetic probability process with noise, rather than copied from real student outcomes. A fixed seed makes the default output reproducible.

### Install dependencies

Python 3.10 or later is recommended.

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate
python -m pip install -r ml/requirements.txt
```

### Run the complete pipeline

From the repository root:

```bash
python ml/run_pipeline.py
```

This generates the dataset, trains and evaluates the model, and writes predictions. The default seed is `42`; change it with `--seed`. For example:

```bash
python ml/run_pipeline.py --seed 7
```

### Run each stage separately

```bash
python ml/synthetic_data.py
python ml/train_model.py
python ml/predict_students.py
```

The stages can also accept `--output`, `--dataset`, `--model`, `--metrics`, `--seed`, and `--n-students` arguments as appropriate. Use `--help` for each script's options.

### Outputs

- `ml/data/synthetic_students.csv` — synthetic feature data and target labels.
- `ml/artifacts/synthetic_wellbeing_logistic_regression.joblib` — fitted StandardScaler + Logistic Regression pipeline.
- `ml/artifacts/synthetic_model_evaluation.json` — ROC-AUC, precision, recall, F1, split metadata, and confusion matrix.
- `ml/artifacts/synthetic_student_risk_predictions.json` — versioned JSON envelope containing predictions and explanations, consumed by the React Early Warning Radar.
- `ml/artifacts/synthetic_student_risk_predictions.jsonl` — one JSON prediction object per line.

Risk category cutoffs are prototype thresholds: High is probability >= 0.70, Medium is >= 0.40 and < 0.70, and Low is < 0.40. They are not clinically or operationally validated.

### Explainability

For each record, the pipeline computes each feature contribution as its standardized value multiplied by the fitted Logistic Regression coefficient. The intercept plus all seven contributions exactly reconstructs the model's log-odds; applying the logistic sigmoid reconstructs the exported probability. The three largest absolute contributions are listed with their direction, feature value, standardized value, coefficient, and log-odds contribution. Directions describe contribution relative to the training-set feature mean and the fitted model, not causation.

The evaluation metrics describe only a held-out portion of the synthetic dataset. They must not be interpreted as expected performance on real students.
