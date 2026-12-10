/**
 * Daily rhythm email: when it is due, and what it says.
 */
import { describe, expect, it } from 'vitest';
import { buildDailyEmail } from '../../src/lib/daily-email/content';
import { RETRY_HOURS, dueDate, localClock } from '../../src/lib/daily-email/schedule';
import { browserToBirthProfile, type BrowserProfile } from '../../src/lib/sound/profile';

const alex: BrowserProfile = {
  name: 'Alex',
  birthDate: '1992-06-21',
  birthTime: '08:45',
  isTimeUnknown: false,
  cityName: 'London',
  latitude: 51.5074,
  longitude: -0.1278,
  timezone: 1,
  ianaTimezone: 'Europe/London',
};
const profile = browserToBirthProfile(alex, 'fixture-alex', 1);
const place = { name: 'Riga, Latvia', lat: 56.9496, lon: 24.1052, tz: 'Europe/Riga' };
const input = {
  profile,
  name: 'Alex',
  date: '2026-11-30',
  place,
  siteUrl: 'https://www.wellnessfirstglobal.com/',
  unsubscribeUrl: 'https://www.wellnessfirstglobal.com/unsubscribe?t=00000000-0000-4000-8000-000000000000',
};

describe('when the daily email is due', () => {
  it('reads the local day and hour in the member’s zone', () => {
    expect(localClock(new Date('2026-11-30T05:10:00Z'), 'Europe/Riga')).toEqual({ date: '2026-11-30', hour: 7 });
    expect(localClock(new Date('2026-11-30T01:40:00Z'), 'Asia/Kolkata')).toEqual({ date: '2026-11-30', hour: 7 });
    expect(localClock(new Date('2026-11-30T03:00:00Z'), 'America/New_York')).toEqual({ date: '2026-11-29', hour: 22 });
  });

  it('is due from the chosen hour for a few hours, then not', () => {
    const at = (iso: string) => dueDate(new Date(iso), 'Europe/Riga', 7);
    expect(at('2026-11-30T04:59:00Z')).toBeNull(); // 06:59
    expect(at('2026-11-30T05:00:00Z')).toBe('2026-11-30'); // 07:00
    expect(at(`2026-11-30T0${4 + RETRY_HOURS}:59:00Z`)).toBe('2026-11-30'); // last retry hour
    expect(at(`2026-11-30T0${5 + RETRY_HOURS}:00:00Z`)).toBeNull();
  });

  it('follows summer time and half-hour zones', () => {
    expect(dueDate(new Date('2026-07-01T04:00:00Z'), 'Europe/Riga', 7)).toBe('2026-07-01'); // UTC+3 in summer
    expect(dueDate(new Date('2026-11-30T01:30:00Z'), 'Asia/Kolkata', 7)).toBe('2026-11-30'); // 07:00 IST
    expect(dueDate(new Date('2026-11-30T01:29:00Z'), 'Asia/Kolkata', 7)).toBeNull();
  });

  it('never sends for an unknown zone', () => {
    expect(dueDate(new Date(), 'Mars/Olympus', 7)).toBeNull();
  });
});

