-- Daily rhythm email: Simple or Pro, like Life Rhythm's view switch.
--   simple  plain language only (default)
--   pro     adds the technical basis: nakshatra, muhurta names, score, Panchang
ALTER TABLE public.daily_rhythm_email
  ADD COLUMN IF NOT EXISTS view TEXT NOT NULL DEFAULT 'simple' CHECK (view IN ('simple', 'pro'));
