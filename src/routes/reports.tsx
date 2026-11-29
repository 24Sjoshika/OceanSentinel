import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Loader2, Inbox } from "lucide-react";
import {
  LANGUAGES,
  STATUSES,
  formatCoords,
  languageLabel,
  reportsQuery,
  type Report,
} from "@/lib/reports";
import { ReportImage } from "@/components/ReportImage";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports Dashboard | OceanSentinel" },
      {
        name: "description",
        content:
          "Browse every submitted ocean-hazard report with language, status, date and location filters.",
      },
      { property: "og:title", content: "Reports Dashboard | OceanSentinel" },
      {
        property: "og:description",
        content: "Every submitted ocean-hazard report, filterable by language, status and date.",
      },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { data, isLoading, isError, error } = useQuery(reportsQuery);
  const [language, setLanguage] = useState("all");
  const [status, setStatus] = useState("all");
  const [date, setDate] = useState("");

  const filtered = useMemo(() => {
    return (data ?? []).filter((r) => {
      if (language !== "all" && r.language !== language) return false;
      if (status !== "all" && r.status !== status) return false;
      if (date && !r.reported_at.startsWith(date)) return false;
      return true;
    });
  }, [data, language, status, date]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {data ? `${filtered.length} of ${data.length} reports shown` : "Loading reports…"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Filter by language"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="all">All languages</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Filter by date"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading && (
        <div className="panel mt-8 flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading reports…
        </div>
      )}

      {isError && (
        <div className="panel mt-8 p-6 text-sm text-destructive">
          Could not load reports: {(error as Error).message}
        </div>
      )}

      {data && filtered.length === 0 && (
        <div className="panel mt-8 flex items-center gap-3 p-6 text-sm text-muted-foreground">
          <Inbox className="size-5" /> No reports match these filters yet.
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {filtered.map((report) => (
          <ReportCard key={report.id} report={report} />
        ))}
      </div>
    </div>
  );
}

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="panel flex gap-4 p-4">
      {report.image_path ? (
        <ReportImage
          path={report.image_path}
          showPrediction
          alt={`Photo attached to report ${report.id}`}
          className="size-24 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-muted text-[11px] text-muted-foreground">
          No photo
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold">Report #{report.id}</h2>
          <StatusBadge status={report.status} />
        </div>
        <p className="mt-1.5 text-sm break-words text-foreground/90">{report.description}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <div>
            <dt className="inline">Language: </dt>
            <dd className="inline">{languageLabel(report.language)}</dd>
          </div>
          <div>
            <dt className="inline">Location: </dt>
            <dd className="inline">{formatCoords(report.latitude, report.longitude)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline">Reported: </dt>
            <dd className="inline">{new Date(report.reported_at).toLocaleString()}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline">Incident: </dt>
            <dd className="inline">
              {report.incident_id ? (
                <Link
                  to="/incidents/$id"
                  params={{ id: String(report.incident_id) }}
                  className="text-primary hover:underline"
                >
                  INC-{report.incident_id}
                </Link>
              ) : (
                "not grouped yet"
              )}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "verified"
      ? "bg-warning/15 text-warning"
      : status === "resolved"
        ? "bg-success/15 text-success"
        : "bg-secondary text-secondary-foreground";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${tone}`}>
      {status}
    </span>
  );
}
