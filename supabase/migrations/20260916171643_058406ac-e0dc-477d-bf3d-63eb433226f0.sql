CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE public.reports (
  id BIGSERIAL PRIMARY KEY,
  description TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom geography(Point, 4326),
  image_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.reports_set_geom()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reports_set_geom_trigger
BEFORE INSERT OR UPDATE ON public.reports
FOR EACH ROW EXECUTE FUNCTION public.reports_set_geom();

CREATE INDEX reports_geom_idx ON public.reports USING GIST (geom);
CREATE INDEX reports_reported_at_idx ON public.reports (reported_at DESC);

GRANT SELECT, INSERT ON public.reports TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.reports_id_seq TO anon, authenticated;
GRANT ALL ON public.reports TO service_role;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view reports" ON public.reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can submit reports" ON public.reports FOR INSERT TO anon, authenticated WITH CHECK (true);