/**
 * Tajika aspect machinery for prashna (Tajika Neelakanthi, Prashna Tantra).
 *
 *  - Aspects are counted by sign: 3/11 and 5/9 are friendly (sextile, trine), 1/7 and 4/10 inimical
 *    (opposition, square); the conjunction is treated as a full aspect. 2/12 and 6/8 do not aspect.
 *  - Each planet has a deeptamsha (orb of light); two planets "reach" each other when the distance from
 *    exact aspect is within half the sum of their deeptamshas.
 *  - The faster planet is the one higher in the natural order Moon > Mercury > Venus > Sun > Mars >
 *    Jupiter > Saturn. Whether the pair is applying or separating is taken from their real motion
 *    (ephemeris speeds), so retrograde planets and the 0° Aries wrap are handled correctly.
 *  - Ithasala (applying) is graded Poorna (within 1°), Vartamana (in aspect by sign now) or Bhavishyat
 *    (the aspect forms once the faster planet changes sign). Ishrafa is the separating counterpart.
 *  - The moment of perfection is searched on the real ephemeris; if a station turns a planet back before
 *    the aspect perfects, that is reported as refranation (the promise is withdrawn).
 */
import * as Astronomy from 'astronomy-engine';
import { apparentBody, earthTilt, norm360 } from '../core/precision.ts';
import { calculateLahiriAyanamsha } from '../core/ayanamsha.ts';
import type { PlanetName, PlanetPosition } from '../types.ts';

export type TajikaPlanet = Exclude<PlanetName, 'Rahu' | 'Ketu'>;
export const TAJIKA_PLANETS: TajikaPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/** Deeptamsha (orbs of light), Tajika Neelakanthi. */
export const DEEPTAMSHA: Record<TajikaPlanet, number> = { Sun: 15, Moon: 12, Mars: 8, Mercury: 7, Jupiter: 9, Venus: 7, Saturn: 9 };

/** Natural order of speed, fastest first. */
const SPEED_ORDER: TajikaPlanet[] = ['Moon', 'Mercury', 'Venus', 'Sun', 'Mars', 'Jupiter', 'Saturn'];
export const isFaster = (a: TajikaPlanet, b: TajikaPlanet) => SPEED_ORDER.indexOf(a) < SPEED_ORDER.indexOf(b);

export type AspectNature = 'conjunction' | 'friendly' | 'inimical';
export interface AspectKind {
  /** Exact angle the slower planet sits ahead of the faster one, degrees (0, 60, 90, 120, 180, 240, 270, 300). */
  angle: number;
  /** Sign distance counted from the faster planet (1 = same sign). */
  signs: number;
  nature: AspectNature;
  name: string;
}
const ASPECTS: AspectKind[] = [
  { angle: 0, signs: 1, nature: 'conjunction', name: 'conjunction' },
  { angle: 60, signs: 3, nature: 'friendly', name: 'sextile (3/11)' },
  { angle: 90, signs: 4, nature: 'inimical', name: 'square (4/10)' },
  { angle: 120, signs: 5, nature: 'friendly', name: 'trine (5/9)' },
  { angle: 180, signs: 7, nature: 'inimical', name: 'opposition (1/7)' },
  { angle: 240, signs: 9, nature: 'friendly', name: 'trine (5/9)' },
  { angle: 270, signs: 10, nature: 'inimical', name: 'square (4/10)' },
  { angle: 300, signs: 11, nature: 'friendly', name: 'sextile (3/11)' },
];

/** Signed difference wrapped to (−180, 180]. */
const wrap = (x: number) => {
  const y = norm360(x);
  return y > 180 ? y - 360 : y;
};

export type ContactKind = 'ithasala' | 'ishrafa';
export type IthasalaGrade = 'poorna' | 'vartamana' | 'bhavishyat';

export interface TajikaContact {
  fast: TajikaPlanet;
  slow: TajikaPlanet;
  kind: ContactKind;
  grade?: IthasalaGrade;
  aspect: AspectKind;
  /** Degrees from exact aspect now (always ≥ 0). */
  orbNow: number;
  /** Allowed mutual orb (half the sum of deeptamshas). */
  orbAllowed: number;
  /** Rate at which the gap to exact aspect closes, degrees/day (positive = applying). */
  closingRate: number;
}

/**
 * The Tajika contact between two planets right now, if any: the nearest aspect within orb,
 * classified as Ithasala (applying) or Ishrafa (separating).
 */
