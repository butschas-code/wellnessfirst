import * as Astronomy from 'astronomy-engine';
import type { ComprehensiveKundliResult, PlanetName, AscendantInfo, PlanetPosition } from '../types.ts';
import { calculateAscendant } from '../core/ascendant.ts';
import { calculatePlanetaryPositions } from '../core/ephemeris.ts';
import { calculateLahiriAyanamsha } from '../core/ayanamsha.ts';
import { apparentBody, earthTilt, norm360 } from '../core/precision.ts';
import { calculateSolarDay } from '../panchang/solar-day.ts';
import { ZODIAC_SIGNS, VIMSHOTTARI_DASHA_CYCLE } from '../core/constants.ts';

/**
 * Varshaphal (Tajika annual chart).
 *  - Varsha Pravesha: the instant the Sun returns to its exact natal sidereal longitude.
 *  - Muntha: natal Lagna advanced one sign per completed year.
 *  - Varsheshvara (year lord): strongest of the five office-bearers (Pancha-adhikari) that aspects the
 *    annual Lagna by a Tajika aspect (all but the 2/6/8/12 relationships). Strength is the Tajika
 *    Pancha-vargiya bala (Tajika Neelakanthi): kshetra, uchcha, hadda, drekkana and navamsha.
 *  - Tajika aspects between planets with deeptamsha orbs, classified as Ithasala (applying) or Ishrafa
 *    (separating).
 *  - Mudda dasha: Vimshottari compressed into one solar year.
 */

export interface MuddaPeriod {
  lord: PlanetName;
  start: Date;
  end: Date;
  days: number;
}

export interface VarshaphalResult {
  age: number;
  pravesha: Date;
  ascendant: AscendantInfo;
  planets: Record<PlanetName, PlanetPosition>;
  muntha: { signIndex: number; sign: string; house: number; lord: PlanetName };
  /** strength = Pancha-vargiya bala total (0–20 rupas-equivalent, Tajika Neelakanthi). */
  candidates: Array<{ role: string; planet: PlanetName; aspectsLagna: boolean; strength: number }>;
  /** Pancha-vargiya bala of the seven planets in the annual chart. */
  panchavargiya: Record<TajikaPlanet, PanchavargiyaBala>;
  /** Tajika aspects (within mutual deeptamsha orb) between the seven planets of the annual chart. */
  aspects: TajikaAspect[];
  yearLord: PlanetName;
  mudda: MuddaPeriod[];
  currentMudda?: MuddaPeriod;
}

const DAY = 86_400_000;

export type TajikaPlanet = Exclude<PlanetName, 'Rahu' | 'Ketu'>;
const SEVEN: TajikaPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/* ───────── Pancha-vargiya bala (Tajika Neelakanthi, Samjna Tantra) ───────── */

export interface PanchavargiyaBala {
  kshetra: number;
  uchcha: number;
  hadda: number;
  drekkana: number;
  navamsha: number;
  /** Sum of the five divided by 4 (max 20). */
  total: number;
}

