/**
 * Phase 3 zero-shot image classification metadata.
 * The hosted model call and Supabase access live in imageClassification.server.ts.
 */
export const IMAGE_CLASSIFICATION_PHASE = 3 as const;

export const IMAGE_CLASSIFICATION_CANDIDATES = [
  { category: "possible_oil_spill", label: "possible oil spill" },
  {
    category: "marine_plastic_or_floating_waste",
    label: "marine plastic or floating waste",
  },
  { category: "algal_bloom", label: "algal bloom" },
  { category: "coastal_flooding", label: "coastal flooding" },
  {
    category: "strong_waves_or_rough_sea",
    label: "strong waves or rough sea",
  },
  { category: "other_or_unclear_image", label: "other or unclear image" },
] as const;

export type ImageHazardCategory = (typeof IMAGE_CLASSIFICATION_CANDIDATES)[number]["category"];

export const IMAGE_CLASSIFICATION_DISCLAIMER =
  "AI-generated visual evidence only; not a verified hazard or official severity.";
