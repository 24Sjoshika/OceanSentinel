/**
 * Phase 2 configuration — every threshold, weight and window used by the
 * incident-fusion pipeline lives here so the behaviour can be tuned in one
 * place instead of being scattered through the code.
 */

export const EMBEDDING = {
  /** Multilingual embedding model served through the Lovable AI gateway. */
  model: "google/gemini-embedding-2",
  /** Vector size stored in reports.embedding (pgvector column). */
  dimensions: 768,
} as const;

export const FUSION = {
  /** Only reports newer than this are considered for grouping. */
  lookbackHours: 24 * 14,

  /** Hard gates — two reports are never linked if any of these fail. */
  maxDistanceKm: 5,
  maxTimeGapMinutes: 180,
  /**
   * Measured on the demo set with this model: reports describing the same event
   * score >= 0.89 raw cosine, while nearby reports about a *different* hazard
   * peak at 0.81. The gate sits between those two bands.
   */
  minRawCosine: 0.85,

  /**
   * Raw cosine similarity of this model is compressed into a high band, so it
   * is rescaled to a readable 0–1 semantic score between these anchors.
   */
  cosineFloor: 0.8,
  cosineCeiling: 0.95,


  /** Weights of the three relatedness factors (must sum to 1). */
  weights: { semantic: 0.5, location: 0.3, time: 0.2 },

  /** Combined relatedness needed to treat two reports as the same event. */
  linkThreshold: 0.7,
} as const;

export const CONFIDENCE = {
  weights: { semantic: 0.3, location: 0.25, time: 0.2, volume: 0.25 },
  /** Report count at which the "multiple independent reports" factor saturates. */
  volumeSaturation: 4,
  thresholds: { semantic: 0.6, location: 0.6, time: 0.6, reports: 2 },
} as const;

export const SEVERITY = {
  /** Hazard-type weight, 0–1, used as the base of the severity score. */
  hazardWeight: {
    oil_spill: 0.85,
    high_waves: 0.8,
    coastal_flooding: 0.8,
    dead_marine_life: 0.6,
    plastic_pollution: 0.45,
    coastal_erosion: 0.5,
    other: 0.4,
    unknown: 0.4,
  } as Record<string, number>,
  /** Report count at which the corroboration part of severity saturates. */
  volumeSaturation: 5,
  weights: { hazard: 0.6, volume: 0.4 },
  bands: { critical: 0.8, high: 0.65, moderate: 0.45 },
} as const;

export const STATUS = {
  /** 5-minute buckets used for growth monitoring. */
  bucketMinutes: 5,
  bucketsShown: 12,
  /** Incident status rules, evaluated top-down. */
  criticalReports: 6,
  seriousReports: 4,
  growingReports: 2,
  /** Extra reports in the newest 5-minute bucket vs the previous one. */
  growthDelta: 2,
} as const;

export const HAZARD_TYPES = [
  "oil_spill",
  "plastic_pollution",
  "high_waves",
  "coastal_flooding",
  "dead_marine_life",
  "coastal_erosion",
  "other",
] as const;

export type HazardType = (typeof HAZARD_TYPES)[number];

export function hazardLabel(type: string | null) {
  switch (type) {
    case "oil_spill":
      return "Oil spill";
    case "plastic_pollution":
      return "Plastic / debris pollution";
    case "high_waves":
      return "High waves / swell surge";
    case "coastal_flooding":
      return "Coastal flooding";
    case "dead_marine_life":
      return "Dead marine life";
    case "coastal_erosion":
      return "Coastal erosion";
    case "other":
      return "Other hazard";
    default:
      return "Not analysed";
  }
}
