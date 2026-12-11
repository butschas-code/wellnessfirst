/**
 * Prashna engine: question reader, Tajika aspect rules, ephemeris timing, KP 249 table and horary cusps.
 * KP table references: KP Reader VI horary number table (1 = Aries 0°–0°46′40″ Ketu/Ketu;
 * 22 = Aries 29°13′20″–30° Sun/Rahu; 23 = Taurus 0°–1°13′20″ Sun/Rahu; 249 = Pisces 27°53′20″–30° Mercury/Saturn).
 */
import { describe, expect, it } from 'vitest';
import { calculatePrashnaKundli, KP_HORARY_TABLE, readQuestionTopic } from '../../src/lib/astro-engine/prashna/prashna';
import { tajikaContact, findPerfection } from '../../src/lib/astro-engine/prashna/tajika';
import { momentAscendantRises } from '../../src/lib/astro-engine/prashna/kp-horary';
import { calculatePlanetaryPositions } from '../../src/lib/astro-engine/core/ephemeris';
import { placidusCusps } from '../../src/lib/astro-engine/core/kp-system';
import { calculateAyanamsha } from '../../src/lib/astro-engine/core/ayanamsha';
import { ZODIAC_SIGNS } from '../../src/lib/astro-engine/core/constants';
import type { PlanetName, PlanetPosition } from '../../src/lib/astro-engine/types';

const dms = (d: number, m: number, s = 0) => d + m / 60 + s / 3600;

describe('KP 249 horary table', () => {
  it('has 249 contiguous divisions covering the zodiac', () => {
    expect(KP_HORARY_TABLE).toHaveLength(249);
    expect(KP_HORARY_TABLE[0].start).toBe(0);
    expect(KP_HORARY_TABLE[248].end).toBeCloseTo(360, 9);
    for (let i = 1; i < 249; i++) expect(KP_HORARY_TABLE[i].start).toBeCloseTo(KP_HORARY_TABLE[i - 1].end, 9);
    // No division straddles a sign boundary.
    for (const d of KP_HORARY_TABLE) expect(Math.floor(d.start / 30 + 1e-9)).toBe(Math.floor(d.end / 30 - 1e-9));
  });

  it('matches the published table at known numbers', () => {
    const n = (k: number) => KP_HORARY_TABLE[k - 1];
    expect(n(1)).toMatchObject({ starLord: 'Ketu', subLord: 'Ketu' });
    expect(n(1).end).toBeCloseTo(dms(0, 46, 40), 6);
    expect(n(22)).toMatchObject({ starLord: 'Sun', subLord: 'Rahu' });
    expect(n(22).start).toBeCloseTo(dms(29, 13, 20), 6);
    expect(n(22).end).toBeCloseTo(30, 9);
    expect(n(23)).toMatchObject({ starLord: 'Sun', subLord: 'Rahu' });
    expect(n(23).end).toBeCloseTo(30 + dms(1, 13, 20), 6);
    expect(n(249)).toMatchObject({ starLord: 'Mercury', subLord: 'Saturn' });
    expect(n(249).start).toBeCloseTo(330 + dms(27, 53, 20), 6);
  });

  it('finds the moment a number’s degree rises', () => {
    const from = new Date(Date.UTC(2026, 11, 11, 8));
    const deg = KP_HORARY_TABLE[107].start + 1e-6;
    const at = momentAscendantRises(deg, from, 52.52, 13.405)!;
    expect(at.getTime()).toBeGreaterThanOrEqual(from.getTime());
    expect(at.getTime() - from.getTime()).toBeLessThanOrEqual(86_400_000 + 300_000);
    const asc = placidusCusps(at, 52.52, 13.405, calculateAyanamsha(at, 'KP'))[0];
    expect(Math.abs(asc - deg)).toBeLessThan(0.01);
  });
});

