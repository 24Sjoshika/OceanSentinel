import { CONFIDENCE, STATUS } from "@/lib/fusion-config";
import severityModel from "../models/severity.json";

export type SeverityBand = "critical" | "high" | "moderate" | "low";

export function severityFor(hazardType: string, reportCount: number, growthDelta = 0) {
  const weight = Object.hasOwn(severityModel.hazardWeights, hazardType)
    ? severityModel.hazardWeights[hazardType as keyof typeof severityModel.hazardWeights]
    : severityModel.hazardWeights.other;
  const volume = Math.max(0, Math.min(reportCount, severityModel.reportCap)) / severityModel.reportCap;
  const growth = Math.max(-severityModel.growthCap, Math.min(growthDelta, severityModel.growthCap)) /
    severityModel.growthCap;
  const logits = severityModel.weights.map(
    ([hazard, reports, recent], index) =>
      hazard! * weight + reports! * volume + recent! * growth + severityModel.bias[index]!,
  );
  const maximum = Math.max(...logits);
  const masses = logits.map((value) => Math.exp(value - maximum));
  const total = masses.reduce((sum, mass) => sum + mass, 0);
  const score = masses.reduce((sum, mass, index) => sum + mass * index, 0) /
    (total * (severityModel.bands.length - 1));

  return {
    score,
    band: severityModel.bands[logits.indexOf(maximum)] as SeverityBand,
    explanation:
      `Synthetic-data severity model using hazard type, ${reportCount} report(s), ` +
      `and a ${growthDelta >= 0 ? "+" : ""}${growthDelta} change between the latest five-minute windows.`,
  };
}

export type EvidenceItem = { label: string; met: boolean; detail: string };

export type ConfidenceResult = {
  score: number;
  factors: { semantic: number; location: number; time: number; volume: number };
  evidence: EvidenceItem[];
};

export function confidenceFor(input: {
  /** Mean pairwise semantic score inside the incident (0–1). */
  semantic: number;
  /** Mean pairwise location score inside the incident (0–1). */
  location: number;
  /** Mean pairwise time score inside the incident (0–1). */
  time: number;
  reportCount: number;
  maxDistanceKm: number;
  maxMinutesApart: number;
}): ConfidenceResult {
  const volume = Math.min(1, input.reportCount / CONFIDENCE.volumeSaturation);
  const score =
    CONFIDENCE.weights.semantic * input.semantic +
    CONFIDENCE.weights.location * input.location +
    CONFIDENCE.weights.time * input.time +
    CONFIDENCE.weights.volume * volume;

  const evidence: EvidenceItem[] = [
    {
      label: "High semantic similarity between complaints",
      met: input.semantic >= CONFIDENCE.thresholds.semantic,
      detail: `Mean semantic similarity ${(input.semantic * 100).toFixed(0)}%.`,
    },
    {
      label: "Reports are geographically close",
      met: input.location >= CONFIDENCE.thresholds.location,
      detail: `Widest separation ${input.maxDistanceKm.toFixed(2)} km.`,
    },
    {
      label: "Reports occurred within a short time interval",
      met: input.time >= CONFIDENCE.thresholds.time,
      detail: `Widest time gap ${formatMinutes(input.maxMinutesApart)}.`,
    },
    {
      label: "Multiple independent reports",
      met: input.reportCount >= CONFIDENCE.thresholds.reports,
      detail: `${input.reportCount} citizen report(s) associated.`,
    },
  ];

  return { score, factors: { ...input, volume, semantic: input.semantic }, evidence };
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 60 * 24) return `${(minutes / 60).toFixed(1)} h`;
  return `${(minutes / 1440).toFixed(1)} days`;
}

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
