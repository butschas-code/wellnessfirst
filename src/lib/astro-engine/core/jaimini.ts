import type { PlanetName, PlanetPosition, ZodiacSignName } from '../types.ts';
import { ZODIAC_SIGNS, DIGNITIES_MAP } from './constants.ts';

export type CharaKarakaRole =
  | 'Atmakaraka'
  | 'Amatyakaraka'
  | 'Bhratrukaraka'
  | 'Matrukaraka'
  | 'Pitrikaraka'
  | 'Putrakaraka'
  | 'Gnatikaraka'
  | 'Darakaraka';

export type CharaKarakaCode = 'AK' | 'AmK' | 'BK' | 'MK' | 'PiK' | 'PK' | 'GK' | 'DK';

export interface CharaKarakaItem {
  role: CharaKarakaRole;
  shortCode: CharaKarakaCode;
  planet: PlanetName;
  /** Degree used for ranking (for Rahu: 30° − degree in sign, since it moves backwards). */
  degreeInSign: number;
  formattedDegree: string;
  sign: ZodiacSignName;
  description: string;
  /** Another planet within 1′ of arc of this one's karaka degree (the texts treat such karakas as contested). */
  tiedWith?: PlanetName;
}

export interface ArudhaPadaItem {
  houseNumber: number; // 1..12
  code: string; // 'AL' / 'A1', 'UL' / 'A12', etc.
  sign: ZodiacSignName;
  signIndex: number;
  /** The lord counted from (for Scorpio / Aquarius, the stronger of the two co-lords). */
  lord?: PlanetName;
}

export interface JaiminiAnalysisResult {
  scheme: 7 | 8;
  karakas: CharaKarakaItem[];
  arudhas: ArudhaPadaItem[];
  atmakaraka: CharaKarakaItem;
  darakaraka: CharaKarakaItem;
}

export interface JaiminiOptions {
  /** 8 chara karakas incl. Rahu and Pitrikaraka (BPHS 32; Jagannatha Hora default) or the 7-planet scheme. Default 8. */
  karakaScheme?: 7 | 8;
}

const KARAKA_META: Record<CharaKarakaRole, { shortCode: CharaKarakaCode; description: string }> = {
  Atmakaraka: { shortCode: 'AK', description: 'Soul indicator; core life lesson and highest inner evolution.' },
  Amatyakaraka: { shortCode: 'AmK', description: 'Executive driver, career, public agency, and intellect.' },
  Bhratrukaraka: { shortCode: 'BK', description: 'Mentors, guides, comrades, and spiritual advisors.' },
  Matrukaraka: { shortCode: 'MK', description: 'Mother, home, and a sense of peace and security.' },
  Pitrikaraka: { shortCode: 'PiK', description: 'Father, elders, lineage, and inherited direction.' },
  Putrakaraka: { shortCode: 'PK', description: 'Creative progeny, apprentices, and original thought.' },
  Gnatikaraka: { shortCode: 'GK', description: 'Tests, challenges, rivalry and how you handle them.' },
  Darakaraka: { shortCode: 'DK', description: 'Spouse, deepest union, and symbiotic partnership.' },
};
const ROLES_8: CharaKarakaRole[] = ['Atmakaraka', 'Amatyakaraka', 'Bhratrukaraka', 'Matrukaraka', 'Pitrikaraka', 'Putrakaraka', 'Gnatikaraka', 'Darakaraka'];
const ROLES_7: CharaKarakaRole[] = ['Atmakaraka', 'Amatyakaraka', 'Bhratrukaraka', 'Matrukaraka', 'Putrakaraka', 'Gnatikaraka', 'Darakaraka'];

/** Degree that ranks a planet for karakas and co-lord strength (nodes are counted backwards). */
const effectiveDegree = (pos: PlanetPosition) =>
  pos.name === 'Rahu' || pos.name === 'Ketu' ? 30 - pos.degreeInSign : pos.degreeInSign;

/**
 * The stronger lord of a dual-lord sign (Scorpio: Mars/Ketu, Aquarius: Saturn/Rahu), after the
 * Jaimini Sutras as taught by Sanjay Rath (Jaimini Maharishi's Upadesa Sutras 1.1 / 2.3):
 *  0. If one lord occupies the sign itself and the other does not, the other is taken
 *     (a lord in its own sign cannot be counted from for an arudha).
 *  1. The lord conjoined with more planets is stronger.
 *  2. Else the one exalted (or, failing that, in an own sign) is stronger.
 *  3. Else the one more advanced in its sign (nodes counted backwards: 30° − degree).
 *  Tie → the traditional lord (Mars / Saturn).
 */
