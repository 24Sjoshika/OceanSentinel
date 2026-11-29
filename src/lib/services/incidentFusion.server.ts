
/**
 * Phase 2 — incident fusion (server only).
 *
 * 1. Load recent citizen reports.
 * 2. Create missing or outdated embeddings.
 * 3. Fetch and embed public Bluesky hazard posts separately.
 * 4. Compare citizen-report pairs using semantic, location and time similarity.
 * 5. Cluster related citizen reports using union-find.
 * 6. Attach matching social posts as unverified evidence.
 * 7. Rebuild incidents and assign citizen reports.
 *
 * Social-media posts are NOT inserted into the reports table and do NOT
 * affect citizen report counts, severity, status or confidence.
 */

import {
  EMBEDDING,
  FUSION,
  SOCIAL_MATCH,
} from "@/lib/fusion-config";

import { relatedness, cosineSimilarity } from "./similarity";
import { severityFor } from "./severity";
import { confidenceFor, formatMinutes } from "./confidence";
import { growthSummary, statusFor } from "./monitoring";
import { classifyHazard, embedTexts } from "./nlp.server";
import type { BlueskyPost } from "./bluesky.server";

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

  let parsed: unknown = value;

  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  }

  if (
    !Array.isArray(parsed) ||
    parsed.length !== EMBEDDING.dimensions ||
    !parsed.every(
      (item) => typeof item === "number" && Number.isFinite(item),
    )
  ) {
    return null;
  }

  return parsed as number[];
}

type SocialMediaEvidence = {
  uri: string;
  text: string;
  author: string;
  handle: string;
  url: string;
  created_at: string;
  languages: string[];
  semantic_similarity: number;

  /** Absolute time difference from the citizen report used for matching. */
  time_difference_minutes: number;

  /**
   * Bluesky integration does not provide verified coordinates.
   * "unavailable" must not be interpreted as a geographic match.
   */
  location_status: "unavailable";

  /** Social posts are supporting evidence, not independently verified reports. */
  verification_status: "unverified";
};

/**
 * Match social posts against citizen reports in one incident cluster.
 *
 * A post must:
 * - have a valid timestamp;
 * - be within the configured time window of a cluster report;
 * - meet the configured semantic similarity threshold against that report.
 *
 * Location cannot be verified using the currently available Bluesky fields.
 */
function matchSocialPosts(
  posts: BlueskyPost[],
  postEmbeddings: number[][],
  members: Analysed[],
): SocialMediaEvidence[] {
  if (members.length === 0) return [];

  const bestByUri = new Map<string, SocialMediaEvidence>();

  for (let index = 0; index < posts.length; index += 1) {
    const post = posts[index];
    const embedding = postEmbeddings[index];

    if (!post || !embedding) continue;

    const postTimestamp = new Date(post.createdAt).getTime();

    if (!Number.isFinite(postTimestamp)) continue;

    let bestSimilarity = -1;
    let bestTimeDifferenceMinutes = Infinity;

    for (const member of members) {
      const reportTimestamp = new Date(member.reportedAt).getTime();

      if (!Number.isFinite(reportTimestamp)) continue;

      const timeDifferenceMinutes =
        Math.abs(postTimestamp - reportTimestamp) / 60_000;

      // Reject this report as a candidate if it is outside the time window.
      if (timeDifferenceMinutes > SOCIAL_MATCH.maxTimeGapMinutes) {
        continue;
      }

      // Compare semantic similarity only against reports within the time window.
      const similarity = cosineSimilarity(embedding, member.embedding);

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestTimeDifferenceMinutes = timeDifferenceMinutes;
      }
    }

    // No report in this incident was close enough in time.
    if (!Number.isFinite(bestTimeDifferenceMinutes)) continue;

    // Preserve the existing raw cosine threshold.
    if (bestSimilarity < FUSION.minRawCosine) continue;

    const evidence: SocialMediaEvidence = {
      uri: post.uri,
      text: post.text,
      author: post.author,
      handle: post.handle,
      url: post.url,
      created_at: post.createdAt,
      languages: post.languages,
      semantic_similarity: Number(bestSimilarity.toFixed(4)),
      time_difference_minutes: Number(
        bestTimeDifferenceMinutes.toFixed(1),
      ),
      location_status: "unavailable",
      verification_status: "unverified",
    };

    const previous = bestByUri.get(post.uri);

    if (
      !previous ||
      evidence.semantic_similarity > previous.semantic_similarity
    ) {
      bestByUri.set(post.uri, evidence);
    }
  }

  return [...bestByUri.values()]
    .sort(
      (a, b) => b.semantic_similarity - a.semantic_similarity,
    )
    .slice(0, 5);
}

