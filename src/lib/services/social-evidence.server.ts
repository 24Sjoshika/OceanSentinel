import { FUSION, SOCIAL_MATCH } from "@/lib/fusion-config";
import type { SocialMediaEvidence } from "@/lib/incidents";
import type { BlueskyPost } from "./bluesky.server";
import { embedTexts } from "./nlp.server";
import { cosineSimilarity } from "./similarity";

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
export function matchSocialPosts(
  posts: BlueskyPost[],
  postEmbeddings: number[][],
  members: { reportedAt: string; embedding: number[] }[],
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

      const timeDifferenceMinutes = Math.abs(postTimestamp - reportTimestamp) / 60_000;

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
      time_difference_minutes: Number(bestTimeDifferenceMinutes.toFixed(1)),
      location_status: "unavailable",
      verification_status: "unverified",
    };

    const previous = bestByUri.get(post.uri);

    if (!previous || evidence.semantic_similarity > previous.semantic_similarity) {
      bestByUri.set(post.uri, evidence);
    }
  }

  return [...bestByUri.values()]
    .sort((a, b) => b.semantic_similarity - a.semantic_similarity)
    .slice(0, 5);
}

/**
 * Fetch public social posts and create embeddings.
 * If the external feed or embedding API fails, citizen-report fusion continues.
 */
export async function loadSocialMediaEvidence() {
  try {
    const { fetchBlueskyHazardPosts } = await import("@/lib/services/bluesky.server");

    const cutoff = Date.now() - FUSION.lookbackHours * 60 * 60 * 1000;

    const posts = (await fetchBlueskyHazardPosts())
      .filter((post) => {
        const timestamp = new Date(post.createdAt).getTime();

        return Number.isFinite(timestamp) && timestamp >= cutoff;
      })
      .slice(0, 20);

    if (posts.length === 0) {
      return {
        posts: [],
        embeddings: [],
        available: true,
      };
    }

    const embeddings = await embedTexts(posts.map((post) => post.text));

    return { posts, embeddings, available: true };
  } catch (error) {
    console.error(
      "[FUSION] Social-media analysis unavailable; continuing citizen analysis:",
      error,
    );

    return {
      posts: [],
      embeddings: [],
      available: false,
    };
  }
}
