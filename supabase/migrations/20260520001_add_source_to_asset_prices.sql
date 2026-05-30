-- Adiciona coluna source para rastrear origem da cotação (b3, brapi, coingecko)
ALTER TABLE public.asset_prices
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'brapi';
