CREATE POLICY "Anyone can upload report images"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id = 'report-images');

CREATE POLICY "Anyone can view report images"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'report-images');