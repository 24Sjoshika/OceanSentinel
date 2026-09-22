import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy, useState } from "react";
import { Loader2 } from "lucide-react";
import { reportsQuery } from "@/lib/reports";
import { incidentsQuery } from "@/lib/incidents";

// Leaflet touches window at import time, so the map module loads only in the browser.
const HazardMap = lazy(() => import("@/components/HazardMap"));

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Incident Map | OceanSentinel" },
      {
        name: "description",
        content:
          "Interactive GIS map of ocean-hazard incidents and individual citizen reports, with hazard type, report counts, severity and confidence.",
      },
      { property: "og:title", content: "Incident Map | OceanSentinel" },
      {
        property: "og:description",
        content: "Interactive GIS map of ocean-hazard incidents and citizen reports.",
      },
    ],
  }),
  component: MapPage,
});

function MapSkeleton() {
  return (
    <div className="flex h-[70vh] min-h-[420px] items-center justify-center rounded-xl border border-border bg-surface text-sm text-muted-foreground">
      <Loader2 className="mr-2 size-4 animate-spin" /> Loading map…
    </div>
  );
}

function MapPage() {
  const [layer, setLayer] = useState<"incidents" | "reports">("incidents");
  const reports = useQuery(reportsQuery);
  const incidents = useQuery(incidentsQuery);
  const error = (reports.error ?? incidents.error) as Error | null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Incident map</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {layer === "incidents"
              ? `${incidents.data?.length ?? 0} incident(s) — marker size grows with the number of citizen reports.`
              : `${reports.data?.length ?? 0} individual report location(s).`}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-border p-1">
          {(["incidents", "reports"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setLayer(value)}
              className={`rounded-md px-3 py-1.5 text-sm capitalize ${
                layer === value ? "tide-bg" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      {(reports.isError || incidents.isError) && (
        <div className="panel mt-6 p-6 text-sm text-destructive">
          Could not load map data: {error?.message}
        </div>
      )}

      <div className="mt-6">
        <ClientOnly fallback={<MapSkeleton />}>
          <Suspense fallback={<MapSkeleton />}>
            <HazardMap
              reports={reports.data ?? []}
              incidents={incidents.data ?? []}
              layer={layer}
            />
          </Suspense>
        </ClientOnly>
      </div>
    </div>
  );
}
