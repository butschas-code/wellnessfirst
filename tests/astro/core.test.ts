/**
 * Core-engine rules: upagrahas (Gulika/Mandi by the day/night eighths), Sripati bhavas, varga
 * degrees, aspects, Jaimini co-lords and karakas, KP ayanamsha, Ashtakavarga reductions,
 * Yuddha bala and panchang end times.
 */
import { describe, expect, it } from 'vitest';
import { calculateJanamKundli, calculatePanchang, calculateSolarDay, calculateAscendant } from '../../src/lib/astro-engine/index';
import { calculateUpagrahas } from '../../src/lib/astro-engine/core/upagrahas';
import { calculateBhavaFrame, bhavaOf, calculateBhavaChalit } from '../../src/lib/astro-engine/core/bhavachalit';
import { getDivisionalDegree, getDivisionalSignIndex } from '../../src/lib/astro-engine/core/shodashvarga';
import { calculateVedicAspects } from '../../src/lib/astro-engine/core/aspects';
import { calculateJaimini, strongerCoLord } from '../../src/lib/astro-engine/core/jaimini';
import { calculateKP } from '../../src/lib/astro-engine/core/kp';
import { calculateAyanamsha } from '../../src/lib/astro-engine/core/ayanamsha';
import { calculateRulingPlanets } from '../../src/lib/astro-engine/core/kp-system';
import { trikonaShodhana, ekadhipatyaShodhana } from '../../src/lib/astro-engine/core/ashtakavarga';
import { calculateShadbala, DISC_DIAMETER } from '../../src/lib/astro-engine/core/shadbala';
import { ZODIAC_SIGNS } from '../../src/lib/astro-engine/core/constants';
import type { PlanetName, PlanetPosition } from '../../src/lib/astro-engine/types';

// London, Sunday 15 July 1990, 11:30 BST.
const LAT = 51.5074, LON = -0.1278, TZ = 1;
const DAY_BIRTH = new Date('1990-07-15T10:30:00Z');
const chart = calculateJanamKundli({ date: DAY_BIRTH, latitude: LAT, longitude: LON, timezone: TZ });
const ctx = { latitude: LAT, longitude: LON, timezone: TZ };

/** Copy of the chart planets with some placed at new sidereal longitudes (houses from the chart Lagna). */
function withPlanets(over: Partial<Record<PlanetName, number>>): Record<PlanetName, PlanetPosition> {
  const asc = chart.ascendant.sign.index;
  return Object.fromEntries(
    Object.entries(chart.planets).map(([n, p]) => {
      const L = over[n as PlanetName] ?? p.siderealLongitude;
      const s = Math.floor(L / 30);
      return [n, { ...p, siderealLongitude: L, sign: ZODIAC_SIGNS[s], degreeInSign: L - s * 30, house: ((s - asc + 12) % 12) + 1 }];
    })
  ) as Record<PlanetName, PlanetPosition>;
}

