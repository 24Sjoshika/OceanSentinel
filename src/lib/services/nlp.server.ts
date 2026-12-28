/**
 * Phase 2 — multilingual text representation (server only).
 *
 * The configured endpoint returns multilingual embeddings for complaint text.
 * The vector is stored in `reports.embedding` (pgvector), where it can be
 * compared with vectors from other languages.
 *
 * The original complaint text and the citizen's selected language are never
 * modified or translated — the embedding is stored alongside them.
 *
 * Swapping models means changing `EMBEDDING` in src/lib/fusion-config.ts; the
 * rest of the pipeline only sees `number[]`.
 */

import { EMBEDDING, HAZARD_TYPES, type HazardType } from "@/lib/fusion-config";
import { cosineSimilarity } from "./similarity";

const GEMINI_MODEL = `models/${EMBEDDING.model.replace(/^google\//, "")}`;
const GEMINI_BATCH_SIZE = 50;

function gatewayConfigured() {
  return Boolean(process.env["EMBEDDING_API_URL"] && process.env["EMBEDDING_API_KEY"]);
}

export function embeddingModelId() {
  return !gatewayConfigured() && process.env["GEMINI_API_KEY"]
    ? `${EMBEDDING.model}:classification-v1`
    : EMBEDDING.model;
}

function l2Normalize(vector: number[]) {
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return norm === 0 ? vector : vector.map((v) => v / norm);
}

function checkedVectors(vectors: number[][], count: number) {
  if (
    vectors.length !== count ||
    vectors.some(
      (vector) =>
        !Array.isArray(vector) ||
        vector.length !== EMBEDDING.dimensions ||
        !vector.every(Number.isFinite) ||
        !vector.some((value) => value !== 0),
    )
  ) {
    throw new Error("The embedding service returned an invalid set of vectors.");
  }
  return vectors.map(l2Normalize);
}

async function embedWithGemini(texts: string[], apiKey: string) {
  const vectors: number[][] = [];
  for (let offset = 0; offset < texts.length; offset += GEMINI_BATCH_SIZE) {
    const batch = texts.slice(offset, offset + GEMINI_BATCH_SIZE);
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${GEMINI_MODEL}:batchEmbedContents`,
      {
        method: "POST",
        headers: { "x-goog-api-key": apiKey, "content-type": "application/json" },
        body: JSON.stringify({
          requests: batch.map((text) => ({
            model: GEMINI_MODEL,
            content: {
              parts: [
                { text: `task: classification | query: ${text.replace(/^\[DEMO\]\s*/i, "")}` },
              ],
            },
            outputDimensionality: EMBEDDING.dimensions,
          })),
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (response.status === 429) {
      throw new Error("The embedding service has reached its quota. Try again after it resets.");
    }
    if (!response.ok) {
      throw new Error(
        `The embedding service could not process this batch (HTTP ${response.status}).`,
      );
    }
    const payload = (await response.json()) as { embeddings?: { values: number[] }[] };
    vectors.push(
      ...checkedVectors(payload.embeddings?.map(({ values }) => values) ?? [], batch.length),
    );
  }
  return vectors;
}

/** Embeds report text and class descriptions in the same vector space. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const endpoint = process.env["EMBEDDING_API_URL"];
  const apiKey = process.env["EMBEDDING_API_KEY"];
  if (!endpoint || !apiKey) {
    const geminiKey = process.env["GEMINI_API_KEY"];
    if (geminiKey) return embedWithGemini(texts, geminiKey);
    throw new Error(
      "Incident analysis needs a server-side Gemini key or a configured embedding gateway.",
    );
  }

  const response = await fetch(endpoint, {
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
  return checkedVectors(payload.data?.map(({ embedding }) => embedding) ?? [], texts.length);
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
