# OceanSentinel

OceanSentinel collects multilingual coastal hazard reports and shows them in a dashboard and on a map. Incident analysis groups nearby, semantically related reports and estimates their severity. The report form and dashboard also let users classify hazard photos.

## Run locally

Requires Node.js 22.12 or later. Copy [`.env.example`](.env.example) to `.env` next to `package.json`. Use the project URL and publishable key from the same Supabase project in both the browser and server settings. Incident analysis uses the server-only Supabase key and `GEMINI_API_KEY` to compute new multilingual text vectors. If both `EMBEDDING_API_URL` and `EMBEDDING_API_KEY` are set, the app uses that compatible 768-dimensional gateway instead. Keep all three embedding variables server-side.

If you are connecting a fresh Supabase project, apply the migrations in `supabase/migrations/` before testing reports and photo uploads. For hosted deployments, set the variables in the hosting dashboard. Set [`VITE_CARTO_BASEMAPS_KEY`](https://carto.com/basemaps/apikey/) before building to use CARTO Voyager. When the key is absent or CARTO tiles fail to load, the map draws the bundled [Natural Earth 1:110m land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) and shows hazard markers without requesting external tiles. The bundled map includes coastlines, country borders, and country and city labels from Natural Earth at 1:110m and 1:50m scales. CARTO provides street detail.

```sh
npm ci
npm run dev
```

Open [localhost:8080](http://localhost:8080). Run `npm run build` to build for production.

- **Report Hazard** accepts a description, language, coordinates and an optional JPG or PNG up to 5 MB. Photos are stored in a private bucket and viewed through expiring links.
- **Incidents → Run analysis** embeds new descriptions and groups reports by meaning, distance and time. It saves severity, confidence and explanatory evidence. The detail page shows report growth and associated reports.
- **Social Media** searches public Bluesky posts, with refresh, keyword filters and links to the original posts. Incident analysis can attach recent Bluesky posts that match a report by meaning and time as unverified evidence. It keeps them separate from report counts, severity and confidence.
- **Classify photo** runs the CNN in the browser for both selected and stored photos. The preview leaves the report data as entered and can return **Uncertain**.

## Code layout

- `src/routes/` contains the TanStack Start pages and root layout. TanStack generates `src/routeTree.gen.ts` from these files.
- `src/lib/services/` contains multilingual embedding, incident grouping, scoring and photo inference.
- `src/lib/models/` contains the trained weights. App inference runs in JavaScript.
- `ml/` contains the Python trainer and its synthetic severity dataset.
- `supabase/migrations/` defines the PostGIS and pgvector schema, storage and access policies.

## Train the models

Use Python 3.11 from the repository root.

```sh
python -m pip install -r ml/requirements.txt
python ml/train.py
```

[severity.csv](ml/severity.csv) contains 1,600 simulated incidents with hazard type, report count, five-minute report growth and one of four severity bands. The logistic regression model uses 1,200 training rows and reached **84.4% balanced accuracy** on 400 held-out rows. The severity bands are prototype estimates derived from a simulated impact rubric.

The image trainer generates 1,520 stylized training scenes and 400 held-out scenes. Its two-layer CNN reached **99.5% balanced accuracy** on those synthetic images. Real-photo accuracy remains unmeasured.

To train on labeled JPG or PNG photos, create `train/` and `test/` directories under a dataset directory. Each split needs these class folders:

```text
oil_spill
plastic_pollution
high_waves
coastal_flooding
dead_marine_life
coastal_erosion
other
no_visible_hazard
```

Keep photos of the same event in one split and include ordinary coastal scenes and unrelated images in `no_visible_hazard`. Run `python ml/train.py --images path/to/dataset`. The script prints balanced accuracy and confusion matrices and refreshes the weight files used by the portal.
