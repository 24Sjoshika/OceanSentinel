import severityArtifact from "../models/severity.json?raw";

type AnalysisCounts = { reportsAnalysed: number; embeddingsCreated: number; incidents: number };

export async function observeAnalysis(run: () => Promise<AnalysisCounts>) {
  const started = performance.now();
  const runId = crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(severityArtifact));
  const modelSha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const fields = () => ({
    event: "incident_analysis",
    runId,
    timestamp: new Date().toISOString(),
    durationMs: Number((performance.now() - started).toFixed(2)),
    model: "severity_logistic_regression",
    modelSha256,
  });

  try {
    const result = await run();
    console.info(JSON.stringify({ ...fields(), status: "ok", ...result }));
    return result;
  } catch (error) {
    console.error(JSON.stringify({ ...fields(), status: "error", errorCode: "analysis_failed" }));
    throw error;
  }
}
