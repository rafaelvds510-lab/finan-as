CREATE TABLE public.retirement_scenarios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  aporte NUMERIC NOT NULL DEFAULT 0,
  years INTEGER NOT NULL DEFAULT 20,
  inflation NUMERIC NOT NULL DEFAULT 4,
  alloc_base NUMERIC NOT NULL DEFAULT 40,
  alloc_yields NUMERIC NOT NULL DEFAULT 40,
  alloc_growth NUMERIC NOT NULL DEFAULT 20,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.retirement_scenarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY rs_select_own ON public.retirement_scenarios FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY rs_insert_own ON public.retirement_scenarios FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY rs_update_own ON public.retirement_scenarios FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY rs_delete_own ON public.retirement_scenarios FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_retirement_scenarios_updated_at
  BEFORE UPDATE ON public.retirement_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();