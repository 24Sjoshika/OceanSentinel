# OceanSentinel MLOps demonstration

## What the system does

OceanSentinel accepts direct observations and manually submitted summaries of public social-media complaints. Both enter the same incident analysis. The source label stays visible in the stored description and is removed before embedding so the text comparison uses the complaint itself. Reports are grouped using meaning, location and time. Enter the location of the hazard and omit personal details. The form uses submission time for its report timestamp.

The severity model is class-weighted logistic regression. It uses hazard category, bounded report count and the change between adjacent five-minute windows. On the synthetic holdout the portal model achieved 84.4% balanced accuracy. The selected experimental candidate reached 85.2%. The photo classifier is a separate PyTorch CNN that suggests a photo category.

## Run the demonstration

1. Open Docker Desktop. In the repository root run `docker compose up -d --build`. Open the portal at [localhost:8080/about](http://localhost:8080/about) and MLflow at [localhost:5000](http://localhost:5000). Stop a local dev server on port 8080 first. For report submission and incident analysis, configure the existing Supabase and embedding settings in a local `.env` file. The About page and severity API work with the bundled weights.
2. With Python 3.11, run `python -m pip install -r ml/requirements-tracking.txt` and then `python ml/experiments.py --tracking-uri http://localhost:5000`. Open **OceanSentinel Severity** in MLflow. Expand the parent run to show the three regularization candidates, the chosen candidate and the portal model. Download the confusion matrix or exported weights from the run artifacts.
3. Import [the Postman collection](postman/OceanSentinel.postman_collection.json) and run it in order. It sends sample inputs to `POST /api/severity`, checks that a growing example scores higher, and verifies that an invalid report count returns HTTP 400. The endpoint scores sample inputs without creating or modifying a report.
4. Open **About → MLOps Pipeline**. Increase report count and five-minute growth while keeping the category fixed. Compare the result to the **Severity model comparison** table.
5. In a configured demo project, open **Report Hazard → Report source → Social media complaint**. Use a clearly identified simulated complaint, with coordinates close to a related observation. Run incident analysis and open **Associated reports** to identify the labeled complaint. Grouping depends on the similarity, distance and time gates.
6. Open GitHub Actions and show the portal build, severity experiment, Docker smoke test and Newman run of the Postman collection. Show the saved experiment artifact. Then show the soft copy report and hand over the printed copy.

## What to say

“We use Docker Compose to run the portal and MLflow locally. Python trains and compares severity models, and MLflow records the parameters and results. The portal and the Postman endpoint use the same published severity weights. GitHub Actions repeats the tests and saves the results. Social-media complaints can be manually entered and analyzed alongside direct observations.”

## Scope

MLflow tracks experiments. The portal loads the versioned model weights from the repository. Social-media intake uses a manual summary from the report form. The synthetic benchmark evaluates reproduction of synthetic labels.

## Sample complaint for the demonstration

Report source — Social media complaint. Language — English. Coordinates — 13.0500, 80.2830.

> Simulated social-media complaint for class demonstration. An oily sheen and dark patches were visible near the coastal shoreline this morning.

Use a configured demo database when submitting this example. The text describes a simulated observation.
