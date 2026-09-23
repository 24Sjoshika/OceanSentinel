# OceanSentinel — Phases 1 & 2

An AI-ready web platform for multisource ocean-hazard detection and monitoring.

- **Phase 1 — core platform:** multilingual citizen reporting, safe image upload, a
  reports dashboard, a spatial database and an interactive GIS map.
- **Phase 2 — incident intelligence:** real multilingual embeddings, grouping of
  related reports into incidents, severity, explainable confidence, incident status
  evolution, five-minute report-growth monitoring and incident map markers.

Image classification and social-media ingestion are not implemented yet (Phases 3–4).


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

| Column        | Type                   | Notes                               |
| ------------- | ---------------------- | ----------------------------------- |
| `id`          | bigserial              | Report ID shown in the UI           |
| `description` | text                   | Complaint text                      |
| `language`    | text                   | `en`, `hi`, `kn`, `te`, `ta`, …     |
| `latitude`    | double precision       |                                     |
| `longitude`   | double precision       |                                     |
| `geom`        | geography(Point, 4326) | Filled by trigger from lat/lng      |
| `image_path`  | text (nullable)        | Object-storage reference            |
| `status`      | text                   | `pending` / `verified` / `resolved` |
| `reported_at` | timestamptz            | Incident report time                |
| `created_at`  | timestamptz            | Row creation time                   |

Extensible on purpose: later phases add `severity`, `image_label`, `embedding`,
`incident_id`, `confidence` and social-media evidence tables without touching the
existing columns.

Access rules: anyone may submit and read reports (public citizen reporting);
updates and deletes are blocked from the app. Photos live in a private bucket and
are shown through short-lived signed links.

## Project structure

```
src/
├── routes/
│   ├── __root.tsx        # shell, nav, footer, metadata
│   ├── index.tsx         # Home — "Report. Analyze. Monitor."
│   ├── report.tsx        # Citizen report form
│   ├── reports.tsx       # Reports dashboard + filters
│   ├── map.tsx           # Leaflet incident map page
│   └── about.tsx         # Architecture and phase roadmap
├── components/
│   ├── HazardMap.tsx     # Leaflet map (browser-only, lazy loaded)
│   ├── ReportImage.tsx   # Signed-URL image preview
│   ├── SiteHeader.tsx
│   └── SiteFooter.tsx
├── lib/
│   ├── reports.ts        # Validation, insert, fetch, image upload
│   └── services/         # Empty seams for Phases 2–4 (see its README)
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

Database credentials are injected as environment variables
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). No secret is hard-coded,
and no `.env` value needs to be created by hand.

## Image upload safety

- Only `image/jpeg`, `image/jpg` and `image/png` are accepted.
- Maximum size 5 MB, enforced in the form and by the storage bucket.
- Filenames are regenerated (`YYYY-MM-DD/<timestamp>-<uuid>.<ext>`); the original
  filename is never trusted.
- Files are stored in a private bucket; the dashboard renders them via signed URLs.

## Testing the first report

1. Open **Report Hazard**.
2. Type a description (10+ characters), pick a language.
3. Press **Use current location**, or type coordinates such as `13.0827` / `80.2707`.
4. Optionally attach a JPG/PNG photo.
5. Submit — a success panel shows the new report ID.
6. Check **Reports** for the card and **Incident Map** for the marker.

Invalid input is rejected in place: short description, non-numeric or
out-of-range coordinates, wrong file type, oversized file.
