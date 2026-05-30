
CREATE TABLE public.scheduled_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  flow_type TEXT NOT NULL CHECK (flow_type IN ('income','expense')),
  amount NUMERIC NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL CHECK (frequency IN ('monthly','weekly','yearly','once')),
  due_day INTEGER,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_estimated BOOLEAN NOT NULL DEFAULT false,
  auto_post BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.scheduled_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY sp_select_own ON public.scheduled_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY sp_insert_own ON public.scheduled_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY sp_update_own ON public.scheduled_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY sp_delete_own ON public.scheduled_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER sp_set_updated_at BEFORE UPDATE ON public.scheduled_payments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.scheduled_occurrences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  scheduled_payment_id UUID NOT NULL REFERENCES public.scheduled_payments(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  expected_amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','skipped')),
  paid_amount NUMERIC,
  paid_date DATE,
  transaction_id UUID,
  is_overridden BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_so_user_due ON public.scheduled_occurrences(user_id, due_date);
CREATE INDEX idx_so_payment ON public.scheduled_occurrences(scheduled_payment_id);

ALTER TABLE public.scheduled_occurrences ENABLE ROW LEVEL SECURITY;

CREATE POLICY so_select_own ON public.scheduled_occurrences FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY so_insert_own ON public.scheduled_occurrences FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY so_update_own ON public.scheduled_occurrences FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY so_delete_own ON public.scheduled_occurrences FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER so_set_updated_at BEFORE UPDATE ON public.scheduled_occurrences
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