/** Minimal positions for rule tests: only what the Tajika functions read. */
function fake(entries: Partial<Record<PlanetName, [number, number]>>): Record<PlanetName, PlanetPosition> {
  const out = {} as Record<PlanetName, PlanetPosition>;
  for (const [p, [lon, speed]] of Object.entries(entries) as Array<[PlanetName, [number, number]]>) {
    const idx = Math.floor(lon / 30);
    out[p] = { name: p, siderealLongitude: lon, speed, isRetrograde: speed < 0, sign: ZODIAC_SIGNS[idx], degreeInSign: lon - idx * 30 } as PlanetPosition;
  }
  return out;
}

describe('Tajika contacts', () => {
  it('applying trine within orb is Ithasala; past exact is Ishrafa', () => {
    const app = tajikaContact('Mercury', 'Jupiter', fake({ Mercury: [10, 1.5], Jupiter: [135, 0.1] }))!;
    expect(app).toMatchObject({ kind: 'ithasala', grade: 'vartamana', fast: 'Mercury', slow: 'Jupiter' });
    expect(app.aspect.angle).toBe(120);
    expect(app.orbNow).toBeCloseTo(5, 6);
    expect(app.orbAllowed).toBe(8); // (7 + 9) / 2
    const sep = tajikaContact('Mercury', 'Jupiter', fake({ Mercury: [17, 1.5], Jupiter: [135, 0.1] }))!;
    expect(sep.kind).toBe('ishrafa');
  });

  it('within 1° applying is Poorna', () => {
    expect(tajikaContact('Venus', 'Saturn', fake({ Venus: [99.5, 1.2], Saturn: [190, 0.05] }))?.grade).toBe('poorna');
  });

  it('handles the 0° Aries wrap and the sign change (Bhavishyat)', () => {
    const c = tajikaContact('Moon', 'Venus', fake({ Moon: [355, 13], Venus: [2, 1.2] }))!;
    expect(c).toMatchObject({ kind: 'ithasala', grade: 'bhavishyat' });
    expect(c.aspect.angle).toBe(0);
  });

  it('uses real motion: a retrograde fast planet can still apply', () => {
    // Mercury 2° short of the trine *ahead* in longitude terms, but retrograde → the gap closes.
    const c = tajikaContact('Mercury', 'Jupiter', fake({ Mercury: [17, -0.5], Jupiter: [135, 0.1] }))!;
    expect(c.kind).toBe('ithasala');
  });

  it('2/12 and 6/8 relationships do not aspect', () => {
    expect(tajikaContact('Mars', 'Saturn', fake({ Mars: [10, 0.6], Saturn: [40, 0.05] }))).toBeNull();
    expect(tajikaContact('Mars', 'Saturn', fake({ Mars: [10, 0.6], Saturn: [160, 0.05] }))).toBeNull();
  });
});

describe('question reader', () => {
  const cases: Array<[string, string]> = [
    ['Should I accept the role in Berlin?', 'job'],
    ['Will my ex come back?', 'reconcile'],
    ['Will I recover after the surgery?', 'health'],
    ['Should I sign the lease on the new flat?', 'property'],
    ['Where are my keys?', 'lost'],
    ['Is it a good time to invest in stocks?', 'money'],
    ['Will we get married next year?', 'marriage'],
    ['Should I move to Lisbon?', 'moving'],
    ['Will I pass the exam?', 'study'],
    ['Will I win the court case?', 'legal'],
    ['Will the deal with this client go through?', 'business'],
    ['Will I get a visa to work abroad?', 'travel-abroad'],
    ['Are we going to have a baby?', 'children'],
    ['hello there', 'general'],
  ];
  it.each(cases)('%s → %s', (q, id) => expect(readQuestionTopic(q).topic.id).toBe(id));
});

