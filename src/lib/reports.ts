import { supabase } from "@/integrations/supabase/client";

/**
 * Phase 1 data access for citizen hazard reports.
 * Later phases (NLP, fusion, severity) plug in through src/lib/services/*.
 */

export const IMAGE_BUCKET = "report-images";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png"] as const;

/** Add a new language here and the whole app picks it up. */
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "kn", label: "Kannada" },
  { code: "te", label: "Telugu" },
  { code: "ta", label: "Tamil" },
] as const;

export const STATUSES = ["pending", "verified", "resolved"] as const;
export type ReportStatus = (typeof STATUSES)[number];

export type Report = {
  id: number;
  description: string;
  language: string;
  latitude: number;
  longitude: number;
  image_path: string | null;
  status: string;
  reported_at: string;
  created_at: string;
  /** Phase 2: set once analysis associates the report with an incident. */
  incident_id?: number | null;
  hazard_type?: string | null;
  is_demo?: boolean;
};


export type NewReport = {
  description: string;
  language: string;
  latitude: number;
  longitude: number;
  image: File | null;
};

export function languageLabel(code: string) {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

export function formatCoords(lat: number, lng: number) {
  return `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`;
}

export type FieldErrors = {
  description?: string;
  language?: string;
  latitude?: string;
  longitude?: string;
  image?: string;
};

export function validateReport(input: {
  description: string;
  language: string;
  latitude: string;
  longitude: string;
  image: File | null;
}) {
  const errors: FieldErrors = {};

  if (input.description.trim().length < 10) {
    errors.description = "Please describe the hazard in at least 10 characters.";
  }
  if (!LANGUAGES.some((l) => l.code === input.language)) {
    errors.language = "Select a language.";
  }

  const lat = Number(input.latitude);
  const lng = Number(input.longitude);
  if (input.latitude.trim() === "" || Number.isNaN(lat) || lat < -90 || lat > 90) {
    errors.latitude = "Latitude must be a number between -90 and 90.";
  }
  if (input.longitude.trim() === "" || Number.isNaN(lng) || lng < -180 || lng > 180) {
    errors.longitude = "Longitude must be a number between -180 and 180.";
  }

  if (input.image) {
    if (!ALLOWED_IMAGE_TYPES.includes(input.image.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      errors.image = "Only JPG, JPEG or PNG images are accepted.";
    } else if (input.image.size > MAX_IMAGE_BYTES) {
      errors.image = "Image must be smaller than 5 MB.";
    }
  }

  return { errors, valid: Object.keys(errors).length === 0, lat, lng };
}

/** Never trust the uploaded filename — build a safe one. */
function safeImageName(file: File) {
  const ext = file.type === "image/png" ? "png" : "jpg";
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${id}.${ext}`;
}

export async function uploadReportImage(file: File) {
  const path = safeImageName(file);
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(`Image upload failed: ${error.message}`);
  return path;
}

export async function createReport(input: NewReport): Promise<Report> {
  let imagePath: string | null = null;
  if (input.image) imagePath = await uploadReportImage(input.image);

  const { data, error } = await supabase
    .from("reports")
    .insert({
      description: input.description.trim(),
      language: input.language,
      latitude: input.latitude,
      longitude: input.longitude,
      image_path: imagePath,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Report;
}

export async function fetchReports(): Promise<Report[]> {
  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, description, language, latitude, longitude, image_path, status, reported_at, created_at, incident_id, hazard_type, is_demo",
    )

    .order("reported_at", { ascending: false })
    .limit(500);

  if (error) throw new Error(error.message);
  return (data ?? []) as Report[];
}

export async function fetchReport(id: number): Promise<Report | null> {
  const { data, error } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Report) ?? null;
}

/** Images live in a private bucket, so previews use short-lived signed links. */
export async function signedImageUrl(path: string) {
  const { data, error } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrl(path, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export const reportsQuery = {
  queryKey: ["reports"] as const,
  queryFn: fetchReports,
};