describe('Upagrahas: Gulika / Mandi from the eighths of the day and night', () => {
  const solar = calculateSolarDay(DAY_BIRTH, LAT, LON, 'UTC');
  const dayPart = (solar.sunset.getTime() - solar.sunrise.getTime()) / 8;

  it('day birth on a Sunday: Saturn rules the 7th eighth of the day', () => {
    const g = chart.upagrahas.gulika;
    expect(g.timing.isDay).toBe(true);
    expect(g.timing.part).toBe(7);
    expect(Math.abs(new Date(g.timing.start).getTime() - (solar.sunrise.getTime() + 6 * dayPart))).toBeLessThan(1000);
    expect(Math.abs(new Date(g.timing.end).getTime() - (solar.sunrise.getTime() + 7 * dayPart))).toBeLessThan(1000);
  });

  it('Gulika = Lagna at the start, Mandi = Lagna at the middle of Saturn’s part', () => {
    const g = chart.upagrahas.gulika, m = chart.upagrahas.mandi;
    expect(g.longitude).toBeCloseTo(calculateAscendant(new Date(g.timing.start), LAT, LON).siderealLongitude, 6);
    const mid = new Date((new Date(m.timing.start).getTime() + new Date(m.timing.end).getTime()) / 2);
    expect(m.longitude).toBeCloseTo(calculateAscendant(mid, LAT, LON).siderealLongitude, 6);
    expect(m.longitude).not.toBeCloseTo(g.longitude, 1);
  });

  it('Kala (Sun) is the 1st, Mrityu (Mars) the 3rd, Ardhaprahara (Mercury) the 4th, Yamaghantaka (Jupiter) the 5th part on Sunday', () => {
    expect(chart.upagrahas.kala.timing.part).toBe(1);
    expect(chart.upagrahas.mrityu.timing.part).toBe(3);
    expect(chart.upagrahas.ardhaprahara.timing.part).toBe(4);
    expect(chart.upagrahas.yamaghantaka.timing.part).toBe(5);
  });

  it('night birth: parts start from the lord 5th from the weekday lord (Sunday night: Jupiter, Venus, Saturn → part 3)', () => {
    const night = new Date(solar.sunset.getTime() + 60_000);
    const u = calculateUpagrahas(chart.planets.Sun, chart.ascendant, night, ctx);
    expect(u.gulika.timing!.isDay).toBe(false);
    expect(u.gulika.timing!.part).toBe(3);
    const nightPart = (solar.nextSunrise.getTime() - solar.sunset.getTime()) / 8;
    expect(Math.abs(u.gulika.timing!.start.getTime() - (solar.sunset.getTime() + 2 * nightPart))).toBeLessThan(1000);
  });

  it('weekday comes from the local sunrise, not the server clock (Saturday day: Saturn rules part 1)', () => {
    const sat = new Date('1990-07-14T12:00:00Z');
    const u = calculateUpagrahas(chart.planets.Sun, chart.ascendant, sat, ctx);
    expect(u.gulika.timing!.part).toBe(1);
  });
});

describe('Sripati bhavas', () => {
  const asc = chart.ascendant.siderealLongitude;
  const mc = chart.ascendant.midheavenSidereal!;
  const f = calculateBhavaFrame(chart.ascendant);
  const n = (x: number) => ((x % 360) + 360) % 360;

  it('angles are the madhyas of houses 1, 4, 7, 10', () => {
    expect(f.madhyas[0]).toBeCloseTo(asc, 9);
    expect(f.madhyas[3]).toBeCloseTo(n(mc + 180), 9);
    expect(f.madhyas[6]).toBeCloseTo(n(asc + 180), 9);
    expect(f.madhyas[9]).toBeCloseTo(mc, 9);
  });

  it('each quadrant is trisected, spans add to 360°, sandhis are midway', () => {
    let total = 0;
    for (let i = 0; i < 12; i++) {
      const span = n(f.madhyas[(i + 1) % 12] - f.madhyas[i]);
      expect(span).toBeGreaterThan(0);
      total += span;
      expect(f.sandhis[(i + 1) % 12]).toBeCloseTo(n(f.madhyas[i] + span / 2), 9);
    }
    expect(total).toBeCloseTo(360, 9);
    for (const q of [0, 3, 6, 9]) {
      const a = n(f.madhyas[q + 1] - f.madhyas[q]), b = n(f.madhyas[(q + 2) % 12] - f.madhyas[q + 1]), c = n(f.madhyas[(q + 3) % 12] - f.madhyas[(q + 2) % 12]);
      expect(a).toBeCloseTo(b, 9);
      expect(b).toBeCloseTo(c, 9);
    }
    for (let i = 0; i < 12; i++) expect(bhavaOf(f.madhyas[i], f)).toBe(i + 1);
  });

  it('worked example: Lagna 100°, MC 0° → madhyas by trisected quadrants of 80° and 100°', () => {
    const w = calculateBhavaFrame({ siderealLongitude: 100, midheavenSidereal: 0 });
    const want = [100, 126.667, 153.333, 180, 213.333, 246.667, 280, 306.667, 333.333, 0, 33.333, 66.667];
    w.madhyas.forEach((m, i) => expect(m).toBeCloseTo(want[i], 2));
    expect(w.sandhis[0]).toBeCloseTo(83.333, 2); // midway 66.667 → 100
    expect(bhavaOf(85, w)).toBe(1);
    expect(bhavaOf(82, w)).toBe(12);
  });

  it('the chart uses Sripati; the equal option is still available', () => {
    expect(chart.bhavaChalit.system).toBe('sripati');
    expect(chart.bhavaChalit.houses[9].madhyaLongitude).toBeCloseTo(mc, 9);
    const eq = calculateBhavaChalit(chart.ascendant, chart.planets, { system: 'equal' });
    expect(eq.houses[3].madhyaLongitude).toBeCloseTo(n(asc + 90), 9);
  });
});

