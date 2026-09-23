/**
 * Phase 2 — multilingual text representation (server only).
 *
 * WHAT IS ACTUALLY RUNNING: complaint text is sent to a real multilingual
 * embedding model (`google/gemini-embedding-2`) through the Lovable AI gateway
 * and the returned vector is stored in `reports.embedding` (pgvector). Meaning
 * is therefore compared across languages by vectors, not by keyword matching.
 *
 * The original complaint text and the citizen's selected language are never
 * modified or translated — the embedding is stored alongside them.
 *
 * Swapping models means changing `EMBEDDING` in src/lib/fusion-config.ts; the
 * rest of the pipeline only sees `number[]`.
 */

import { EMBEDDING, HAZARD_TYPES, type HazardType } from "@/lib/fusion-config";
import { cosineSimilarity } from "./similarity";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/embeddings";

function l2Normalize(vector: number[]) {
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return norm === 0 ? vector : vector.map((v) => v / norm);
}

/** Embeds a batch of texts in one gateway call. Order is preserved. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI gateway key is not configured on the server.");

  const response = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: EMBEDDING.model,
      input: texts,
      dimensions: EMBEDDING.dimensions,
    }),
  });

  if (response.status === 429)
    throw new Error("AI rate limit reached — try the analysis again shortly.");
  if (response.status === 402) throw new Error("AI credits exhausted for this workspace.");
  if (!response.ok) {
    throw new Error(`Embedding request failed (${response.status}): ${await response.text()}`);
  }

  const payload = (await response.json()) as { data?: { embedding: number[] }[] };
  const vectors = payload.data?.map((d) => l2Normalize(d.embedding)) ?? [];
  if (vectors.length !== texts.length) {
    throw new Error("Embedding response did not match the number of inputs.");
  }
  return vectors;
}

/**
 * Hazard category descriptors. A report's hazard type is the descriptor with
 * the highest cosine similarity — the same multilingual vector space, so a
 * Tamil or Kannada complaint is classified without translation.
 */
const HAZARD_DESCRIPTORS: Record<HazardType, string> = {
  oil_spill:
    "An oil spill: oily, greasy, black or dark brown substance, fuel film or oil slick floating on the sea water.",
  plastic_pollution:
    "Plastic and garbage pollution: plastic bottles, bags, packaging, nets and solid waste floating in the sea or piled on the beach.",
  high_waves: "Dangerously high waves, strong swell surge and rough sea crossing the shoreline.",
  coastal_flooding:
    "Sea water flooding coastal roads, houses and low-lying land; inundation of the coastal area.",
  dead_marine_life:
    "Dead fish, dead turtles or other dead marine animals washed ashore or floating in the water.",
  coastal_erosion:
    "Coastal erosion: the beach or shoreline is being eaten away, sand loss and collapsing embankments.",
  other: "Some other ocean or coastal hazard that does not match the known categories.",
};

let descriptorCache: { type: HazardType; vector: number[] }[] | null = null;

async function hazardVectors() {
  if (descriptorCache) return descriptorCache;
  const types = [...HAZARD_TYPES];
  const vectors = await embedTexts(types.map((t) => HAZARD_DESCRIPTORS[t]));
  descriptorCache = types.map((type, index) => ({ type, vector: vectors[index] ?? [] }));
  return descriptorCache;
}

/** Nearest hazard category for an already-embedded complaint. */
export async function classifyHazard(embedding: number[]) {
  const descriptors = await hazardVectors();
  let best: { type: HazardType; score: number } = { type: "other", score: -1 };
  for (const descriptor of descriptors) {
    const score = cosineSimilarity(embedding, descriptor.vector);
    if (score > best.score) best = { type: descriptor.type, score };
  }
  return best;
}
