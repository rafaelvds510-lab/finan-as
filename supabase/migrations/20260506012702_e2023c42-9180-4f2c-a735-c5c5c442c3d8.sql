ALTER TABLE public.scheduled_payments
  ADD COLUMN IF NOT EXISTS is_variable boolean NOT NULL DEFAULT false;

ALTER TABLE public.scheduled_occurrences
  ADD COLUMN IF NOT EXISTS actual_amount numeric;