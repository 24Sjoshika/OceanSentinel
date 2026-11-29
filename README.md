# OceanSentinel — Phases 1–3

An AI-ready web platform for multisource ocean-hazard detection and monitoring.

- **Phase 1 — core platform:** multilingual citizen reporting, safe image upload, a
  reports dashboard, a spatial database and an interactive GIS map.
- **Phase 2 — incident intelligence:** real multilingual embeddings, grouping of
  related reports into incidents, severity, explainable confidence, incident status
  evolution, five-minute report-growth monitoring and incident map markers.
- **Phase 3 — image evidence:** admin-triggered zero-shot classification of
  report photos through a hosted inference API.

Social-media ingestion remains planned for Phase 4.

## Stack actually used in this deployment

This project runs on the Lovable stack, which hosts a React frontend and a
managed PostgreSQL + PostGIS backend together. The Python/FastAPI process from
the original brief is replaced by TypeScript server-side data access against the
same database, because the hosting environment runs a JavaScript server runtime.

| Layer      | Technology                                             |
| ---------- | ------------------------------------------------------ |
| Frontend   | React 19, Vite, TanStack Router/Query, Tailwind CSS v4 |
| Map / GIS  | Leaflet.js + react-leaflet, OpenStreetMap tiles        |
| Backend    | TanStack Start server runtime (Lovable Cloud)          |
| Database   | PostgreSQL 15 + PostGIS (`geography(Point,4326)`)      |
| Storage    | Private object storage bucket for hazard photos        |
| Validation | Client-side validators + database constraints          |

## Data model

`public.reports`

| Column              | Type                        | Notes                                               |
| ------------------- | --------------------------- | --------------------------------------------------- |
| `id`                | bigserial                   | Report ID shown in the UI                           |
| `description`       | text                        | Complaint text                                      |
| `language`          | text                        | `en`, `hi`, `kn`, `te`, `ta`, …                     |
| `latitude`          | double precision            |                                                     |
| `longitude`         | double precision            |                                                     |
| `geom`              | geography(Point, 4326)      | Filled by trigger from lat/lng                      |
| `image_path`        | text (nullable)             | Object-storage reference                            |
| `image_category`    | text (nullable)             | AI-generated visual category; not a verified hazard |
| `image_score`       | double precision (nullable) | Model score from 0 to 1                             |
| `image_analyzed_at` | timestamptz (nullable)      | Image inference time                                |
| `status`            | text                        | `pending` / `verified` / `resolved`                 |
| `reported_at`       | timestamptz                 | Incident report time                                |
| `created_at`        | timestamptz                 | Row creation time                                   |

Phase 2 added incident and text-analysis fields; Phase 3 adds the nullable image
classification fields above. These additions leave the original report fields
unchanged.

Access rules: anyone may submit and read reports (public citizen reporting);
regular app users cannot update or delete reports, while authorized admins may
update them. Photos live in a private bucket and are shown through short-lived
signed links.

## Project structure

```
src/
├── routes/
│   ├── __root.tsx        # shell, nav, footer, metadata
│   ├── index.tsx         # Home — "Report. Analyze. Monitor."
│   ├── report.tsx        # Citizen report form
│   ├── reports.tsx       # Reports dashboard + filters
│   ├── admin.tsx         # Admin review and image analysis
│   ├── map.tsx           # Leaflet incident map page
├── components/
│   ├── HazardMap.tsx     # Leaflet map (browser-only, lazy loaded)
│   ├── ReportImage.tsx   # Signed-URL image preview
│   ├── SiteHeader.tsx
│   └── SiteFooter.tsx
├── lib/
│   ├── reports.ts        # Validation, insert, fetch, image upload
│   └── services/         # Incident fusion and server-side image classification
├── styles.css            # "Deep Ocean" design tokens
└── integrations/supabase # Generated database client
supabase/migrations/      # SQL schema history (PostGIS, table, policies)
```

## Running it

Dependencies install and the dev server runs automatically in Lovable. Locally:

```bash
npm install
npm run dev      # http://localhost:8080
npm run build    # production build
```

