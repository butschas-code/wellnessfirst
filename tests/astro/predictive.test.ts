/**
 * Targeted checks for the predictive layer: Varshaphal (Mudda dasha, Pancha-vargiya bala, Tajika
 * aspects), yogas (Mahapurusha, Gajakesari, Budhaditya, Saraswati, Neecha Bhanga, Kahala, Shakata,
 * Kalanidhi, Chamara), Gochara (Vedha, BAV, Kakshya), doshas (Sade Sati dates, Manglik exemptions,
 * Kaal Sarp types), muhurta (Panchaka, Disha Shoola, Lagna shuddhi, forbidden kalas) and dasha systems
 * (Ashtottari with Abhijit, applicability, Chara exaltation adjustment).
 *
 * Most cases feed fixed sidereal longitudes so each rule is tested on its own.
 */
import { describe, expect, it } from 'vitest';
import { calculateJanamKundli } from '../../src/lib/astro-engine/index';
import type { AscendantInfo, PlanetName, PlanetPosition, ComprehensiveKundliResult } from '../../src/lib/astro-engine/types';
import { ZODIAC_SIGNS, DIGNITIES_MAP, NAKSHATRAS } from '../../src/lib/astro-engine/core/constants';
import { calculateVarshaphal, panchavargiyaBala, haddaLord, tajikaAspects } from '../../src/lib/astro-engine/annual/varshaphal';
import { detectYogas, evaluateNeechaBhanga, isCombust } from '../../src/lib/astro-engine/predictive/yogas';
import { detectExtendedYogas } from '../../src/lib/astro-engine/predictive/yogas-extended';
import { calculateGocharaTransits, VEDHA_PAIRS, exemptPair, kakshyaOf } from '../../src/lib/astro-engine/predictive/transits';
import { analyzeDoshas, sadeSatiCycles } from '../../src/lib/astro-engine/predictive/doshas';
import { findMuhurtas, inPanchaka, DISHA_SHOOLA, lagnaShuddhi } from '../../src/lib/astro-engine/predictive/muhurta';
import { calculateAshtottariDasha, calculateCharaDasha, ashtottariGroupProgress } from '../../src/lib/astro-engine/predictive/dasha-systems';
import { calculateSolarDay, calculateDayMuhurats } from '../../src/lib/astro-engine/panchang/solar-day';

const ALL: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const SPEED: Record<PlanetName, number> = { Sun: 1, Moon: 13, Mars: 0.6, Mercury: 1.3, Jupiter: 0.1, Venus: 1.2, Saturn: 0.05, Rahu: -0.05, Ketu: -0.05 };

function dignityOf(p: PlanetName, lon: number) {
  const sign = ZODIAC_SIGNS[Math.floor(lon / 30)];
  const deg = lon - sign.index * 30;
  const d = DIGNITIES_MAP[p];
  if (sign.name === d.exaltation.sign) return 'Exalted';
  if (sign.name === d.debilitation.sign) return 'Debilitated';
  if (sign.name === d.moolatrikona.sign && deg >= d.moolatrikona.startDegree && deg <= d.moolatrikona.endDegree) return 'Moolatrikona';
  if (d.ownSigns.includes(sign.name)) return 'OwnSign';
  return 'Neutral';
}

/** Planets at fixed sidereal longitudes, whole-sign houses from `asc`. */
function mk(asc: number, lons: Record<PlanetName, number>, extra: Partial<Record<PlanetName, Partial<PlanetPosition>>> = {}) {
  const planets = {} as Record<PlanetName, PlanetPosition>;
  for (const p of ALL) {
    const L = ((lons[p] % 360) + 360) % 360;
    const sign = ZODIAC_SIGNS[Math.floor(L / 30)];
    planets[p] = {
      name: p, sanskrit: p, tropicalLongitude: L, siderealLongitude: L, sign, degreeInSign: L - sign.index * 30, formattedDegree: '',
      house: ((sign.index - asc + 12) % 12) + 1, nakshatra: NAKSHATRAS[Math.floor(L / (360 / 27))], nakshatraPada: 1,
      speed: SPEED[p], isRetrograde: SPEED[p] < 0, dignity: dignityOf(p, L) as PlanetPosition['dignity'], ...(extra[p] ?? {}),
    };
  }
  const ascendant = { sign: ZODIAC_SIGNS[asc], siderealLongitude: asc * 30 + 15, degreeInSign: 15 } as AscendantInfo;
  return { ascendant, planets };
}

