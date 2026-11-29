import model from "../models/severity.json";

export type SeverityBand = "critical" | "high" | "moderate" | "low";

export function severityFor(hazardType: string, reportCount: number, growthDelta = 0) {
  const weight = Object.hasOwn(model.hazardWeights, hazardType)
    ? model.hazardWeights[hazardType as keyof typeof model.hazardWeights]
    : model.hazardWeights.other;
  const volume = Math.max(0, Math.min(reportCount, model.reportCap)) / model.reportCap;
  const growth = Math.max(-model.growthCap, Math.min(growthDelta, model.growthCap)) /
    model.growthCap;
  const logits = model.weights.map(
    ([hazard, reports, recent], index) =>
      hazard! * weight + reports! * volume + recent! * growth + model.bias[index]!,
  );
  const maximum = Math.max(...logits);
  const masses = logits.map((value) => Math.exp(value - maximum));
  const total = masses.reduce((sum, mass) => sum + mass, 0);
  const score = masses.reduce((sum, mass, index) => sum + mass * index, 0) /
    (total * (model.bands.length - 1));

  return {
    score,
    band: model.bands[logits.indexOf(maximum)] as SeverityBand,
    explanation:
      `Synthetic-data severity model using hazard type, ${reportCount} report(s), ` +
      `and a ${growthDelta >= 0 ? "+" : ""}${growthDelta} change between the latest five-minute windows.`,
  };
}
