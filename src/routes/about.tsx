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

const PHASES = [
  {
    phase: "Phase 1 — done",
    items: [
      "Multilingual citizen report form (description, language, coordinates, photo)",
      "Spatial storage of every report with a geographic point",
      "Reports dashboard with language, status and date filters",
      "Interactive GIS map with clickable report markers",
    ],
  },
  {
    phase: "Phase 2 — done",
    items: [
      "Language-independent meaning comparison between complaints (multilingual embeddings)",
      "Grouping related reports into incidents by meaning, time and location",
      "Explainable confidence score with an evidence checklist",
      "Incident status evolution and five-minute report-growth tracking",
      "Incident markers on the GIS map with severity and confidence",
    ],
  },
  {
    phase: "Phase 3 — photo classification",
    items: [
      "Automatic classification of uploaded photos",
      "Planned: use photo evidence in severity and confidence scoring",
    ],
  },
  {
    phase: "Phase 4",
    items: [
      "Social-media signal analysis",
      "Multisource corroboration of incidents",
    ],
  },
];

const MLOPS_BRANCH =
  "https://github.com/24Sjoshika/OceanSentinel/tree/codex/mlops-submission";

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
      "Each run saves a JSON summary with parameters, confusion matrices, the dataset checksum and the exported candidate weights.",
  },
  {
    title: "Run automated checks",
    detail:
      "On the MLOps submission branch, GitHub Actions tests the scorer, type-checks and builds the portal, runs the severity experiment and uploads its results.",
  },
  {
    title: "Serve predictions",
    detail:
      "The portal loads versioned JSON weights. Incident analysis scores severity from report data, and the photo classifier runs in the browser.",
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

      <div className="panel mt-5 p-5">
        <h3 className="font-display text-lg font-semibold">
          Severity model comparison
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
          <a
            className="text-primary underline underline-offset-4"
            href={`${MLOPS_BRANCH}/ml`}
          >
            Dataset and experiment code
          </a>
          <a
            className="text-primary underline underline-offset-4"
            href="https://github.com/24Sjoshika/OceanSentinel/actions/workflows/severity-ci.yml?query=branch%3Acodex%2Fmlops-submission"
          >
            GitHub Actions runs
          </a>
        </div>
      </div>
    </section>
  );
}

function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">About OceanSentinel</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        OceanSentinel is a college mini-project prototype for multisource
        ocean-hazard detection and monitoring. The long-term design combines
        citizen reports, social-media posts and photographs, runs them through
        analysis, fuses related observations into single incidents, and presents
        severity and confidence on a geographic monitoring view.
      </p>

      <a
        className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4"
        href="#mlops-pipeline"
      >
        Explore the MLOps pipeline
      </a>
      <MLOpsPipeline />

      <pre className="panel mt-6 overflow-x-auto p-5 text-xs leading-relaxed text-muted-foreground">
        {`Citizen Reports + Social Media + Images
            |
            v
        AI Analysis
            |
            v
      Incident Fusion
            |
            v
   Severity + Confidence
            |
            v
     GIS Monitoring`}
      </pre>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {PHASES.map((group) => (
          <section key={group.phase} className="panel p-5">
            <h2 className="font-display text-base font-semibold">
              {group.phase}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {group.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