describe('Varga degrees', () => {
  it('equal vargas: (degree mod 30/N) · N', () => {
    expect(getDivisionalDegree('D9', 3.5)).toBeCloseTo(1.5, 9);
    expect(getDivisionalDegree('D9', 45)).toBeCloseTo(15, 9); // 15° Taurus: 1°40′ into the 5th navamsa · 9
    expect(getDivisionalDegree('D2', 20)).toBeCloseTo(10, 9);
    expect(getDivisionalDegree('D3', 25)).toBeCloseTo(15, 9);
    expect(getDivisionalDegree('D60', 0.25)).toBeCloseTo(15, 9);
    expect(getDivisionalDegree('D1', 47.5)).toBeCloseTo(17.5, 9);
  });

  it('D30: position inside the unequal segment scaled to 30°', () => {
    expect(getDivisionalDegree('D30', 12)).toBeCloseTo(7.5, 9); // Aries 12°: 10–18° segment
    expect(getDivisionalSignIndex('D30', 12)).toBe(8); // Sagittarius
    expect(getDivisionalDegree('D30', 33)).toBeCloseTo(18, 9); // Taurus 3°: 0–5° segment
    expect(getDivisionalDegree('D30', 30 + 26)).toBeCloseTo(6, 9); // Taurus 26°: 25–30°
  });

  it('chart placements carry degree, longitude and vargottama; D9 Lagna degree exposed', () => {
    const d9 = chart.shodashvarga.D9;
    const asc = d9.placements[0];
    expect(asc.harmonicDegree).toBeCloseTo(getDivisionalDegree('D9', chart.ascendant.siderealLongitude), 9);
    expect(d9.ascendantDegree).toBeCloseTo(asc.harmonicDegree, 9);
    for (const p of d9.placements) {
      expect(p.longitude).toBeCloseTo(p.sign.index * 30 + p.harmonicDegree, 9);
      const L = p.planet === 'Ascendant' ? chart.ascendant.siderealLongitude : chart.planets[p.planet].siderealLongitude;
      expect(p.vargottama).toBe(p.sign.index === Math.floor(L / 30));
    }
  });
});

describe('Vedic aspects', () => {
  it('one aspect per occupant of the aspected house', () => {
    const asc = chart.ascendant.sign.index * 30;
    const planets = withPlanets({ Sun: asc + 5, Moon: asc + 185, Mars: asc + 190 }); // Moon and Mars in the 7th
    const fromSun = calculateVedicAspects(planets).filter((a) => a.aspectingPlanet === 'Sun' && a.targetHouse === 7);
    expect(fromSun.map((a) => a.targetPlanet).sort()).toEqual(['Mars', 'Moon']);
  });

  it('Rahu/Ketu 5th/9th aspects are labelled a convention and can be switched off', () => {
    const all = calculateVedicAspects(chart.planets);
    expect(all.filter((a) => a.aspectType === 'Rahu/Ketu 5th/9th').every((a) => a.isConvention)).toBe(true);
    const off = calculateVedicAspects(chart.planets, { nodeAspects: false });
    expect(off.some((a) => a.aspectType === 'Rahu/Ketu 5th/9th')).toBe(false);
    expect(off.some((a) => a.aspectingPlanet === 'Rahu' && a.aspectType === '7th Full')).toBe(true);
  });
});

