/**
 * Phase 2 — explainable confidence score for an incident.
 *
 * Confidence answers "how sure are we that these reports describe one real
 * event?". It is a transparent weighted average of four measurable factors,
 * each of which is also shown to the operator as a checklist item.
 * Image evidence is intentionally excluded (Phase 3).
 */

import { CONFIDENCE } from "@/lib/fusion-config";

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
