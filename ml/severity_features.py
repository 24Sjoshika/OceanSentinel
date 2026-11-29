"""Shared severity feature mapping for data generation and experiments."""

HAZARDS = {
    "oil_spill": 0.85, "plastic_pollution": 0.45, "high_waves": 0.80,
    "coastal_flooding": 0.80, "dead_marine_life": 0.60,
    "coastal_erosion": 0.50, "other": 0.40,
}
BANDS = ["low", "moderate", "high", "critical"]
REPORT_CAP = 12
GROWTH_CAP = 6


def severity_features(hazard, report_count, growth):
    return [
        HAZARDS.get(hazard, HAZARDS["other"]),
        max(0, min(report_count, REPORT_CAP)) / REPORT_CAP,
        max(-GROWTH_CAP, min(growth, GROWTH_CAP)) / GROWTH_CAP,
    ]


def model_artifact(model):
    return {
        "bands": BANDS,
        "hazardWeights": HAZARDS,
        "reportCap": REPORT_CAP,
        "growthCap": GROWTH_CAP,
        "weights": model.coef_.round(7).tolist(),
        "bias": model.intercept_.round(7).tolist(),
    }
