/**
 * Ashtakoota (Guna Milan) — the classical 36-point Moon-based match.
 *
 * Tables follow the convention used by most Indian matching software (AstroSage, Jagannatha Hora,
 * Kundli-style tables derived from Muhurta Chintamani / BPHS commentaries):
 *  - Varna: by Moon sign element (Water Brahmin > Fire Kshatriya > Earth Vaishya > Air Shudra); 1 if groom ≥ bride.
 *  - Vashya: five groups, Sagittarius and Capricorn split at 15°; symmetric 0 / 0.5 / 1 / 2 table.
 *  - Tara: count both ways, remainder of 9; 3rd, 5th, 7th are inauspicious; 1.5 per good direction.
 *  - Yoni: full 14 × 14 animal matrix (0–4); sworn enemies score 0.
 *  - Graha Maitri: natural (BPHS) friendship of the two Moon-sign lords.
 *  - Gana: directional (bride/groom) table — see GANA below.
 *  - Bhakoot: 2/12, 6/8, 5/9 sign relations score 0; cancelled when the sign lords are the same or mutual friends.
 *  - Nadi: same Nadi scores 0; cancelled for same sign + different nakshatra, or same nakshatra + different sign/pada.
 * Cancelled doshas get their points back (the common convention) and are flagged so the UI can explain.
 */
import { getNakshatraPlacement } from '../core/nakshatra.ts';
import { ZODIAC_SIGNS } from '../core/constants.ts';
import { NATURAL } from '../core/ephemeris.ts';
import type { AshtakootaResult, AshtakootaCategoryScore, AshtakootaDoshaStatus, PlanetName } from '../types.ts';

/* ── Yoni ── */
export const YONI_ORDER = [
  'Horse',
  'Elephant',
  'Sheep',
  'Serpent',
  'Dog',
  'Cat',
  'Rat',
  'Cow',
  'Buffalo',
  'Tiger',
  'Deer',
  'Monkey',
  'Mongoose',
  'Lion',
] as const;

/** Standard yoni matrix (symmetric). Sworn enemies (0): horse–buffalo, elephant–lion, sheep–monkey,
 * serpent–mongoose, dog–deer, cat–rat, cow–tiger. */
export const YONI_MATRIX: number[][] = [
  //Ho El Sh Se Do Ca Ra Co Bu Ti De Mo Mn Li
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1], // Horse
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0], // Elephant
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1], // Sheep
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2], // Serpent
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1], // Dog
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1], // Cat
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2], // Rat
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1], // Cow
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1], // Buffalo
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1], // Tiger
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1], // Deer
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2], // Monkey
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2], // Mongoose
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4], // Lion
];

export function yoniScore(a: string, b: string): number {
  const i = YONI_ORDER.indexOf(a as (typeof YONI_ORDER)[number]);
  const j = YONI_ORDER.indexOf(b as (typeof YONI_ORDER)[number]);
  if (i < 0 || j < 0) throw new Error(`Unknown yoni: ${a} / ${b}`);
  return YONI_MATRIX[i][j];
}

/* ── Vashya ── */
export type VashyaGroup = 'Chatushpada' | 'Manava' | 'Jalachara' | 'Vanachara' | 'Keeta';
const VASHYA_ORDER: VashyaGroup[] = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta'];
/** Symmetric Vashya table (rows/columns in VASHYA_ORDER). */
const VASHYA_TABLE: number[][] = [
  [2, 1, 1, 0.5, 1], // Chatushpada (quadruped)
  [1, 2, 0.5, 0, 1], // Manava (human)
  [1, 0.5, 2, 1, 1], // Jalachara (water)
  [0.5, 0, 1, 2, 0], // Vanachara (wild — Leo)
  [1, 1, 1, 0, 2], // Keeta (insect — Scorpio)
];

/** Vashya group of a sidereal Moon longitude. Sagittarius: 1st half human, 2nd quadruped; Capricorn: 1st half quadruped, 2nd water. */
export function vashyaGroup(longitude: number): VashyaGroup {
  const l = ((longitude % 360) + 360) % 360;
  const sign = Math.floor(l / 30);
  const firstHalf = l - sign * 30 < 15;
  switch (sign) {
    case 0: // Aries
    case 1: // Taurus
      return 'Chatushpada';
    case 2: // Gemini
    case 5: // Virgo
    case 6: // Libra
    case 10: // Aquarius
      return 'Manava';
    case 3: // Cancer
    case 11: // Pisces
      return 'Jalachara';
    case 4: // Leo
      return 'Vanachara';
    case 7: // Scorpio
      return 'Keeta';
    case 8: // Sagittarius
      return firstHalf ? 'Manava' : 'Chatushpada';
    default: // Capricorn
      return firstHalf ? 'Chatushpada' : 'Jalachara';
  }
}

