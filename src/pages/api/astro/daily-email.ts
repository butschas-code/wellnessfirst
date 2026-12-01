/**
 * Daily rhythm email setting (opt-in, off by default).
 *
 *   GET  { enabled, sendHour, tz, place, hasProfile }
 *   PUT  { enabled, sendHour, tz, place? } saves it. Turning it on records the
 *        consent time and wording version.
 *
 * Signed-in members only; RLS owner-only (table daily_rhythm_email).
 */
import type { APIRoute } from 'astro';
import { z } from 'zod';
import { placeForZone } from '@/lib/daily-email/place';
import { isValidZone } from '@/lib/daily-email/schedule';
import { callerFrom, currentProfile, fail, json, readJson } from '@/lib/sound/server';

export const prerender = false;

/** Bump when the wording next to the switch changes. */
export const DAILY_EMAIL_CONSENT_VERSION = 'daily-1';

const PutSchema = z.object({
  enabled: z.boolean(),
  sendHour: z.number().int().min(0).max(23),
  tz: z.string().min(1).max(64),
  view: z.enum(['simple', 'pro']).optional(),
  place: z
    .object({ name: z.string().min(1).max(160), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
    .nullable()
    .optional(),
});

interface Row {
  enabled: boolean;
  send_hour: number;
  tz: string;
  place_name: string | null;
  lat: number | null;
  lon: number | null;
  consent_at: string | null;
  view?: 'simple' | 'pro' | null;
}

const view = (r: Row | null, hasProfile: boolean) => ({
  enabled: !!r?.enabled,
  sendHour: r?.send_hour ?? 7,
  tz: r?.tz ?? null,
  place: r?.place_name && r.lat != null && r.lon != null ? { name: r.place_name, lat: r.lat, lon: r.lon } : null,
  view: r?.view === 'pro' ? 'pro' : r ? 'simple' : null,
  hasProfile,
});

export const GET: APIRoute = async ({ request }) => {
  const caller = await callerFrom(request);
  if (!caller) return fail(401, 'sign-in-required');
  try {
    const [{ data, error }, profile] = await Promise.all([
      caller.db.from('daily_rhythm_email').select('enabled,send_hour,tz,place_name,lat,lon,consent_at,view').eq('user_id', caller.user.id).maybeSingle(),
      currentProfile(caller.db, caller.user.id),
    ]);
    if (error) throw error;
    return json(view(data as Row | null, !!profile));
  } catch (e) {
    console.error('daily-email GET failed', e instanceof Error ? e.message : JSON.stringify(e));
    return fail(500, 'daily-email-read-failed');
  }
};

export const PUT: APIRoute = async ({ request }) => {
  const caller = await callerFrom(request);
  if (!caller) return fail(401, 'sign-in-required');
  let parsed;
  try {
    parsed = PutSchema.safeParse(await readJson(request));
  } catch {
    return fail(400, 'bad-json');
  }
  if (!parsed.success) return fail(400, 'bad-request');
  const b = parsed.data;
  if (!isValidZone(b.tz)) return fail(400, 'bad-time-zone');

  try {
    const profile = await currentProfile(caller.db, caller.user.id);
    if (b.enabled && !profile) return fail(409, 'no-profile', 'Save your birth details in Life Rhythm first.');
    const { data: prevData } = await caller.db
      .from('daily_rhythm_email')
      .select('enabled,consent_at,consent_version')
      .eq('user_id', caller.user.id)
      .maybeSingle();
    const prev = prevData as (Row & { consent_version: string | null }) | null;
    const turningOn = b.enabled && !prev?.enabled;
    // Postgres checks the table's CHECK (enabled needs consent_at) on the proposed
    // insert row before the upsert merges it, so an already-on row must carry its
    // existing consent along.
    const consent = turningOn || !prev?.consent_at
      ? b.enabled ? { consent_at: new Date().toISOString(), consent_version: DAILY_EMAIL_CONSENT_VERSION } : {}
      : { consent_at: prev.consent_at, consent_version: prev.consent_version };
    // No place chosen in Life Rhythm → Today: use their time zone's city when it
    // is not their birth zone, as Life Rhythm does (e.g. born in Peine, lives in Riga).
    const place = b.place ?? (profile ? await placeForZone(b.tz, profile.tz) : null);
    const row = {
      user_id: caller.user.id,
      enabled: b.enabled,
      send_hour: b.sendHour,
      tz: b.tz,
      place_name: place?.name ?? null,
      lat: place?.lat ?? null,
      lon: place?.lon ?? null,
      ...(b.view ? { view: b.view } : {}),
      ...consent,
    };
    const { data, error } = await caller.db
      .from('daily_rhythm_email')
      .upsert(row, { onConflict: 'user_id' })
      .select('enabled,send_hour,tz,place_name,lat,lon,consent_at,view')
      .single();
    if (error) throw error;
    return json(view(data as Row, !!profile));
  } catch (e) {
    console.error('daily-email PUT failed', e instanceof Error ? e.message : JSON.stringify(e));
    return fail(500, 'daily-email-save-failed', 'Your setting could not be saved just now.');
  }
};