const BASE = { Sun: 190, Moon: 45, Mars: 245, Mercury: 70, Jupiter: 250, Venus: 65, Saturn: 335, Rahu: 130, Ketu: 310 };

const REF = calculateJanamKundli({ date: new Date(Date.UTC(1992, 5, 21, 7, 45)), latitude: 51.5074, longitude: -0.1278, timezone: 1, targetDate: new Date('2026-11-18') });

/* ───────── 1. Varshaphal ───────── */
describe('Varshaphal', () => {
  const withMoonNak = (idx: number): ComprehensiveKundliResult => ({
    ...REF,
    planets: { ...REF.planets, Moon: { ...REF.planets.Moon, nakshatra: { ...REF.planets.Moon.nakshatra, index: idx } } },
  });
  const at0 = new Date(REF.birthDetails.date.getTime() + 30 * 86_400_000);

  it('Mudda dasha: age 0 Ashwini → Ketu, Krittika → Sun; age 1 Ashwini → Venus (Raman)', () => {
    const a = calculateVarshaphal(withMoonNak(0), at0);
    expect(a.age).toBe(0);
    expect(a.mudda[0].lord).toBe('Ketu');
    expect(calculateVarshaphal(withMoonNak(2), at0).mudda[0].lord).toBe('Sun');
    const at1 = new Date(REF.birthDetails.date.getTime() + 400 * 86_400_000);
    expect(calculateVarshaphal(withMoonNak(0), at1).mudda[0].lord).toBe('Venus');
  });

  it('Hadda follows the Egyptian terms', () => {
    expect(haddaLord(0.5)).toBe('Jupiter');
    expect(haddaLord(10)).toBe('Venus');
    expect(haddaLord(359.9)).toBe('Saturn');
    expect(haddaLord(240 + 11.9)).toBe('Jupiter');
  });

  it('Pancha-vargiya bala: Sun at 15° Leo', () => {
    const b = panchavargiyaBala('Sun', 135);
    expect(b.kshetra).toBe(30); // own sign
    expect(b.uchcha).toBeCloseTo(55 / 9, 6); // 55° from the debilitation point (190°)
    expect(b.hadda).toBe(1.875); // Saturn's term, enemy
    expect(b.drekkana).toBe(5); // 2nd decanate → Sagittarius, Jupiter friend
    expect(b.navamsha).toBe(5); // Leo navamsha, own
    expect(b.total).toBeCloseTo((30 + 55 / 9 + 1.875 + 5 + 5) / 4, 6);
  });

  it('year lord candidates carry Pancha-vargiya strength', () => {
    const v = calculateVarshaphal(REF, new Date('2026-11-18'));
    for (const c of v.candidates) expect(c.strength).toBeCloseTo(v.panchavargiya[c.planet as 'Sun'].total, 9);
    const pool = v.candidates.filter((c) => c.aspectsLagna);
    const best = (pool.length ? pool : v.candidates).reduce((x, y) => (y.strength > x.strength ? y : x));
    expect(v.yearLord).toBe(best.planet);
  });

  it('Tajika aspects: Ithasala when applying, Ishrafa when separating, orb = half the deeptamsha sum', () => {
    const app = tajikaAspects(mk(0, { ...BASE, Sun: 10, Moon: 125 }).planets).find((x) => x.a === 'Sun' && x.b === 'Moon')!;
    expect(app.angle).toBe(120);
    expect(app.allowedOrb).toBe(13.5);
    expect(app.kind).toBe('Ithasala');
    const sep = tajikaAspects(mk(0, { ...BASE, Sun: 10, Moon: 135 }).planets).find((x) => x.a === 'Sun' && x.b === 'Moon')!;
    expect(sep.kind).toBe('Ishrafa');
    // 2/12 relationship: no Tajika aspect even within orb
    expect(tajikaAspects(mk(0, { ...BASE, Sun: 28, Moon: 32 }).planets).some((x) => x.a === 'Sun' && x.b === 'Moon')).toBe(false);
  });
});

