# OceanSentinel MLOps demonstration

## What the system does

OceanSentinel accepts direct observations and manually submitted summaries of public social-media complaints. Both enter the same incident analysis. The source label stays visible in the stored description and is removed before embedding so the text comparison uses the complaint itself. Reports are grouped using meaning, location and time. Enter the location of the hazard and omit personal details. The form uses submission time for its report timestamp.

The severity model is class-weighted logistic regression. It uses hazard category, bounded report count and the change between adjacent five-minute windows. On the synthetic holdout the portal model achieved 84.4% balanced accuracy. The selected experimental candidate reached 85.2%. The photo classifier is a separate PyTorch CNN that suggests a photo category.

## Run the demonstration

1. Start Docker Desktop, then run `docker compose up -d --build` from the repository root. The portal runs at [127.0.0.1:8080/about](http://127.0.0.1:8080/about) and MLflow at [127.0.0.1:5000](http://127.0.0.1:5000). Ports 8080 and 5000 must be available. Report submission and incident analysis require the Supabase and embedding settings described in `.env.example`. The About page and severity API use bundled weights.
2. With Python 3.11, run `python -m pip install -r ml/requirements-tracking.txt` and then `python -X utf8 ml/experiments.py --tracking-uri http://127.0.0.1:5000`. The **OceanSentinel Severity** experiment contains a parent run and child runs for the three regularization candidates, the selected candidate and the portal model. Run artifacts include the confusion matrices and exported weights.
3. Import [the Postman collection](postman/OceanSentinel.postman_collection.json) and run it in order. It sends sample inputs to `POST /api/severity`, checks that a growing example scores higher, and verifies that an invalid report count returns HTTP 400. The endpoint scores sample inputs without creating or modifying a report.
4. Open **About → MLOps Pipeline**. Increase report count and five-minute growth while keeping the category fixed. Compare the result to the **Severity model comparison** table.
5. In a configured demo project, open **Report Hazard → Report source → Social media complaint**. Use a clearly identified simulated complaint, with coordinates close to a related observation. Run incident analysis and open **Associated reports** to identify the labeled complaint. Grouping depends on the similarity, distance and time gates.
6. The [main branch checks](https://github.com/24Sjoshika/OceanSentinel/actions/workflows/severity-ci.yml?query=branch%3Amain) cover the portal build, severity experiment, Docker smoke test and Newman run. The `severity-experiments` artifact contains the saved results.

## Local tracking without Docker

Install `ml/requirements-tracking.txt` first. On Windows, double-click `scripts/start-mlflow.cmd` from the repository and leave its window open. Start it again after closing the window or restarting your computer. It reopens the saved runs under `artifacts/mlflow-local`.

On other systems, create and enter `artifacts/mlflow-local` before starting the tracking server in its own terminal. Keep using that directory to reopen the same SQLite database and artifacts.

```sh
mlflow server --host 127.0.0.1 --port 5000 --workers 1 --backend-store-uri sqlite:///mlflow-local.db --artifacts-destination ./mlruns
```

Use the command in step 2 from a second terminal to log a run. MLflow is local to the machine running it; a visitor on a different computer must start their own tracking server.

The hosted About page includes a read-only copy of the experiment results and the saved JSON summary.

## Public reference data

[NOAA IncidentNews](https://incidentnews.noaa.gov/raw/index) publishes a CSV of selected oil spills and other response incidents. It can be used to explore how real incident locations, timestamps and descriptions are represented. It lacks the application's five-minute citizen-report growth feature and four-band severity labels. The current benchmark uses the separately documented synthetic dataset.

## Scope

MLflow tracks experiments. The portal loads the versioned model weights from the repository. Social-media intake uses a manual summary from the report form. The synthetic benchmark evaluates reproduction of synthetic labels.

## Sample complaint for the demonstration

Report source — Social media complaint. Language — English. Coordinates — 13.0500, 80.2830.

> Simulated social-media complaint for class demonstration. An oily sheen and dark patches were visible near the coastal shoreline this morning.

Use a configured demo database when submitting this example. The text describes a simulated observation.
