import { growthSummary } from "@/lib/services/incidentMetrics";
import { STATUS } from "@/lib/fusion-config";

/**
 * Five-minute report-growth chart. Bars are computed in the browser from the
 * stored `reported_at` timestamps of the incident's reports, so no realtime
 * infrastructure is involved.
 */
export function GrowthChart({ reportedAt }: { reportedAt: string[] }) {
  const summary = growthSummary(reportedAt);
  const max = Math.max(1, ...summary.buckets.map((b) => b.count));

  return (
    <div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>
          Current {STATUS.bucketMinutes}-minute window:{" "}
          <strong>{summary.currentWindow} report(s)</strong>
        </span>
        <span>
          Previous window: <strong>{summary.previousWindow} report(s)</strong>
        </span>
        <span>
          Change:{" "}
          <strong className={summary.delta > 0 ? "text-warning" : ""}>
            {summary.delta > 0 ? `+${summary.delta}` : summary.delta}
          </strong>
        </span>
      </div>

      <div className="mt-4 flex h-32 items-end gap-1.5">
        {summary.buckets.map((bucket) => (
          <div key={bucket.start} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-[11px] text-muted-foreground">{bucket.count || ""}</span>
            <div
              className="w-full rounded-t bg-primary/70"
              style={{
                height: `${Math.max(bucket.count === 0 ? 2 : 8, (bucket.count / max) * 100)}%`,
              }}
              title={`${bucket.label} — ${bucket.count} report(s)`}
            />
            <span className="w-full truncate text-center text-[10px] text-muted-foreground">
              {bucket.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Consecutive {STATUS.bucketMinutes}-minute windows (oldest left, newest right), based on the
        time each citizen submitted their report.
      </p>
    </div>
  );
}