describe('prashna judgement', () => {
  const base = { latitude: 19.076, longitude: 72.8777, timeZone: 'Asia/Kolkata' };

  it('is deterministic', () => {
    const q = { ...base, question: 'Should I accept the job offer?', queryTime: new Date(Date.UTC(2026, 5, 3, 7, 30)) };
    const a = calculatePrashnaKundli(q);
    const b = calculatePrashnaKundli(q);
    expect(b.score).toBe(a.score);
    expect(b.level).toBe(a.level);
    expect(b.testimonies.map((t) => t.id)).toEqual(a.testimonies.map((t) => t.id));
  });

  it('uses the Moon for the querent when one planet rules both houses', () => {
    const r = calculatePrashnaKundli({ ...base, question: 'Will I recover?', queryTime: new Date(Date.UTC(2026, 5, 3, 7, 30)) });
    expect(r.topic.house).toBe(1);
    expect(r.sameLord).toBe(true);
    expect(r.querent.planet).toBe(r.lagna.lord === 'Moon' ? 'Sun' : 'Moon');
  });

  it('honours a topic override and a KP number', () => {
    const r = calculatePrashnaKundli({ ...base, question: 'Will it work out?', topic: 'marriage', horaryNumber: 108, queryTime: new Date(Date.UTC(2026, 5, 3, 7, 30)) });
    expect(r.topic.id).toBe('marriage');
    expect(r.matter.houseOfMatter).toBe(7);
    expect(r.kp.basis).toBe('number');
  });

  it('times an Ithasala to the moment the aspect is exact on the ephemeris', () => {
    let checked = 0;
    for (let h = 0; h < 24 * 40 && checked < 3; h += 5) {
      const t = new Date(Date.UTC(2026, 0, 1) + h * 3_600_000);
      const r = calculatePrashnaKundli({ ...base, question: 'Should I accept the job offer?', queryTime: t });
      if (r.contact?.kind !== 'ithasala' || !r.timing.at) continue;
      const p = calculatePlanetaryPositions(r.timing.at, 0);
      const sep = (((p[r.contact.slow].siderealLongitude - p[r.contact.fast].siderealLongitude) % 360) + 360) % 360;
      const off = Math.abs(((sep - r.contact.aspect.angle + 540) % 360) - 180);
      expect(off).toBeLessThan(0.01);
      expect(r.timing.at.getTime()).toBeGreaterThan(t.getTime());
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('reports refranation instead of a date when a station intervenes', () => {
    // Mid-June 2026 Mercury closes on Jupiter but stations retrograde (29 June) before the conjunction.
    const t = new Date(Date.UTC(2026, 5, 16));
    const c = tajikaContact('Mercury', 'Jupiter', calculatePlanetaryPositions(t, 0))!;
    expect(c).toMatchObject({ kind: 'ithasala' });
    const f = findPerfection(c, t);
    expect(f.refranation).toBe(true);
    expect(f.at).toBeNull();
  });

  it('never leans yes or no on minor factors alone', () => {
    for (let h = 0; h < 24 * 30; h += 11) {
      const r = calculatePrashnaKundli({ ...base, question: 'Will the deal go through?', queryTime: new Date(Date.UTC(2026, 2, 1) + h * 3_600_000) });
      if (r.level === 'green') expect(r.testimonies.some((t) => t.weight >= 2)).toBe(true);
      if (r.level === 'red') expect(r.testimonies.some((t) => t.weight <= -1.5)).toBe(true);
    }
  });

  it('every testimony has both a plain and a technical line, and the score is their sum', () => {
    const r = calculatePrashnaKundli({ ...base, question: 'Will we get married?', queryTime: new Date(Date.UTC(2026, 8, 14, 12)) });
    for (const t of r.testimonies) {
      expect(t.plain.length).toBeGreaterThan(10);
      expect(t.pro.length).toBeGreaterThan(5);
      expect(t.plain).not.toMatch(/ithasala|ishrafa|karyesh|lagna|sub lord/i);
    }
    expect(r.score).toBeCloseTo(r.testimonies.reduce((s, t) => s + t.weight, 0), 1);
  });
});