/* ───────── 2–3. Yogas ───────── */
describe('Yogas', () => {
  const names = (asc: number, lons: Record<PlanetName, number>, extra = {}) => {
    const { ascendant, planets } = mk(asc, lons, extra);
    return detectYogas(ascendant, planets);
  };

  it('Pancha Mahapurusha accepts Moolatrikona', () => {
    // Mars at 5° Aries (moolatrikona 0–12°) in the 1st
    expect(names(0, { ...BASE, Mars: 5 }).some((y) => y.name === 'Ruchaka Yoga')).toBe(true);
  });

  it('Gajakesari needs a Jupiter that is not debilitated, combust or in an enemy sign', () => {
    // Moon in Aries; Jupiter in Cancer (exalted, 4th from Moon) → yes
    const L = { ...BASE, Moon: 5, Jupiter: 95, Sun: 200 };
    expect(names(0, L).some((y) => y.name === 'Gaja Kesari Yoga')).toBe(true);
    // Jupiter in Capricorn (debilitated, 10th from Moon) → no
    expect(names(0, { ...L, Jupiter: 280 }).some((y) => y.name === 'Gaja Kesari Yoga')).toBe(false);
    // Jupiter combust (within 11° of the Sun) → no
    expect(names(0, { ...L, Sun: 100 }).some((y) => y.name === 'Gaja Kesari Yoga')).toBe(false);
    // Jupiter in an enemy sign → no
    expect(names(0, L, { Jupiter: { dignity: 'Enemy' } }).some((y) => y.name === 'Gaja Kesari Yoga')).toBe(false);
  });

  it('Budhaditya is weak when Mercury is combust', () => {
    const near = names(0, { ...BASE, Sun: 100, Mercury: 105 }).find((y) => y.name === 'Budhaditya Yoga')!;
    expect(near.strength).toBe('weak');
    const clear = names(0, { ...BASE, Sun: 91, Mercury: 118 }).find((y) => y.name === 'Budhaditya Yoga')!;
    expect(clear.strength).toBe('moderate');
    const { planets } = mk(0, { ...BASE, Sun: 100, Mercury: 112.5 }, { Mercury: { isRetrograde: true } });
    expect(isCombust('Mercury', planets)).toBe(false); // 12.5° > 12° retrograde orb
  });

  it('Saraswati needs Jupiter in own, exalted or friendly sign', () => {
    // Mercury 1st, Jupiter 4th (Cancer, exalted), Venus 2nd; asc Aries
    const L = { ...BASE, Mercury: 10, Jupiter: 95, Venus: 40, Sun: 200 };
    expect(names(0, L).some((y) => y.name === 'Saraswati Yoga')).toBe(true);
    expect(names(0, L, { Jupiter: { dignity: 'Enemy' } }).some((y) => y.name === 'Saraswati Yoga')).toBe(false);
  });

  describe('Neecha Bhanga', () => {
    // Asc Aries, Moon Taurus; Sun debilitated in Libra. Venus, Mars, Saturn kept out of kendras.
    it('no rule → not cancelled', () => {
      const { ascendant, planets } = mk(0, BASE);
      const r = evaluateNeechaBhanga(ascendant, planets);
      expect(r.find((x) => x.planet === 'Sun')!.cancelled).toBe(false);
    });
    it('one rule → bare cancellation, not a Raja Yoga', () => {
      const { ascendant, planets } = mk(0, { ...BASE, Mars: 280 }); // exaltation lord Mars in the 10th
      const sun = evaluateNeechaBhanga(ascendant, planets).find((x) => x.planet === 'Sun')!;
      expect(sun.cancelled).toBe(true);
      expect(sun.rajaYoga).toBe(false);
      const y = detectYogas(ascendant, planets).find((x) => x.name.startsWith('Neechabhanga'))!;
      expect(y.name).toBe('Neechabhanga (Sun)');
      expect(y.category).not.toBe('Raja');
    });
    it('two rules → Neechabhanga Raja Yoga; the planet exalted in the debilitation sign counts', () => {
      const { ascendant, planets } = mk(0, { ...BASE, Mars: 280, Saturn: 100 }); // + Saturn (exalted in Libra) in the 4th
      const sun = evaluateNeechaBhanga(ascendant, planets).find((x) => x.planet === 'Sun')!;
      expect(sun.reasons.some((r) => r.includes('Saturn, exalted in Libra'))).toBe(true);
      expect(sun.rajaYoga).toBe(true);
    });
    it('dispositor aspect and navamsha exaltation are rules', () => {
      const asp = mk(0, { ...BASE, Venus: 5 }); // Venus in Aries aspects the Sun in Libra
      expect(evaluateNeechaBhanga(asp.ascendant, asp.planets)[0].reasons).toContain('dispositor Venus aspects Sun');
      const nav = mk(0, { ...BASE, Sun: 201 }); // 21° Libra = Aries navamsha
      expect(evaluateNeechaBhanga(nav.ascendant, nav.planets)[0].reasons).toContain('Sun is exalted in the navamsha');
    });
    it('every debilitated planet is evaluated (no early stop)', () => {
      const { ascendant, planets } = mk(0, { ...BASE, Mars: 100 }); // Mars debilitated in Cancer too
      const r = evaluateNeechaBhanga(ascendant, planets);
      expect(r.map((x) => x.planet).sort()).toEqual(['Mars', 'Sun']);
      expect(r.find((x) => x.planet === 'Sun')!.cancelled).toBe(true); // Mars (exaltation lord) in a kendra
      expect(r.find((x) => x.planet === 'Mars')!.cancelled).toBe(false);
    });
    it('extended library uses the same rules, debilitated planet first', () => {
      const { ascendant, planets } = mk(0, { ...BASE, Mars: 280 });
      const ext = detectExtendedYogas(ascendant, planets).filter((y) => y.name.startsWith('Neechabhanga'));
      expect(ext).toHaveLength(1);
      expect(ext[0].name).toBe('Neechabhanga');
      expect(ext[0].planets[0]).toBe('Sun');
    });
  });

  describe('extended yogas', () => {
    const ext = (asc: number, lons: Record<PlanetName, number>, extra = {}) => {
      const { ascendant, planets } = mk(asc, lons, extra);
      return detectExtendedYogas(ascendant, planets).map((y) => y.name);
    };
    it('Kahala needs distinct 4th and 9th lords', () => {
      // Leo lagna: Mars rules both the 4th (Scorpio) and the 9th (Aries); Sun strong in Leo
      expect(ext(4, { ...BASE, Sun: 125 })).not.toContain('Kahala Yoga');
    });
    it('Shakata is cancelled by the Moon in a kendra from Lagna, not by Jupiter', () => {
      // Moon in Taurus (2nd), Jupiter in Libra: 6th from Moon and in a kendra from Lagna → still Shakata
      expect(ext(0, { ...BASE, Moon: 35, Jupiter: 190, Sun: 300 })).toContain('Shakata Yoga');
      // Moon in Cancer (4th), Jupiter 6th from it → cancelled
      expect(ext(0, { ...BASE, Moon: 95, Jupiter: 250 })).not.toContain('Shakata Yoga');
    });
    it('Kalanidhi needs both Mercury and Venus', () => {
      // Jupiter in Taurus (2nd) with Mercury only
      expect(ext(0, { ...BASE, Jupiter: 40, Mercury: 45, Venus: 160, Sun: 60 })).not.toContain('Kalanidhi Yoga');
      expect(ext(0, { ...BASE, Jupiter: 40, Mercury: 45, Venus: 50, Sun: 60 })).toContain('Kalanidhi Yoga');
    });
    it('Chamara includes Jupiter conjunct the exalted Lagna lord', () => {
      // Aries lagna, Mars exalted in Capricorn (10th) with Jupiter
      expect(ext(0, { ...BASE, Mars: 290, Jupiter: 285 })).toContain('Chamara Yoga');
    });
  });
});

