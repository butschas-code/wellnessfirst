import type {
  PlanetName,
  ComprehensiveKundliResult,
} from '../types.ts';
import { calculatePlanetaryPositions } from '../core/ephemeris.ts';
import { calculateAshtakavarga, type AshtakavargaPlanet } from '../core/ashtakavarga.ts';

export interface TransitPlanetStatus {
  planet: PlanetName;
  transitingSign: string;
  transitingHouseFromMoon: number;
  transitingHouseFromLagna: number;
  /** Sarvashtakavarga points of the transited sign (natal). */
  savPointsInHouse: number;
  /** The transiting planet's own Bhinnashtakavarga bindus in the transited sign (absent for the nodes). */
  bavBindus?: number;
  /** Kakshya (3°45′ sub-division of the sign) the planet is in now, and whether its lord gave a bindu. */
  kakshya?: { index: number; lord: KakshyaLord; givesBindu: boolean };
  isFavorable: boolean;
  hasVedha: boolean;
  vedhaCausingPlanet?: PlanetName;
  summary: string;
}

export interface GocharaTransitResult {
  transitDate: Date;
  transits: TransitPlanetStatus[];
  generalTransitTone: 'Highly Supportive' | 'Constructive Pacing' | 'Challenging / Preservative';
  saturnSadeSatiActive: boolean;
  jupiterSupportActive: boolean;
}

// Classical Gochara Benefic Houses from Moon
const BENEFIC_HOUSES_FROM_MOON: Record<PlanetName, number[]> = {
  Sun: [3, 6, 10, 11],
  Moon: [1, 3, 6, 7, 10, 11],
  Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11],
  Rahu: [3, 6, 11],
  Ketu: [3, 6, 11],
};

// Vedha (obstruction) pairs, Phaladeepika ch.26 (and B.V. Raman, Hindu Predictive Astrology):
// [favourable house from the Moon, house whose occupant obstructs it].
export const VEDHA_PAIRS: Record<string, Array<[number, number]>> = {
  Sun: [[3, 9], [6, 12], [10, 4], [11, 5]],
  Moon: [[1, 5], [3, 9], [6, 12], [7, 2], [10, 4], [11, 8]],
  Mars: [[3, 12], [6, 9], [11, 5]],
  Mercury: [[2, 5], [4, 3], [6, 9], [8, 1], [10, 8], [11, 12]],
  Jupiter: [[2, 12], [5, 4], [7, 3], [9, 10], [11, 8]],
  Venus: [[1, 8], [2, 7], [3, 1], [4, 10], [5, 9], [8, 5], [9, 11], [11, 6], [12, 3]],
  Saturn: [[3, 12], [6, 9], [11, 5]],
  // The nodes are judged like Saturn for their own transit.
  Rahu: [[3, 12], [6, 9], [11, 5]],
  Ketu: [[3, 12], [6, 9], [11, 5]],
};

/** Phaladeepika 26: no vedha between Sun and Saturn, nor between Moon and Mercury (father and son). */
const VEDHA_EXEMPT: Array<[PlanetName, PlanetName]> = [['Sun', 'Saturn'], ['Moon', 'Mercury']];
export const exemptPair = (a: PlanetName, b: PlanetName) => VEDHA_EXEMPT.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/* ───────── Kakshya ───────── */

export type KakshyaLord = AshtakavargaPlanet | 'Lagna';
/** The eight kakshyas of a sign (3°45′ each), in order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna. */
export const KAKSHYA_LORDS: KakshyaLord[] = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon', 'Lagna'];

/**
 * Does contributor `source` give a bindu in planet `planet`'s Bhinnashtakavarga to the house `house`
 * counted from itself? Read from the single rule table in core/ashtakavarga.ts by linearity: with every
 * other contributor fixed, moving `source` round the zodiac changes the bindu of one target sign by
 * exactly that contributor's 0/1 rule, and the minimum over the twelve positions is the baseline.
 */
const ruleCache = new Map<string, boolean[]>();
function contributorRule(planet: AshtakavargaPlanet, source: KakshyaLord): boolean[] {
  const key = `${planet}:${source}`;
  const hit = ruleCache.get(key);
  if (hit) return hit;
  const zero = { Sun: 0, Moon: 0, Mars: 0, Mercury: 0, Jupiter: 0, Venus: 0, Saturn: 0, Rahu: 0, Ketu: 0 } as Record<PlanetName, number>;
  const signName = 'Aries';
  const vals: number[] = [];
  for (let k = 0; k < 12; k++) {
    const pos = { ...zero };
    let asc = 0;
    if (source === 'Lagna') asc = k;
    else pos[source] = k;
    vals.push(calculateAshtakavarga(asc, pos).bav[planet].signPoints[signName]);
  }
  const base = Math.min(...vals);
  // Source at sign k → target Aries is house ((0 − k) mod 12) + 1 from it.
  const rule = new Array<boolean>(12).fill(false);
  for (let k = 0; k < 12; k++) rule[(12 - k) % 12] = vals[k] - base === 1;
  ruleCache.set(key, rule);
  return rule;
}

/** Kakshya of a transiting planet and whether the kakshya lord contributed a bindu there in the natal BAV. */
export function kakshyaOf(
  planet: AshtakavargaPlanet,
  transitLongitude: number,
  natalSignOf: (who: KakshyaLord) => number
): { index: number; lord: KakshyaLord; givesBindu: boolean } {
  const L = ((transitLongitude % 360) + 360) % 360;
  const sign = Math.floor(L / 30);
  const index = Math.min(7, Math.floor((L - sign * 30) / 3.75));
  const lord = KAKSHYA_LORDS[index];
  const houseFromLord = (sign - natalSignOf(lord) + 12) % 12; // 0 = same sign (1st house)
  return { index: index + 1, lord, givesBindu: contributorRule(planet, lord)[houseFromLord] };
}

