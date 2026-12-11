import type { PlanetPosition, AscendantInfo, PlanetName, ZodiacSignName } from '../types.ts';
import { ZODIAC_SIGNS } from './constants.ts';
import { formatDegreesToDMS } from './ayanamsha.ts';

export interface BhavaCuspItem {
  houseNumber: number; // 1..12
  arambhaLongitude: number; // Start (sandhi before the madhya)
  madhyaLongitude: number; // Midpoint (bhava madhya / cusp)
  antyaLongitude: number; // End (sandhi after the madhya)
  sign: ZodiacSignName;
  formattedMadhya: string;
  occupyingPlanets: PlanetName[];
}

export interface PlanetBhavaShift {
  planet: PlanetName;
  rasiHouse: number;
  bhavaChalitHouse: number;
  hasShifted: boolean;
  explanation: string;
}

export type BhavaSystem = 'sripati' | 'equal';

export interface BhavaChalitResult {
  system: BhavaSystem;
  houses: BhavaCuspItem[];
  shifts: PlanetBhavaShift[];
}

export interface BhavaFrame {
  system: BhavaSystem;
  /** Bhava madhyas, index 0 = house 1. */
  madhyas: number[];
  /** sandhis[i] = start (arambha) of house i+1 = midpoint between madhya i and the previous madhya. */
  sandhis: number[];
}

const norm = (x: number) => ((x % 360) + 360) % 360;

/**
 * Bhava madhyas and sandhis.
 *
 * Sripati (Sripati Paddhati; the default "Bhava chalit" of Jagannatha Hora and Parashara's Light):
 * the Lagna, IC, Descendant and MC are the madhyas of houses 1, 4, 7 and 10; each quadrant
 * (Asc→IC, IC→Desc, Desc→MC, MC→Asc) is trisected for the two intermediate madhyas, and every
 * sandhi lies midway between consecutive madhyas.
 *
 * Equal: madhya of house h = Lagna + 30°·(h−1), sandhis ±15°.
 * Without an MC the Sripati frame falls back to equal houses.
 */
export function calculateBhavaFrame(ascendant: Pick<AscendantInfo, 'siderealLongitude' | 'midheavenSidereal'>, system: BhavaSystem = 'sripati'): BhavaFrame {
  const asc = norm(ascendant.siderealLongitude);
  const mc = ascendant.midheavenSidereal;
  const madhyas: number[] = new Array(12);
  if (system === 'equal' || mc === undefined || !Number.isFinite(mc)) {
    for (let h = 0; h < 12; h++) madhyas[h] = norm(asc + h * 30);
  } else {
    const angles = [asc, norm(mc + 180), norm(asc + 180), norm(mc)]; // houses 1, 4, 7, 10
    for (let q = 0; q < 4; q++) {
      const a = angles[q];
      const arc = norm(angles[(q + 1) % 4] - a);
      madhyas[q * 3] = a;
      madhyas[q * 3 + 1] = norm(a + arc / 3);
      madhyas[q * 3 + 2] = norm(a + (2 * arc) / 3);
    }
  }
  const sandhis = madhyas.map((m, i) => {
    const prev = madhyas[(i + 11) % 12];
    return norm(prev + norm(m - prev) / 2);
  });
  return { system: system === 'equal' || mc === undefined ? 'equal' : 'sripati', madhyas, sandhis };
}

/** Bhava (1..12) a longitude falls in, by the frame's sandhis. */
export function bhavaOf(longitude: number, frame: BhavaFrame): number {
  const L = norm(longitude);
  for (let i = 0; i < 12; i++) {
    const a = frame.sandhis[i];
    const span = norm(frame.sandhis[(i + 1) % 12] - a);
    if (norm(L - a) < span) return i + 1;
  }
  return 1;
}

/**
 * Bhava Chalit chart (Sripati by default) and the planets whose bhava differs from their rasi house.
 */
export function calculateBhavaChalit(
  ascendant: AscendantInfo,
  planets: Record<PlanetName, PlanetPosition>,
  options: { system?: BhavaSystem } = {}
): BhavaChalitResult {
  const frame = calculateBhavaFrame(ascendant, options.system ?? 'sripati');
  const houses: BhavaCuspItem[] = frame.madhyas.map((madhya, h) => {
    const signIdx = Math.floor(madhya / 30) % 12;
    return {
      houseNumber: h + 1,
      arambhaLongitude: frame.sandhis[h],
      madhyaLongitude: madhya,
      antyaLongitude: frame.sandhis[(h + 1) % 12],
      sign: ZODIAC_SIGNS[signIdx].name,
      formattedMadhya: formatDegreesToDMS(madhya % 30),
      occupyingPlanets: [],
    };
  });

  const shifts: PlanetBhavaShift[] = [];
  for (const [pName, pos] of Object.entries(planets) as Array<[PlanetName, PlanetPosition]>) {
    const bhavaNumber = bhavaOf(pos.siderealLongitude, frame);
    houses[bhavaNumber - 1].occupyingPlanets.push(pName);
    const rasiHouse = pos.house;
    const hasShifted = rasiHouse !== bhavaNumber;
    shifts.push({
      planet: pName,
      rasiHouse,
      bhavaChalitHouse: bhavaNumber,
      hasShifted,
      explanation: hasShifted
        ? `${pName} sits in Sign ${pos.sign.name} (House ${rasiHouse} in Rasi), but operates from Bhava ${bhavaNumber} in Bhava Chalit due to degree cusp proximity.`
        : `${pName} occupies House ${rasiHouse} identically in both Rasi and Bhava Chalit.`,
    });
  }

  return { system: frame.system, houses, shifts };
}
