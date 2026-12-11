import type {
  ComprehensiveKundliResult,
  PlanetName,
  ZodiacSignName,
} from '../types.ts';
import { ZODIAC_SIGNS } from '../core/constants.ts';
import { formatDegreesToDMS } from '../core/ayanamsha.ts';

export type SynastryAspect = 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition';

export interface CrossChartContact {
  planetA: PlanetName;
  houseInChartB: number;
  contactType:
    | 'Conjunction'
    | 'Sextile (Easy Opening)'
    | 'Trine (Supportive)'
    | 'Opposition (Dynamic Polarity)'
    | 'Square (Catalyst)';
  aspect: SynastryAspect;
  contactPartnerPlanet: PlanetName;
  /** Distance from the exact aspect, in degrees. */
  orb: number;
  /** Easy (flows), demanding (friction to work with) or intense (strong merge, can go either way). */
  nature: 'easy' | 'demanding' | 'intense';
  description: string;
}

export interface CompositePlanetItem {
  planet: PlanetName;
  midpointLongitude: number;
  sign: ZodiacSignName;
  formattedDegree: string;
}

export interface RelationalSynastryResult {
  relationshipType: 'Spousal / Romantic' | 'Parent & Child' | 'Co-Founders / Creative';
  crossContacts: CrossChartContact[];
  compositeChart: CompositePlanetItem[];
  dashaResonance: {
    partnerAMahadasha: PlanetName;
    partnerBMahadasha: PlanetName;
    mutualSynergy: 'Harmonious Flow' | 'Complementary Challenge' | 'Transformative Evolution';
    guidance: string;
  };
  overallPacingVerdict: string;
}

/**
 * Calculates multi-chart relational dynamics (Synastry, Cross-House Overlays,
 * Composite Midpoints, and Mutual Dasha Pacing) between two individuals (Spouse or Child).
 */
export function calculateRelationalSynastry(
  chartA: ComprehensiveKundliResult,
  chartB: ComprehensiveKundliResult,
  relationshipType: 'Spousal / Romantic' | 'Parent & Child' | 'Co-Founders / Creative' = 'Spousal / Romantic'
): RelationalSynastryResult {
  const planetsA = chartA.planets;
  const planetsB = chartB.planets;

  const planetKeys: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const crossContacts = findCrossContacts(chartA, chartB);

  // 2. Composite Midpoint Chart (The relationship entity itself)
  const compositeChart: CompositePlanetItem[] = [];
  for (const pName of planetKeys) {
    const longA = planetsA[pName].siderealLongitude;
    const longB = planetsB[pName].siderealLongitude;

    // Shortest arc midpoint
    let diff = longB - longA;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    const midLong = ((longA + diff / 2 + 360) % 360);

    const signIdx = Math.floor(midLong / 30);
    const sign = ZODIAC_SIGNS[signIdx].name;
    const degInSign = midLong - signIdx * 30;

    compositeChart.push({
      planet: pName,
      midpointLongitude: midLong,
      sign,
      formattedDegree: formatDegreesToDMS(degInSign),
    });
  }

  // 3. Mutual Dasha Resonance
  const dashaA = chartA.dasha.currentDasha.mahadasha.lord;
  const dashaB = chartB.dasha.currentDasha.mahadasha.lord;

  let mutualSynergy: RelationalSynastryResult['dashaResonance']['mutualSynergy'] =
    'Harmonious Flow';
  let guidance = '';

  if (dashaA === dashaB) {
    mutualSynergy = 'Harmonious Flow';
    guidance = `Both individuals are synchronized under ${dashaA} Mahadasha: shared collective tempo and aligned priorities.`;
  } else if (
    (dashaA === 'Jupiter' && dashaB === 'Saturn') ||
    (dashaA === 'Saturn' && dashaB === 'Jupiter')
  ) {
    mutualSynergy = 'Complementary Challenge';
    guidance =
      'One partner is in an expansive vision cycle (Jupiter) while the other is consolidating boundaries (Saturn). Balance expansion with structural grounding.';
  } else {
    mutualSynergy = 'Transformative Evolution';
    guidance = `Partner A moves through ${dashaA} rhythm while Partner B experiences ${dashaB}. Respect individual seasons without requiring identical energy levels.`;
  }

  return {
    relationshipType,
    crossContacts,
    compositeChart,
    dashaResonance: {
      partnerAMahadasha: dashaA,
      partnerBMahadasha: dashaB,
      mutualSynergy,
      guidance,
    },
    overallPacingVerdict: contactVerdict(crossContacts, relationshipType),
  };
}