Supabase public credentials are available to the frontend as
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Server-side image
classification requires `HF_TOKEN`, configured only in the server environment
(never as a `VITE_` variable) with Inference Providers access. Existing server-only
Supabase credentials are `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## Image upload safety

- Only `image/jpeg`, `image/jpg` and `image/png` are accepted.
- Maximum size 5 MB, enforced in the form and by the storage bucket.
- Filenames are regenerated (`YYYY-MM-DD/<timestamp>-<uuid>.<ext>`); the original
  filename is never trusted.
- Files are stored in a private bucket; the dashboard renders them via signed URLs.
- Image analysis downloads the stored object on the server; it does not make the
  storage bucket public.

## Phase 3 — AI image evidence

An authorized admin can request image analysis from the Admin page for a report
with a stored image. The hosted Hugging Face Inference API model
`Qwen/Qwen2.5-VL-7B-Instruct` through the `featherless-ai` Inference Provider
suggests one of the configured candidate
categories (possible oil spill, marine plastic or floating waste, algal bloom,
coastal flooding, strong waves or rough sea, or other/unclear) and returns its
category and analysis time. The model does not provide a calibrated
classification score, so `image_score` remains null. Results are labeled as
AI-generated visual evidence, not verified hazards or official severity. Model
accuracy has not been established through an evaluation dataset or benchmark.

The migration `supabase/migrations/20261122163200_phase3_image_classification.sql`
adds nullable `image_category`, `image_score`, and `image_analyzed_at` columns to
`public.reports`. Apply this migration to the Supabase database before using the
admin image-analysis action. No dedicated endpoint is required; Hugging Face
Inference Providers usage may require account credits depending on your account
plan.

## Testing the first report

1. Open **Report Hazard**.
2. Type a description (10+ characters), pick a language.
3. Press **Use current location**, or type coordinates such as `13.0827` / `80.2707`.
4. Optionally attach a JPG/PNG photo.
5. Submit — a success panel shows the new report ID.
6. Check **Reports** for the card and **Incident Map** for the marker.

Invalid input is rejected in place: short description, non-numeric or
out-of-range coordinates, wrong file type, oversized file.

---

# Phase 2 — AI incident intelligence

## Report vs incident

A **report** is one citizen observation and is never modified or merged away. An
**incident** is a potential real-world event that one or more reports describe. A
report may exist with no incident until there is enough evidence; running analysis
rebuilds the incident layer from the reports, so no report data is duplicated.

## Database additions (non-destructive)

`public.incidents`

| Column                                   | Notes                                                  |
| ---------------------------------------- | ------------------------------------------------------ |
| `id`                                     | Incident ID shown as `INC-<id>`                        |
| `hazard_type`                            | Majority hazard type of its reports                    |
| `first_reported_at` / `last_reported_at` | Time range of the grouped reports                      |
| `latitude` / `longitude` / `geom`        | Centroid of the grouped reports (PostGIS point)        |
| `report_count`                           | Number of associated citizen reports                   |
| `status`                                 | `emerging` / `growing` / `serious` / `critical`        |
| `severity` / `severity_score`            | Band and 0–1 score                                     |
| `confidence`                             | 0–1 explainable score                                  |
| `evidence`                               | jsonb: grouping reason, factors, checklist, thresholds |
| `created_at` / `updated_at`              |                                                        |

Added to `public.reports`: `incident_id` (FK → incidents, `on delete set null`),
`hazard_type`, `embedding vector(768)`, `embedding_model`, `analyzed_at`,
`is_demo`. Phase 1 columns and rows are untouched. The `vector` extension
(pgvector) is enabled for semantic storage.

## Multilingual text representation — what actually runs

Real multilingual sentence embeddings are computed by the hosted model
`google/gemini-embedding-2` (768 dimensions, L2-normalised) through the Lovable AI
gateway, from server-side code only. This is genuine cross-language semantic
matching, not keyword matching: a Kannada plastic-waste complaint and its English
equivalent score 0.90 cosine, while a nearby report about a different hazard peaks
at 0.81. The original complaint text and the citizen's chosen language are always
preserved; nothing is translated.

Hazard type is derived the same way — each report is compared against short
descriptors of the hazard categories in the same vector space, so typing works
across languages too.

The embedding call sits behind `src/lib/services/nlp.server.ts`, so a different
model (self-hosted or otherwise) can be substituted by changing that file plus the
`EMBEDDING` block in `src/lib/fusion-config.ts`.

## Grouping algorithm (transparent prototype)

`src/lib/services/incidentFusion.server.ts`, run by the **Run analysis** button:

1. Load reports from the lookback window (`FUSION.lookbackHours`).
2. Embed any report without an embedding (batched) and assign its hazard type.
3. Compare every pair of reports:
   - **Hard gates** — a pair is rejected outright if distance > `maxDistanceKm`,
     time gap > `maxTimeGapMinutes`, or raw cosine < `minRawCosine`.
   - **Scores** — semantic (cosine rescaled between `cosineFloor`/`cosineCeiling`),
     location (linear decay over the distance gate), time (linear decay over the
     time gate).
   - **Combined relatedness** = weighted sum (`weights.semantic/location/time`).
   - Pairs above `linkThreshold` are "related".
4. Related pairs are clustered with union-find, so a chain of related reports forms
   one incident.
5. Each cluster is written as an incident with hazard type, centroid, time range,
   severity, status, confidence and an `evidence` record containing the reason and
   the thresholds used. Analysis is idempotent — rerunning reproduces the state.

Text similarity alone never groups reports: the location and time gates plus the
weighted score must all agree. Every threshold and weight lives in
`src/lib/fusion-config.ts`; nothing is hard-coded elsewhere.

## Confidence score

`src/lib/services/confidence.ts` — a weighted, explainable prototype from four
factors: mean semantic similarity, geographic agreement, temporal agreement and the
number of independent reports (saturating at `CONFIDENCE.volumeSaturation`). The
incident page shows the checklist behind the number, e.g.

- ✓ High semantic similarity — 70% mean similarity
- ✓ Geographically close — within 0.18 km
- ✓ Short time interval — within 7 min
- ✓ Multiple independent reports — 2 reports

Image classification is available separately; its output remains excluded from
severity and confidence calculations.

## Status evolution and five-minute monitoring

Status is a rule-based indicator (`src/lib/services/monitoring.ts`):
`emerging` → `growing` → `serious` → `critical`, driven by report count and recent
growth per `STATUS` in the config. It is an application-level indicator, **not** an
official emergency classification.

Five-minute monitoring counts the reports of an incident into consecutive
`STATUS.bucketMinutes` windows using the stored `reported_at` timestamps, and shows
the current window, the previous window, the change and a simple bar chart. No
realtime infrastructure is involved.

## New pages and components

| Path                        | Purpose                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `/incidents`                | Incident table: ID, hazard, reports, first/latest, severity, confidence, status, location + **Run analysis**               |
| `/incidents/$id`            | Incident detail: information, why reports were grouped, confidence checklist, five-minute growth chart, associated reports |
| `/map`                      | Now has an Incidents / Reports layer switch; incident markers are sized by report count and coloured by severity           |
| `/reports`                  | Each card links to the incident it belongs to                                                                              |
| `components/GrowthChart`    | Five-minute growth bars                                                                                                    |
| `components/IncidentBadges` | Severity and status pills                                                                                                  |

## Demo data

Ten reports, the Phase 2 ones prefixed `[DEMO]` and flagged `is_demo = true`:

| Case                                    | Expected outcome                     |
| --------------------------------------- | ------------------------------------ |
| 3 oil reports, same beach, 16 min apart | one incident                         |
| English + Kannada plastic waste, 7 min  | one incident (cross-language)        |
| Oil report ~600 km away                 | separate incident (distance gate)    |
| High waves at the oil beach             | separate incident (different hazard) |
| Same beach and hazard, 3 days earlier   | separate incident (time gate)        |
| English + Tamil high waves / flooding   | one incident (cross-language)        |

## Testing Phase 2

1. Open **Incidents** → **Run analysis**. A toast reports how many reports were
   analysed, how many embeddings were created and how many incidents exist.
2. Confirm the table shows the six incidents of the table above, with the two
   cross-language groups holding 2 reports each and the oil cluster holding 3.
3. Open an incident: check the grouping reason (minutes apart, kilometres apart,
   mean similarity), the confidence checklist, the five-minute chart and the list of
   associated reports in their original languages.
4. Open **Incident Map**, keep the _Incidents_ layer, click a marker: incident ID,
   hazard type, report count, severity, confidence and a link to the detail page.
   Switch to _Reports_ for the Phase 1 marker behaviour.
5. Submit a fresh report near an existing incident from **Report Hazard**, then run
   analysis again — it joins that incident, its report count and the growth chart
   change.
6. Phase 1 regression: report submission, validation, filters, photo previews and
   report markers all behave as before.

## Known limitations

- Severity and status are prototype indicators, not official classifications.
- Confidence uses text, time, location and report volume only; it does not use
  image-classification or social-media evidence.
- Analysis runs on demand from the Incidents page rather than on a schedule.
- Hazard typing is embedding-based and can mislabel unusual wording; the hazard
  category never overrides the measured similarity, time and distance evidence.
