ALTER TABLE public.reports DROP COLUMN IF EXISTS geom;
DROP EXTENSION IF EXISTS postgis CASCADE;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis SCHEMA extensions;

ALTER TABLE public.reports ADD COLUMN geom extensions.geography(Point, 4326);

CREATE OR REPLACE FUNCTION public.reports_set_geom()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  NEW.geom := extensions.ST_SetSRID(extensions.ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::extensions.geography;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reports_set_geom_trigger ON public.reports;
CREATE TRIGGER reports_set_geom_trigger
BEFORE INSERT OR UPDATE ON public.reports
FOR EACH ROW EXECUTE FUNCTION public.reports_set_geom();

CREATE INDEX IF NOT EXISTS reports_geom_idx ON public.reports USING GIST (geom);