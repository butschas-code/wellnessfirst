/**
 * Daily email variety: rotation helpers and the few fixed slots that need several phrasings
 * (bigger picture, key-window notes, sign-off). What the day is about comes from day-guide.ts.
 * Picks rotate by calendar day, so the email stays deterministic.
 */
/** Days since 1970 for a YYYY-MM-DD date: the rotation counter. */
export function dayIndex(date: string): number {
  return Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000);
}

/**
 * Pick `k` items from `pool`, moving by `step` (default k) each day: consecutive days get
 * different items whenever step >= k and the pool holds at least k + step. A step coprime to
 * the pool size visits every start before repeating. `salt` shifts the start so slots don't move in step.
 */
export function rotate<T>(pool: readonly T[], day: number, k = 1, salt = 0, step = k): T[] {
  const n = pool.length;
  if (!n) return [];
  const start = (((day * step + salt) % n) + n) % n;
  return Array.from({ length: Math.min(k, n) }, (_, i) => pool[(start + i) % n]);
}
export const pick = <T>(pool: readonly T[], day: number, salt = 0): T => rotate(pool, day, 1, salt)[0];

/* ───────────── Fixed slots, several phrasings ───────────── */

export const BIGGER: Record<'up' | 'down' | 'mixed', string[]> = {
  up: [
    'The bigger picture is on your side right now, a good time to push things forward.',
    'The slower background of the weeks is supportive at the moment: plans you push now tend to move.',
  ],
  down: [
    'The bigger picture is demanding right now, so pace yourself and keep buffers.',
    'The wider stretch you are in asks for patience. Steady beats fast at the moment.',
  ],
  mixed: [
    'The bigger picture is mixed, neither pushing nor holding you back.',
    'The background of the weeks is neutral right now: today’s own rhythm matters more.',
  ],
};

export const WINDOW_TEXT = {
  decide: [
    'Around local noon: a strong window for important decisions and starting things.',
    'The middle of the day. Make the call, send the proposal, start the thing.',
    'Your best slot for anything that needs a clear yes or no.',
  ],
  avoid: [
    'Traditionally avoided for starting new things. Fine for routine work.',
    'A slot for routine and follow-up rather than fresh starts.',
    'Keep this stretch for ongoing work. Start new things before or after.',
  ],
};

export const SIGN_OFF = [
  (wd: string, n: string) => `Have a good ${wd}${n}.`,
  (wd: string, n: string) => `Enjoy your ${wd}${n}.`,
  (wd: string, n: string) => `Go well today${n}.`,
  (wd: string, n: string) => `Wishing you an easy ${wd}${n}.`,
  (wd: string, n: string) => `Make it a good one${n}.`,
];

