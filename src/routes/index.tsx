import { createFileRoute, Link } from "@tanstack/react-router";
import { Waves, MapPinned, ScanEye, Radar, Languages, ImageUp } from "lucide-react";
import heroImage from "@/assets/ocean-hazard-hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OceanSentinel — Report. Analyze. Monitor. Ocean Hazards" },
      {
        name: "description",
        content:
          "OceanSentinel is an AI-ready platform that collects multilingual citizen ocean-hazard reports and monitors coastal incidents on a live GIS map.",
      },
      { property: "og:title", content: "OceanSentinel — Report. Analyze. Monitor." },
      {
        property: "og:description",
        content:
          "Collect multilingual citizen ocean-hazard reports and monitor coastal incidents on a live GIS map.",
      },
    ],
  }),
  component: Home,
});

const PIPELINE = [
  {
    icon: Languages,
    title: "Report",
    body: "Citizens submit hazard descriptions in their own language, with coordinates and an optional photo.",
  },
  {
    icon: ScanEye,
    title: "Analyze",
    body: "Reports are validated and stored in a spatial database, ready for AI severity and image analysis.",
  },
  {
    icon: Radar,
    title: "Monitor",
    body: "Operators watch incoming reports on a dashboard and an interactive GIS map of the coastline.",
  },
];

function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="grid gap-10 py-14 md:grid-cols-2 md:items-center md:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1 text-xs tracking-wide text-muted-foreground uppercase">
            <Waves className="size-3.5" /> Phase 2 — Incident intelligence live
          </span>
          <h1 className="mt-5 text-4xl leading-tight font-bold md:text-5xl">
            <span className="tide-text">Report. Analyze. Monitor.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted-foreground">
            OceanSentinel collects ocean-hazard reports from citizens along the coast — high waves,
            flooding, oil spills, unusual tides, debris — and brings them together on one monitoring
            console so authorities can see where trouble is building.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/report"
              className="tide-bg inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
            >
              <ImageUp className="size-4" /> Submit a hazard report
            </Link>
            <Link
              to="/map"
              className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-secondary"
            >
              <MapPinned className="size-4" /> View incident map
            </Link>
          </div>
        </div>

        <div className="panel overflow-hidden p-2">
          <img
            src={heroImage}
            alt="Coastal monitoring view of ocean waves breaking near a shoreline"
            className="h-64 w-full rounded-lg object-cover md:h-80"
          />
        </div>
      </section>

      <section className="grid gap-4 pb-6 md:grid-cols-3">
        {PIPELINE.map((step) => (
          <div key={step.title} className="panel p-5">
            <step.icon className="size-5 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">{step.title}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
          </div>
        ))}
      </section>

      <section className="panel my-10 p-6">
        <h2 className="text-lg font-semibold">What this platform is for</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Ocean hazards are often seen first by the people living beside them. OceanSentinel turns
          those observations into structured, location-tagged records that can be checked, compared
          and tracked over time. Reports that describe the same event — even written in different
          languages — are now grouped into incidents with severity, an explainable confidence score
          and five-minute growth tracking. Photo analysis and social-media signals arrive in later
          phases.

        </p>
      </section>
    </div>
  );
}