describe('Jaimini', () => {
  it('Scorpio co-lord: the one with more planets conjoined', () => {
    const p = withPlanets({ Mars: 5, Sun: 10, Moon: 20, Ketu: 45, Rahu: 225, Saturn: 300, Venus: 100, Mercury: 130, Jupiter: 160 });
    expect(strongerCoLord(7, p)).toBe('Mars');
    const q = withPlanets({ Mars: 5, Ketu: 45, Rahu: 225, Sun: 40, Moon: 50, Saturn: 300, Venus: 100, Mercury: 130, Jupiter: 160 });
    expect(strongerCoLord(7, q)).toBe('Ketu');
  });

  it('Aquarius co-lord: one lord in the sign itself → count from the other; else dignity; else degree', () => {
    const inSign = withPlanets({ Saturn: 305, Rahu: 100, Ketu: 280, Sun: 10, Moon: 70, Mars: 130, Mercury: 160, Jupiter: 190, Venus: 220 });
    expect(strongerCoLord(10, inSign)).toBe('Rahu');
    // Saturn exalted (Libra), Rahu alone elsewhere, same company (none) → Saturn.
    const exalted = withPlanets({ Saturn: 200, Rahu: 100, Ketu: 280, Sun: 10, Moon: 40, Mars: 130, Mercury: 160, Jupiter: 250, Venus: 340 });
    expect(strongerCoLord(10, exalted)).toBe('Saturn');
    // No dignity either way: Rahu at 2° of Leo counts as 28° (backwards) and beats Saturn at 20° Gemini.
    const degree = withPlanets({ Saturn: 80, Rahu: 122, Ketu: 302, Sun: 10, Moon: 40, Mars: 160, Mercury: 190, Jupiter: 250, Venus: 340 });
    expect(strongerCoLord(10, degree)).toBe('Rahu');
  });

  it('8 karakas by default (Rahu at 30° − degree, Pitrikaraka), 7 as an option; DK is the last', () => {
    const j8 = calculateJaimini(chart.ascendant.sign.index, chart.planets);
    expect(j8.scheme).toBe(8);
    expect(j8.karakas).toHaveLength(8);
    expect(j8.karakas.map((k) => k.shortCode)).toEqual(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK']);
    const rahu = j8.karakas.find((k) => k.planet === 'Rahu')!;
    expect(rahu.degreeInSign).toBeCloseTo(30 - chart.planets.Rahu.degreeInSign, 9);
    for (let i = 1; i < 8; i++) expect(j8.karakas[i - 1].degreeInSign).toBeGreaterThanOrEqual(j8.karakas[i].degreeInSign);
    expect(j8.darakaraka).toBe(j8.karakas[7]);
    const j7 = calculateJaimini(chart.ascendant.sign.index, chart.planets, { karakaScheme: 7 });
    expect(j7.karakas).toHaveLength(7);
    expect(j7.karakas.some((k) => k.planet === 'Rahu')).toBe(false);
  });
});

describe('KP', () => {
  it('planet KP lords use the KP ayanamsha', () => {
    const shift = calculateAyanamsha(DAY_BIRTH, 'Lahiri') - calculateAyanamsha(DAY_BIRTH, 'KP');
    for (const n of Object.keys(chart.planets) as PlanetName[]) {
      expect(chart.planets[n].kp!.longitude).toBeCloseTo(((chart.planets[n].siderealLongitude + shift) % 360 + 360) % 360, 6);
    }
    const ref = calculateKP(chart.planets.Moon.siderealLongitude + shift);
    expect([chart.planets.Moon.kp!.starLord, chart.planets.Moon.kp!.subLord, chart.planets.Moon.kp!.subSubLord]).toEqual([ref.starLord, ref.subLord, ref.subSubLord]);
  });

  it('ruling planets in Krishnamurti order: Lagna star lord, Lagna sign lord, Moon star lord, Moon sign lord, day lord', () => {
    const rp = calculateRulingPlanets(new Date('2026-11-17T22:20:00Z'), 56.95, 24.1, 'Europe/Riga');
    const core = rp.ordered.filter((p) => !rp.nodes.some((x) => x.node === p));
    const expected = [...new Set([rp.lagnaStarLord, rp.lagnaSignLord, rp.moonStarLord, rp.moonSignLord, rp.dayLord])];
    expect(core.slice(0, expected.length)).toEqual(expected);
    for (const n of rp.nodes) expect(rp.ordered.indexOf(n.node)).toBeLessThan(rp.ordered.indexOf(n.represents));
  });
});

describe('Ashtakavarga reductions', () => {
  it('Trikona shodhana', () => {
    // triads: (0,4,8) 3,5,4 → −3; (1,5,9) 0,… → unchanged; (2,6,10) 4,4,4 → 0; (3,7,11) 2,6,1 → −1
    const pts = [3, 0, 4, 2, 5, 7, 4, 6, 4, 2, 4, 1];
    expect(trikonaShodhana(pts)).toEqual([0, 0, 0, 1, 2, 7, 0, 5, 1, 2, 0, 0]);
  });

  it('Ekadhipatya shodhana', () => {
    const occ = new Array(12).fill(false);
    occ[0] = true; // Aries occupied
    occ[2] = true; occ[5] = true; // Gemini and Virgo occupied
    occ[9] = true; // Capricorn occupied
    // Aries(occ)=2 / Scorpio=5 → Scorpio 5−2=3; Taurus 3 / Libra 1 (both empty) → both 1;
    // Gemini/Virgo both occupied → unchanged; Sag 4 / Pisces 4 (empty, equal) → 0; Cap(occ) 6 / Aq 2 → Aq 0.
    const pts = [2, 3, 4, 9, 9, 6, 1, 5, 4, 6, 2, 4];
    expect(ekadhipatyaShodhana(pts, occ)).toEqual([2, 1, 4, 9, 9, 6, 1, 3, 0, 6, 0, 0]);
  });

  it('SAV stays 337, Lagna BAV is 49, pindas and prastara are present', () => {
    const av = chart.ashtakavarga;
    expect(av.totalPoints).toBe(337);
    expect(av.lagnaBav.totalPoints).toBe(49);
    const sun = av.bav.Sun;
    expect(sun.shodhyaPinda.total).toBe(sun.shodhyaPinda.rashiPinda + sun.shodhyaPinda.grahaPinda);
    const prastaraSum = Object.values(av.prastara.Sun.rows as Record<string, number[]>).flat().reduce((a: number, b: number) => a + b, 0);
    expect(prastaraSum).toBe(sun.totalPoints);
  });
});

describe('Shadbala', () => {
  it('Yuddha bala = difference of Sthana + Dig + Kala ÷ difference of disc diameters', () => {
    const mars = chart.planets.Mars.siderealLongitude;
    const planets = withPlanets({ Venus: (mars + 0.4) % 360 });
    planets.Mars = { ...planets.Mars, latitude: 1 };
    planets.Venus = { ...planets.Venus, latitude: -1 };
    const sb = calculateShadbala(chart.ascendant, planets, DAY_BIRTH, ctx);
    const y = sb.Mars.components!.yuddha;
    expect(y).toBeGreaterThan(0); // Mars is further north and wins
    expect(sb.Venus.components!.yuddha).toBeCloseTo(-y, 1);
    const pre = (p: 'Mars' | 'Venus') => sb[p].sthanaBala + sb[p].digBala + sb[p].kaalaBala - sb[p].components!.yuddha;
    expect(Math.abs(y - Math.abs(pre('Mars') - pre('Venus')) / Math.abs(DISC_DIAMETER.Mars - DISC_DIAMETER.Venus))).toBeLessThan(0.3);
  });

  it('Kendradi can count Sripati bhavas instead of rasi houses', () => {
    const rasi = calculateShadbala(chart.ascendant, chart.planets, DAY_BIRTH, ctx);
    const bhava = calculateShadbala(chart.ascendant, chart.planets, DAY_BIRTH, { ...ctx, kendradiBy: 'bhava' });
    const f = calculateBhavaFrame(chart.ascendant);
    for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const) {
      const h = bhavaOf(chart.planets[p].siderealLongitude, f);
      expect(bhava[p].components!.kendradi).toBe([1, 4, 7, 10].includes(h) ? 60 : [2, 5, 8, 11].includes(h) ? 30 : 15);
      const rh = chart.planets[p].house;
      expect(rasi[p].components!.kendradi).toBe([1, 4, 7, 10].includes(rh) ? 60 : [2, 5, 8, 11].includes(rh) ? 30 : 15);
    }
  });
});

describe('Panchang end times', () => {
  const at = new Date('2026-11-17T09:00:00Z');
  const p = calculatePanchang(at, 56.9496, 24.1052, 'Europe/Riga');
  const MIN = 60_000;
  const later = (d: Date, ms: number) => calculatePanchang(new Date(d.getTime() + ms), 56.9496, 24.1052, 'Europe/Riga');

  it('each limb changes exactly at its returned instant (± 1 minute)', () => {
    for (const limb of ['tithi', 'nakshatra', 'yoga', 'karana'] as const) {
      const end = p[limb].endsAt!;
      expect(end.getTime()).toBeGreaterThan(at.getTime());
      expect(end.getTime() - at.getTime()).toBeLessThan(30 * 3_600_000);
      expect(later(end, -MIN)[limb].number, `${limb} just before`).toBe(p[limb].number);
      expect(later(end, MIN)[limb].number, `${limb} just after`).not.toBe(p[limb].number);
    }
  });

  it('udaya tithi is the tithi at local sunrise', () => {
    const sr = p.solarDay!.sunrise;
    expect(p.udayaTithi!.at.getTime()).toBe(sr.getTime());
    expect(p.udayaTithi!.number).toBe(later(sr, 1000).tithi.number);
  });
});
