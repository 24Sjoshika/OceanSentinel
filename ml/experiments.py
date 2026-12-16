"""Run and track reproducible OceanSentinel severity experiments."""
import argparse
import csv
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import subprocess
from time import perf_counter
from uuid import uuid4

import numpy as np
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split

from severity_features import BANDS, model_artifact, severity_features

ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "ml/severity.csv"
DEPLOYED_MODEL = ROOT / "src/lib/models/severity.json"
SEED = 2026


def load_dataset(path):
    splits = {"train": ([], []), "test": ([], [])}
    with path.open(newline="", encoding="utf-8") as source:
        for row in csv.DictReader(source):
            features, targets = splits[row["split"]]
            features.append(severity_features(
                row["hazard_type"], int(row["report_count"]), int(row["five_minute_growth"]),
            ))
            targets.append(BANDS.index(row["severity"]))
    return splits


def evaluate(expected, predicted):
    return {
        "balanced_accuracy": balanced_accuracy_score(expected, predicted),
        "confusion_matrix": confusion_matrix(
            expected, predicted, labels=list(range(len(BANDS))),
        ).tolist(),
    }


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def fit(x, y, c):
    return LogisticRegression(C=c, class_weight="balanced", max_iter=1000).fit(x, y)


def run_experiments(output, dataset=DATASET):
    started = datetime.now(timezone.utc)
    run = output / f"{started:%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}"
    run.mkdir(parents=True, exist_ok=False)
    splits = load_dataset(dataset)
    train_x, train_y = splits["train"]
    test_x, test_y = splits["test"]
    x, validation_x, y, validation_y = train_test_split(
        train_x, train_y, test_size=0.25, stratify=train_y, random_state=SEED,
    )
    git = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=False,
    )
    candidates = []
    for c in (0.1, 1.0, 10.0):
        start = perf_counter()
        model = fit(x, y, c)
        metrics = evaluate(validation_y, model.predict(validation_x))
        artifact = f"candidate-c{c:g}.json"
        write_json(run / artifact, model_artifact(model))
        candidates.append({
            "parameters": model.get_params(),
            "validation": metrics,
            "artifact": artifact,
            "artifact_sha256": sha256((run / artifact).read_bytes()).hexdigest(),
            "duration_ms": round((perf_counter() - start) * 1000, 2),
        })

    selected = max(candidates, key=lambda candidate: candidate["validation"]["balanced_accuracy"])
    best_c = selected["parameters"]["C"]
    model = fit(train_x, train_y, best_c)
    write_json(run / "selected-model.json", model_artifact(model))
    deployed = json.loads(DEPLOYED_MODEL.read_text(encoding="utf-8"))
    deployed_scores = np.asarray(test_x) @ np.asarray(deployed["weights"]).T + deployed["bias"]

    summary = {
        "run_id": run.name,
        "started_at": started.isoformat(),
        "git_commit": git.stdout.strip() or None,
        "dataset_sha256": sha256(dataset.read_bytes()).hexdigest(),
        "python": platform.python_version(),
        "numpy": np.__version__,
        "scikit_learn": sklearn.__version__,
        "validation_seed": SEED,
        "rows": {"fit": len(x), "validation": len(validation_x), "test": len(test_x)},
        "class_order": BANDS,
        "candidates": candidates,
        "selected": {
            "C": best_c,
            "artifact": "selected-model.json",
            "artifact_sha256": sha256((run / "selected-model.json").read_bytes()).hexdigest(),
            "test": evaluate(test_y, model.predict(test_x)),
        },
        "deployed_baseline": {
            "artifact": "src/lib/models/severity.json",
            "artifact_sha256": sha256(DEPLOYED_MODEL.read_bytes()).hexdigest(),
            "test": evaluate(test_y, deployed_scores.argmax(axis=1)),
        },
    }
    write_json(run / "summary.json", summary)
    return run, summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts/severity")
    parser.add_argument("--tracking-uri", default=os.environ.get("MLFLOW_TRACKING_URI"))
    args = parser.parse_args()
    run, summary = run_experiments(args.output)
    if args.tracking_uri:
        from tracking import track_experiment
        track_experiment(args.tracking_uri, run, summary)
    for candidate in summary["candidates"]:
        print(f'C={candidate["parameters"]["C"]:g} validation balanced accuracy: '
              f'{candidate["validation"]["balanced_accuracy"]:.4f}')
    print(f'Selected C={summary["selected"]["C"]:g}; held-out balanced accuracy: '
          f'{summary["selected"]["test"]["balanced_accuracy"]:.4f}')
    print(f'Run artifacts: {run}')
