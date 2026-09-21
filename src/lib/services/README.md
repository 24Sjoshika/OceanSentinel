# Analysis services

```
Citizen Reports + Social Media + Images
        -> AI Analysis (nlp, severity, imageClassification, socialMedia)
        -> Incident Fusion (similarity, incidentFusion)
        -> Severity + Confidence (severity, confidence)
        -> GIS Monitoring (monitoring)
```

| File                        | Phase  | Status      | Responsibility                                                          |
| --------------------------- | ------ | ----------- | ----------------------------------------------------------------------- |
| `nlp.server.ts`             | 2      | implemented | Real multilingual embeddings via the Lovable AI gateway + hazard typing  |
| `similarity.ts`             | 2      | implemented | Semantic + geographic + temporal relatedness scoring (pure functions)   |
| `incidentFusion.server.ts`  | 2      | implemented | Pairwise comparison, union-find clustering, incident rebuild            |
| `severity.ts`               | 2 (3)  | prototype   | Rule-based severity indicator; image evidence plugs in at Phase 3       |
| `confidence.ts`             | 2      | implemented | Explainable weighted confidence + evidence checklist                    |
| `monitoring.ts`             | 2      | implemented | 5-minute report-growth buckets and incident status rules                |
| `imageClassification.ts`    | 3      | placeholder | Hazard classification of uploaded images                                |
| `socialMedia.ts`            | 4      | placeholder | Social-media text ingestion and analysis                                |

All thresholds, weights and windows live in `src/lib/fusion-config.ts`.

Files ending in `.server.ts` never reach the browser bundle; components call
the server functions in `src/lib/incidents.functions.ts`.
