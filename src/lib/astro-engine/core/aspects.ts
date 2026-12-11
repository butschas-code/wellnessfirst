import type { PlanetPosition, PlanetName } from '../types.ts';

export type AspectType = '7th Full' | 'Mars 4th/8th' | 'Jupiter 5th/9th' | 'Saturn 3rd/10th' | 'Rahu/Ketu 5th/9th';

export interface AspectItem {
  aspectingPlanet: PlanetName;
  /** The planet in the aspected house. One AspectItem is emitted per occupant; absent when the house is empty. */
  targetPlanet?: PlanetName;
  targetHouse: number; // 1..12
  aspectType: AspectType;
  strengthPercentage: number;
  /**
   * True for aspects that are a later convention rather than a BPHS graha drishti — the 5th/9th
   * aspects of Rahu and Ketu (used by many modern authors; Parashara gives the nodes no special aspect).
   */
  isConvention?: boolean;
}

export interface VedicAspectOptions {
  /** Give Rahu and Ketu 5th/9th aspects (a convention). Default true. */
  nodeAspects?: boolean;
}

/** Special (vishesha) aspects counted in houses from the planet; every graha also aspects the 7th. */
const SPECIAL: Partial<Record<PlanetName, { houses: number[]; type: AspectType; convention?: boolean }>> = {
  Mars: { houses: [4, 8], type: 'Mars 4th/8th' },
  Jupiter: { houses: [5, 9], type: 'Jupiter 5th/9th' },
  Saturn: { houses: [3, 10], type: 'Saturn 3rd/10th' },
  Rahu: { houses: [5, 9], type: 'Rahu/Ketu 5th/9th', convention: true },
  Ketu: { houses: [5, 9], type: 'Rahu/Ketu 5th/9th', convention: true },
};

/** Whole-sign Vedic aspects (graha drishti by house), one entry per aspected occupant. */
export function calculateVedicAspects(
  planets: Record<PlanetName, PlanetPosition>,
  options: VedicAspectOptions = {}
): AspectItem[] {
  const nodeAspects = options.nodeAspects ?? true;
  const planetKeys = Object.keys(planets) as PlanetName[];
  const aspects: AspectItem[] = [];

  const emit = (source: PlanetName, nth: number, aspectType: AspectType, convention?: boolean) => {
    const targetHouse = ((planets[source].house - 1 + nth - 1) % 12) + 1;
    const base: AspectItem = { aspectingPlanet: source, targetHouse, aspectType, strengthPercentage: 100, ...(convention ? { isConvention: true } : {}) };
    const occupants = planetKeys.filter((p) => p !== source && planets[p].house === targetHouse);
    if (!occupants.length) aspects.push(base);
    else for (const targetPlanet of occupants) aspects.push({ ...base, targetPlanet });
  };

  for (const source of planetKeys) {
    emit(source, 7, '7th Full');
    const sp = SPECIAL[source];
    if (!sp || (sp.convention && !nodeAspects)) continue;
    for (const h of sp.houses) emit(source, h, sp.type, sp.convention);
  }
  return aspects;
}