/* ───────── 4. Gochara ───────── */
describe('Gochara', () => {
  it('Vedha table (Phaladeepika 26)', () => {
    expect(VEDHA_PAIRS.Sun).toEqual([[3, 9], [6, 12], [10, 4], [11, 5]]);
    expect(VEDHA_PAIRS.Mercury).toEqual([[2, 5], [4, 3], [6, 9], [8, 1], [10, 8], [11, 12]]);
    expect(VEDHA_PAIRS.Moon).toEqual([[1, 5], [3, 9], [6, 12], [7, 2], [10, 4], [11, 8]]);
    expect(VEDHA_PAIRS.Jupiter).toEqual([[2, 12], [5, 4], [7, 3], [9, 10], [11, 8]]);
    expect(exemptPair('Sun', 'Saturn')).toBe(true);
    expect(exemptPair('Mercury', 'Moon')).toBe(true);
    expect(exemptPair('Sun', 'Moon')).toBe(false);
  });

  it('scores by the planet’s own BAV bindus; SAV is never defaulted; nodes cause no vedha', () => {
    const g = calculateGocharaTransits(REF, new Date('2026-11-18T12:00:00Z'));
    for (const t of g.transits) {
      expect(t.savPointsInHouse).toBe(REF.ashtakavarga.housePoints[t.transitingHouseFromLagna - 1]);
      if (t.planet === 'Rahu' || t.planet === 'Ketu') continue;
      expect(t.bavBindus).toBe(REF.ashtakavarga.bav[t.planet].signPoints[t.transitingSign]);
      if (t.isFavorable) expect(t.bavBindus!).toBeGreaterThanOrEqual(4);
      expect(t.kakshya).toBeDefined();
      if (t.hasVedha) expect(['Rahu', 'Ketu']).not.toContain(t.vedhaCausingPlanet);
    }
  });

  it('Kakshya: 3°45′ divisions, lords Saturn…Lagna, bindu from the natal contributor', () => {
    const natal = (who: string) => 0; // every contributor (and Lagna) in Aries
    expect(kakshyaOf('Sun', 1, natal)).toMatchObject({ index: 1, lord: 'Saturn' });
    // Sun's kakshya (4th, 11°15′–15°) in Aries: Sun gives a bindu in its own 1st → yes; in Gemini (3rd) → no
    expect(kakshyaOf('Sun', 12, natal)).toMatchObject({ index: 4, lord: 'Sun', givesBindu: true });
    expect(kakshyaOf('Sun', 72, natal)).toMatchObject({ lord: 'Sun', givesBindu: false });
    // Lagna kakshya (8th, 26°15′–30°) in Saturn's BAV: Lagna gives 1,3,4,6,10,11 → Taurus (2nd) no, Gemini (3rd) yes
    expect(kakshyaOf('Saturn', 58, natal)).toMatchObject({ index: 8, lord: 'Lagna', givesBindu: false });
    expect(kakshyaOf('Saturn', 88, natal)).toMatchObject({ index: 8, lord: 'Lagna', givesBindu: true });
  });
});

