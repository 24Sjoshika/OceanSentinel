/**
 * Phase 2 — incident fusion (server only).
 *
 * Algorithm, in order, with every threshold read from src/lib/fusion-config.ts:
 *  1. Load reports inside the lookback window.
 *  2. Embed reports with missing or outdated vectors, and classify their hazards.
 *  3. Compare every pair of reports: semantic similarity (embeddings),
 *     geographic distance (haversine) and time gap.
 *  4. Reject the pair if it fails a hard gate (distance, time, raw cosine).
 *  5. Combine the three factors with configured weights; a pair above
 *     `linkThreshold` is "related".
 *  6. Union-find over the related pairs turns links into clusters.
 *  7. Each cluster becomes one incident: hazard type by majority, centroid
 *     location, time range, severity, 5-minute growth, status and confidence.
 *     The reasons behind the grouping are stored in `incidents.evidence`.
 *
 * The run is idempotent: incidents inside the window are rebuilt from scratch
 * every time, so the grouping always matches the current data and thresholds.
 */

import { FUSION, SOCIAL_MATCH } from "@/lib/fusion-config";
import { relatedness } from "./similarity";
import { loadSocialMediaEvidence, matchSocialPosts } from "./social-evidence.server";
import {
  confidenceFor,
  formatMinutes,
  growthSummary,
  severityFor,
  statusFor,
} from "./incidentMetrics";
import { classifyHazard, embeddingModelId, embedTexts } from "./nlp.server";
import { complaintTextForAnalysis } from "../complaint-source";

type Row = {
  id: number;
  description: string;
  language: string;
  latitude: number;
  longitude: number;
  reported_at: string;
  hazard_type: string | null;
  embedding: string | number[] | null;
  embedding_model: string | null;
};

type Analysed = {
  id: number;
  latitude: number;
  longitude: number;
  reportedAt: string;
  language: string;
  hazardType: string;
  embedding: number[];
};

