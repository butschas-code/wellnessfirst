/**
 * Hourly job (Vercel Cron, vercel.json): sends the daily rhythm email to every
 * member who turned it on and whose local send hour has come.
 *
 * Auth: Vercel sends `Authorization: Bearer <CRON_SECRET>`; nothing else may run it.
 * Once per member and local day: the sent log row is claimed before sending and
 * released again if the send fails, so the next hourly run retries (see RETRY_HOURS).
 */
import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { buildDailyEmail } from '@/lib/daily-email/content';
import { placeForZone } from '@/lib/daily-email/place';
import { dueDate, localClock } from '@/lib/daily-email/schedule';
import { mailConfigured, sendMail } from '@/lib/mail';
import { rowToBirthProfile } from '@/lib/sound/profile';
import { currentProfile, fail, json, serviceClient } from '@/lib/sound/server';

export const prerender = false;

/** Stop starting new sends after this long, so the run ends inside the function limit. */
const BUDGET_MS = 45_000;

interface Setting {
  user_id: string;
  send_hour: number;
  tz: string;
  place_name: string | null;
  lat: number | null;
  lon: number | null;
  unsubscribe_token: string;
  view: 'simple' | 'pro' | null;
}

function secret(key: string): string {
  return (getSecret(key) ?? (import.meta.env as Record<string, string | undefined>)[key] ?? '').trim();
}

export const GET: APIRoute = async ({ request, site }) => {
  const cronSecret = secret('CRON_SECRET');
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) return fail(401, 'unauthorized');
  const db = serviceClient();
  if (!db) return fail(503, 'no-service-key');
  if (!mailConfigured()) return fail(503, 'mail-not-configured');

  const started = Date.now();
  const now = new Date();
  const siteUrl = (site?.origin ?? 'https://www.wellnessfirstglobal.com').replace(/\/$/, '');
  const stats = { enabled: 0, due: 0, sent: 0, skipped: 0, failed: 0, deferred: 0 };

  const { data, error } = await db
    .from('daily_rhythm_email')
    .select('user_id,send_hour,tz,place_name,lat,lon,unsubscribe_token,view')
    .eq('enabled', true);
  if (error) {
    console.error('daily-rhythm: read settings failed', error.message);
    return fail(500, 'read-failed');
  }
  const settings = (data ?? []) as Setting[];
  stats.enabled = settings.length;

  for (const s of settings) {
    const date = dueDate(now, s.tz, s.send_hour);
    if (!date) continue;
    stats.due++;
    if (Date.now() - started > BUDGET_MS) {
      stats.deferred++;
      continue;
    }

    // Claim the day; a conflict means it was already sent (or is being sent).
    const claim = await db.from('daily_rhythm_email_log').insert({ user_id: s.user_id, local_date: date });
    if (claim.error) {
      if (claim.error.code === '23505') stats.skipped++;
      else {
        stats.failed++;
        console.error('daily-rhythm: claim failed', s.user_id, claim.error.message);
      }
      continue;
    }
    const release = () => db.from('daily_rhythm_email_log').delete().eq('user_id', s.user_id).eq('local_date', date);

    try {
      const [row, user] = await Promise.all([currentProfile(db, s.user_id), db.auth.admin.getUserById(s.user_id)]);
      const to = user.data.user?.email;
      if (!row || !to) {
        // No birth details or no address any more: nothing to send today.
        stats.skipped++;
        continue;
      }
      const profile = rowToBirthProfile(row);
      // Their saved place → their time zone's city (looked up once, then saved) → their birth place.
      let saved = s.place_name && s.lat != null && s.lon != null ? { name: s.place_name, lat: s.lat, lon: s.lon } : null;
      if (!saved) {
        saved = await placeForZone(s.tz, row.tz);
        if (saved) {
          const { error: placeErr } = await db
            .from('daily_rhythm_email')
            .update({ place_name: saved.name, lat: saved.lat, lon: saved.lon })
            .eq('user_id', s.user_id);
          if (placeErr) console.error('daily-rhythm: place save failed', s.user_id, placeErr.message);
        }
      }
      const place = saved ? { ...saved, tz: s.tz } : { name: row.place_name, lat: row.lat, lon: row.lon, tz: s.tz };
      const oneClick = `${siteUrl}/api/astro/unsubscribe?t=${encodeURIComponent(s.unsubscribe_token)}`;
      const mail = buildDailyEmail({
        profile,
        name: row.display_name,
        date,
        place,
        siteUrl,
        unsubscribeUrl: `${siteUrl}/unsubscribe?t=${encodeURIComponent(s.unsubscribe_token)}`,
        hour: localClock(new Date(), s.tz).hour,
        view: s.view === 'pro' ? 'pro' : 'simple',
      });
      const sent = await sendMail({
        to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: { 'List-Unsubscribe': `<${oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      });
      if (!sent.ok) throw new Error(sent.error);
      await db.from('daily_rhythm_email_log').update({ provider_id: sent.id }).eq('user_id', s.user_id).eq('local_date', date);
      stats.sent++;
    } catch (e) {
      stats.failed++;
      console.error('daily-rhythm: send failed', s.user_id, e instanceof Error ? e.message : JSON.stringify(e));
      await release();
    }
  }

  console.log('daily-rhythm', JSON.stringify(stats));
  return json(stats);
};
