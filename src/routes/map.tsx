import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import { reportsQuery } from "@/lib/reports";

// Leaflet touches window at import time, so the map module loads only in the browser.
const HazardMap = lazy(() => import("@/components/HazardMap"));

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Incident Map | OceanSentinel" },
      {
        name: "description",
        content:
          "Interactive GIS map of reported ocean hazards. Click a marker for report details, time, language and status.",
      },
      { property: "og:title", content: "Incident Map | OceanSentinel" },
      {
        property: "og:description",
        content: "Interactive GIS map of reported ocean hazards along the coast.",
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
  const { data, isError, error } = useQuery(reportsQuery);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">Incident map</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {data ? `${data.length} reported locations` : "Loading reported locations…"} — click a
        marker for the report details.
      </p>

      {isError && (
        <div className="panel mt-6 p-6 text-sm text-destructive">
          Could not load report locations: {(error as Error).message}
        </div>
      )}

      <div className="mt-6">
        <ClientOnly fallback={<MapSkeleton />}>
          <Suspense fallback={<MapSkeleton />}>
            <HazardMap reports={data ?? []} />
          </Suspense>
        </ClientOnly>
      </div>
    </div>
  );
}
