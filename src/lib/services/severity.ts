/**
 * Phase 2 — prototype severity indicator for an incident.
 *
 * Deliberately rule-based and transparent: a hazard-type weight combined with
 * how many independent citizens reported the same event. No model is involved,
 * and this is an application-level indicator, not an official classification.
 * Phase 3 will feed image evidence into the same function.
 */

import { SEVERITY } from "@/lib/fusion-config";

export type SeverityBand = "critical" | "high" | "moderate" | "low";

export function severityFor(hazardType: string, reportCount: number) {
  const hazard = SEVERITY.hazardWeight[hazardType] ?? SEVERITY.hazardWeight["unknown"] ?? 0.4;
  const volume = Math.min(1, reportCount / SEVERITY.volumeSaturation);
  const score = SEVERITY.weights.hazard * hazard + SEVERITY.weights.volume * volume;

  const band: SeverityBand =
    score >= SEVERITY.bands.critical
      ? "critical"
      : score >= SEVERITY.bands.high
        ? "high"
        : score >= SEVERITY.bands.moderate
          ? "moderate"
          : "low";

  return {
    score,
    band,
    explanation:
      `Hazard-type weight ${(hazard * 100).toFixed(0)}% (weighted ${SEVERITY.weights.hazard}) ` +
      `combined with ${reportCount} corroborating report(s) (weighted ${SEVERITY.weights.volume}).`,
  };
}