export function strongerCoLord(signIndex: number, planets: Record<PlanetName, PlanetPosition>): PlanetName {
  const pair: [PlanetName, PlanetName] | null = signIndex === 7 ? ['Mars', 'Ketu'] : signIndex === 10 ? ['Saturn', 'Rahu'] : null;
  if (!pair) return ZODIAC_SIGNS[signIndex].lord;
  const [a, b] = pair;
  const pa = planets[a], pb = planets[b];
  if (!pa || !pb) return a;
  const inA = pa.sign.index === signIndex, inB = pb.sign.index === signIndex;
  if (inA !== inB) return inA ? b : a;
  const company = (p: PlanetName) => (Object.keys(planets) as PlanetName[]).filter((q) => q !== p && planets[q].sign.index === planets[p].sign.index).length;
  const ca = company(a), cb = company(b);
  if (ca !== cb) return ca > cb ? a : b;
  const dignity = (p: PlanetName) => {
    const s = planets[p].sign.name;
    const d = DIGNITIES_MAP[p];
    return s === d.exaltation.sign ? 2 : d.ownSigns.includes(s) || s === d.moolatrikona.sign ? 1 : 0;
  };
  const da = dignity(a), db = dignity(b);
  if (da !== db) return da > db ? a : b;
  const ea = effectiveDegree(pa), eb = effectiveDegree(pb);
  if (ea !== eb) return ea > eb ? a : b;
  return a;
}

export function calculateJaimini(
  ascendantSignIndex: number,
  planets: Record<PlanetName, PlanetPosition>,
  options: JaiminiOptions = {}
): JaiminiAnalysisResult {
  const scheme = options.karakaScheme ?? 8;
  // 1. Chara karakas by degree in sign (BPHS 32). The 8-karaka scheme adds Rahu (30° − degree).
  const candidatePlanets: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  if (scheme === 8 && planets.Rahu) candidatePlanets.push('Rahu');
  const roles = scheme === 8 && planets.Rahu ? ROLES_8 : ROLES_7;

  // Ties (equal degree): keep the natural order (Sun … Saturn, Rahu) and flag the pair.
  const sorted = candidatePlanets
    .map((name, order) => ({ pos: planets[name], deg: effectiveDegree(planets[name]), order }))
    .sort((x, y) => y.deg - x.deg || x.order - y.order);

  const TIE = 1 / 60; // 1 arc-minute
  const karakas: CharaKarakaItem[] = sorted.map(({ pos, deg }, idx) => {
    const role = roles[idx];
    const tie = sorted.find((o) => o.pos.name !== pos.name && Math.abs(o.deg - deg) < TIE);
    const d = Math.floor(deg), m = Math.floor((deg - d) * 60), sec = Math.round(((deg - d) * 60 - m) * 60);
    return {
      role,
      shortCode: KARAKA_META[role].shortCode,
      planet: pos.name,
      degreeInSign: deg,
      formattedDegree: pos.name === 'Rahu' ? `${d}° ${String(m).padStart(2, '0')}' ${String(sec).padStart(2, '0')}"` : pos.formattedDegree,
      sign: pos.sign.name,
      description: KARAKA_META[role].description,
      ...(tie ? { tiedWith: tie.pos.name } : {}),
    };
  });

  // 2. Arudha Padas (A1..A12)
  const arudhas: ArudhaPadaItem[] = [];
  for (let h = 0; h < 12; h++) {
    const houseSignIdx = (ascendantSignIndex + h) % 12;
    const houseLord = strongerCoLord(houseSignIdx, planets);
    const lordSignIdx = planets[houseLord].sign.index;
    const dist = (lordSignIdx - houseSignIdx + 12) % 12;
    let arudhaSignIdx = (lordSignIdx + dist) % 12;
    // Exception (BPHS 29): a pada in the house itself or in the 7th from it moves to the 10th from there.
    const diffFromHouse = (arudhaSignIdx - houseSignIdx + 12) % 12;
    if (diffFromHouse === 0 || diffFromHouse === 6) arudhaSignIdx = (arudhaSignIdx + 9) % 12;

    const houseNum = h + 1;
    let code = `A${houseNum}`;
    if (houseNum === 1) code = 'AL (Arudha Lagna)';
    else if (houseNum === 12) code = 'UL (Upapada)';
    arudhas.push({ houseNumber: houseNum, code, sign: ZODIAC_SIGNS[arudhaSignIdx].name, signIndex: arudhaSignIdx, lord: houseLord });
  }

  return {
    scheme: roles.length === 8 ? 8 : 7,
    karakas,
    arudhas,
    atmakaraka: karakas[0],
    darakaraka: karakas[karakas.length - 1],
  };
}
