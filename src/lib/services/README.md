# Analysis services (placeholders)

Phase 1 stores citizen reports only. Each file here is an intentionally empty
seam for a later phase, so the pipeline can grow without restructuring the app:

```
Citizen Reports + Social Media + Images
        -> AI Analysis (nlp, severity, imageClassification, socialMedia)
        -> Incident Fusion (similarity, incidentFusion)
        -> Severity + Confidence (severity, confidence)
        -> GIS Monitoring (monitoring)
```

| File                     | Phase | Responsibility                                     |
| ------------------------ | ----- | -------------------------------------------------- |
| `nlp.ts`                 | 2     | Multilingual text normalisation and embeddings      |
| `similarity.ts`          | 2     | Cross-language semantic similarity / duplicates     |
| `incidentFusion.ts`      | 2     | Time + location clustering into incidents           |
| `severity.ts`            | 3     | AI severity scoring of a complaint                  |
| `imageClassification.ts` | 3     | Hazard classification of uploaded images            |
| `socialMedia.ts`         | 4     | Social-media text ingestion and analysis            |
| `confidence.ts`          | 4     | Explainable incident confidence scoring             |
| `monitoring.ts`          | 4     | 5-minute report-growth monitoring                   |

Nothing here is wired into the UI yet.
