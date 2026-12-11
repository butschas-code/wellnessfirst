import type { PlanetName, ZodiacSignName } from '../types.ts';
import { ZODIAC_SIGNS } from './constants.ts';

export type AshtakavargaPlanet =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn';

export interface BhinnashtakavargaResult {
  planet: AshtakavargaPlanet;
  totalPoints: number;
  signPoints: Record<ZodiacSignName, number>;
  housePoints: number[]; // Index 0..11 for houses 1..12
  /** Sign-indexed (0 = Aries) bindus after Trikona shodhana. */
  trikonaReduced: number[];
  /** Sign-indexed bindus after Trikona then Ekadhipatya shodhana. */
  ekadhipatyaReduced: number[];
  /** Shodhya pinda (BPHS ch. 70) from the reduced bindus. */
  shodhyaPinda: { rashiPinda: number; grahaPinda: number; total: number };
}

/** Contributors in kakshya order (each sign divided into 8 kakshyas of 3°45′). */
export const KAKSHYA_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon', 'Lagna'] as const;
export type KakshyaLord = (typeof KAKSHYA_ORDER)[number];

/** Prastarakavarga: for one planet's BAV, which contributor gives a bindu in which sign (1/0). */
export interface PrastarakavargaTable {
  planet: AshtakavargaPlanet | 'Lagna';
  /** rows[contributor][signIndex] = 1 if that contributor gives a bindu. Contributors in KAKSHYA_ORDER. */
  rows: Record<KakshyaLord, number[]>;
}

export interface LagnaAshtakavargaResult {
  totalPoints: number; // 49
  signPoints: Record<ZodiacSignName, number>;
  housePoints: number[];
}

export interface SarvashtakavargaResult {
  totalPoints: number; // Exactly 337 points
  signPoints: Record<ZodiacSignName, number>;
  housePoints: number[]; // Index 0..11 for houses 1..12
  bav: Record<AshtakavargaPlanet, BhinnashtakavargaResult>;
  /** Lagna Bhinnashtakavarga (BPHS 66, 49 bindus); not part of the 337-point SAV. */
  lagnaBav: LagnaAshtakavargaResult;
  /** Prastarakavarga (contributor × sign) for the seven planets and the Lagna. */
  prastara: Record<AshtakavargaPlanet | 'Lagna', PrastarakavargaTable>;
  /** Kakshya order of the contributors (Saturn … Moon, Lagna). */
  kakshyaOrder: readonly KakshyaLord[];
}

/** Kakshya (1..8) and its lord for a sidereal longitude. */
export function kakshyaOf(longitude: number): { index: number; lord: KakshyaLord } {
  const deg = ((longitude % 30) + 30) % 30;
  const index = Math.min(7, Math.floor(deg / 3.75));
  return { index: index + 1, lord: KAKSHYA_ORDER[index] };
}

/** Lagna's own Ashtakavarga (BPHS 66). */
const LAGNA_RULES: Record<SourceName, number[]> = {
  Sun: [3, 4, 6, 10, 11, 12],
  Moon: [3, 6, 10, 11, 12],
  Mars: [1, 3, 6, 10, 11],
  Mercury: [1, 2, 4, 6, 8, 10, 11],
  Jupiter: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9],
  Saturn: [1, 3, 4, 6, 10, 11],
  Lagna: [3, 6, 10, 11],
};

/** Rashi gunakara (sign multipliers) and graha gunakara for Shodhya pinda (BPHS 70). */
const RASHI_GUNA = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];
const GRAHA_GUNA: Record<AshtakavargaPlanet, number> = { Sun: 5, Moon: 5, Mars: 8, Mercury: 5, Jupiter: 10, Venus: 7, Saturn: 5 };

/**
 * Trikona shodhana (BPHS 67): in each fire/earth/air/water triad — if any sign has 0, no change;
 * if all three are equal, all become 0; otherwise the smallest is deducted from all three.
 */
export function trikonaShodhana(points: number[]): number[] {
  const out = [...points];
  for (let t = 0; t < 4; t++) {
    const idx = [t, t + 4, t + 8];
    const v = idx.map((i) => out[i]);
    if (v.some((x) => x === 0)) continue;
    const min = Math.min(...v);
    if (v[0] === v[1] && v[1] === v[2]) idx.forEach((i) => (out[i] = 0));
    else idx.forEach((i) => (out[i] -= min));
  }
  return out;
}

/** Sign pairs with one lord (Cancer and Leo are exempt). */
const EKADHIPATYA_PAIRS: Array<[number, number]> = [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]];

/**
 * Ekadhipatya shodhana (BPHS 67, as set out by Raman), applied after Trikona shodhana, to each pair
 * of signs owned by one planet; "occupied" = holds one of the seven planets:
 *  - either sign has 0, or both are occupied → no change;
 *  - both unoccupied: equal → both 0; unequal → both take the smaller value;
 *  - one occupied: if the occupied has fewer bindus, the unoccupied loses that many; if it has as
 *    many or more, the unoccupied becomes 0.
 */
export function ekadhipatyaShodhana(points: number[], occupied: boolean[]): number[] {
  const out = [...points];
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    const pa = out[a], pb = out[b];
    if (pa === 0 || pb === 0) continue;
    const oa = occupied[a], ob = occupied[b];
    if (oa && ob) continue;
    if (!oa && !ob) {
      if (pa === pb) { out[a] = 0; out[b] = 0; }
      else { const m = Math.min(pa, pb); out[a] = m; out[b] = m; }
      continue;
    }
    const [occ, un] = oa ? [a, b] : [b, a];
    if (out[occ] < out[un]) out[un] -= out[occ];
    else out[un] = 0;
  }
  return out;
}

