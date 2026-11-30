/**
 * When a member's daily email is due. The job runs every hour; a member is due
 * from their chosen local hour for a few hours (so a failed run is retried by
 * the next one), once per local calendar day. The sent log stops repeats.
 */

/** Hours after send_hour that still count, so the next hourly run can retry a failed send. */
export const RETRY_HOURS = 3;

export interface LocalClock {
  date: string;
  hour: number;
}

/** The local calendar day and hour at `now` in `tz`. */
export function localClock(now: Date, tz: string): LocalClock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

export function isValidZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The local day to send for, or null when this member is not due now. */
export function dueDate(now: Date, tz: string, sendHour: number): string | null {
  if (!isValidZone(tz)) return null;
  const { date, hour } = localClock(now, tz);
  return hour >= sendHour && hour < sendHour + RETRY_HOURS ? date : null;
}