/* ───────── 5. Doshas ───────── */
describe('Doshas', () => {
  it('Sade Sati shows the transiting Saturn sign; Ashtama and Kantaka Shani', () => {
    const { ascendant, planets } = mk(0, { ...BASE, Moon: 5, Saturn: 335 });
    const d = analyzeDoshas(ascendant, planets, 5);
    expect(d.sadeSati.saturnSign).toBe('Virgo');
    expect(d.sadeSati.ashtamaShani).toBe(false);
    expect(analyzeDoshas(ascendant, planets, 7).sadeSati.ashtamaShani).toBe(true);
    expect(analyzeDoshas(ascendant, planets, 9).sadeSati.kantakaShani).toBe(true);
  });

  it('Sade Sati dates from Saturn ingresses, retrograde re-entries included', () => {
    // Moon in Capricorn: Saturn entered sidereal Sagittarius on 26 Jan 2017 (dipped back into Scorpio
    // Jun–Oct 2017) and left Aquarius for Pisces on 29 Mar 2025.
    const cyc = sadeSatiCycles(9, new Date('2010-01-01'), new Date('2030-01-01'));
    const c = cyc.find((x) => x.start.getUTCFullYear() === 2017)!;
    expect(Math.abs(c.start.getTime() - Date.UTC(2017, 0, 26)) / 86_400_000).toBeLessThan(3);
    expect(Math.abs(c.end.getTime() - Date.UTC(2025, 2, 29)) / 86_400_000).toBeLessThan(3);
    const { ascendant, planets } = mk(0, { ...BASE, Moon: 280 });
    const d = analyzeDoshas(ascendant, planets, 10, new Date('2022-01-01'));
    expect(d.sadeSati.currentCycle!.start.getTime()).toBeCloseTo(c.start.getTime(), -6);
    expect(d.sadeSati.nextCycle!.start.getUTCFullYear()).toBeGreaterThanOrEqual(2045);
  });

  it('Manglik: house-specific exemption cancels only that check (partial)', () => {
    // Capricorn lagna, Mars in Cancer (7th → exempt), Moon in Leo (Mars 12th, not exempt), Venus in Cancer (1st)
    const { ascendant, planets } = mk(9, { ...BASE, Mars: 100, Moon: 130, Venus: 105, Jupiter: 5, Saturn: 335 });
    const m = analyzeDoshas(ascendant, planets, 0).manglik;
    expect(m.status).toBe('Partial');
    expect(m.isManglik).toBe(true);
    expect(m.factors).toHaveLength(2);
    expect(m.checks!.find((c) => c.reference === 'Lagna')!.cancelledBy).toContain('Mars in the 7th in Cancer');
  });

  it('Manglik: Mars in its own sign cancels every check', () => {
    const { ascendant, planets } = mk(0, { ...BASE, Mars: 10, Moon: 100, Venus: 160, Jupiter: 70 });
    const m = analyzeDoshas(ascendant, planets, 0).manglik;
    expect(m.status).toBe('Cancelled');
    expect(m.isManglik).toBe(false);
    expect(m.severity).toBe('Low');
  });

  it('Manglik: Jupiter aspecting Mars cancels', () => {
    // Aries lagna, Mars in Taurus (2nd), Jupiter in Scorpio aspects it (7th)
    const { ascendant, planets } = mk(0, { ...BASE, Mars: 40, Moon: 200, Venus: 300, Jupiter: 220 });
    const m = analyzeDoshas(ascendant, planets, 0).manglik;
    expect(m.checks!.every((c) => c.cancelledBy.includes('Jupiter aspects Mars'))).toBe(true);
  });

  it('Kaal Sarp types, Kaal Amrita and partial', () => {
    const nodes = { Rahu: 5, Ketu: 185 };
    const ks = mk(0, { Sun: 20, Moon: 40, Mars: 60, Mercury: 80, Jupiter: 100, Venus: 120, Saturn: 170, ...nodes });
    const a = analyzeDoshas(ks.ascendant, ks.planets, 0).kaalSarp;
    expect(a).toMatchObject({ isKaalSarp: true, kind: 'Kaal Sarp', type: 'Anant Kaal Sarp', partial: false });
    const am = mk(0, { Sun: 200, Moon: 220, Mars: 240, Mercury: 260, Jupiter: 280, Venus: 300, Saturn: 350, ...nodes });
    expect(analyzeDoshas(am.ascendant, am.planets, 0).kaalSarp).toMatchObject({ kind: 'Kaal Amrita', type: 'Anant Kaal Amrita' });
    const pt = mk(0, { Sun: 2, Moon: 40, Mars: 60, Mercury: 80, Jupiter: 100, Venus: 120, Saturn: 170, ...nodes }); // Sun with Rahu, lower degree
    expect(analyzeDoshas(pt.ascendant, pt.planets, 0).kaalSarp).toMatchObject({ isKaalSarp: true, partial: true, outside: ['Sun'] });
    const no = mk(0, { Sun: 250, Moon: 40, Mars: 60, Mercury: 80, Jupiter: 100, Venus: 120, Saturn: 170, ...nodes });
    expect(analyzeDoshas(no.ascendant, no.planets, 0).kaalSarp.isKaalSarp).toBe(false);
  });
});

