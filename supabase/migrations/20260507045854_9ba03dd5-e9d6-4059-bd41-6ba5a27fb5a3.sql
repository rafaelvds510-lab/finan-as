CREATE TABLE public.allocation_targets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  ticker TEXT NOT NULL,
  target_pct NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, ticker)
);

ALTER TABLE public.allocation_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "at_select_own" ON public.allocation_targets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "at_insert_own" ON public.allocation_targets FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "at_update_own" ON public.allocation_targets FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "at_delete_own" ON public.allocation_targets FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_allocation_targets_updated_at
BEFORE UPDATE ON public.allocation_targets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();