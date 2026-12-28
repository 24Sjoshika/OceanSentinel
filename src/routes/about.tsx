import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { HAZARD_TYPES, hazardLabel } from "@/lib/fusion-config";
import { severityFor } from "@/lib/services/incidentMetrics";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About the Platform | OceanSentinel" },
      {
        name: "description",
        content:
          "Explore OceanSentinel’s citizen reporting, incident analysis, and MLOps pipeline.",
      },
      { property: "og:title", content: "About the Platform | OceanSentinel" },
      {
        property: "og:description",
        content:
          "Explore OceanSentinel’s incident analysis and MLOps pipeline.",
      },
    ],
  }),
  component: AboutPage,
});

const REPOSITORY = "https://github.com/24Sjoshika/OceanSentinel";

const PIPELINE = [
  {
    title: "Prepare the data",
    detail:
      "The severity dataset contains 1,600 synthetic incidents. The experiment uses 900 for fitting, 300 for validation and 400 for final testing.",
  },
  {
    title: "Train and compare",
    detail:
      "Class-weighted logistic regression compares three regularization settings using balanced accuracy. The image model is a separate PyTorch CNN for hazard photo categories.",
  },
  {
    title: "Track experiments",
    detail:
      "MLflow records severity runs, hyperparameters, balanced accuracy and artifacts. Each run also saves a JSON summary and candidate weights.",
  },
  {
    title: "Run automated checks",
    detail:
      "GitHub Actions tests the scorer and runs the severity experiment. The Postman collection checks successful predictions and invalid inputs.",
  },
  {
    title: "Serve predictions",
    detail:
      "Docker Compose can run the portal and a local MLflow server. Incident analysis and the Postman API use the same versioned severity weights. Photo classification runs in the browser.",
  },
] as const;

const BENCHMARKS = [
  ["Logistic regression (C = 0.1)", "70.4%", "—"],
  ["Logistic regression (C = 1)", "81.2%", "—"],
  ["Selected candidate (C = 10)", "82.0%", "85.2%"],
  ["Model used by the portal", "—", "84.4%"],
] as const;

function MLOpsPipeline() {
  const [hazardType, setHazardType] = useState<string>("oil_spill");
  const [reportCount, setReportCount] = useState(3);
  const [growthDelta, setGrowthDelta] = useState(1);
  const severity = severityFor(hazardType, reportCount, growthDelta);

  return (
    <section
      className="mt-10"
      id="mlops-pipeline"
      aria-labelledby="mlops-heading"
    >
      <h2 id="mlops-heading" className="font-display text-2xl font-semibold">
        MLOps Pipeline
      </h2>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <a
          className="text-primary underline underline-offset-4"
          href="#mlflow-results"
        >
          View saved MLflow results
        </a>
        <a
          className="text-primary underline underline-offset-4"
          href="http://127.0.0.1:5000"
          target="_blank"
          rel="noreferrer"
        >
          Open local MLflow
        </a>
        <a
          className="text-primary underline underline-offset-4"
          href={`${REPOSITORY}/blob/main/MLOPS-DEMO.md#local-tracking-without-docker`}
        >
          Local setup
        </a>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Saved results are available online. The interactive MLflow dashboard needs the
        tracking server running on your computer.
      </p>
      <ol className="mt-4 grid list-decimal gap-3 pl-5 sm:grid-cols-2 sm:gap-x-8">
        {PIPELINE.map(({ title, detail }) => (
          <li
            key={title}
            className="panel p-4 marker:font-semibold marker:text-primary"
          >
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
          </li>
        ))}
      </ol>

      <div className="panel mt-5 p-5">
        <h3 className="font-display text-lg font-semibold">
          Try the incident severity model
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Change the sample inputs to run the same scorer used by incident
          analysis. Sample inputs stay in this preview.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="grid gap-2 text-sm font-medium">
            Hazard category
            <select
              className="rounded-md border border-border bg-background p-2"
              value={hazardType}
              onChange={(event) => setHazardType(event.target.value)}
            >
              {HAZARD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {hazardLabel(type)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Report count: {reportCount}
            <input
              className="w-full accent-primary"
              type="range"
              min={1}
              max={12}
              value={reportCount}
              onChange={(event) => setReportCount(event.target.valueAsNumber)}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Five-minute growth: {growthDelta}
            <input
              className="w-full accent-primary"
              type="range"
              min={-6}
              max={6}
              value={growthDelta}
              onChange={(event) => setGrowthDelta(event.target.valueAsNumber)}
            />
          </label>
        </div>
        <output className="mt-4 block rounded-md border border-border p-3 text-sm">
          Severity band <strong className="capitalize">{severity.band}</strong>
          <span className="ml-3 text-muted-foreground">
            Score {severity.score.toFixed(2)} / 1
          </span>
        </output>
      </div>

      <div id="mlflow-results" className="panel mt-5 scroll-mt-20 p-5">
        <h3 className="font-display text-lg font-semibold">
          Saved MLflow results
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Balanced accuracy on synthetic incidents. These results measure how
          well the models reproduce the synthetic labels. The selected candidate
          is saved for review.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="py-2 pr-3">
                  Model
                </th>
                <th scope="col" className="p-2">
                  Validation
                </th>
                <th scope="col" className="p-2">
                  Held-out test
                </th>
              </tr>
            </thead>
            <tbody>
              {BENCHMARKS.map(([model, validation, test]) => (
                <tr
                  key={model}
                  className="border-b border-border last:border-0"
                >
                  <th scope="row" className="py-2 pr-3 font-medium">
                    {model}
                  </th>
                  <td className="p-2 tabular-nums">{validation}</td>
                  <td className="p-2 tabular-nums">{test}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a className="text-primary underline underline-offset-4" href="/mlflow-severity-run.json" download>
            Download run summary
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href={`${REPOSITORY}/tree/main/ml`}
          >
            Dataset and experiment code
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href={`${REPOSITORY}/actions/workflows/severity-ci.yml?query=branch%3Amain`}
          >
            GitHub Actions runs
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href={`${REPOSITORY}/blob/main/postman/OceanSentinel.postman_collection.json`}
          >
            Postman collection
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href={`${REPOSITORY}/blob/main/MLOPS-DEMO.md`}
          >
            Demo report
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href="https://incidentnews.noaa.gov/raw/index"
          >
            Public oil-spill data
          </a>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          NOAA IncidentNews is an external reference dataset. The benchmark above
          uses the repository’s synthetic severity labels.
        </p>
      </div>
    </section>
  );
}

function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">About OceanSentinel</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        OceanSentinel groups coastal hazard reports by meaning, location and
        time. Submit a direct observation or summarize a public social-media
        complaint in the report form. Both sources enter incident analysis. The
        incident page shows severity, corroboration evidence and the
        contributing reports.
      </p>

      <a
        className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4"
        href="#mlops-pipeline"
      >
        Explore the MLOps pipeline
      </a>
      <MLOpsPipeline />
    </div>
  );
}
