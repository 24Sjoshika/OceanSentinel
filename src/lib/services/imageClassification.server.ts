import {
  InferenceClient,
  InferenceClientProviderApiError,
} from "@huggingface/inference";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { MAX_IMAGE_BYTES, IMAGE_BUCKET } from "@/lib/reports";
import {
  IMAGE_CLASSIFICATION_CANDIDATES,
  IMAGE_CLASSIFICATION_DISCLAIMER,
} from "./imageClassification";

const IMAGE_CLASSIFICATION_MODEL = "Qwen/Qwen2.5-VL-7B-Instruct";
const IMAGE_CLASSIFICATION_PROVIDER = "featherless-ai";

function isSupportedImagePath(path: string): boolean {
  return (
    path.length <= 1024 &&
    !path.startsWith("/") &&
    !path.includes("\\") &&
    !path.split("/").includes("..")
  );
}

function detectImageMimeType(bytes: Uint8Array): "image/jpeg" | "image/png" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  return null;
}

export async function classifyReportImage(reportId: number) {
  const { data: report, error: reportError } = await supabaseAdmin
    .from("reports")
    .select("id, image_path")
    .eq("id", reportId)
    .maybeSingle();

  if (reportError) {
    throw new Error(`Failed to load report image reference: ${reportError.message}`);
  }

  if (!report) {
    throw new Error("Report not found.");
  }

  if (!report.image_path) {
    throw new Error("This report does not have an image to analyze.");
  }

  if (!isSupportedImagePath(report.image_path)) {
    throw new Error("The stored image reference is invalid.");
  }

  const { data: image, error: imageError } = await supabaseAdmin.storage
    .from(IMAGE_BUCKET)
    .download(report.image_path);

  if (imageError) {
    throw new Error(`Could not load the report image: ${imageError.message}`);
  }

  if (image.size === 0) {
    throw new Error("The stored report image is empty.");
  }

  if (image.size > MAX_IMAGE_BYTES) {
    throw new Error("The stored report image exceeds the 5 MB analysis limit.");
  }

  const imageBuffer = await image.arrayBuffer();
  const imageBytes = new Uint8Array(imageBuffer);
  const mimeType = detectImageMimeType(imageBytes);

  if (!mimeType) {
    throw new Error("Unsupported image format. Only JPEG and PNG images can be analyzed.");
  }

  const token = process.env["HF_TOKEN"];

  if (!token) {
    throw new Error("Image classification is not configured. Set HF_TOKEN on the server.");
  }

  const imageDataUrl = `data:${mimeType};base64,${Buffer.from(imageBuffer).toString("base64")}`;
  let response;

  try {
    response = await new InferenceClient(token).chatCompletion({
      model: IMAGE_CLASSIFICATION_MODEL,
      provider: IMAGE_CLASSIFICATION_PROVIDER,
      messages: [
        {
          role: "system",
          content:
            "Classify the image into exactly one allowed category. Return only a JSON object with one property named category, whose value is exactly one of the supplied category IDs. Do not include a score, explanation, markdown, or any other text.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Choose exactly one category ID from this list: ${IMAGE_CLASSIFICATION_CANDIDATES.map(
                ({ category, label }) => `${category} (${label})`,
              ).join(", ")}.`,
            },
            {
              type: "image_url",
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
      temperature: 0,
      max_tokens: 80,
    });
  } catch (error) {
    if (error instanceof InferenceClientProviderApiError) {
      const responseBody =
        typeof error.httpResponse.body === "string"
          ? error.httpResponse.body
          : JSON.stringify(error.httpResponse.body);
      const providerFailure = `${error.message} ${responseBody}`;

      if (
        error.httpResponse.status === 402 ||
        error.httpResponse.status === 403 ||
        /credit|billing|payment required|permission denied|access denied/i.test(
          providerFailure,
        )
      ) {
        throw new Error("AI image analysis unavailable — provider credits required.");
      }
    }

    const detail = error instanceof Error ? error.message : "Unknown inference error.";
    throw new Error(
      `Hugging Face Inference Provider ${IMAGE_CLASSIFICATION_PROVIDER} could not classify this image using ${IMAGE_CLASSIFICATION_MODEL}. Check HF_TOKEN Inference Providers access, provider availability, and account credits. Details: ${detail}`,
    );
  }

  const categoryContent = response.choices[0]?.message.content;

  if (!categoryContent) {
    throw new Error("Image classification model returned an empty response.");
  }

  let parsedResponse: unknown;

  try {
    parsedResponse = JSON.parse(categoryContent);
  } catch {
    throw new Error("Image classification model returned an invalid response format.");
  }

  if (
    typeof parsedResponse !== "object" ||
    parsedResponse === null ||
    !("category" in parsedResponse) ||
    Object.keys(parsedResponse).length !== 1 ||
    typeof parsedResponse.category !== "string"
  ) {
    throw new Error("Image classification model response must contain one category ID.");
  }

  const matchedCandidate = IMAGE_CLASSIFICATION_CANDIDATES.find(
    ({ category }) => category === parsedResponse.category,
  );

  if (!matchedCandidate) {
    throw new Error("Image classification model returned an unsupported category.");
  }

  const matchedCategory = matchedCandidate.category;
  const analyzedAt = new Date().toISOString();
  const { data: updatedReport, error: updateError } = await supabaseAdmin
    .from("reports")
    .update({
      image_category: matchedCategory,
      image_score: null,
      image_analyzed_at: analyzedAt,
    })
    .eq("id", reportId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    throw new Error(`Failed to save image analysis: ${updateError.message}`);
  }

  if (!updatedReport) {
    throw new Error("Report was not available to save the image analysis.");
  }

  return {
    reportId,
    category: matchedCategory,
    score: null,
    analyzedAt,
    disclaimer: IMAGE_CLASSIFICATION_DISCLAIMER,
  };
}
