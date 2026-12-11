import * as Astronomy from 'astronomy-engine';
import type {
  DoshaAnalysis,
  PlanetPosition,
  AscendantInfo,
  PlanetName,
  ZodiacSignName,
} from '../types.ts';
import { ZODIAC_SIGNS } from '../core/constants.ts';
import { apparentBody, earthTilt, norm360 } from '../core/precision.ts';
import { calculateLahiriAyanamsha } from '../core/ayanamsha.ts';

const DAY = 86_400_000;
const YEAR = 365.2425 * DAY;
const SEVEN: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/* ═══════════ Manglik (Kuja) dosha ═══════════ */

type ManglikRef = 'Lagna' | 'Moon' | 'Venus';
const MANGLIK_HOUSES = [1, 2, 4, 7, 8, 12];

/**
 * House-specific exemptions (Muhurta Martanda / popular Kuja-dosha parihara): Mars in the 2nd in
 * Gemini/Virgo, 4th in Aries/Scorpio, 7th in Cancer/Capricorn, 8th in Sagittarius/Pisces, 12th in
 * Taurus/Libra gives no dosha from that reference point.
 */
const HOUSE_EXEMPT: Record<number, ZodiacSignName[]> = {
  2: ['Gemini', 'Virgo'],
  4: ['Aries', 'Scorpio'],
  7: ['Cancer', 'Capricorn'],
  8: ['Sagittarius', 'Pisces'],
  12: ['Taurus', 'Libra'],
};

function analyzeManglik(ascendant: AscendantInfo, planets: Record<PlanetName, PlanetPosition>): DoshaAnalysis['manglik'] {
  const mars = planets.Mars;
  const marsSign = mars.sign.name;
  const refs: Array<{ ref: ManglikRef; sign: number; label: string }> = [
    { ref: 'Lagna', sign: ascendant.sign.index, label: `Ascendant (${ascendant.sign.name})` },
    { ref: 'Moon', sign: planets.Moon.sign.index, label: 'Natal Moon' },
    { ref: 'Venus', sign: planets.Venus.sign.index, label: 'Venus' },
  ];

  // Exemptions that hold whatever the reference point (they depend on Mars itself).
  const general: string[] = [];
  if (marsSign === 'Aries' || marsSign === 'Scorpio') general.push('Mars in its own sign (Aries/Scorpio)');
  if (marsSign === 'Capricorn') general.push('Mars exalted (Capricorn)');
  if (marsSign === 'Leo' || marsSign === 'Aquarius') general.push('Mars in Leo or Aquarius');
  if (planets.Moon.sign.index === mars.sign.index) general.push('Mars conjunct the Moon');
  if (planets.Jupiter.sign.index === mars.sign.index) general.push('Mars conjunct Jupiter');
  const jupToMars = ((mars.sign.index - planets.Jupiter.sign.index + 12) % 12) + 1;
  if ([5, 7, 9].includes(jupToMars)) general.push('Jupiter aspects Mars');

  const checks: NonNullable<DoshaAnalysis['manglik']['checks']> = [];
  const factors: string[] = [];
  const cancellations: string[] = [];
  for (const r of refs) {
    const house = ((mars.sign.index - r.sign + 12) % 12) + 1;
    if (!MANGLIK_HOUSES.includes(house)) continue;
    const cancelledBy = [...general];
    if (HOUSE_EXEMPT[house]?.includes(marsSign)) cancelledBy.push(`Mars in the ${house}th in ${marsSign}`);
    checks.push({ reference: r.ref, house, cancelledBy });
    const where = `Mars is placed in House ${house} from ${r.label}.`;
    if (cancelledBy.length) cancellations.push(`${where} Cancelled: ${cancelledBy.join('; ')}.`);
    else factors.push(where);
  }

  // Each reference point is judged on its own; one cancellation clears only the checks it applies to.
  const active = factors.length;
  const status: NonNullable<DoshaAnalysis['manglik']['status']> =
    checks.length === 0 ? 'None' : active === 0 ? 'Cancelled' : active < checks.length ? 'Partial' : 'Full';
  const severity: DoshaAnalysis['manglik']['severity'] =
    checks.length === 0 ? 'None' : active === 0 ? 'Low' : active === 1 ? 'Medium' : 'High';
  return { isManglik: active > 0, severity, factors, cancellations, status, checks };
}

/* ═══════════ Saturn transits: Sade Sati, Ashtama and Kantaka Shani ═══════════ */

/** Sidereal (Lahiri) longitude of Saturn — the same reduction as core/ephemeris.ts. */
function saturnSidereal(t: number): number {
  const d = new Date(t);
  return norm360(apparentBody(Astronomy.Body.Saturn, d).longitude - earthTilt(d).dpsi - calculateLahiriAyanamsha(d));
}

