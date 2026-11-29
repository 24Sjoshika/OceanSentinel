ALTER TABLE public.reports
  ADD COLUMN image_category text,
  ADD COLUMN image_score double precision,
  ADD COLUMN image_analyzed_at timestamptz;
