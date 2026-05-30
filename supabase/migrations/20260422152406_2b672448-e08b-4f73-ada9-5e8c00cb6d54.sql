
-- Drop overly permissive public policies on storage.objects for receipts bucket
DROP POLICY IF EXISTS "Anyone can view receipt files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload receipt files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete receipt files" ON storage.objects;

-- Create authenticated, owner-scoped policies
-- Files are stored under a path prefixed by the user's id (first folder)
CREATE POLICY "Users can view own receipt files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can upload own receipt files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update own receipt files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own receipt files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
