import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Radar, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { incidentsQuery, percent, type Incident } from "@/lib/incidents";
import { analyzeReports } from "@/lib/incidents.functions";
import { hazardLabel } from "@/lib/fusion-config";
import { formatCoords, reportsQuery } from "@/lib/reports";
import { IncidentBadges } from "@/components/IncidentBadges";

export const Route = createFileRoute("/incidents/")({
  head: () => ({
    meta: [
      { title: "Incidents | OceanSentinel" },
      {
        name: "description",
        content:
          "Citizen ocean-hazard reports grouped into potential incidents by meaning, time and location, with severity and explainable confidence.",
      },
      { property: "og:title", content: "Incidents | OceanSentinel" },
      {
        property: "og:description",
        content:
          "Reports grouped into potential ocean-hazard incidents with severity and explainable confidence.",
      },
    ],
  }),
  component: IncidentsPage,
});

function IncidentsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error } = useQuery(incidentsQuery);
  const reports = useQuery(reportsQuery);
  const runAnalysis = useServerFn(analyzeReports);

  const analysis = useMutation({
    mutationFn: () => runAnalysis(),
    onSuccess: (result) => {
      toast.success(
        `Analysis complete — ${result.reportsAnalysed} reports, ${result.embeddingsCreated} new embeddings, ${result.incidents} incidents.`,
      );
      if (result.socialFeedAvailable === false) {
        toast.info("Bluesky evidence was unavailable. Citizen-report analysis completed.");
      } else if (result.socialFeedAvailable) {
        toast.info(`Bluesky: ${result.socialPostsAnalysed} posts analysed, ${result.socialPostsMatched} evidence matches.`);
      }
      void queryClient.invalidateQueries({ queryKey: ["incidents"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const ungrouped = (reports.data ?? []).filter((r) => r.incident_id === null).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Incidents</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Citizen reports are grouped by meaning, time and location. Matching Bluesky posts
            appear under the incident as unverified supporting evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => analysis.mutate()}
          disabled={analysis.isPending}
          className="tide-bg inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {analysis.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          {analysis.isPending ? "Analysing reports…" : "Run analysis"}
        </button>
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Incidents" value={data ? String(data.length) : "—"} />
        <Stat
          label="Citizen reports grouped"
          value={
            data && reports.data
              ? `${reports.data.length - ungrouped} of ${reports.data.length}`
              : "—"
          }
        />
        <Stat
          label="Multi-report incidents"
          value={data ? String(data.filter((i) => i.report_count > 1).length) : "—"}
        />
      </dl>

      {isLoading && (
        <div className="panel mt-8 flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading incidents…
        </div>
      )}

      {isError && (
        <div className="panel mt-8 p-6 text-sm text-destructive">
          Could not load incidents: {(error as Error).message}
        </div>
      )}

      {data && data.length === 0 && (
        <div className="panel mt-8 flex items-center gap-3 p-6 text-sm text-muted-foreground">
          <Radar className="size-5" /> No incidents yet. Use “Run analysis” to group the stored
          reports.
        </div>
      )}

      {data && data.length > 0 && (
        <div className="panel mt-8 overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-border text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3">Incident</th>
                <th className="px-4 py-3">Hazard type</th>
                <th className="px-4 py-3">Total sources</th>
                <th className="px-4 py-3">First reported</th>
                <th className="px-4 py-3">Latest</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Confidence</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Location</th>
              </tr>
            </thead>
            <tbody>
              {data.map((incident: Incident) => (
                <tr key={incident.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to="/incidents/$id"
                      params={{ id: String(incident.id) }}
                      className="text-primary hover:underline"
                    >
                      INC-{incident.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{hazardLabel(incident.hazard_type)}</td>
                  <td className="px-4 py-3">
                    <Sources incident={incident} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(incident.first_reported_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(incident.last_reported_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <IncidentBadges severity={incident.severity} />
                  </td>
                  <td className="px-4 py-3">{percent(incident.confidence)}</td>
                  <td className="px-4 py-3">
                    <IncidentBadges status={incident.status} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatCoords(incident.latitude, incident.longitude)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Sources({ incident }: { incident: Incident }) {
  const socialCount = incident.evidence?.social_media_posts?.length ?? 0;
  const total = incident.report_count + socialCount;
  return (
    <>
      <span className="block font-semibold tabular-nums">{total}</span>
      {socialCount > 0 && (
        <span className="mt-0.5 block whitespace-nowrap text-xs text-muted-foreground">
          {incident.report_count} citizen ·{" "}
          <Link
            to="/incidents/$id"
            params={{ id: String(incident.id) }}
            hash="social-media-evidence"
            className="text-primary hover:underline"
          >
            {socialCount} Bluesky
          </Link>
        </span>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-4">
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-semibold">{value}</dd>
    </div>
  );
}