function parseVector(value: Row["embedding"]): number[] | null {
  if (!value) return null;
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value) as number[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function runFusion() {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const since = new Date(
    Date.now() - FUSION.lookbackHours * 3600_000,
  ).toISOString();

  const { data, error } = await supabaseAdmin
    .from("reports")
    .select(
      "id, description, language, latitude, longitude, reported_at, hazard_type, embedding, embedding_model",
    )
    .gte("reported_at", since)
    .order("reported_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0)
    return { reportsAnalysed: 0, embeddingsCreated: 0, incidents: 0, socialPostsAnalysed: 0, socialPostsMatched: 0, socialFeedAvailable: null };

  // Replace vectors from prior embedding formats before comparing reports.
  const modelId = embeddingModelId();
  const missing = rows.filter(
    (r) => r.embedding_model !== modelId || parseVector(r.embedding) === null,
  );
  const freshVectors = new Map<number, number[]>();
  if (missing.length > 0) {
    const vectors = await embedTexts(
      missing.map((r) => complaintTextForAnalysis(r.description)),
    );
    for (let i = 0; i < missing.length; i += 1) {
      const row = missing[i];
      const vector = vectors[i];
      if (!row || !vector) continue;
      const hazard = await classifyHazard(vector);
      freshVectors.set(row.id, vector);
      const { error: updateError } = await supabaseAdmin
        .from("reports")
        .update({
          embedding: JSON.stringify(vector),
          embedding_model: modelId,
          hazard_type: hazard.type,
          analyzed_at: new Date().toISOString(),
        } as never)
        .eq("id", row.id);
      if (updateError) throw new Error(updateError.message);
      row.hazard_type = hazard.type;
    }
  }

  const reports: Analysed[] = rows.flatMap((row) => {
    const embedding = freshVectors.get(row.id) ?? parseVector(row.embedding);
    if (!embedding) return [];
    return [
      {
        id: row.id,
        latitude: row.latitude,
        longitude: row.longitude,
        reportedAt: row.reported_at,
        language: row.language,
        hazardType: row.hazard_type ?? "other",
        embedding,
      },
    ];
  });

  const social = await loadSocialMediaEvidence();

  // --- Steps 3–6: pairwise comparison + union-find ---------------------------
  const parent = new Map<number, number>(reports.map((r) => [r.id, r.id]));
  const find = (id: number): number => {
    const p = parent.get(id) ?? id;
    if (p === id) return id;
    const root = find(p);
    parent.set(id, root);
    return root;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  type Link = {
    a: number;
    b: number;
    semantic: number;
    distanceKm: number;
    minutesApart: number;
  };
  const links: Link[] = [];
  for (let i = 0; i < reports.length; i += 1) {
    for (let j = i + 1; j < reports.length; j += 1) {
      const a = reports[i];
      const b = reports[j];
      if (!a || !b) continue;
      const score = relatedness(a, b);
      if (!score.related) continue;
      links.push({
        a: a.id,
        b: b.id,
        semantic: score.semantic,
        distanceKm: score.distanceKm,
        minutesApart: score.minutesApart,
      });
      union(a.id, b.id);
    }
  }

  const clusters = new Map<number, Analysed[]>();
  for (const report of reports) {
    const root = find(report.id);
    const bucket = clusters.get(root);
    if (bucket) bucket.push(report);
    else clusters.set(root, [report]);
  }

  // --- Rebuild incidents ----------------------------------------------------
  const reportIds = reports.map((r) => r.id);
  await supabaseAdmin
    .from("reports")
    .update({ incident_id: null } as never)
    .in("id", reportIds);
  const { data: staleIncidents } = await supabaseAdmin
    .from("incidents")
    .select("id");
  for (const stale of staleIncidents ?? []) {
    const { count } = await supabaseAdmin
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("incident_id", stale.id);
    if (!count)
      await supabaseAdmin.from("incidents").delete().eq("id", stale.id);
  }

  let created = 0;
  let socialPostsMatched = 0;
  for (const members of clusters.values()) {
    const times = members.map((m) => new Date(m.reportedAt).getTime());
    const first = new Date(Math.min(...times)).toISOString();
    const last = new Date(Math.max(...times)).toISOString();
    const latitude =
      members.reduce((s, m) => s + m.latitude, 0) / members.length;
    const longitude =
      members.reduce((s, m) => s + m.longitude, 0) / members.length;

    // Majority hazard type inside the cluster.
    const tally = new Map<string, number>();
    for (const m of members)
      tally.set(m.hazardType, (tally.get(m.hazardType) ?? 0) + 1);
    const hazardType =
      [...tally.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? "other";

    // Pairwise statistics inside the cluster (single-report clusters use
    // neutral values, and confidence then rests on the volume factor only).
    const memberIds = new Set(members.map((m) => m.id));
    const inner = links.filter((l) => memberIds.has(l.a) && memberIds.has(l.b));
    const mean = (pick: (l: Link) => number) =>
      inner.length === 0
        ? 0
        : inner.reduce((s, l) => s + pick(l), 0) / inner.length;
    const maxOf = (pick: (l: Link) => number) =>
      inner.length === 0 ? 0 : Math.max(...inner.map(pick));

    const semantic = inner.length === 0 ? 0 : mean((l) => l.semantic);
    const maxDistanceKm = maxOf((l) => l.distanceKm);
    const maxMinutesApart = maxOf((l) => l.minutesApart);
    const locationFactor =
      inner.length === 0
        ? 0
        : Math.max(0, 1 - maxDistanceKm / FUSION.maxDistanceKm);
    const timeFactor =
      inner.length === 0
        ? 0
        : Math.max(0, 1 - maxMinutesApart / FUSION.maxTimeGapMinutes);

    const growth = growthSummary(members.map((m) => m.reportedAt));
    const severity = severityFor(hazardType, members.length, growth.delta);
    const status = statusFor({
      reportCount: members.length,
      growthDelta: growth.delta,
      severityScore: severity.score,
    });
    const confidence = confidenceFor({
      semantic,
      location: locationFactor,
      time: timeFactor,
      reportCount: members.length,
      maxDistanceKm,
      maxMinutesApart,
    });

    const languages = [...new Set(members.map((m) => m.language))];
    const groupingReason =
      members.length === 1
        ? "Single report — no other report was close enough in meaning, time and location to be linked."
        : `Reports were grouped because they were submitted within ${formatMinutes(maxMinutesApart)}, ` +
          `were located within ${maxDistanceKm.toFixed(2)} km, and had ${(semantic * 100).toFixed(0)}% ` +
          `mean semantic similarity (threshold ${(FUSION.linkThreshold * 100).toFixed(0)}% combined score).` +
          (languages.length > 1
            ? ` The group spans ${languages.length} languages (${languages.join(", ")}), matched by multilingual embeddings.`
            : "");

    const socialEvidence = matchSocialPosts(social.posts, social.embeddings, members);
    socialPostsMatched += socialEvidence.length;

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("incidents")
      .insert({
        hazard_type: hazardType,
        first_reported_at: first,
        last_reported_at: last,
        latitude,
        longitude,
        report_count: members.length,
        status: status.status,
        severity: severity.band,
        severity_score: severity.score,
        confidence: confidence.score,
        evidence: {
          grouping_reason: groupingReason,
          status_reason: status.reason,
          severity_explanation: severity.explanation,
          semantic_mean: semantic,
          max_distance_km: maxDistanceKm,
          max_minutes_apart: maxMinutesApart,
          languages,
          pair_count: inner.length,
          checklist: confidence.evidence,
          thresholds: {
            link_threshold: FUSION.linkThreshold,
            max_distance_km: FUSION.maxDistanceKm,
            max_time_gap_minutes: FUSION.maxTimeGapMinutes,
            min_raw_cosine: FUSION.minRawCosine,
            weights: FUSION.weights,
          },
          embedding_model: modelId,
          social_match_thresholds: {
            min_raw_cosine: FUSION.minRawCosine,
            max_time_gap_minutes: SOCIAL_MATCH.maxTimeGapMinutes,
            location_status: "unavailable",
          },
          social_media_posts: socialEvidence,
        },
      } as never)
      .select("id")
      .single();
    if (insertError) throw new Error(insertError.message);

    const incidentId = (inserted as { id: number }).id;
    const { error: linkError } = await supabaseAdmin
      .from("reports")
      .update({ incident_id: incidentId } as never)
      .in(
        "id",
        members.map((m) => m.id),
      );
    if (linkError) throw new Error(linkError.message);
    created += 1;
  }

  return {
    reportsAnalysed: reports.length,
    embeddingsCreated: freshVectors.size,
    incidents: created,
    socialPostsAnalysed: social.posts.length,
    socialPostsMatched,
    socialFeedAvailable: social.available,
  };
}
