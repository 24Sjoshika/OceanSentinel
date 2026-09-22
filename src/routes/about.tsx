import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About the Platform | OceanSentinel" },
      {
        name: "description",
        content:
          "How OceanSentinel works: citizen reports today, AI analysis, incident fusion and confidence scoring in later phases.",
      },
      { property: "og:title", content: "About the Platform | OceanSentinel" },
      {
        property: "og:description",
        content: "The OceanSentinel roadmap from citizen reporting to fused, scored incidents.",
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
    phase: "Phase 3 — next",
    items: [
      "Automatic classification of uploaded photos",
      "Photo evidence folded into severity and confidence",
    ],
  },
  {
    phase: "Phase 4",
    items: ["Social-media signal analysis", "Multisource corroboration of incidents"],
  },

];

function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold">About OceanSentinel</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        OceanSentinel is a college mini-project prototype for multisource ocean-hazard detection and
        monitoring. The long-term design combines citizen reports, social-media posts and
        photographs, runs them through analysis, fuses related observations into single incidents,
        and presents severity and confidence on a geographic monitoring view.
      </p>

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
            <h2 className="font-display text-base font-semibold">{group.phase}</h2>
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