/* ═══════════ Cross-chart contacts ═══════════ */

const CONTACT_BODIES: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const NODES = new Set<PlanetName>(['Rahu', 'Ketu']);
const HARD_BODIES = new Set<PlanetName>(['Saturn', 'Mars', 'Rahu', 'Ketu']);

const ASPECTS: Array<{ aspect: SynastryAspect; angle: number; orb: number; label: CrossChartContact['contactType'] }> = [
  { aspect: 'Conjunction', angle: 0, orb: 8, label: 'Conjunction' },
  { aspect: 'Sextile', angle: 60, orb: 4, label: 'Sextile (Easy Opening)' },
  { aspect: 'Square', angle: 90, orb: 6, label: 'Square (Catalyst)' },
  { aspect: 'Trine', angle: 120, orb: 7, label: 'Trine (Supportive)' },
  { aspect: 'Opposition', angle: 180, orb: 8, label: 'Opposition (Dynamic Polarity)' },
];

/** Shortest angular separation, 0–180°. */
export function angularSeparation(a: number, b: number): number {
  const d = (((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

/** Orb for a pair: wider for the Sun and Moon, tighter for the nodes (conjunction only). */
function orbFor(base: number, pA: PlanetName, pB: PlanetName): number {
  if (NODES.has(pA) || NODES.has(pB)) return 5;
  const lum = (p: PlanetName) => p === 'Sun' || p === 'Moon';
  return base + (lum(pA) || lum(pB) ? 2 : 0);
}

/**
 * Every major aspect between A's and B's planets (7 planets + the nodes). Nodes only count by
 * conjunction (their oppositions are the other node's conjunction), and node–node pairs are skipped.
 */
export function findCrossContacts(chartA: ComprehensiveKundliResult, chartB: ComprehensiveKundliResult): CrossChartContact[] {
  const ascBIdx = chartB.ascendant.sign.index;
  const out: CrossChartContact[] = [];
  for (const pA of CONTACT_BODIES) {
    for (const pB of CONTACT_BODIES) {
      const nodeInvolved = NODES.has(pA) || NODES.has(pB);
      if (NODES.has(pA) && NODES.has(pB)) continue;
      const posA = chartA.planets[pA];
      const posB = chartB.planets[pB];
      if (!posA || !posB) continue;
      const sep = angularSeparation(posA.siderealLongitude, posB.siderealLongitude);
      for (const asp of ASPECTS) {
        if (nodeInvolved && asp.aspect !== 'Conjunction') continue;
        const orb = Math.abs(sep - asp.angle);
        if (orb > orbFor(asp.orb, pA, pB)) continue;
        const nature: CrossChartContact['nature'] =
          asp.aspect === 'Trine' || asp.aspect === 'Sextile'
            ? 'easy'
            : asp.aspect === 'Square' || asp.aspect === 'Opposition'
              ? 'demanding'
              : HARD_BODIES.has(pA) || HARD_BODIES.has(pB)
                ? 'intense'
                : 'easy';
        out.push({
          planetA: pA,
          houseInChartB: ((posA.sign.index - ascBIdx + 12) % 12) + 1,
          contactType: asp.label,
          aspect: asp.aspect,
          contactPartnerPlanet: pB,
          orb: Math.round(orb * 10) / 10,
          nature,
          description: `A's ${pA} ${asp.aspect.toLowerCase()} B's ${pB} (${orb.toFixed(1)}° orb): ${pairMeaning(pA, pB, nature)}`,
        });
        break;
      }
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

const THEME: Record<PlanetName, string> = {
  Sun: 'identity and purpose',
  Moon: 'feelings and comfort',
  Mars: 'drive and desire',
  Mercury: 'how you talk and think',
  Jupiter: 'generosity and growth',
  Venus: 'affection and taste',
  Saturn: 'commitment and limits',
  Rahu: 'fascination and appetite for change',
  Ketu: 'a sense of familiarity and letting go',
};

const PAIR_MEANING: Record<string, Partial<Record<CrossChartContact['nature'], string>>> = {
  'Moon|Moon': { easy: 'similar emotional needs; you feel understood.', demanding: 'different emotional needs; say what you need rather than expecting it to be sensed.', intense: 'very similar emotional reflexes.' },
  'Moon|Sun': { easy: 'a classic sign of mutual support: one leads, the other feels at home with it.', demanding: 'what one wants and what the other needs can clash; take turns.' },
  'Mars|Venus': { easy: 'warm attraction that flows easily.', demanding: 'strong attraction with friction; desire and affection run at different speeds.', intense: 'strong physical attraction.' },
  'Moon|Venus': { easy: 'tenderness and ease in everyday affection.', demanding: 'affection is expressed differently; small gestures matter.' },
  'Jupiter|Moon': { easy: 'emotional safety, generosity and forgiveness.', demanding: 'generous intentions that can overpromise; keep expectations clear.' },
  'Moon|Saturn': { easy: 'steadiness and loyalty; feelings are taken seriously.', demanding: 'one can feel held back or judged; warmth needs to be spoken aloud.', intense: 'a serious, binding bond that can feel heavy at times.' },
  'Saturn|Sun': { easy: 'mutual respect and staying power.', demanding: 'one may feel restricted by the other; agree on responsibilities.', intense: 'a serious, long-term tone.' },
  'Saturn|Venus': { easy: 'loyal, enduring affection.', demanding: 'affection can feel rationed; be explicit about appreciation.', intense: 'commitment-minded affection that can feel cautious.' },
  'Mars|Mars': { easy: 'you pull in the same direction.', demanding: 'competing drives; decide who leads on what.', intense: 'matching energy that can turn into rivalry.' },
  'Mercury|Mercury': { easy: 'conversation comes easily.', demanding: 'you think differently; check you heard each other.', intense: 'very similar thinking.' },
};

function pairMeaning(pA: PlanetName, pB: PlanetName, nature: CrossChartContact['nature']): string {
  const key = [pA, pB].sort().join('|');
  const m = PAIR_MEANING[key]?.[nature];
  if (m) return m;
  const how = nature === 'easy' ? 'support each other' : nature === 'demanding' ? 'rub against each other' : 'merge strongly';
  return `${THEME[pA]} and ${THEME[pB]} ${how}.`;
}

const PERSONAL = new Set<PlanetName>(['Sun', 'Moon', 'Venus', 'Mars', 'Mercury']);

/** Summary built from the actual contacts (no fixed text). */
export function contactVerdict(contacts: CrossChartContact[], relationshipType: RelationalSynastryResult['relationshipType']): string {
  if (!contacts.length) {
    return 'There are no close major contacts between the two charts; the connection rests more on shared choices than on strong astrological pulls.';
  }
  const weight = (c: CrossChartContact) => (PERSONAL.has(c.planetA) ? 1 : 0.5) + (PERSONAL.has(c.contactPartnerPlanet) ? 1 : 0.5);
  let easy = 0;
  let hard = 0;
  let intense = 0;
  for (const c of contacts) {
    if (c.nature === 'easy') easy += weight(c);
    else if (c.nature === 'demanding') hard += weight(c);
    else intense += weight(c);
  }
  const n = (k: CrossChartContact['nature']) => contacts.filter((c) => c.nature === k).length;
  const tone =
    easy >= hard * 1.5 ? 'mostly supportive' : hard >= easy * 1.5 ? 'more demanding than easy' : 'a mix of ease and friction';
  const key = contacts
    .filter((c) => PERSONAL.has(c.planetA) || PERSONAL.has(c.contactPartnerPlanet))
    .slice(0, 3)
    .map((c) => `A's ${c.planetA} ${c.aspect.toLowerCase()} B's ${c.contactPartnerPlanet} — ${pairMeaning(c.planetA, c.contactPartnerPlanet, c.nature)}`);
  const who = relationshipType === 'Parent & Child' ? 'this parent–child bond' : relationshipType === 'Co-Founders / Creative' ? 'this working partnership' : 'this relationship';
  return [
    `${contacts.length} close contacts link the two charts: ${n('easy')} easy, ${n('demanding')} demanding, ${n('intense')} intense. Overall ${who} looks ${tone}${intense > easy && intense > hard ? ', with strong merging contacts' : ''}.`,
    key.length ? `Closest personal contacts: ${key.join(' ')}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
