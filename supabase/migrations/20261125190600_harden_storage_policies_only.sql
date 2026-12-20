-- Part B — storage policies only (no ALTER TABLE — avoids 42501 owner error).
-- If CREATE POLICY still fails, set policies in Dashboard → Storage → previews → Policies:
--   SELECT for anon+authenticated where bucket_id = 'previews'
--   remove any INSERT/UPDATE/DELETE for anon/authenticated

DROP POLICY IF EXISTS "Public insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Public update previews" ON storage.objects;
DROP POLICY IF EXISTS "Public delete previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon update previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon delete previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete previews" ON storage.objects;

DROP POLICY IF EXISTS "Public read previews" ON storage.objects;
CREATE POLICY "Public read previews"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'previews');
