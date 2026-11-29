const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

function loadTypeScript(file) {
  const source = readFileSync(file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)((id) => {
    const target = id.startsWith("@/")
      ? path.resolve(root, "src", id.slice(2))
      : path.resolve(path.dirname(file), id);
    if (target.endsWith("?raw")) return readFileSync(target.slice(0, -4), "utf8");
    if (target.endsWith(".json")) return require(target);
    return loadTypeScript(target + ".ts");
  }, module, module.exports);
  return module.exports;
}

const { severityFor, confidenceFor } = loadTypeScript(
  path.join(root, "src/lib/services/incidentMetrics.ts"),
);
const { relatedness } = loadTypeScript(path.join(root, "src/lib/services/similarity.ts"));
const { observeAnalysis } = loadTypeScript(
  path.join(root, "src/lib/services/analysis-monitor.server.ts"),
);

test("deployed severity reaches baseline accuracy on the held-out split", () => {
  const lines = readFileSync(path.join(root, "ml/severity.csv"), "utf8").trim().split(/\r?\n/);
  const counts = new Map();
  for (const line of lines.slice(1)) {
    const [split, hazard, reports, growth, band] = line.split(",");
    if (split !== "test") continue;
    const prediction = severityFor(hazard, Number(reports), Number(growth));
    assert(prediction.score >= 0 && prediction.score <= 1);
    const [correct, total] = counts.get(band) ?? [0, 0];
    counts.set(band, [correct + Number(band === prediction.band), total + 1]);
  }
  assert.equal([...counts.values()].reduce((sum, [, total]) => sum + total, 0), 400);
  assert.equal(counts.size, 4);
  const recalls = [...counts.values()].map(([correct, total]) => correct / total);
  assert(recalls.reduce((sum, recall) => sum + recall, 0) / recalls.length > 0.8);
});

test("grouping gates and confidence retain semantic, location and time evidence", () => {
  const report = { latitude: 13.08, longitude: 80.27, embedding: [1, 0],
    reportedAt: "2026-11-29T00:00:00Z" };
  assert(relatedness(report, { ...report, latitude: 13.09 }).related);
  assert.equal(relatedness(report, { ...report, latitude: 14 }).rejectedBy, "distance");
  assert.equal(relatedness(report, { ...report, reportedAt: "2026-11-29T04:00:00Z" }).rejectedBy, "time");
  assert.equal(relatedness(report, { ...report, embedding: [0, 1] }).rejectedBy, "semantic");
  const { score, evidence } = confidenceFor({ semantic: 0.8, location: 0.7, time: 0.6,
    reportCount: 3, maxDistanceKm: 1, maxMinutesApart: 20 });
  assert(Math.abs(score - (0.3 * 0.8 + 0.25 * 0.7 + 0.2 * 0.6 + 0.25 * 0.75)) < 1e-12);
  assert.equal(evidence.length, 4);
});

test("analysis logs model hash, latency, counts and a sanitized failure", async (t) => {
  const info = t.mock.method(console, "info", () => {});
  const error = t.mock.method(console, "error", () => {});
  const counts = { reportsAnalysed: 3, embeddingsCreated: 1, incidents: 2 };
  assert.deepEqual(await observeAnalysis(async () => counts), counts);
  const success = JSON.parse(info.mock.calls[0].arguments[0]);
  assert.equal(success.status, "ok");
  assert.equal(success.reportsAnalysed, 3);
  assert(success.durationMs >= 0);
  const model = readFileSync(path.join(root, "src/lib/models/severity.json"));
  assert.equal(success.modelSha256, createHash("sha256").update(model).digest("hex"));
  await assert.rejects(observeAnalysis(async () => { throw new Error("private failure detail"); }));
  const failure = JSON.parse(error.mock.calls[0].arguments[0]);
  assert.equal(failure.status, "error");
  assert.equal(failure.errorCode, "analysis_failed");
  assert(!JSON.stringify(failure).includes("private failure detail"));
});
