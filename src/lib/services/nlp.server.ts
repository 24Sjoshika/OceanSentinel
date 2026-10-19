
/**
 * Phase 2 — multilingual text representation (server only).
 *
 * Provider: Google Gemini API
 * Model: gemini-embedding-001
 * Dimensions: 768
 *
 * Original complaint text and selected language are preserved.
 * The model creates multilingual semantic vectors; it does not translate
 * or modify the submitted complaint.
 */

import {
  EMBEDDING,
  HAZARD_TYPES,
  type HazardType,
} from "@/lib/fusion-config";
import { cosineSimilarity } from "./similarity";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent";

const BATCH_SIZE = 16;

function l2Normalize(vector: number[]): number[] {
  const norm = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );

  if (!Number.isFinite(norm) || norm === 0) {
    throw new Error("Gemini returned an invalid embedding vector.");
  }

  return vector.map((value) => value / norm);
}

async function requestOneEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env["GEMINI_API_KEY"];

  if (!apiKey) {
    throw new Error(
      "Gemini API key is missing. Check GEMINI_API_KEY in your server environment.",
    );
  }

  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      content: {
        parts: [{ text }],
      },
      taskType: "CLUSTERING",
      outputDimensionality: EMBEDDING.dimensions,
    }),
  });

  if (response.status === 400) {
    const details = (await response.text()).slice(0, 300);
    throw new Error(
      `Gemini rejected the embedding request. Check the model and request settings. ${details}`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      "Gemini authentication or access failed. Check that GEMINI_API_KEY is valid and the model is available to your project.",
    );
  }

  if (response.status === 429) {
    throw new Error(
      "Gemini API quota or rate limit reached. Check your Google AI Studio usage and retry when permitted.",
    );
  }

  if (!response.ok) {
    const details = (await response.text()).slice(0, 300);
    throw new Error(
      `Gemini embedding request failed (${response.status}): ${details}`,
    );
  }

  const payload: unknown = await response.json();

  const values = (
    payload as { embedding?: { values?: unknown } }
  )?.embedding?.values;

  if (
    !Array.isArray(values) ||
    values.length !== EMBEDDING.dimensions ||
    !values.every(
      (value) =>
        typeof value === "number" && Number.isFinite(value),
    )
  ) {
    throw new Error(
      `Gemini did not return a valid ${EMBEDDING.dimensions}-dimensional embedding.`,
    );
  }

  return l2Normalize(values as number[]);
}

/** Embeds texts in batches. The original order is preserved. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const result: number[][] = [];

  // Requests are sequential to avoid overwhelming the API quota.
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const batch = texts.slice(start, start + BATCH_SIZE);

    for (const text of batch) {
      result.push(await requestOneEmbedding(text));
    }
  }

  return result;
}

/**
 * Hazard category descriptions.
 * A complaint is compared with these descriptions in the same
 * multilingual embedding space.
 */
const HAZARD_DESCRIPTORS: Record<HazardType, string> = {
  oil_spill:
    "An oil spill: oily, greasy, black or dark brown substance, fuel film or oil slick floating on seawater.",

  plastic_pollution:
    "Plastic and garbage pollution: plastic bottles, bags, packaging, fishing nets and solid waste floating in the sea or piled on the beach.",

  high_waves:
    "Dangerously high waves, strong swell, storm surge and rough sea crossing the shoreline.",

  coastal_flooding:
    "Seawater flooding coastal roads, houses and low-lying land; inundation of the coastal area.",

  dead_marine_life:
    "Dead fish, dead turtles or other dead marine animals washed ashore or floating in the water.",

  coastal_erosion:
    "Coastal erosion: the beach or shoreline is being worn away, sand loss and collapsing coastal embankments.",

  other:
    "An ocean or coastal hazard that does not match the known categories.",
};

let descriptorCache:
  | { type: HazardType; vector: number[] }[]
  | null = null;

async function hazardVectors() {
  if (descriptorCache) return descriptorCache;

  const types = [...HAZARD_TYPES];
  const vectors = await embedTexts(
    types.map((type) => HAZARD_DESCRIPTORS[type]),
  );

  descriptorCache = types.map((type, index) => ({
    type,
    vector: vectors[index]!,
  }));

  return descriptorCache;
}

/** Finds the nearest hazard category for a complaint embedding. */
export async function classifyHazard(embedding: number[]) {
  if (embedding.length !== EMBEDDING.dimensions) {
    throw new Error(
      "Cannot classify an embedding with the wrong dimensions.",
    );
  }

  const descriptors = await hazardVectors();

  let best: { type: HazardType; score: number } = {
    type: "other",
    score: -1,
  };

  for (const descriptor of descriptors) {
    const score = cosineSimilarity(embedding, descriptor.vector);

    if (Number.isFinite(score) && score > best.score) {
      best = { type: descriptor.type, score };
    }
  }

  return best;
}
