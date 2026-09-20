CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE public.incidents (
  id bigserial PRIMARY KEY,
  hazard_type text NOT NULL DEFAULT 'unknown',
  first_reported_at timestamptz NOT NULL DEFAULT now(),
  last_reported_at timestamptz NOT NULL DEFAULT now(),
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  geom extensions.geography,
  report_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'emerging',
  severity text NOT NULL DEFAULT 'low',
  severity_score double precision NOT NULL DEFAULT 0,
  confidence double precision NOT NULL DEFAULT 0,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.incidents TO anon, authenticated;
GRANT ALL ON public.incidents TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.incidents_id_seq TO service_role;

ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view incidents"
  ON public.incidents FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.incidents_set_geom()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'extensions'
AS $$
BEGIN
  NEW.geom := extensions.ST_SetSRID(extensions.ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::extensions.geography;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER incidents_set_geom_trigger
  BEFORE INSERT OR UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.incidents_set_geom();

CREATE INDEX incidents_geom_idx ON public.incidents USING gist (geom);
CREATE INDEX incidents_last_reported_idx ON public.incidents (last_reported_at DESC);

ALTER TABLE public.reports
  ADD COLUMN incident_id bigint REFERENCES public.incidents(id) ON DELETE SET NULL,
  ADD COLUMN hazard_type text,
  ADD COLUMN embedding extensions.vector(768),
  ADD COLUMN embedding_model text,
  ADD COLUMN analyzed_at timestamptz,
  ADD COLUMN is_demo boolean NOT NULL DEFAULT false;

CREATE INDEX reports_incident_idx ON public.reports (incident_id);
CREATE INDEX reports_analyzed_idx ON public.reports (analyzed_at);

-- Demo reports (clearly marked with is_demo = true) covering the fusion test cases.
-- Case 1: three oil reports, same beach, minutes apart -> should form ONE incident.
INSERT INTO public.reports (description, language, latitude, longitude, reported_at, status, is_demo) VALUES
  ('[DEMO] There is an oil-like substance floating near the beach, the water looks dark brown.', 'en', 13.0520, 80.2840, now() - interval '22 minutes', 'pending', true),
  ('[DEMO] Black oily material is visible in the water close to the shore and it smells of fuel.', 'en', 13.0534, 80.2851, now() - interval '15 minutes', 'pending', true),
  ('[DEMO] Oil pollution has appeared near the same coastal area, a thick film covers the surface.', 'en', 13.0509, 80.2829, now() - interval '6 minutes', 'pending', true),
-- Case 2: cross-language plastic pollution, close in time and place -> should form ONE incident.
  ('[DEMO] There is plastic waste floating near the shore, bottles and bags everywhere.', 'en', 13.0890, 80.2960, now() - interval '18 minutes', 'pending', true),
  ('[DEMO] ಕರಾವಳಿಯ ಹತ್ತಿರ ದೊಡ್ಡ ಪ್ರಮಾಣದ ಪ್ಲಾಸ್ಟಿಕ್ ತ್ಯಾಜ್ಯ ತೇಲುತ್ತಿದೆ, ಬಾಟಲಿಗಳು ಮತ್ತು ಚೀಲಗಳು ಕಾಣುತ್ತಿವೆ.', 'kn', 13.0902, 80.2971, now() - interval '11 minutes', 'pending', true),
-- Case 3: similar oil text but ~600 km away -> must stay separate.
  ('[DEMO] Oil slick spreading over the water near the beach, surface looks oily and dark.', 'en', 9.9312, 76.2673, now() - interval '12 minutes', 'pending', true),
-- Case 4: same beach as case 1 but a different hazard -> must stay separate.
  ('[DEMO] Very high waves are crossing the shore and flooding the coastal road here.', 'en', 13.0522, 80.2845, now() - interval '9 minutes', 'pending', true),
-- Case 5: same place and hazard as case 1 but three days earlier -> must stay separate.
  ('[DEMO] Oily dark patches floating in the sea water near the beach.', 'en', 13.0518, 80.2838, now() - interval '3 days', 'pending', true),
-- Case 6: Tamil high-wave report near case 4 -> should join the high-wave incident.
  ('[DEMO] கடலில் மிக உயரமான அலைகள் கரையைத் தாண்டி சாலையில் வெள்ளம் ஏற்படுத்துகின்றன.', 'ta', 13.0531, 80.2852, now() - interval '4 minutes', 'pending', true);