/* ───────── 6. Muhurta ───────── */
describe('Muhurta', () => {
  it('Panchaka starts at Dhanishta pada 3 (300°)', () => {
    expect(inPanchaka(299.99)).toBe(false);
    expect(inPanchaka(300)).toBe(true);
    expect(inPanchaka(359.9)).toBe(true);
  });

  it('Disha Shoola by weekday', () => {
    expect(DISHA_SHOOLA).toEqual(['West', 'East', 'North', 'North', 'South', 'West', 'East']);
  });

  it('Lagna shuddhi prefers an empty 8th house', () => {
    const empty = mk(0, { ...BASE, Saturn: 335, Mars: 245 });
    const busy = mk(0, { ...BASE, Saturn: 215, Mars: 245 }); // Saturn in Scorpio = 8th from Aries
    expect(lagnaShuddhi(0, empty.planets, 'venture').score).toBeGreaterThan(lagnaShuddhi(0, busy.planets, 'venture').score);
    expect(lagnaShuddhi(0, busy.planets, 'venture').cautions.join()).toMatch(/8th/);
  });

  it('windows avoid Rahu, Yamaganda and Gulika, never Abhijit on Wednesday, and name a lagna', () => {
    const geo = { latitude: 56.95, longitude: 24.1, timeZone: 'Europe/Riga' };
    const res = findMuhurtas(REF, 'contract', { from: new Date('2026-11-18'), days: 21, ...geo, limit: 20 });
    expect(res.length).toBeGreaterThan(0);
    for (const w of res) {
      const m = calculateDayMuhurats(calculateSolarDay(w.start, geo.latitude, geo.longitude, geo.timeZone));
      // 1 s slack: sunrise is re-searched from a different starting instant here
      for (const k of [m.rahuKalam, m.yamagandam, m.gulikaKalam]) expect(w.start.getTime() < k.end.getTime() - 1000 && w.end.getTime() > k.start.getTime() + 1000).toBe(false);
      if (w.windowKind === 'Abhijit') expect(w.weekday).not.toBe(3);
      expect(typeof w.lagna).toBe('string');
    }
  });
});

