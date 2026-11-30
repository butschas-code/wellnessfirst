/**
 * Where the member is, for the daily email's sunrise-based key windows.
 *
 * Life Rhythm → Today places the member by: their own choice → their device's
 * time zone city (Europe/Riga → Riga) → their birth place
 * (src/scripts/astro-controller.ts place4Today / resolveAutoPlace). The email
 * follows the same order. The time zone city is looked up once with the same
 * Open-Meteo geocoder (only the city name is sent) and then saved on the
 * member's setting, so it is not looked up again.
 */

export interface ResolvedPlace {
  name: string;
  lat: number;
  lon: number;
}

type Fetch = typeof fetch;

/** The city a time zone is named after, e.g. Europe/Riga → Riga, America/New_York → New York. */
export function zoneCityName(tz: string): string | null {
  if (!tz.includes('/')) return null;
  const city = tz.split('/').pop()!.replace(/_/g, ' ').trim();
  return city.length >= 2 ? city : null;
}

/** Look up the time zone's city. Null when offline, not found or slow. */
export async function zoneCity(tz: string, fetchImpl: Fetch = fetch, timeoutMs = 4000): Promise<ResolvedPlace | null> {
  const city = zoneCityName(tz);
  if (!city) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=8&language=en&format=json`;
    const res = await fetchImpl(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: Array<{ name: string; country?: string; latitude: number; longitude: number; timezone?: string }> };
    const hits = Array.isArray(data.results) ? data.results : [];
    const hit = hits.find((h) => h.timezone === tz) ?? hits[0];
    if (!hit || typeof hit.latitude !== 'number' || typeof hit.longitude !== 'number') return null;
    return { name: [hit.name, hit.country].filter(Boolean).join(', ').slice(0, 160), lat: hit.latitude, lon: hit.longitude };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The place for the email when the member saved none: the time zone's city if
 * they live in a different time zone from their birth place, otherwise null
 * (use the birth place, as Life Rhythm does).
 */
export async function placeForZone(settingTz: string, birthTz: string | null | undefined, fetchImpl: Fetch = fetch): Promise<ResolvedPlace | null> {
  if (!settingTz || settingTz === birthTz) return null;
  return zoneCity(settingTz, fetchImpl);
}
