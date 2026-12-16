"""Publish severity experiment results to MLflow."""
import mlflow


def track_experiment(uri, run_dir, summary):
    mlflow.set_tracking_uri(uri)
    mlflow.set_experiment("OceanSentinel Severity")
    with mlflow.start_run(run_name=summary["run_id"]):
        mlflow.set_tags({
            "dataset_sha256": summary["dataset_sha256"],
            "git_commit": summary["git_commit"] or "unavailable",
        })
        mlflow.log_params({**summary["rows"], "validation_seed": summary["validation_seed"]})
        mlflow.log_artifact(str(run_dir / "summary.json"))
        for candidate in summary["candidates"]:
            c = candidate["parameters"]["C"]
            with mlflow.start_run(run_name=f"Logistic regression C={c:g}", nested=True):
                mlflow.log_params({"C": c, "class_weight": candidate["parameters"]["class_weight"]})
                mlflow.log_metrics({
                    "validation_balanced_accuracy": candidate["validation"]["balanced_accuracy"],
                    "duration_ms": candidate["duration_ms"],
                })
                mlflow.log_artifact(str(run_dir / candidate["artifact"]))
                mlflow.log_dict(candidate["validation"], "validation.json")
        selected = summary["selected"]
        with mlflow.start_run(run_name="Selected candidate", nested=True):
            mlflow.log_param("C", selected["C"])
            mlflow.log_metric("test_balanced_accuracy", selected["test"]["balanced_accuracy"])
            mlflow.log_artifact(str(run_dir / selected["artifact"]))
            mlflow.log_dict(selected["test"], "test.json")
        with mlflow.start_run(run_name="Portal model", nested=True):
            baseline = summary["deployed_baseline"]
            mlflow.set_tag("artifact_sha256", baseline["artifact_sha256"])
            mlflow.log_metric("test_balanced_accuracy", baseline["test"]["balanced_accuracy"])
            mlflow.log_dict(baseline["test"], "test.json")