/**
 * Fetch public social posts and create embeddings.
 * If the external feed or embedding API fails, citizen-report fusion continues.
 */
async function loadSocialMediaEvidence() {
  try {
    const { fetchBlueskyHazardPosts } = await import(
      "@/lib/services/bluesky.server"
    );

    const cutoff =
      Date.now() - FUSION.lookbackHours * 60 * 60 * 1000;

    const posts = (await fetchBlueskyHazardPosts())
      .filter((post) => {
        const timestamp = new Date(post.createdAt).getTime();

        return Number.isFinite(timestamp) && timestamp >= cutoff;
      })
      .slice(0, 20);

    if (posts.length === 0) {
      return {
        posts: [] as BlueskyPost[],
        embeddings: [] as number[][],
      };
    }

    const embeddings = await embedTexts(
      posts.map((post) => post.text),
    );

    return { posts, embeddings };
  } catch (error) {
    console.error(
      "[FUSION] Social-media analysis unavailable; continuing citizen analysis:",
      error,
    );

    return {
      posts: [] as BlueskyPost[],
      embeddings: [] as number[][],
    };
  }
}

export async function runFusion() {
  const { supabaseAdmin } = await import(
    "@/integrations/supabase/client.server"
  );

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

  if (rows.length === 0) {
    return {
      reportsAnalysed: 0,
      embeddingsCreated: 0,
      incidents: 0,
      socialPostsAnalysed: 0,
      socialPostsMatched: 0,
    };
  }

  // Create missing embeddings or refresh embeddings from an older model.
  const missing = rows.filter(
    (row) =>
      parseVector(row.embedding) === null ||
      row.embedding_model !== EMBEDDING.model,
  );

  const freshVectors = new Map<number, number[]>();

  if (missing.length > 0) {
    const vectors = await embedTexts(
      missing.map((row) => row.description),
    );

    for (let index = 0; index < missing.length; index += 1) {
      const row = missing[index];
      const vector = vectors[index];

      if (!row || !vector) continue;

      const hazard = await classifyHazard(vector);

      freshVectors.set(row.id, vector);

      const { error: updateError } = await supabaseAdmin
        .from("reports")
        .update({
          embedding: JSON.stringify(vector),
          embedding_model: EMBEDDING.model,
          hazard_type: hazard.type,
          analyzed_at: new Date().toISOString(),
        } as never)
        .eq("id", row.id);

      if (updateError) throw new Error(updateError.message);

      row.hazard_type = hazard.type;
    }
  }

  const reports: Analysed[] = rows.flatMap((row) => {
    const embedding =
      freshVectors.get(row.id) ?? parseVector(row.embedding);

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

  console.log("[FUSION] Citizen reports ready:", reports.length);

  // Fetch and embed Bluesky posts separately from citizen reports.
  const social = await loadSocialMediaEvidence();

  console.log("[FUSION] Social posts ready:", social.posts.length);

  // Pairwise comparison and union-find clustering of citizen reports.
  const parent = new Map<number, number>(
    reports.map((report) => [report.id, report.id]),
  );

  const find = (id: number): number => {
    const currentParent = parent.get(id) ?? id;

    if (currentParent === id) return id;

    const root = find(currentParent);
    parent.set(id, root);
    return root;
  };

  const union = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);

    if (rootA !== rootB) parent.set(rootB, rootA);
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

      console.log("[FUSION PAIR]", {
        a: a.id,
        b: b.id,
        rawCosine: Number(score.rawCosine.toFixed(4)),
        semantic: Number(score.semantic.toFixed(4)),
        distanceKm: Number(score.distanceKm.toFixed(2)),
        minutesApart: Number(score.minutesApart.toFixed(1)),
        combined: Number(score.combined.toFixed(4)),
        related: score.related,
        rejectedBy: score.rejectedBy,
      });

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

    if (bucket) {
      bucket.push(report);
    } else {
      clusters.set(root, [report]);
    }
  }

  // Clear old assignments for reports being rebuilt.
  const reportIds = reports.map((report) => report.id);

  const { error: clearError } = await supabaseAdmin
    .from("reports")
    .update({ incident_id: null } as never)
    .in("id", reportIds);

  if (clearError) throw new Error(clearError.message);

  // Delete incidents that no longer have assigned reports.
  const { data: staleIncidents, error: staleError } =
    await supabaseAdmin.from("incidents").select("id");

  if (staleError) throw new Error(staleError.message);

  for (const stale of staleIncidents ?? []) {
    const { count, error: countError } = await supabaseAdmin
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("incident_id", stale.id);

    if (countError) throw new Error(countError.message);

    if (!count) {
      const { error: deleteError } = await supabaseAdmin
        .from("incidents")
        .delete()
        .eq("id", stale.id);

      if (deleteError) throw new Error(deleteError.message);
    }
  }

  let created = 0;
  let socialPostsMatched = 0;

  for (const members of clusters.values()) {
    const times = members.map(
      (member) => new Date(member.reportedAt).getTime(),
    );

    const first = new Date(Math.min(...times)).toISOString();
    const last = new Date(Math.max(...times)).toISOString();

    const latitude =
      members.reduce((sum, member) => sum + member.latitude, 0) /
      members.length;

    const longitude =
      members.reduce((sum, member) => sum + member.longitude, 0) /
      members.length;

    // Majority hazard type.
    const tally = new Map<string, number>();

    for (const member of members) {
      tally.set(
        member.hazardType,
        (tally.get(member.hazardType) ?? 0) + 1,
      );
    }

    const hazardType =
      [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
      "other";

    // Statistics for links inside this cluster.
    const memberIds = new Set(members.map((member) => member.id));

    const inner = links.filter(
      (link) => memberIds.has(link.a) && memberIds.has(link.b),
    );

    const mean = (pick: (link: Link) => number) =>
      inner.length === 0
        ? 0
        : inner.reduce((sum, link) => sum + pick(link), 0) /
          inner.length;

    const maxOf = (pick: (link: Link) => number) =>
      inner.length === 0
        ? 0
        : Math.max(...inner.map(pick));

    const semantic =
      inner.length === 0 ? 0 : mean((link) => link.semantic);

    const maxDistanceKm = maxOf((link) => link.distanceKm);
    const maxMinutesApart = maxOf((link) => link.minutesApart);

    const locationFactor =
      inner.length === 0
        ? 0
        : Math.max(
            0,
            1 - maxDistanceKm / FUSION.maxDistanceKm,
          );

    const timeFactor =
      inner.length === 0
        ? 0
        : Math.max(
            0,
            1 - maxMinutesApart / FUSION.maxTimeGapMinutes,
          );

    const severity = severityFor(hazardType, members.length);

    const growth = growthSummary(
      members.map((member) => member.reportedAt),
    );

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

    const languages = [
      ...new Set(members.map((member) => member.language)),
    ];

    const groupingReason =
      members.length === 1
        ? "Single report — no other report was close enough in meaning, time and location to be linked."
        : `Reports were grouped because they were submitted within ${formatMinutes(maxMinutesApart)}, ` +
          `were located within ${maxDistanceKm.toFixed(2)} km, and had ${(semantic * 100).toFixed(0)}% ` +
          `mean semantic similarity (threshold ${(FUSION.linkThreshold * 100).toFixed(0)}% combined score).` +
          (languages.length > 1
            ? ` The group spans ${languages.length} languages (${languages.join(", ")}), matched by multilingual embeddings.`
            : "");

    // Attach social posts as separate, unverified evidence.
    const socialEvidence = matchSocialPosts(
      social.posts,
      social.embeddings,
      members,
    );

    socialPostsMatched += socialEvidence.length;

    console.log("[OceanSentinel] Bluesky evidence for incident:", {
      reportIds: members.map((member) => member.id),
      matchedPosts: socialEvidence.length,
      posts: socialEvidence.map((post) => ({
        uri: post.uri,
        similarity: post.semantic_similarity,
        timeDifferenceMinutes: post.time_difference_minutes,
        locationStatus: post.location_status,
      })),
    });

    const { data: inserted, error: insertError } =
      await supabaseAdmin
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
            embedding_model: EMBEDDING.model,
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
        members.map((member) => member.id),
      );

    if (linkError) throw new Error(linkError.message);

    console.log("[FUSION CLUSTER]", {
      incidentId,
      reportIds: members.map((member) => member.id),
      reportCount: members.length,
      hazardType,
      socialEvidenceCount: socialEvidence.length,
    });

    created += 1;
  }

  return {
    reportsAnalysed: reports.length,
    embeddingsCreated: freshVectors.size,
    incidents: created,
    socialPostsAnalysed: social.posts.length,
    socialPostsMatched,
  };
}