export function vashyaScore(a: VashyaGroup, b: VashyaGroup): number {
  return VASHYA_TABLE[VASHYA_ORDER.indexOf(a)][VASHYA_ORDER.indexOf(b)];
}

/* ── Graha Maitri ── */
type Rel = 'F' | 'N' | 'E';
const natRel = (from: PlanetName, to: PlanetName): Rel =>
  NATURAL[from].friends.includes(to) ? 'F' : NATURAL[from].enemies.includes(to) ? 'E' : 'N';

export function grahaMaitriScore(lordA: PlanetName, lordB: PlanetName): number {
  if (lordA === lordB) return 5;
  const pair = [natRel(lordA, lordB), natRel(lordB, lordA)].sort().join('');
  // sorted keys: EE, EF, EN, FF, FN, NN
  const table: Record<string, number> = { FF: 5, FN: 4, NN: 3, EF: 1, EN: 0.5, EE: 0 };
  return table[pair];
}

const mutualFriends = (a: PlanetName, b: PlanetName) => natRel(a, b) === 'F' && natRel(b, a) === 'F';

/* ── Gana ── */
type Gana = 'Deva' | 'Manushya' | 'Rakshasa';
/**
 * GANA[bride][groom]. Directional table as used by AstroSage / most Indian software:
 * groom Deva + bride Manushya 6, bride Deva + groom Manushya 5, groom Deva + bride Rakshasa 1,
 * bride Deva + groom Rakshasa 0, any Manushya–Rakshasa 0, same gana 6.
 */
export const GANA: Record<Gana, Record<Gana, number>> = {
  Deva: { Deva: 6, Manushya: 5, Rakshasa: 0 },
  Manushya: { Deva: 6, Manushya: 6, Rakshasa: 0 },
  Rakshasa: { Deva: 1, Manushya: 0, Rakshasa: 6 },
};

export interface AshtakootaOptions {
  /** Manglik (Kuja) dosha status from each chart — enables the mutual-Manglik check. */
  brideManglik?: boolean;
  groomManglik?: boolean;
}