// Classical Parashara Ashtakavarga Benefic Place Rules (Houses from source planet/lagna)
type SourceName = AshtakavargaPlanet | 'Lagna';

const ASHTAKAVARGA_RULES: Record<AshtakavargaPlanet, Record<SourceName, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

/**
 * Calculates complete Bhinnashtakavarga (BAV) and Sarvashtakavarga (SAV).
 */
export function calculateAshtakavarga(
  ascendantSignIndex: number,
  planetSignIndices: Record<PlanetName, number>
): SarvashtakavargaResult {
  const planets: AshtakavargaPlanet[] = [
    'Sun',
    'Moon',
    'Mars',
    'Mercury',
    'Jupiter',
    'Venus',
    'Saturn',
  ];

  const sourcePositions: Record<SourceName, number> = {
    Sun: planetSignIndices.Sun,
    Moon: planetSignIndices.Moon,
    Mars: planetSignIndices.Mars,
    Mercury: planetSignIndices.Mercury,
    Jupiter: planetSignIndices.Jupiter,
    Venus: planetSignIndices.Venus,
    Saturn: planetSignIndices.Saturn,
    Lagna: ascendantSignIndex,
  };

  const bavResults = {} as Record<AshtakavargaPlanet, BhinnashtakavargaResult>;
  const occupied = Array.from({ length: 12 }, (_, s) => planets.some((q) => sourcePositions[q] === s));
  const savSignPoints: number[] = new Array(12).fill(0);

  for (const planet of planets) {
    const rules = ASHTAKAVARGA_RULES[planet];
    const signPoints: number[] = new Array(12).fill(0);

    for (const [source, houses] of Object.entries(rules) as Array<[SourceName, number[]]>) {
      const sourceSign = sourcePositions[source];
      for (const house of houses) {
        // House 1 is the same sign, House 2 is sign + 1, etc.
        const targetSign = (sourceSign + house - 1) % 12;
        signPoints[targetSign] += 1;
      }
    }

    const signPointsMap = {} as Record<ZodiacSignName, number>;
    const housePoints: number[] = [];
    let totalPoints = 0;

    for (let s = 0; s < 12; s++) {
      const signName = ZODIAC_SIGNS[s].name;
      const pts = signPoints[s];
      signPointsMap[signName] = pts;
      totalPoints += pts;

      // Add to SAV
      savSignPoints[s] += pts;
    }

    for (let h = 0; h < 12; h++) {
      const signIdx = (ascendantSignIndex + h) % 12;
      housePoints.push(signPoints[signIdx]);
    }

    const trikonaReduced = trikonaShodhana(signPoints);
    const ekadhipatyaReduced = ekadhipatyaShodhana(trikonaReduced, occupied);
    const rashiPinda = ekadhipatyaReduced.reduce((sum, v, i) => sum + v * RASHI_GUNA[i], 0);
    const grahaPinda = planets.reduce((sum, q) => sum + ekadhipatyaReduced[sourcePositions[q]] * GRAHA_GUNA[q], 0);

    bavResults[planet] = {
      planet,
      totalPoints,
      signPoints: signPointsMap,
      housePoints,
      trikonaReduced,
      ekadhipatyaReduced,
      shodhyaPinda: { rashiPinda, grahaPinda, total: rashiPinda + grahaPinda },
    };
  }

  // Prastarakavarga tables (contributor × sign), incl. the Lagna's own BAV.
  const prastaraFor = (name: AshtakavargaPlanet | 'Lagna', rules: Record<SourceName, number[]>): PrastarakavargaTable => {
    const rows = {} as Record<KakshyaLord, number[]>;
    for (const c of KAKSHYA_ORDER) {
      const row = new Array(12).fill(0);
      for (const h of rules[c]) row[(sourcePositions[c] + h - 1) % 12] = 1;
      rows[c] = row;
    }
    return { planet: name, rows };
  };
  const prastara = {} as Record<AshtakavargaPlanet | 'Lagna', PrastarakavargaTable>;
  for (const planet of planets) prastara[planet] = prastaraFor(planet, ASHTAKAVARGA_RULES[planet]);
  prastara.Lagna = prastaraFor('Lagna', LAGNA_RULES);

  const lagnaSign = new Array(12).fill(0);
  for (const c of KAKSHYA_ORDER) prastara.Lagna.rows[c].forEach((v, i) => (lagnaSign[i] += v));
  const lagnaSignMap = {} as Record<ZodiacSignName, number>;
  lagnaSign.forEach((v, i) => (lagnaSignMap[ZODIAC_SIGNS[i].name] = v));
  const lagnaBav: LagnaAshtakavargaResult = {
    totalPoints: lagnaSign.reduce((a, b) => a + b, 0),
    signPoints: lagnaSignMap,
    housePoints: Array.from({ length: 12 }, (_, h) => lagnaSign[(ascendantSignIndex + h) % 12]),
  };

  const savSignMap = {} as Record<ZodiacSignName, number>;
  const savHousePoints: number[] = [];
  let savTotal = 0;

  for (let s = 0; s < 12; s++) {
    const signName = ZODIAC_SIGNS[s].name;
    const pts = savSignPoints[s];
    savSignMap[signName] = pts;
    savTotal += pts;
  }

  for (let h = 0; h < 12; h++) {
    const signIdx = (ascendantSignIndex + h) % 12;
    savHousePoints.push(savSignPoints[signIdx]);
  }

  return {
    totalPoints: savTotal,
    signPoints: savSignMap,
    housePoints: savHousePoints,
    bav: bavResults,
    lagnaBav,
    prastara,
    kakshyaOrder: KAKSHYA_ORDER,
  };
}

