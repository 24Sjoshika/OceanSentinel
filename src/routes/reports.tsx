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
import { incidentsQuery, type SocialMediaEvidence } from "@/lib/incidents";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports Dashboard | OceanSentinel" },
      {
        name: "description",
        content: "Browse submitted ocean-hazard reports and matched Bluesky posts.",
      },
      { property: "og:title", content: "Reports Dashboard | OceanSentinel" },
      {
        property: "og:description",
        content:
          "Ocean-hazard reports and matched Bluesky posts, filterable by language, status and date.",
      },
    ],
  }),
  component: ReportsPage,
});

type ReportEntry = {
  date: string;
  languages: string[];
  status: string;
} & (
  | { source: "citizen"; report: Report }
  | { source: "bluesky"; post: SocialMediaEvidence; incidentIds: number[] }
);

function ReportsPage() {
  const reports = useQuery(reportsQuery);
  const incidents = useQuery(incidentsQuery);
  const [language, setLanguage] = useState("all");
  const [status, setStatus] = useState("all");
  const [date, setDate] = useState("");

  const entries = useMemo(() => {
    const citizenEntries: ReportEntry[] = (reports.data ?? []).map((report) => ({
      source: "citizen",
      report,
      date: report.reported_at,
      languages: [report.language],
      status: report.status,
    }));
    const blueskyEntries = new Map<string, Extract<ReportEntry, { source: "bluesky" }>>();
    for (const incident of incidents.data ?? []) {
      for (const post of incident.evidence?.social_media_posts ?? []) {
        const entry = blueskyEntries.get(post.uri);
        if (entry) {
          if (!entry.incidentIds.includes(incident.id)) entry.incidentIds.push(incident.id);
        } else {
          blueskyEntries.set(post.uri, {
            source: "bluesky",
            post,
            incidentIds: [incident.id],
            date: post.created_at,
            languages: post.languages ?? [],
            status: "unverified",
          });
        }
      }
    }
    return [...citizenEntries, ...blueskyEntries.values()].sort(
      (a, b) => Date.parse(b.date) - Date.parse(a.date),
    );
  }, [reports.data, incidents.data]);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (
        language !== "all" &&
        !entry.languages.some((code) => code.toLowerCase().split("-")[0] === language)
      )
        return false;
      if (status !== "all" && entry.status !== status) return false;
      if (date && !entry.date.startsWith(date)) return false;
      return true;
    });
  }, [entries, language, status, date]);
  const citizenCount = filtered.filter((entry) => entry.source === "citizen").length;
  const blueskyCount = filtered.length - citizenCount;
  const isLoading = reports.isLoading || incidents.isLoading;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isLoading
              ? "Loading reports and Bluesky posts…"
              : `${filtered.length} of ${entries.length} entries shown · ${citizenCount} citizen reports · ${blueskyCount} Bluesky posts`}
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
            <option value="unverified">Unverified Bluesky posts</option>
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

      {reports.isError && (
        <div className="panel mt-8 p-6 text-sm text-destructive">
          Could not load citizen reports: {reports.error.message}
        </div>
      )}

      {incidents.isError && (
        <div className="panel mt-8 p-6 text-sm text-destructive">
          Could not load matched Bluesky posts: {incidents.error.message}
        </div>
      )}

      {!isLoading && !reports.isError && !incidents.isError && filtered.length === 0 && (
        <div className="panel mt-8 flex items-center gap-3 p-6 text-sm text-muted-foreground">
          <Inbox className="size-5" /> No reports match these filters yet.
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {filtered.map((entry) =>
          entry.source === "citizen" ? (
            <ReportCard key={`report-${entry.report.id}`} report={entry.report} />
          ) : (
            <BlueskyCard key={entry.post.uri} post={entry.post} incidentIds={entry.incidentIds} />
          ),
        )}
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

function BlueskyCard({ post, incidentIds }: { post: SocialMediaEvidence; incidentIds: number[] }) {
  return (
    <article className="panel p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold">Bluesky post</h2>
        <StatusBadge status="unverified" />
      </div>
      <p className="mt-1 break-words text-xs text-muted-foreground">
        {post.author} · @{post.handle}
      </p>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground/90">{post.text}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleString()}</time>
        <a
          href={post.url}
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          View original post
        </a>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span>Matched incidents:</span>
        {incidentIds.map((id) => (
          <Link
            key={id}
            to="/incidents/$id"
            params={{ id: String(id) }}
            hash="social-media-evidence"
            className="text-primary hover:underline"
          >
            INC-{id}
          </Link>
        ))}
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