/* ───────── 7. Dasha systems ───────── */
describe('Dasha systems', () => {
  const NAK = 360 / 27;
  it('Ashtottari: Saturn group has four stars incl. Abhijit', () => {
    const sat = ashtottariGroupProgress(19 * NAK);
    expect(sat.progress).toBeCloseTo(0, 9);
    expect(ashtottariGroupProgress(21 * NAK - NAK / 4).progress).toBeCloseTo(0.5, 9); // Abhijit begins
    expect(ashtottariGroupProgress(21 * NAK + NAK / 15).progress).toBeCloseTo(0.75, 9); // Shravana after Abhijit
    expect(ashtottariGroupProgress(21 * NAK + NAK / 15).groupIdx).toBe(sat.groupIdx);
    expect(ashtottariGroupProgress(22 * NAK).groupIdx).not.toBe(sat.groupIdx); // Dhanishta → Jupiter
  });

  const fake = (lons: Record<PlanetName, number>, date: Date) => {
    const { ascendant, planets } = mk(0, lons);
    return { ascendant, planets, birthDetails: { date, latitude: 51.5, longitude: 0, timezone: 0 } } as unknown as ComprehensiveKundliResult;
  };

  it('Ashtottari applicability: Shukla paksha night birth qualifies, Krishna paksha night does not', () => {
    const night = new Date('2020-06-01T00:00:00Z');
    // Mars (lagna lord) in Aries, Rahu in Taurus (2nd from it) → Rahu rule fails
    const shukla = calculateAshtottariDasha(fake({ ...BASE, Sun: 50, Moon: 100, Mars: 10, Rahu: 40, Ketu: 220 }, night));
    expect(shukla.applicable).toBe(true);
    expect(shukla.note).toMatch(/Shukla paksha by night/);
    const krishna = calculateAshtottariDasha(fake({ ...BASE, Sun: 50, Moon: 300, Mars: 10, Rahu: 40, Ketu: 220 }, night));
    expect(krishna.applicable).toBe(false);
  });

  it('Chara dasha: exalted lord +1 year, debilitated −1 (K.N. Rao)', () => {
    const d = new Date('2000-01-01T12:00:00Z');
    // Aries lagna (9th Sagittarius is savya → direct). Mars in Capricorn: count 10 → 9 years, +1 exalted
    expect(calculateCharaDasha(fake({ ...BASE, Mars: 290 }, d)).periods[0].years).toBe(10);
    // Mars in Cancer: count 4 → 3 years, −1 debilitated
    expect(calculateCharaDasha(fake({ ...BASE, Mars: 100 }, d)).periods[0].years).toBe(2);
    // Mars in Leo: count 5 → 4 years, no adjustment
    expect(calculateCharaDasha(fake({ ...BASE, Mars: 130 }, d)).periods[0].years).toBe(4);
  });
});