/** Natural (naisargika) friendship, BPHS ch.3 — used for the dignity grades of each varga. */
const NATURAL: Record<TajikaPlanet, { friends: PlanetName[]; enemies: PlanetName[] }> = {
  Sun: { friends: ['Moon', 'Mars', 'Jupiter'], enemies: ['Venus', 'Saturn'] },
  Moon: { friends: ['Sun', 'Mercury'], enemies: [] },
  Mars: { friends: ['Sun', 'Moon', 'Jupiter'], enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'], enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], enemies: ['Mercury', 'Venus'] },
  Venus: { friends: ['Mercury', 'Saturn'], enemies: ['Sun', 'Moon'] },
  Saturn: { friends: ['Mercury', 'Venus'], enemies: ['Sun', 'Moon', 'Mars'] },
};
/** Grade of `p` in a varga ruled by `lord`: own 1, friend 1/2, neutral 1/4, enemy 1/8 of the varga's full value. */
function vargaFraction(p: TajikaPlanet, lord: PlanetName): number {
  if (lord === p) return 1;
  if (NATURAL[p].friends.includes(lord)) return 0.5;
  if (NATURAL[p].enemies.includes(lord)) return 0.125;
  return 0.25;
}

/**
 * Hadda (terms): the Egyptian terms, which Tajika Neelakanthi adopts. Each sign: [lord, end degree].
 */
const HADDA: Array<Array<[TajikaPlanet, number]>> = [
  [['Jupiter', 6], ['Venus', 12], ['Mercury', 20], ['Mars', 25], ['Saturn', 30]], // Aries
  [['Venus', 8], ['Mercury', 14], ['Jupiter', 22], ['Saturn', 27], ['Mars', 30]], // Taurus
  [['Mercury', 6], ['Jupiter', 12], ['Venus', 17], ['Mars', 24], ['Saturn', 30]], // Gemini
  [['Mars', 7], ['Venus', 13], ['Mercury', 19], ['Jupiter', 26], ['Saturn', 30]], // Cancer
  [['Jupiter', 6], ['Venus', 11], ['Saturn', 18], ['Mercury', 24], ['Mars', 30]], // Leo
  [['Mercury', 7], ['Venus', 17], ['Jupiter', 21], ['Mars', 28], ['Saturn', 30]], // Virgo
  [['Saturn', 6], ['Mercury', 14], ['Jupiter', 21], ['Venus', 28], ['Mars', 30]], // Libra
  [['Mars', 7], ['Venus', 11], ['Mercury', 19], ['Jupiter', 24], ['Saturn', 30]], // Scorpio
  [['Jupiter', 12], ['Venus', 17], ['Mercury', 21], ['Saturn', 26], ['Mars', 30]], // Sagittarius
  [['Mercury', 7], ['Jupiter', 14], ['Venus', 22], ['Saturn', 26], ['Mars', 30]], // Capricorn
  [['Mercury', 7], ['Venus', 13], ['Jupiter', 20], ['Mars', 25], ['Saturn', 30]], // Aquarius
  [['Venus', 12], ['Jupiter', 16], ['Mercury', 19], ['Mars', 28], ['Saturn', 30]], // Pisces
];
export function haddaLord(siderealLongitude: number): TajikaPlanet {
  const L = norm360(siderealLongitude);
  const sign = Math.floor(L / 30);
  const deg = L - sign * 30;
  return (HADDA[sign].find(([, end]) => deg < end) ?? HADDA[sign][4])[0];
}

/** Uchcha (deep exaltation) points, sidereal degrees (BPHS). */
const EXALT_POINT: Record<TajikaPlanet, number> = { Sun: 10, Moon: 33, Mars: 298, Mercury: 165, Jupiter: 95, Venus: 357, Saturn: 200 };

/**
 * Pancha-vargiya bala (Tajika Neelakanthi): kshetra 30, uchcha 20, hadda 15, drekkana 10, navamsha 5
 * at full strength (own / exaltation point); friend ½, neutral ¼, enemy ⅛ of that; the sum ÷ 4.
 */
export function panchavargiyaBala(p: TajikaPlanet, siderealLongitude: number): PanchavargiyaBala {
  const L = norm360(siderealLongitude);
  const sign = Math.floor(L / 30);
  const deg = L - sign * 30;
  const kshetra = 30 * vargaFraction(p, ZODIAC_SIGNS[sign].lord);
  // Uchcha bala: arc from the debilitation point ÷ 9 (max 20 at the exaltation point).
  const fromDeb = Math.abs(((L - (EXALT_POINT[p] + 180) + 540) % 360) - 180);
  const uchcha = fromDeb / 9;
  const hadda = 15 * vargaFraction(p, haddaLord(L));
  const drekSign = (sign + 4 * Math.floor(deg / 10)) % 12; // Parashari drekkana: 1st, 5th, 9th from the sign
  const drekkana = 10 * vargaFraction(p, ZODIAC_SIGNS[drekSign].lord);
  const navSign = Math.floor(L / (30 / 9)) % 12;
  const navamsha = 5 * vargaFraction(p, ZODIAC_SIGNS[navSign].lord);
  return { kshetra, uchcha, hadda, drekkana, navamsha, total: (kshetra + uchcha + hadda + drekkana + navamsha) / 4 };
}

/* ───────── Tajika aspects with deeptamsha orbs ───────── */

/** Deeptamsha (orbs of light), Tajika Neelakanthi. */
export const DEEPTAMSHA: Record<TajikaPlanet, number> = { Sun: 15, Moon: 12, Mars: 8, Mercury: 7, Jupiter: 9, Venus: 7, Saturn: 9 };

export interface TajikaAspect {
  a: TajikaPlanet;
  b: TajikaPlanet;
  /** Exact aspect angle: 0, 60, 90, 120 or 180. */
  angle: number;
  /** 3/11 and 5/9 friendly; 1/7 and 4/10 inimical; conjunction. */
  nature: 'conjunction' | 'friendly' | 'inimical';
  /** Distance from exactness, degrees. */
  orb: number;
  /** Mutual orb = half the sum of the two deeptamshas. */
  allowedOrb: number;
  /** Ithasala: applying (moving towards exactness); Ishrafa: separating. */
  kind: 'Ithasala' | 'Ishrafa';
}

/**
 * Tajika drishti (Tajika Neelakanthi): planets 3/11 or 5/9 signs apart aspect in friendship, 1/7 and
 * 4/10 in enmity, 2/12 and 6/8 not at all. The aspect is "in orb" when the distance from the exact
 * angle is within half the sum of the two deeptamshas. Applying vs separating is judged from the
 * real (signed) speeds, so retrograde motion is handled.
 */
export function tajikaAspects(planets: Record<PlanetName, PlanetPosition>): TajikaAspect[] {
  const out: TajikaAspect[] = [];
  for (let i = 0; i < SEVEN.length; i++) {
    for (let j = i + 1; j < SEVEN.length; j++) {
      const a = SEVEN[i], b = SEVEN[j];
      const pa = planets[a], pb = planets[b];
      const signs = ((pb.sign.index - pa.sign.index + 12) % 12) + 1;
      const sep = norm360(pb.siderealLongitude - pa.siderealLongitude); // b ahead of a by `sep`
      const arc = sep > 180 ? 360 - sep : sep;
      // The aspect is fixed by the sign relationship; 2/12 and 6/8 do not aspect.
      const SIGN_ANGLE: Record<number, number> = { 1: 0, 3: 60, 11: 60, 4: 90, 10: 90, 5: 120, 9: 120, 7: 180 };
      const angle = SIGN_ANGLE[signs];
      if (angle === undefined) continue;
      const allowedOrb = (DEEPTAMSHA[a] + DEEPTAMSHA[b]) / 2;
      const orb = Math.abs(arc - angle);
      if (orb > allowedOrb) continue;
      const best = { angle, orb };
      const nature: TajikaAspect['nature'] = angle === 0 ? 'conjunction' : angle === 60 || angle === 120 ? 'friendly' : 'inimical';
      // Rate of change of the arc: d(arc)/dt = ±(speed_b − speed_a); applying when |arc − angle| shrinks.
      const rel = pb.speed - pa.speed;
      const dArc = sep > 180 ? -rel : rel;
      const applying = (arc - angle) * dArc < 0;
      out.push({ a, b, angle: best.angle, nature, orb: best.orb, allowedOrb, kind: applying ? 'Ithasala' : 'Ishrafa' });
    }
  }
  return out;
}

function sunSidereal(date: Date): number {
  return norm360(apparentBody(Astronomy.Body.Sun, date).longitude - earthTilt(date).dpsi - calculateLahiriAyanamsha(date));
}

/** Find the instant near `guess` when the sidereal Sun equals `target` (Newton iteration). */
export function solarReturn(target: number, guess: Date): Date {
  let t = guess.getTime();
  for (let i = 0; i < 12; i++) {
    let diff = target - sunSidereal(new Date(t));
    diff = ((diff + 540) % 360) - 180;
    if (Math.abs(diff) < 1e-6) break;
    t += (diff / 0.9856) * DAY;
  }
  return new Date(t);
}

// Tri-rashi pati by annual Lagna sign: [day, night]
const TRI_RASHI: PlanetName[][] = [
  ['Sun', 'Jupiter'], ['Venus', 'Moon'], ['Saturn', 'Mercury'], ['Venus', 'Mars'], ['Jupiter', 'Sun'], ['Moon', 'Venus'],
  ['Mercury', 'Saturn'], ['Mars', 'Venus'], ['Saturn', 'Saturn'], ['Mars', 'Mars'], ['Jupiter', 'Jupiter'], ['Moon', 'Moon'],
];

export function calculateVarshaphal(
  natal: ComprehensiveKundliResult,
  at: Date = new Date(),
  place?: { latitude: number; longitude: number }
): VarshaphalResult {
  const birth = natal.birthDetails.date;
  const lat = place?.latitude ?? natal.birthDetails.latitude;
  const lon = place?.longitude ?? natal.birthDetails.longitude;
  const natalSun = natal.planets.Sun.siderealLongitude;

  // Most recent solar return on or before `at`
  let age = Math.floor((at.getTime() - birth.getTime()) / (365.2564 * DAY));
  let pravesha = solarReturn(natalSun, new Date(birth.getTime() + age * 365.2564 * DAY));
  if (pravesha > at) {
    age -= 1;
    pravesha = solarReturn(natalSun, new Date(birth.getTime() + age * 365.2564 * DAY));
  }
  age = Math.max(0, age);

  const ascendant = calculateAscendant(pravesha, lat, lon);
  const planets = calculatePlanetaryPositions(pravesha, ascendant.sign.index);
  const panchavargiya = Object.fromEntries(SEVEN.map((p) => [p, panchavargiyaBala(p, planets[p].siderealLongitude)])) as Record<TajikaPlanet, PanchavargiyaBala>;

  const munthaIdx = (natal.ascendant.sign.index + age) % 12;
  const muntha = {
    signIndex: munthaIdx,
    sign: ZODIAC_SIGNS[munthaIdx].name,
    house: ((munthaIdx - ascendant.sign.index + 12) % 12) + 1,
    lord: ZODIAC_SIGNS[munthaIdx].lord,
  };

  const solar = calculateSolarDay(pravesha, lat, lon, 'UTC');
  const isDay = pravesha >= solar.sunrise && pravesha < solar.sunset;
  const candidates: Array<{ role: string; planet: PlanetName }> = [
    { role: 'Muntha lord', planet: muntha.lord },
    { role: 'Birth Lagna lord', planet: natal.ascendant.sign.lord },
    { role: 'Annual Lagna lord', planet: ascendant.sign.lord },
    { role: 'Tri-rashi lord', planet: TRI_RASHI[ascendant.sign.index][isDay ? 0 : 1] },
    { role: isDay ? 'Day lord (Sun’s sign)' : 'Night lord (Moon’s sign)', planet: (isDay ? planets.Sun : planets.Moon).sign.lord },
  ];
  const scored = candidates.map((c) => {
    const dist = ((ascendant.sign.index - planets[c.planet].sign.index + 12) % 12) + 1;
    const aspectsLagna = ![2, 6, 8, 12].includes(dist);
    // Year lord chosen by Pancha-vargiya bala (Tajika Neelakanthi), not natal Shadbala.
    return { ...c, aspectsLagna, strength: panchavargiya[c.planet as TajikaPlanet]?.total ?? 0 };
  });
  const pool = scored.filter((c) => c.aspectsLagna);
  const yearLord = (pool.length ? pool : scored).sort((a, b) => b.strength - a.strength)[0].planet;

  // Mudda dasha (Raman, Varshaphal): (Janma nakshatra number + completed years − 2) mod 9, remainder
  // 1 Sun, 2 Moon, 3 Mars, 4 Rahu, 5 Jupiter, 6 Saturn, 7 Mercury, 8 Ketu, 0 Venus. In the Ketu-first
  // Vimshottari cycle that is index (nak + age − 1) mod 9: age 0 Ashwini → Ketu, Krittika → Sun.
  const nakNo = natal.planets.Moon.nakshatra.index + 1;
  const startIdx = (((nakNo + age - 1) % 9) + 9) % 9;
  const yearLen = solarReturn(natalSun, new Date(pravesha.getTime() + 365.2564 * DAY)).getTime() - pravesha.getTime();
  const mudda: MuddaPeriod[] = [];
  let t = pravesha.getTime();
  for (let i = 0; i < 9; i++) {
    const it = VIMSHOTTARI_DASHA_CYCLE[(startIdx + i) % 9];
    const ms = (it.years / 120) * yearLen;
    mudda.push({ lord: it.lord, start: new Date(t), end: new Date(t + ms), days: ms / DAY });
    t += ms;
  }

  return {
    age,
    pravesha,
    ascendant,
    planets,
    muntha,
    candidates: scored,
    panchavargiya,
    aspects: tajikaAspects(planets),
    yearLord,
    mudda,
    currentMudda: mudda.find((m) => at >= m.start && at < m.end),
  };
}