describe('what the daily email says', () => {
  const mail = buildDailyEmail(input);

  it('is the same for the same member, day and place', () => {
    expect(buildDailyEmail(input)).toEqual(mail);
  });

  it('carries the Today overview, key windows and today’s three programs', () => {
    expect(mail.subject).toMatch(/^Monday 30 November: [A-Z]/);
    expect(mail.text).toContain(mail.summary.headline);
    for (const h of ['USING THE DAY', 'A QUESTION TO CARRY TODAY', 'KEY WINDOWS IN RIGA']) expect(mail.text).toContain(h);
    expect(mail.summary.programs).toHaveLength(3);
    for (const name of mail.summary.programs) expect(mail.html).toContain(name.replace(/&/g, '&amp;'));
    // Times are local to the place, from the real sunrise.
    expect(mail.text).toMatch(/From the real sunrise \(0[7-9]:\d\d\) and sunset \(1[5-6]:\d\d\)/);
  });

  it('links to the full day, the programs, the settings and the unsubscribe page', () => {
    expect(mail.html).toContain('https://www.wellnessfirstglobal.com/liferhythm#lr-results');
    expect(mail.html).toContain('https://www.wellnessfirstglobal.com/sound?programs=for-you');
    expect(mail.html).toContain('/my-wellness-space/rhythm#daily-email');
    expect(mail.html).toContain(input.unsubscribeUrl);
    expect(mail.text).toContain(`Unsubscribe: ${input.unsubscribeUrl}`);
  });

  it('changes with the day', () => {
    const next = buildDailyEmail({ ...input, date: '2026-12-01' });
    expect(next.subject).not.toBe(mail.subject);
    expect(next.summary.programs).not.toEqual(mail.summary.programs);
  });

  it('reads differently from one day to the next', () => {
    const days = Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
    const section = (text: string, head: string) => text.split(`${head}\n`)[1].split('\n\n')[0].split('\n');
    const mails = days.map((date) => buildDailyEmail({ ...input, date }));
    for (let i = 1; i < mails.length; i++) {
      const [a, b] = [mails[i - 1], mails[i]];
      expect(b.summary.headline, days[i]).not.toBe(a.summary.headline);
      // Work, people, body and mind: never yesterday's words.
      const prev = new Set(section(a.text, 'USING THE DAY'));
      expect(section(b.text, 'USING THE DAY').filter((l) => prev.has(l)), days[i]).toEqual([]);
    }
    // A Moon month: nearly every day has its own headline.
    expect(new Set(mails.map((m) => m.summary.headline)).size).toBeGreaterThanOrEqual(25);
  });

  it('has a guide for every nakshatra, and no generic filler', async () => {
    const { NAKSHATRA_GUIDE } = await import('../../src/lib/daily-email/day-guide');
    const names = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
    expect(Object.keys(NAKSHATRA_GUIDE).sort()).toEqual([...names].sort());
    expect(new Set(Object.values(NAKSHATRA_GUIDE).map((g) => g.title)).size).toBe(27);
    // Guidance, not slogans: every line explains itself in at least two sentences.
    for (const [name, g] of Object.entries(NAKSHATRA_GUIDE)) {
      for (const k of ['theme', 'work', 'people', 'body', 'mind'] as const) {
        expect(g[k].split(/(?<=[.?!])\s/).length, `${name}.${k}`).toBeGreaterThanOrEqual(2);
      }
    }
    expect(mail.text).not.toMatch(/Eating on the run|Multitasking|Midday reset/);
  });

  it('escapes the member’s name', () => {
    const odd = buildDailyEmail({ ...input, name: '<b>Al</b>' });
    expect(odd.html).toContain('&lt;b&gt;Al&lt;/b&gt;');
    expect(odd.html).not.toContain('<b>Al</b>');
  });

  it('makes no health or fate claims', () => {
    const BANNED = [
      /\bheal(?!th)/i, /\bcure/i, /\btherap/i, /\bdiagnos/i, /\bmedic/i, /\bsymptom/i, /\bdisease/i, /\banxiety\b/i,
      /\bdepress/i, /\binsomnia/i, /\bbrain/i, /\bguarantee/i, /\bproven/i, /\bdestin/i, /\bfate\b/i, /\bunlucky/i,
    ];
    // Two months, so every rotating phrase, practice and Moon event shows up.
    const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10));
    for (const date of dates) {
      const { text } = buildDailyEmail({ ...input, date });
      for (const re of BANNED) expect(text, `${date}: ${re}`).not.toMatch(re);
    }
  });
});

describe('daily email place: time zone city when no place is saved', async () => {
  const { zoneCityName, placeForZone } = await import('../../src/lib/daily-email/place');
  const geo = (results: unknown[]) =>
    (async () => new Response(JSON.stringify({ results }), { status: 200 })) as unknown as typeof fetch;

  it('names the city a zone is named after', () => {
    expect(zoneCityName('Europe/Riga')).toBe('Riga');
    expect(zoneCityName('America/New_York')).toBe('New York');
    expect(zoneCityName('UTC')).toBeNull();
  });

  it('uses the birth place when the member lives in their birth zone', async () => {
    expect(await placeForZone('Europe/Berlin', 'Europe/Berlin', geo([]))).toBeNull();
  });

  it('born in Peine, living in Riga: key windows for Riga', async () => {
    const p = await placeForZone(
      'Europe/Riga',
      'Europe/Berlin',
      geo([
        { name: 'Riga', country: 'United States', latitude: 42.9, longitude: -78.0, timezone: 'America/New_York' },
        { name: 'Riga', country: 'Latvia', latitude: 56.946, longitude: 24.10589, timezone: 'Europe/Riga' },
      ])
    );
    expect(p).toEqual({ name: 'Riga, Latvia', lat: 56.946, lon: 24.10589 });
  });

  it('falls back to the birth place when the lookup fails', async () => {
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await placeForZone('Europe/Riga', 'Europe/Berlin', failing)).toBeNull();
  });
});

describe('daily email follows Life Rhythm view: Simple plain, Pro with detail', () => {
  const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Bhadrapada', 'Revati'];
  const TECH = [...NAKSHATRAS, 'nakshatra', 'muhurta', 'choghadiya', 'Rahu Kalam', 'Panchang', 'Tithi', 'Tarabala', 'Chandrabala', '/100'];
  // A week of days so every nakshatra group and weekday shows up at least once.
  // A month of days so every nakshatra group, weekday and rotating highlight shows up.
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10));

  it('Simple (the default) has no technical terms', () => {
    for (const date of days) {
      const m = buildDailyEmail({ ...input, date });
      const words = `${m.html.replace(/<style[\s\S]*?<\/style>/, '')}\n${m.text}`;
      for (const term of TECH) expect(words, `${date}: ${term}`).not.toContain(term);
      expect(m.html).toContain('Using the day');
    }
  });

  it('Pro adds the nakshatra, muhurta names, score and Panchang', () => {
    const m = buildDailyEmail({ ...input, view: 'pro' });
    for (const term of ['Moon in', 'Abhijit muhurta', 'Rahu Kalam', 'Pro detail · Panchang', 'Tithi', 'Tarabala', '/100']) expect(m.html).toContain(term);
    expect(m.text).toContain('PRO DETAIL · PANCHANG');
  });

  it('both views say the same plain things', () => {
    const simple = buildDailyEmail(input);
    const pro = buildDailyEmail({ ...input, view: 'pro' });
    expect(pro.subject).toBe(simple.subject);
    expect(pro.summary).toEqual(simple.summary);
  });
});
