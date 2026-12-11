-- ====================================================================
-- Life Rhythm: how an unusual birth time should be read.
--
--   dst_choice  a local time that was skipped or happened twice at a clock
--               change: which reading the member meant ('earlier' | 'later').
--               NULL = not applicable / the default (earlier).
--   use_ist     births in Bombay before 1955 or Calcutta before 1948: the
--               recorded time is Indian Standard Time rather than the old
--               local city time.
--
-- Both only change how the birth moment is computed; tz_offset_hours keeps
-- holding the resulting offset, so server code that reads it is unaffected.
-- ====================================================================
ALTER TABLE public.astro_profiles
  ADD COLUMN IF NOT EXISTS dst_choice TEXT CHECK (dst_choice IN ('earlier', 'later')),
  ADD COLUMN IF NOT EXISTS use_ist BOOLEAN NOT NULL DEFAULT FALSE;