/**
 * Calculates real-time planetary transits (Gochara) overlaid onto the birth chart,
 * judged by the transiting planet's own Bhinnashtakavarga bindus and Kakshya, with classical Vedha.
 */
export function calculateGocharaTransits(
  natalChart: ComprehensiveKundliResult,
  transitDate: Date = new Date()
): GocharaTransitResult {
  const natalAscIndex = natalChart.ascendant.sign.index;
  const natalMoonIndex = natalChart.planets.Moon.sign.index;

  // Calculate current sky placements
  const currentPlanets = calculatePlanetaryPositions(transitDate, natalAscIndex);

  const transits: TransitPlanetStatus[] = [];
  const planetKeys = Object.keys(currentPlanets) as PlanetName[];

  let favorableCount = 0;

  for (const pName of planetKeys) {
    const curPos = currentPlanets[pName];
    const houseFromMoon = ((curPos.sign.index - natalMoonIndex + 12) % 12) + 1;
    const houseFromLagna = ((curPos.sign.index - natalAscIndex + 12) % 12) + 1;

    // SAV points of the sign (no fallback: 0 is a real value).
    const savPoints: number = natalChart.ashtakavarga?.housePoints?.[houseFromLagna - 1] ?? 0;
    // The transiting planet's own BAV bindus in the transited sign decide the result (≥ 4 of 8 good).
    const isBavPlanet = pName !== 'Rahu' && pName !== 'Ketu';
    const bavBindus: number | undefined = isBavPlanet
      ? natalChart.ashtakavarga?.bav?.[pName]?.signPoints?.[curPos.sign.name]
      : undefined;
    const kakshya = isBavPlanet
      ? kakshyaOf(pName as AshtakavargaPlanet, curPos.siderealLongitude, (who) =>
          who === 'Lagna' ? natalAscIndex : natalChart.planets[who].sign.index)
      : undefined;

    const naturallyBeneficHouse = (BENEFIC_HOUSES_FROM_MOON[pName] || []).includes(houseFromMoon);

    // Check for classical Vedha obstruction
    let hasVedha = false;
    let vedhaCausingPlanet: PlanetName | undefined = undefined;

    if (naturallyBeneficHouse) {
      const pairs = VEDHA_PAIRS[pName] || [];
      const matchPair = pairs.find(([ben]) => ben === houseFromMoon);
      if (matchPair) {
        const obstructingHouse = matchPair[1];
        // Any planet in the obstructing house causes vedha, except the exempt pairs; nodes cause none.
        for (const otherName of planetKeys) {
          if (otherName === pName) continue;
          if (otherName === 'Rahu' || otherName === 'Ketu') continue;
          if (exemptPair(pName, otherName)) continue;

          const otherHouseFromMoon =
            ((currentPlanets[otherName].sign.index - natalMoonIndex + 12) % 12) + 1;
          if (otherHouseFromMoon === obstructingHouse) {
            hasVedha = true;
            vedhaCausingPlanet = otherName;
            break;
          }
        }
      }
    }

    // Ashtakavarga test: own BAV ≥ 4 bindus (for the nodes, which have no BAV, the sign's SAV ≥ 28).
    const ashtakaGood = bavBindus !== undefined ? bavBindus >= 4 : savPoints >= 28;
    const isFavorable = naturallyBeneficHouse && !hasVedha && ashtakaGood;
    if (isFavorable) favorableCount += 1;

    let summary = '';
    if (isFavorable) {
      summary = `${pName} transits House ${houseFromMoon} from Moon in a well-supported sign (${bavBindus !== undefined ? `${bavBindus} of 8 own bindus` : `${savPoints} SAV points`}). Highly constructive.`;
    } else if (hasVedha) {
      summary = `${pName} transits House ${houseFromMoon} from Moon, but benefic flow is obstructed (Vedha) by ${vedhaCausingPlanet}.`;
    } else {
      summary = `${pName} transits House ${houseFromMoon} from Moon with ${bavBindus !== undefined ? `${bavBindus} of 8 own bindus` : `${savPoints} SAV points`}. Demands steady pacing and conscious conservation.`;
    }

    transits.push({
      planet: pName,
      transitingSign: curPos.sign.name,
      transitingHouseFromMoon: houseFromMoon,
      transitingHouseFromLagna: houseFromLagna,
      savPointsInHouse: savPoints,
      bavBindus,
      kakshya,
      isFavorable,
      hasVedha,
      vedhaCausingPlanet,
      summary,
    });
  }

  // General transit tone
  let generalTransitTone: 'Highly Supportive' | 'Constructive Pacing' | 'Challenging / Preservative' =
    'Constructive Pacing';
  if (favorableCount >= 5) generalTransitTone = 'Highly Supportive';
  else if (favorableCount <= 2) generalTransitTone = 'Challenging / Preservative';

  const saturnStatus = transits.find((t) => t.planet === 'Saturn');
  const saturnHouseFromMoon = saturnStatus?.transitingHouseFromMoon || 0;
  const saturnSadeSatiActive = [12, 1, 2].includes(saturnHouseFromMoon);

  const jupiterStatus = transits.find((t) => t.planet === 'Jupiter');
  const jupiterSupportActive = (jupiterStatus?.isFavorable || false);

  return {
    transitDate,
    transits,
    generalTransitTone,
    saturnSadeSatiActive,
    jupiterSupportActive,
  };
}
