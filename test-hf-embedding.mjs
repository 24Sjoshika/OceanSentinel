const token = process.env.HF_TOKEN;

if (!token) {
  throw new Error("HF_TOKEN is missing from .env");
}

const model = "google/embeddinggemma-300m";

const texts = [
  "An oily film is floating on the seawater near the beach.",
  "ಸಮುದ್ರದ ನೀರಿನ ಮೇಲೆ ಎಣ್ಣೆಯ ಪದರ ತೇಲುತ್ತಿದೆ.",
];

const response = await fetch(
  `https://router.huggingface.co/hf-inference/models/${model}/pipeline/feature-extraction`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: texts.map((text) => `task: clustering | query: ${text}`),
    }),
  },
);

const resultText = await response.text();

if (!response.ok) {
  console.error("Hugging Face error:", response.status);
  console.error(resultText.slice(0, 600));
  process.exit(1);
}

const result = JSON.parse(resultText);

const vectors = Array.isArray(result) ? result : result.embeddings;

if (
  !Array.isArray(vectors) ||
  vectors.length !== 2 ||
  !vectors.every((v) => Array.isArray(v) && v.length === 768)
) {
  throw new Error("Unexpected embedding response or vector dimensions.");
}

console.log("Model:", model);
console.log("English vector dimensions:", vectors[0].length);
console.log("Kannada vector dimensions:", vectors[1].length);
console.log("Both embeddings generated successfully!");
