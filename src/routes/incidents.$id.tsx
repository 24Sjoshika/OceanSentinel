
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, Loader2, Minus } from "lucide-react";
import { incidentDetailQuery, percent } from "@/lib/incidents";
import { hazardLabel, FUSION, EMBEDDING } from "@/lib/fusion-config";
import { formatCoords, languageLabel } from "@/lib/reports";
import { formatMinutes } from "@/lib/services/confidence";
import { IncidentBadges } from "@/components/IncidentBadges";
import { GrowthChart } from "@/components/GrowthChart";
import { ReportImage } from "@/components/ReportImage";

export const Route = createFileRoute("/incidents/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Incident INC-${params.id} | OceanSentinel` },
      {
        name: "description",
        content:
          "Incident details: associated citizen reports, social-media evidence, severity, explainable confidence and five-minute report growth.",
      },
      {
        property: "og:title",
        content: `Incident INC-${params.id} | OceanSentinel`,
      },
      {
        property: "og:description",
        content:
          "Associated citizen reports, social-media evidence and explainable incident details.",
      },
    ],
  }),
  component: IncidentDetail,
});

function IncidentDetail() {
  const { id } = Route.useParams();
  const { data, isLoading, isError, error } = useQuery(
    incidentDetailQuery(Number(id)),
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="panel flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading incident…
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="panel p-6 text-sm text-destructive">
          Could not load this incident: {(error as Error).message}
        </div>
      </div>
    );
  }

  const incident = data?.incident;
  const reports = data?.reports ?? [];

  if (!incident) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="panel p-6 text-sm text-muted-foreground">
          Incident INC-{id} no longer exists. Analysis rebuilds incidents, so
          the identifier may have changed —{" "}
          <Link to="/incidents" className="text-primary hover:underline">
            back to all incidents
          </Link>
          .
        </div>
      </div>
    );
  }

  const evidence = incident.evidence ?? {};
  const socialPosts = evidence.social_media_posts ?? [];
  const checklist = evidence.checklist ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/incidents" className="text-sm text-primary hover:underline">
        ← All incidents
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Incident INC-{incident.id}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {hazardLabel(incident.hazard_type)} · {incident.report_count} citizen
            report(s) ·{" "}
            {formatCoords(incident.latitude, incident.longitude)}
          </p>
        </div>
        <IncidentBadges severity={incident.severity} status={incident.status} />
      </div>

      <section className="panel mt-6 p-6">
        <h2 className="font-display text-lg font-semibold">
          Incident information
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Hazard type" value={hazardLabel(incident.hazard_type)} />
          <Info label="Status indicator" value={incident.status} />
          <Info
            label="Severity"
            value={`${incident.severity} (${percent(incident.severity_score)})`}
          />
          <Info label="Confidence" value={percent(incident.confidence)} />
          <Info
            label="First reported"
            value={new Date(incident.first_reported_at).toLocaleString()}
          />
          <Info
            label="Latest report"
            value={new Date(incident.last_reported_at).toLocaleString()}
          />
          <Info
            label="Time range"
            value={formatMinutes(
              (new Date(incident.last_reported_at).getTime() -
                new Date(incident.first_reported_at).getTime()) /
                60000,
            )}
          />
          <Info
            label="Languages"
            value={
              (evidence.languages ?? [])
                .map((language) => languageLabel(language))
                .join(", ") || "—"
            }
          />
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Status and severity are application-level indicators produced by this
          prototype, not an official emergency classification.{" "}
          {evidence.status_reason}
        </p>
      </section>

      <section className="panel mt-6 p-6">
        <h2 className="font-display text-lg font-semibold">
          Why these reports were grouped
        </h2>
        <p className="mt-3 text-sm">{evidence.grouping_reason}</p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <Info
            label="Mean semantic similarity"
            value={percent(evidence.semantic_mean)}
          />
          <Info
            label="Widest separation"
            value={`${(evidence.max_distance_km ?? 0).toFixed(2)} km`}
          />
          <Info
            label="Widest time gap"
            value={formatMinutes(evidence.max_minutes_apart ?? 0)}
          />
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Rules applied: distance ≤ {FUSION.maxDistanceKm} km, time gap ≤{" "}
          {FUSION.maxTimeGapMinutes} minutes, raw cosine ≥{" "}
          {FUSION.minRawCosine}, then a weighted score (semantic{" "}
          {FUSION.weights.semantic}, location {FUSION.weights.location}, time{" "}
          {FUSION.weights.time}) above {FUSION.linkThreshold}. Semantic
          similarity comes from the multilingual embedding model{" "}
          <code>{evidence.embedding_model ?? EMBEDDING.model}</code>.
        </p>
      </section>

      <section className="panel mt-6 p-6">
        <h2 className="font-display text-lg font-semibold">
          Confidence: {percent(incident.confidence)}
        </h2>
        <ul className="mt-4 space-y-2 text-sm">
          {checklist.map((item) => (
            <li key={item.label} className="flex items-start gap-2">
              {item.met ? (
                <Check className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <span className={item.met ? "" : "text-muted-foreground"}>
                {item.label} —{" "}
                <span className="text-muted-foreground">{item.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          {evidence.severity_explanation} Image evidence is not part of the
          score yet — image analysis arrives in Phase 3.
        </p>
      </section>

      <section className="panel mt-6 p-6">
        <h2 className="font-display text-lg font-semibold">
          Five-minute report growth
        </h2>
        <div className="mt-4">
          <GrowthChart reportedAt={reports.map((report) => report.reported_at)} />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-lg font-semibold">
          Associated reports ({reports.length})
        </h2>
        {reports.length === 0 ? (
          <div className="panel mt-4 p-5 text-sm text-muted-foreground">
            No citizen reports are associated with this incident.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {reports.map((report) => (
              <article key={report.id} className="panel flex gap-4 p-4">
                {report.image_path ? (
                  <ReportImage
                    path={report.image_path}
                    alt={`Photo attached to report ${report.id}`}
                    className="size-20 shrink-0 rounded-lg object-cover"
                  />
                ) : null}
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">Report #{report.id}</h3>
                  <p className="mt-1 break-words text-sm text-foreground/90">
                    {report.description}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {languageLabel(report.language)} ·{" "}
                    {new Date(report.reported_at).toLocaleString()} ·{" "}
                    {formatCoords(report.latitude, report.longitude)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">
            Social Media Evidence ({socialPosts.length})
          </h2>
          <span className="text-xs text-muted-foreground">
            Supporting evidence only · not independently verified
          </span>
        </div>

        {socialPosts.length === 0 ? (
          <div className="panel mt-4 p-5 text-sm text-muted-foreground">
            No matching Bluesky posts are attached to this incident. Run
            analysis again to refresh social-media evidence, or check other
            incidents.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {socialPosts.map((post) => (
              <article
                key={post.uri}
                className="panel flex flex-col gap-3 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{post.author}</p>
                    <p className="text-xs text-muted-foreground">
                      @{post.handle}
                    </p>
                  </div>
                  <span className="rounded-full border border-border px-2 py-1 text-xs">
                    Unverified
                  </span>
                </div>

                <p className="break-words text-sm">{post.text}</p>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Semantic similarity:{" "}
                    {(post.semantic_similarity * 100).toFixed(1)}%
                  </span>
                  <span>{new Date(post.created_at).toLocaleString()}</span>
                </div>

                <div className="space-y-1 border-t border-border pt-3">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Time difference:
                    </span>{" "}
                    {typeof post.time_difference_minutes === "number"
                      ? formatMinutes(post.time_difference_minutes)
                      : "Not available — rerun analysis"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Location verification:
                    </span>{" "}
                    {post.location_status === "unavailable"
                      ? "Unavailable — the post has no verified coordinates"
                      : "Not verified"}
                  </p>
                </div>

                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                  View original Bluesky post
                  <ExternalLink className="size-3.5" />
                </a>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium capitalize">{value}</dd>
    </div>
  );
}