export function calculateAshtakoota(
  brideMoonLongitude: number,
  groomMoonLongitude: number,
  options: AshtakootaOptions = {}
): AshtakootaResult {
  const brideNak = getNakshatraPlacement(brideMoonLongitude);
  const groomNak = getNakshatraPlacement(groomMoonLongitude);

  const brideSignIndex = Math.floor((((brideMoonLongitude % 360) + 360) % 360) / 30);
  const groomSignIndex = Math.floor((((groomMoonLongitude % 360) + 360) % 360) / 30);

  const brideSign = ZODIAC_SIGNS[brideSignIndex];
  const groomSign = ZODIAC_SIGNS[groomSignIndex];
  const bLord = brideSign.lord as PlanetName;
  const gLord = groomSign.lord as PlanetName;

  // 1. Varna (1)
  const varnaRank: Record<string, number> = { Water: 4, Fire: 3, Earth: 2, Air: 1 };
  const varnaScore = varnaRank[groomSign.element] >= varnaRank[brideSign.element] ? 1 : 0;
  const varna: AshtakootaCategoryScore = {
    name: 'Varna (Spiritual Disposition)',
    maxScore: 1,
    obtainedScore: varnaScore,
    description: varnaScore === 1 ? 'Roles and outlook sit easily together.' : 'Different expectations about roles; worth talking through.',
  };

  // 2. Vashya (2)
  const bVashya = vashyaGroup(brideMoonLongitude);
  const gVashya = vashyaGroup(groomMoonLongitude);
  const vashyaPts = vashyaScore(bVashya, gVashya);
  const vashya: AshtakootaCategoryScore = {
    name: 'Vashya (Mutual Attraction & Resonance)',
    maxScore: 2,
    obtainedScore: vashyaPts,
    description: `${bVashya} / ${gVashya}. ${vashyaPts >= 1 ? 'Natural give and take.' : 'One may feel they adapt more than the other.'}`,
  };

  // 3. Tara (3)
  const count1 = ((groomNak.nakshatra.index - brideNak.nakshatra.index + 27) % 9) + 1;
  const count2 = ((brideNak.nakshatra.index - groomNak.nakshatra.index + 27) % 9) + 1;
  const badTara = [3, 5, 7];
  const taraScore = (badTara.includes(count1) ? 0 : 1.5) + (badTara.includes(count2) ? 0 : 1.5);
  const tara: AshtakootaCategoryScore = {
    name: 'Tara (Destiny & Auspicious Timing)',
    maxScore: 3,
    obtainedScore: taraScore,
    description: `Tara ${count1} (bride→groom) and ${count2} (groom→bride). ${taraScore === 3 ? 'Supportive both ways.' : taraScore === 0 ? 'Challenging both ways.' : 'Supportive one way.'}`,
  };

  // 4. Yoni (4)
  const bYoni = brideNak.nakshatra.yoni;
  const gYoni = groomNak.nakshatra.yoni;
  const yoniPts = yoniScore(bYoni, gYoni);
  const yoni: AshtakootaCategoryScore = {
    name: 'Yoni (Natural temperament & closeness)',
    maxScore: 4,
    obtainedScore: yoniPts,
    description: `${bYoni} / ${gYoni}. ${yoniPts >= 3 ? 'Easy physical rapport.' : yoniPts === 2 ? 'Neutral.' : yoniPts === 0 ? 'Traditionally opposed pair; needs patience and care.' : 'Some friction in physical rhythms.'}`,
  };

  // 5. Graha Maitri (5)
  const maitriPts = grahaMaitriScore(bLord, gLord);
  const grahaMaitri: AshtakootaCategoryScore = {
    name: 'Graha Maitri (Mental & Psychological Rapport)',
    maxScore: 5,
    obtainedScore: maitriPts,
    description: `Moon-sign lords ${bLord} / ${gLord}. ${maitriPts >= 4 ? 'Easy mental rapport.' : maitriPts >= 3 ? 'Neutral; different but workable outlooks.' : 'Different ways of thinking; patience helps.'}`,
  };

  // 6. Gana (6)
  const bGana = brideNak.nakshatra.gana as Gana;
  const gGana = groomNak.nakshatra.gana as Gana;
  const ganaPts = GANA[bGana][gGana];
  const gana: AshtakootaCategoryScore = {
    name: 'Gana (Temperamental Cadence)',
    maxScore: 6,
    obtainedScore: ganaPts,
    description: `${bGana} / ${gGana}. ${ganaPts >= 5 ? 'Compatible temperaments.' : 'Different intensity; conscious empathy helps.'}`,
  };

  // 7. Bhakoot (7)
  const diffSign = ((groomSignIndex - brideSignIndex + 12) % 12) + 1;
  const pairOf: Record<number, string> = { 2: '2/12', 12: '2/12', 6: '6/8', 8: '6/8', 5: '5/9', 9: '5/9' };
  const bhakootPair = pairOf[diffSign];
  const bhakootDosha = !!bhakootPair;
  let bhakootDoshaStatus: AshtakootaDoshaStatus = { present: false, cancelled: false };
  let bhakoot: AshtakootaCategoryScore;
  if (!bhakootDosha) {
    bhakoot = {
      name: 'Bhakoot (Emotional Resonance & Growth)',
      maxScore: 7,
      obtainedScore: 7,
      description: 'Moon signs sit well together: shared sense of welfare and direction.',
    };
  } else {
    const sameLord = bLord === gLord;
    const friends = !sameLord && mutualFriends(bLord, gLord);
    const cancelled = sameLord || friends;
    const reason = sameLord
      ? `Both Moon signs are ruled by ${bLord}, which cancels the ${bhakootPair} Bhakoot dosha.`
      : friends
        ? `The Moon-sign lords ${bLord} and ${gLord} are mutual friends, which cancels the ${bhakootPair} Bhakoot dosha.`
        : undefined;
    bhakootDoshaStatus = { present: true, cancelled, reason };
    bhakoot = {
      name: 'Bhakoot (Emotional Resonance & Growth)',
      maxScore: 7,
      obtainedScore: cancelled ? 7 : 0,
      rawScore: 0,
      ...(cancelled ? { cancelled: true, cancellationReason: reason } : {}),
      description: cancelled
        ? `${bhakootPair} Moon-sign relation, cancelled: ${reason}`
        : `${bhakootPair} Moon-sign relation (Bhakoot dosha): priorities can pull in different directions.`,
    };
  }

  // 8. Nadi (8)
  const sameNadi = brideNak.nakshatra.nadi === groomNak.nakshatra.nadi;
  let nadiDoshaStatus: AshtakootaDoshaStatus = { present: false, cancelled: false };
  let nadi: AshtakootaCategoryScore;
  if (!sameNadi) {
    nadi = {
      name: 'Nadi (Constitution & balance)',
      maxScore: 8,
      obtainedScore: 8,
      description: `${brideNak.nakshatra.nadi} / ${groomNak.nakshatra.nadi}: different constitutions that balance each other.`,
    };
  } else {
    const sameSign = brideSignIndex === groomSignIndex;
    const sameNak = brideNak.nakshatra.index === groomNak.nakshatra.index;
    const samePada = sameNak && brideNak.pada === groomNak.pada;
    let reason: string | undefined;
    if (sameSign && !sameNak) reason = 'Same Moon sign but different nakshatras, which cancels the Nadi dosha.';
    else if (sameNak && !sameSign) reason = 'Same nakshatra but different Moon signs, which cancels the Nadi dosha.';
    else if (sameNak && !samePada) reason = 'Same nakshatra but different padas (quarters), which cancels the Nadi dosha.';
    const cancelled = !!reason;
    nadiDoshaStatus = { present: true, cancelled, reason };
    nadi = {
      name: 'Nadi (Constitution & balance)',
      maxScore: 8,
      obtainedScore: cancelled ? 8 : 0,
      rawScore: 0,
      ...(cancelled ? { cancelled: true, cancellationReason: reason } : {}),
      description: cancelled
        ? `Both ${brideNak.nakshatra.nadi} Nadi, cancelled: ${reason}`
        : `Both ${brideNak.nakshatra.nadi} Nadi (Nadi dosha): similar constitutions; traditionally the most weighed factor.`,
    };
  }

  // Manglik (only when both statuses are known)
  let manglik: (AshtakootaDoshaStatus & { bride: boolean; groom: boolean }) | undefined;
  if (options.brideManglik !== undefined && options.groomManglik !== undefined) {
    const b = options.brideManglik;
    const g = options.groomManglik;
    const both = b && g;
    manglik = {
      bride: b,
      groom: g,
      present: b || g,
      cancelled: both,
      reason: both ? 'Both charts carry Manglik dosha, which cancels it by matching.' : undefined,
    };
  }

  const categories = { varna, vashya, tara, yoni, grahaMaitri, gana, bhakoot, nadi };
  const all = Object.values(categories);
  const totalScore = all.reduce((s, c) => s + c.obtainedScore, 0);
  const rawTotalScore = all.reduce((s, c) => s + (c.rawScore ?? c.obtainedScore), 0);

  let verdict: AshtakootaResult['verdict'] = 'Challenging';
  if (totalScore >= 28) verdict = 'Excellent';
  else if (totalScore >= 21) verdict = 'Good';
  else if (totalScore >= 18) verdict = 'Average';

  return {
    totalScore,
    maxScore: 36,
    percentage: Math.round((totalScore / 36) * 100),
    verdict,
    categories,
    rawTotalScore,
    doshas: { nadi: nadiDoshaStatus, bhakoot: bhakootDoshaStatus, ...(manglik ? { manglik } : {}) },
  };
}

/**
 * For couples where the bride/groom roles don't apply: scores both directions and averages them.
 * Only Varna, Gana and Tara labels are directional; the totals usually differ by a point or two.
 */
export function calculateAshtakootaBothWays(
  moonA: number,
  moonB: number,
  options: { manglikA?: boolean; manglikB?: boolean } = {}
): { aAsBride: AshtakootaResult; bAsBride: AshtakootaResult; averageTotal: number } {
  const aAsBride = calculateAshtakoota(moonA, moonB, { brideManglik: options.manglikA, groomManglik: options.manglikB });
  const bAsBride = calculateAshtakoota(moonB, moonA, { brideManglik: options.manglikB, groomManglik: options.manglikA });
  return { aAsBride, bAsBride, averageTotal: (aAsBride.totalScore + bAsBride.totalScore) / 2 };
}
