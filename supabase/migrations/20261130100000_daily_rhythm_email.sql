-- ====================================================================
-- Daily rhythm email: a member's Today from Life Rhythm, each morning.
--
--   daily_rhythm_email      the member's own setting (opt-in, off by default)
--   daily_rhythm_email_log  one row per member and local day sent (server only)
--
-- The hourly job (/api/cron/daily-rhythm, service role) reads enabled rows,
-- sends to members whose local morning hour has come, and logs the day so a
-- member never gets the same day twice. Every email carries a one-click
-- unsubscribe link with the row's unsubscribe_token.
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.daily_rhythm_email (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  -- Local hour (0–23) the email goes out, in tz.
  send_hour SMALLINT NOT NULL DEFAULT 7 CHECK (send_hour BETWEEN 0 AND 23),
  -- Where the member is (IANA zone), taken from their browser when they save.
  tz TEXT NOT NULL CHECK (char_length(tz) BETWEEN 1 AND 64),
  -- Where the member is, for sunrise-based key windows. Null: the birth place.
  place_name TEXT CHECK (char_length(place_name) <= 160),
  lat DOUBLE PRECISION CHECK (lat BETWEEN -90 AND 90),
  lon DOUBLE PRECISION CHECK (lon BETWEEN -180 AND 180),
  -- Explicit opt-in: when the member turned it on, and which wording they saw.
  consent_at TIMESTAMPTZ,
  consent_version TEXT CHECK (char_length(consent_version) <= 32),
  unsubscribe_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (NOT enabled OR consent_at IS NOT NULL),
  CHECK ((lat IS NULL) = (lon IS NULL))
);

CREATE INDEX IF NOT EXISTS daily_rhythm_email_enabled_idx ON public.daily_rhythm_email (enabled) WHERE enabled;

ALTER TABLE public.daily_rhythm_email ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "daily_rhythm_email: read own" ON public.daily_rhythm_email;
CREATE POLICY "daily_rhythm_email: read own" ON public.daily_rhythm_email
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "daily_rhythm_email: insert own" ON public.daily_rhythm_email;
CREATE POLICY "daily_rhythm_email: insert own" ON public.daily_rhythm_email
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "daily_rhythm_email: update own" ON public.daily_rhythm_email;
CREATE POLICY "daily_rhythm_email: update own" ON public.daily_rhythm_email
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "daily_rhythm_email: delete own" ON public.daily_rhythm_email;
CREATE POLICY "daily_rhythm_email: delete own" ON public.daily_rhythm_email
  FOR DELETE USING (auth.uid() = user_id);

-- The token is the member's unsubscribe key: members cannot change it.
CREATE OR REPLACE FUNCTION public.daily_rhythm_email_touch()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.unsubscribe_token := OLD.unsubscribe_token;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS daily_rhythm_email_touch ON public.daily_rhythm_email;
CREATE TRIGGER daily_rhythm_email_touch
  BEFORE INSERT OR UPDATE ON public.daily_rhythm_email
  FOR EACH ROW EXECUTE FUNCTION public.daily_rhythm_email_touch();

-- Sent log: written by the server only (RLS on, no member policies).
CREATE TABLE IF NOT EXISTS public.daily_rhythm_email_log (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  provider_id TEXT CHECK (char_length(provider_id) <= 120),
  PRIMARY KEY (user_id, local_date)
);
ALTER TABLE public.daily_rhythm_email_log ENABLE ROW LEVEL SECURITY;
