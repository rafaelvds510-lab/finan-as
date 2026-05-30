-- Add user_id column to receipts
ALTER TABLE public.receipts ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Drop existing permissive policies
DROP POLICY IF EXISTS "Anyone can delete receipts" ON public.receipts;
DROP POLICY IF EXISTS "Anyone can insert receipts" ON public.receipts;
DROP POLICY IF EXISTS "Anyone can view receipts" ON public.receipts;

-- Create authenticated user-scoped policies
CREATE POLICY "Users can view own receipts"
  ON public.receipts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own receipts"
  ON public.receipts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own receipts"
  ON public.receipts FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Make the receipts storage bucket private
UPDATE storage.buckets SET public = false WHERE id = 'receipts';

-- Drop existing permissive storage policies if any
DROP POLICY IF EXISTS "Anyone can upload receipts" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view receipts" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete receipts" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access on receipts" ON storage.objects;
DROP POLICY IF EXISTS "Allow public upload to receipts" ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete from receipts" ON storage.objects;

-- Create user-scoped storage policies
CREATE POLICY "Authenticated users can upload receipts"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Authenticated users can view own receipts"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Authenticated users can delete own receipts"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);