export function tajikaContact(a: TajikaPlanet, b: TajikaPlanet, planets: Record<PlanetName, PlanetPosition>): TajikaContact | null {
  if (a === b) return null;
  const fast = isFaster(a, b) ? a : b;
  const slow = fast === a ? b : a;
  const F = planets[fast];
  const S = planets[slow];
  const orbAllowed = (DEEPTAMSHA[fast] + DEEPTAMSHA[slow]) / 2;
  const sep = norm360(S.siderealLongitude - F.siderealLongitude); // how far the slow planet is ahead
  const rate = S.speed - F.speed; // d(sep)/dt, degrees per day

  let best: { aspect: AspectKind; d: number } | null = null;
  for (const asp of ASPECTS) {
    const d = wrap(sep - asp.angle);
    if (Math.abs(d) <= orbAllowed && (!best || Math.abs(d) < Math.abs(best.d))) best = { aspect: asp, d };
  }
  if (!best) return null;

  // Applying when the gap to exact aspect is shrinking: d and its rate have opposite signs.
  const closingRate = -Math.sign(best.d || 1) * rate;
  const applying = Math.abs(best.d) < 1e-6 ? false : closingRate > 0;
  const signDist = ((S.sign.index - F.sign.index + 12) % 12) + 1;
  const bySign = signDist === best.aspect.signs;

  if (applying) {
    const grade: IthasalaGrade = Math.abs(best.d) <= 1 ? 'poorna' : bySign ? 'vartamana' : 'bhavishyat';
    return { fast, slow, kind: 'ithasala', grade, aspect: best.aspect, orbNow: Math.abs(best.d), orbAllowed, closingRate };
  }
  // A separating contact only counts as Ishrafa while the sign relationship still holds (Neelakanthi).
  if (!bySign) return null;
  return { fast, slow, kind: 'ishrafa', aspect: best.aspect, orbNow: Math.abs(best.d), orbAllowed, closingRate };
}

/** Sidereal (Lahiri) longitude of a body at a moment — same conventions as core/ephemeris.ts. */
function siderealLongitude(p: TajikaPlanet, date: Date): number {
  const body = Astronomy.Body[p as keyof typeof Astronomy.Body] as Astronomy.Body;
  return norm360(apparentBody(body, date).longitude - earthTilt(date).dpsi - calculateLahiriAyanamsha(date));
}

export interface Perfection {
  /** When the aspect becomes exact, or null if a station intervenes (refranation) within the search window. */
  at: Date | null;
  refranation: boolean;
  /** Days searched. */
  searchedDays: number;
}

/**
 * Searches the real ephemeris for the moment an applying contact perfects. Steps are sized to the pair's
 * speed, then refined by bisection. If the gap starts widening again before reaching zero, a station has
 * intervened: refranation.
 */
export function findPerfection(c: TajikaContact, from: Date, maxDays = 400): Perfection {
  const gap = (t: Date) => wrap(norm360(siderealLongitude(c.slow, t) - siderealLongitude(c.fast, t)) - c.aspect.angle);
  const involvesMoon = c.fast === 'Moon' || c.slow === 'Moon';
  const stepDays = involvesMoon ? 0.125 : c.fast === 'Mercury' || c.fast === 'Venus' || c.fast === 'Sun' ? 0.5 : 1;
  let t0 = from;
  let g0 = gap(t0);
  let minAbs = Math.abs(g0);
  for (let days = stepDays; days <= maxDays; days += stepDays) {
    const t1 = new Date(from.getTime() + days * 86_400_000);
    const g1 = gap(t1);
    if (g0 === 0 || Math.sign(g1) !== Math.sign(g0)) {
      // Guard against the ±180 wrap masquerading as a crossing.
      if (Math.abs(g1 - g0) < 90) {
        let lo = t0.getTime(), hi = t1.getTime(), glo = g0;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          const gm = gap(new Date(mid));
          if (Math.sign(gm) === Math.sign(glo)) { lo = mid; glo = gm; } else hi = mid;
        }
        return { at: new Date((lo + hi) / 2), refranation: false, searchedDays: days };
      }
    }
    const abs = Math.abs(g1);
    // The gap has started widening again without ever closing → a planet stationed and turned away.
    if (abs > minAbs + 0.05) return { at: null, refranation: true, searchedDays: days };
    minAbs = Math.min(minAbs, abs);
    t0 = t1;
    g0 = g1;
  }
  return { at: null, refranation: false, searchedDays: maxDays };
}

/** Classical combustion distances from the Sun (Surya Siddhanta); retrograde values where they differ. */
export const COMBUST_ORB: Record<Exclude<TajikaPlanet, 'Sun'>, { direct: number; retro: number }> = {
  Moon: { direct: 12, retro: 12 },
  Mars: { direct: 17, retro: 17 },
  Mercury: { direct: 14, retro: 12 },
  Jupiter: { direct: 11, retro: 11 },
  Venus: { direct: 10, retro: 8 },
  Saturn: { direct: 15, retro: 15 },
};

export function isCombust(p: PlanetName, planets: Record<PlanetName, PlanetPosition>): boolean {
  if (p === 'Sun' || p === 'Rahu' || p === 'Ketu') return false;
  const pos = planets[p];
  const d = Math.abs(wrap(pos.siderealLongitude - planets.Sun.siderealLongitude));
  const orb = COMBUST_ORB[p];
  return d <= (pos.isRetrograde ? orb.retro : orb.direct);
}
