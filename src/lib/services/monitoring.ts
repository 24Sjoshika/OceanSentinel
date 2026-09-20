/**
 * Phase 2 — five-minute report-growth monitoring.
 *
 * Everything is derived from the stored `reported_at` timestamps, so no
 * streaming or realtime infrastructure is needed.
 */

import { STATUS } from "@/lib/fusion-config";

export type GrowthBucket = { start: string; end: string; label: string; count: number };

/** Buckets the reports of an incident into consecutive 5-minute windows. */
export function growthBuckets(
  reportedAt: string[],
  options?: { now?: Date; buckets?: number; bucketMinutes?: number },
): GrowthBucket[] {
  const bucketMinutes = options?.bucketMinutes ?? STATUS.bucketMinutes;
  const count = options?.buckets ?? STATUS.bucketsShown;
  const now = options?.now ?? new Date();
  const size = bucketMinutes * 60000;
  const end = Math.ceil(now.getTime() / size) * size;
  const times = reportedAt.map((t) => new Date(t).getTime());

  const buckets: GrowthBucket[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const bucketEnd = end - i * size;
    const bucketStart = bucketEnd - size;
    buckets.push({
      start: new Date(bucketStart).toISOString(),
      end: new Date(bucketEnd).toISOString(),
      label: new Date(bucketStart).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      count: times.filter((t) => t >= bucketStart && t < bucketEnd).length,
    });
  }
  return buckets;
}

export type GrowthSummary = {
  currentWindow: number;
  previousWindow: number;
  delta: number;
  buckets: GrowthBucket[];
};

export function growthSummary(reportedAt: string[], now?: Date): GrowthSummary {
  const buckets = growthBuckets(reportedAt, now ? { now } : undefined);
  const currentWindow = buckets[buckets.length - 1]?.count ?? 0;
  const previousWindow = buckets[buckets.length - 2]?.count ?? 0;
  return { currentWindow, previousWindow, delta: currentWindow - previousWindow, buckets };
}

export type IncidentStatus = "emerging" | "growing" | "serious" | "critical";

/** Application-level status indicator — not an official emergency class. */
export function statusFor(input: {
  reportCount: number;
  growthDelta: number;
  severityScore: number;
}): { status: IncidentStatus; reason: string } {
  if (input.reportCount >= STATUS.criticalReports && input.severityScore >= 0.7) {
    return {
      status: "critical",
      reason: `${input.reportCount} reports (threshold ${STATUS.criticalReports}) with a high severity score.`,
    };
  }
  if (input.reportCount >= STATUS.seriousReports) {
    return {
      status: "serious",
      reason: `${input.reportCount} reports reached the "serious" threshold of ${STATUS.seriousReports}.`,
    };
  }
  if (input.reportCount >= STATUS.growingReports || input.growthDelta >= STATUS.growthDelta) {
    return {
      status: "growing",
      reason:
        input.growthDelta >= STATUS.growthDelta
          ? `Report count grew by ${input.growthDelta} in the latest 5-minute window.`
          : `${input.reportCount} corroborating reports.`,
    };
  }
  return { status: "emerging", reason: "Single report, awaiting corroboration." };
}
