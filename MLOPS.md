# MLOps submission evidence

OceanSentinel is an existing application with a partially automated MLOps pipeline. The presentation focuses on the severity model. The CNN, external Lovable embedding API, and incident grouping remain part of the portal.

```text
Synthetic incident CSV → shared feature preprocessing → logistic regression
  → stratified validation → selected model + held-out evaluation → tracked artifacts
Deployed severity weights → incident analysis → severity band and score + JSON logs
```

## Reproduce the experiment

Use Python 3.11 and Node 22.12 or newer. From the repository root:

```sh
python -m pip install -r ml/requirements-severity.txt
python ml/experiments.py
python -m unittest discover -s ml -p 'test_*.py'
npm ci
node --test tests/severity.test.cjs
```

The committed CSV has 1,200 training rows and 400 held-out test rows. The tracking script reserves 300 stratified rows from training for parameter selection, leaving 900 for candidate fits. The inputs are an expert-chosen hazard-type weight, report count clipped at 12 and scaled to 0–1, and five-minute growth clipped at ±6 and scaled to −1–1. The classifier predicts low, moderate, high, or critical. PCA and other projections are unnecessary for these three interpretable inputs.

The experiment tests three L2 regularization settings for balanced logistic regression. It selects the best validation balanced accuracy, refits on all 1,200 training rows, and evaluates once on the held-out split. Each invocation creates an `artifacts/severity/<run-id>/` directory with `summary.json`, three candidate artifacts, and the selected model. The summary records dataset and model SHA-256 hashes, parameters, validation and test confusion matrices, durations, dependency versions, and the Git commit when run from a checkout. The deployed baseline is evaluated separately. An experiment never automatically promotes its candidate to the portal.

## CI and observable deployment

[GitHub Actions](.github/workflows/severity-ci.yml) installs pinned dependencies, checks TypeScript, tests the deployed model and incident scoring, builds the portal, runs Python tests, and uploads the severity experiment artifacts.

To collect deployment evidence, configure [.env.example](.env.example) in a local `.env` or set the variables in your hosting environment, then run `npm run dev` or publish the application from GitHub. Open **Incidents → Run analysis**. In the server logs, filter for `incident_analysis`. Each JSON event contains a run ID, timestamp, model SHA-256, analysis duration, and outcome. Success events include report, embedding, and incident counts. Failure events have a generic error code. The timing covers the whole incident analysis, including database and embedding calls. Logs omit report contents and secrets.

## Presentation evidence

1. **Scope** — show the architecture above and distinguish the local severity classifier from the external embedding API.
2. **Reproducibility** — show sample CSV rows, preprocessing, pinned dependencies, and `.env.example` with placeholders. Keep actual credentials out of screenshots.
3. **Tracking** — show meaningful Git commits from both teammates, a run summary comparing three experiments, and the model hashes.
4. **Testing and CI** — show the workflow and the test and artifact output from a GitHub Actions run.
5. **Deployment and monitoring** — demonstrate the live application and show a server log. Discuss evaluating on real incidents, alerting on repeated analysis failures, and adding an explicit model promotion gate.

Include the repository link and launch commands as the submission instructions require. Confirm whether the unpresented appendix counts toward the five-slide limit. Each teammate should contribute their own commits.
