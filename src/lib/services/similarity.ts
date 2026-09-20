/**
 * Phase 2 — relatedness between two citizen reports.
 *
 * Pure functions only (no I/O), so the same maths runs on the server during
 * fusion and in the UI when an explanation is rendered.
 */

import { FUSION } from "@/lib/fusion-config";

export function cosineSimilarity(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

/** Great-circle distance in kilometres. */
export function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * The embedding model keeps unrelated sentences around 0.45 cosine, so the raw
 * value is rescaled between the configured anchors to give a readable score.
 */
export function semanticScore(rawCosine: number) {
  return clamp01((rawCosine - FUSION.cosineFloor) / (FUSION.cosineCeiling - FUSION.cosineFloor));
}

export function locationScore(distanceKm: number) {
  return clamp01(1 - distanceKm / FUSION.maxDistanceKm);
}

export function timeScore(minutesApart: number) {
  return clamp01(1 - minutesApart / FUSION.maxTimeGapMinutes);
}

export type Relatedness = {
  rawCosine: number;
  semantic: number;
  distanceKm: number;
  location: number;
  minutesApart: number;
  time: number;
  combined: number;
  related: boolean;
  /** Which hard gate rejected the pair, if any. */
  rejectedBy: "distance" | "time" | "semantic" | "threshold" | null;
};

export function relatedness(
  a: { embedding: number[]; latitude: number; longitude: number; reportedAt: string },
  b: { embedding: number[]; latitude: number; longitude: number; reportedAt: string },
): Relatedness {
  const rawCosine = cosineSimilarity(a.embedding, b.embedding);
  const distanceKm = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
  const minutesApart =
    Math.abs(new Date(a.reportedAt).getTime() - new Date(b.reportedAt).getTime()) / 60000;

  const semantic = semanticScore(rawCosine);
  const location = locationScore(distanceKm);
  const time = timeScore(minutesApart);
  const combined =
    FUSION.weights.semantic * semantic +
    FUSION.weights.location * location +
    FUSION.weights.time * time;

  let rejectedBy: Relatedness["rejectedBy"] = null;
  if (distanceKm > FUSION.maxDistanceKm) rejectedBy = "distance";
  else if (minutesApart > FUSION.maxTimeGapMinutes) rejectedBy = "time";
  else if (rawCosine < FUSION.minRawCosine) rejectedBy = "semantic";
  else if (combined < FUSION.linkThreshold) rejectedBy = "threshold";

  return {
    rawCosine,
    semantic,
    distanceKm,
    location,
    minutesApart,
    time,
    combined,
    related: rejectedBy === null,
    rejectedBy,
  };
}