/** Saturn's geocentric speed never exceeds ~0.13°/day; 0.16 is a safe bound for the adaptive step. */
const SATURN_MAX_SPEED = 0.16;

/**
 * Periods when Saturn's sidereal sign is inside `signs` (a contiguous block of signs), between `from`
 * and `to`. Every ingress and egress is found on the ephemeris, retrograde re-entries included: the
 * step adapts to the distance from the block's edges so no crossing is skipped, and each crossing is
 * bisected to under a minute.
 */
export function saturnSignPeriods(firstSign: number, count: number, from: Date, to: Date): Array<{ start: Date; end: Date }> {
  const lo = firstSign * 30;
  const inside = (L: number) => norm360(L - lo) < count * 30;
  const edgeDist = (L: number) => {
    const x = norm360(L - lo);
    const span = count * 30;
    return x < span ? Math.min(x, span - x) : Math.min(x - span, 360 - x);
  };
  const crossing = (a: number, b: number, wasIn: boolean) => {
    while (b - a > 30_000) {
      const m = (a + b) / 2;
      if (inside(saturnSidereal(m)) === wasIn) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  const out: Array<{ start: Date; end: Date }> = [];
  let t = from.getTime();
  const end = to.getTime();
  let L = saturnSidereal(t);
  let isIn = inside(L);
  let openStart: number | null = isIn ? t : null;
  while (t < end) {
    const step = Math.max(0.5 * DAY, (edgeDist(L) / SATURN_MAX_SPEED) * DAY);
    const t2 = Math.min(end, t + step);
    const L2 = saturnSidereal(t2);
    const in2 = inside(L2);
    if (in2 !== isIn) {
      const x = crossing(t, t2, isIn);
      if (in2) openStart = x;
      else if (openStart !== null) {
        out.push({ start: new Date(openStart), end: new Date(x) });
        openStart = null;
      }
    }
    t = t2;
    L = L2;
    isIn = in2;
  }
  if (openStart !== null) out.push({ start: new Date(openStart), end: new Date(end) });
  return out;
}

/**
 * Sade Sati cycles: Saturn in the 12th, 1st and 2nd signs from the natal Moon. A cycle runs from the
 * first ingress into the 12th to the final egress from the 2nd; brief retrograde exits in between
 * belong to the same cycle (they are merged when the gap is under three years).
 */
export function sadeSatiCycles(moonSign: number, from: Date, to: Date): Array<{ start: Date; end: Date }> {
  const raw = saturnSignPeriods((moonSign + 11) % 12, 3, from, to);
  const merged: Array<{ start: Date; end: Date }> = [];
  for (const p of raw) {
    const last = merged[merged.length - 1];
    if (last && p.start.getTime() - last.end.getTime() < 3 * YEAR) last.end = p.end;
    else merged.push({ ...p });
  }
  return merged;
}

/* ═══════════ Kaal Sarp ═══════════ */

/** Named Kaal Sarp types by Rahu's house from the Lagna (modern tradition). */
const KAAL_SARP_NAMES = ['Anant', 'Kulik', 'Vasuki', 'Shankhpal', 'Padma', 'Mahapadma', 'Takshak', 'Karkotak', 'Shankhachud', 'Ghatak', 'Vishdhar', 'Sheshnag'];
/** A planet just outside the axis by this many degrees still gives a partial Kaal Sarp. */
const PARTIAL_MARGIN = 5;

function analyzeKaalSarp(ascendant: AscendantInfo, planets: Record<PlanetName, PlanetPosition>): DoshaAnalysis['kaalSarp'] {
  const rahu = planets.Rahu.siderealLongitude;
  const ketu = planets.Ketu.siderealLongitude;
  const rahuHouse = planets.Rahu.house;
  const name = KAAL_SARP_NAMES[rahuHouse - 1];
  // Arc from Rahu forward (zodiacal order) to Ketu.
  const inRahuArc = (L: number) => norm360(L - rahu) <= norm360(ketu - rahu);
  const outA = SEVEN.filter((p) => !inRahuArc(planets[p].siderealLongitude));
  const outB = SEVEN.filter((p) => inRahuArc(planets[p].siderealLongitude));

  // Planets outside the arc only by a small margin, or conjunct a node by sign with the lower degree.
  const nearAxis = (p: PlanetName) => {
    const L = planets[p].siderealLongitude;
    const s = planets[p].sign.index;
    const dist = Math.min(Math.abs(((L - rahu + 540) % 360) - 180), Math.abs(((L - ketu + 540) % 360) - 180));
    return dist <= PARTIAL_MARGIN || s === planets.Rahu.sign.index || s === planets.Ketu.sign.index;
  };

  const pick = (out: PlanetName[], kind: 'Kaal Sarp' | 'Kaal Amrita', direction: 'Ascending' | 'Descending') => {
    if (out.length === 0) return { isKaalSarp: true, type: `${name} ${kind}`, kind, direction, partial: false, rahuHouse, outside: [] as PlanetName[] };
    if (out.length < SEVEN.length && out.every(nearAxis)) {
      return { isKaalSarp: true, type: `${name} ${kind} (partial)`, kind, direction, partial: true, rahuHouse, outside: out };
    }
    return null;
  };
  // Kaal Sarp: all planets from Rahu to Ketu in zodiacal order; Kaal Amrita: from Ketu to Rahu.
  const res = pick(outA, 'Kaal Sarp', 'Ascending') ?? pick(outB, 'Kaal Amrita', 'Descending');
  return res ?? { isKaalSarp: false, rahuHouse };
}

/* ═══════════ Entry point ═══════════ */

export function analyzeDoshas(
  ascendant: AscendantInfo,
  planets: Record<PlanetName, PlanetPosition>,
  currentSaturnSignIndex: number,
  /** Moment of the transit reading; when given, Sade Sati start/end dates are searched on the ephemeris. */
  at?: Date
): DoshaAnalysis {
  const moon = planets.Moon;

  // Sade Sati (Saturn in the 12th, 1st or 2nd from the natal Moon)
  const natalMoonSignIndex = moon.sign.index;
  const diffFromMoon = (currentSaturnSignIndex - natalMoonSignIndex + 12) % 12;
  const saturnHouseFromMoon = diffFromMoon + 1;

  let sadeSatiActive = false;
  let sadeSatiPhase: DoshaAnalysis['sadeSati']['phase'] = 'None';
  let sadeSatiDesc = 'Saturn is currently not transiting your natal Moon quadrant.';

  if (diffFromMoon === 11) {
    sadeSatiActive = true;
    sadeSatiPhase = 'Rising (1st phase)';
    sadeSatiDesc = 'Saturn transits the 12th house from your natal Moon: an invitation for introspection, clearing old obligations, and prioritizing restorative sleep.';
  } else if (diffFromMoon === 0) {
    sadeSatiActive = true;
    sadeSatiPhase = 'Peak (2nd phase)';
    sadeSatiDesc = 'Saturn conjuncts your natal Moon: peak period of discipline, emotional boundary-setting, and establishing sustainable daily pacing.';
  } else if (diffFromMoon === 1) {
    sadeSatiActive = true;
    sadeSatiPhase = 'Setting (3rd phase)';
    sadeSatiDesc = 'Saturn transits the 2nd house from your natal Moon: consolidating newfound maturity into practical family and financial stability.';
  }
  // Ashtama Shani: Saturn in the 8th from the Moon. Kantaka Shani: Saturn in a kendra (4th, 7th, 10th)
  // from the Moon — the 1st is already counted in Sade Sati.
  const ashtamaShani = saturnHouseFromMoon === 8;
  const kantakaShani = [4, 7, 10].includes(saturnHouseFromMoon);
  if (ashtamaShani) sadeSatiDesc += ' Saturn is in the 8th from your Moon (Ashtama Shani): a heavier stretch that asks for caution with health and commitments.';
  else if (kantakaShani) sadeSatiDesc += ` Saturn is in the ${saturnHouseFromMoon}th from your Moon (Kantaka Shani): obstacles in ${saturnHouseFromMoon === 4 ? 'home life' : saturnHouseFromMoon === 7 ? 'partnerships' : 'work'} call for patience.`;

  let currentCycle: { start: Date; end: Date } | undefined;
  let nextCycle: { start: Date; end: Date } | undefined;
  if (at) {
    const t = at.getTime();
    const cycles = sadeSatiCycles(natalMoonSignIndex, new Date(t - 10 * YEAR), new Date(t + 40 * YEAR));
    currentCycle = cycles.find((c) => c.start.getTime() <= t && t < c.end.getTime());
    nextCycle = cycles.find((c) => c.start.getTime() > t);
    // A cycle reaching the scan edge is not a real start/end.
    if (currentCycle && currentCycle.start.getTime() <= t - 10 * YEAR + DAY) currentCycle = undefined;
  }

  return {
    manglik: analyzeManglik(ascendant, planets),
    sadeSati: {
      isActive: sadeSatiActive,
      phase: sadeSatiPhase,
      // The transiting Saturn's sign (not the natal one).
      saturnSign: ZODIAC_SIGNS[currentSaturnSignIndex].name,
      moonSign: moon.sign.name,
      description: sadeSatiDesc,
      saturnHouseFromMoon,
      ashtamaShani,
      kantakaShani,
      currentCycle,
      nextCycle,
    },
    kaalSarp: analyzeKaalSarp(ascendant, planets),
  };
}
