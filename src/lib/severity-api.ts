import { z } from "zod";
import { HAZARD_TYPES } from "./fusion-config";
import { severityFor } from "./services/incidentMetrics";

const inputSchema = z
  .object({
    hazardType: z.enum(HAZARD_TYPES),
    reportCount: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    growthDelta: z
      .number()
      .int()
      .min(-Number.MAX_SAFE_INTEGER)
      .max(Number.MAX_SAFE_INTEGER)
      .default(0),
  })
  .strict();

export async function handleSeverityApi(request: Request) {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Use POST." },
      { status: 405, headers: { Allow: "POST" } },
    );
  }
  const content = await request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    if (content) {
      for (;;) {
        const { done, value } = await content.read();
        if (done) break;
        length += value.byteLength;
        if (length > 4096) {
          await content.cancel();
          return Response.json(
            { error: "Request exceeds 4 KB." },
            { status: 413 },
          );
        }
        chunks.push(value);
      }
    }
    const body = await new Response(
      new Blob(chunks.map((chunk) => Uint8Array.from(chunk))),
    ).json();
    const result = inputSchema.safeParse(body);
    if (result.success) {
      const { hazardType, reportCount, growthDelta } = result.data;
      return Response.json(severityFor(hazardType, reportCount, growthDelta));
    }
  } catch {
    return Response.json(
      { error: "Expected a valid JSON body." },
      { status: 400 },
    );
  }
  return Response.json(
    {
      error:
        "Provide a valid hazardType, positive integer reportCount and optional integer growthDelta.",
    },
    { status: 400 },
  );
}
