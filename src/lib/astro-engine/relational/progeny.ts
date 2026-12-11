import type { ComprehensiveKundliResult, PlanetName } from '../types.ts';
import { ZODIAC_SIGNS, DIGNITIES_MAP } from '../core/constants.ts';
import { formatDegreesToDMS } from '../core/ayanamsha.ts';
import { getDivisionalSignIndex } from '../core/shodashvarga.ts';

export interface ProgenyAnalysisResult {
  maleBeejaSphuta?: {
    longitude: number;
    sign: string;
    degreeInSign: string;
    isOddSign: boolean;
    navamsaSign: string;
    isOddNavamsa: boolean;
    vitalityScore: 'Odd in Rasi and Navamsa' | 'Mixed' | 'Even in Rasi and Navamsa';
    interpretation: string;
  };
  femaleKshetraSphuta?: {
    longitude: number;
    sign: string;
    degreeInSign: string;
    isEvenSign: boolean;
    navamsaSign: string;
    isEvenNavamsa: boolean;
    receptivityScore: 'Even in Rasi and Navamsa' | 'Mixed' | 'Odd in Rasi and Navamsa';
    interpretation: string;
  };
  fifthHouseD1Status: {
    sign: string;
    lord: string;
    occupyingPlanets: string[];
    jupiterAspect: boolean;
  };
  d7SaptamsaOverview: {
    fifthHouseD7Sign: string;
    fifthLordD7: string;
    fifthLordD7House: number;
    jupiterD7Sign: string;
    jupiterD7House: number;
    jupiterD7Dignity: 'Exalted' | 'Own sign' | 'Debilitated' | 'Ordinary';
    maleficsInD7Fifth: string[];
    beneficsInD7Fifth: string[];
    progenySummary: string;
  };
  /** Whose chart each sphuta was computed from: 'self' = the chart passed first, 'partner' = partnerChart. */
  sphutaSource: { beeja?: 'self' | 'partner'; kshetra?: 'self' | 'partner' };
  conceptionTimingGuidance: string;
}

/**
 * Calculates Beeja Sphuta (Sun + Venus + Jupiter — always from the man's chart) and Kshetra Sphuta
 * (Moon + Mars + Jupiter — always from the woman's chart), with the 5th house and D7 (Saptamsa).
 *
 * - gender 'Male': Beeja from `chart`; Kshetra from `partnerChart` when given.
 * - gender 'Female': Kshetra from `chart`; Beeja from `partnerChart` when given.
 * - gender 'Joint' (gender unknown): both are computed from `chart` so the caller can show
 *   "if you are the man / the woman" — they are NOT a couple's pair.
 * The 5th house and D7 always describe `chart`.
 */
export function calculateProgenyAnalysis(
  chart: ComprehensiveKundliResult,
  gender: 'Male' | 'Female' | 'Joint' = 'Joint',
  partnerChart?: ComprehensiveKundliResult
): ProgenyAnalysisResult {
  const planets = chart.planets;
  const beejaChart = gender === 'Female' ? partnerChart : chart;
  const kshetraChart = gender === 'Male' ? partnerChart : chart;
  const sphutaSource: ProgenyAnalysisResult['sphutaSource'] = {
    ...(beejaChart ? { beeja: beejaChart === chart ? 'self' : 'partner' } : {}),
    ...(kshetraChart ? { kshetra: kshetraChart === chart ? 'self' : 'partner' } : {}),
  } as ProgenyAnalysisResult['sphutaSource'];

  // 1. Male Beeja Sphuta = Sun + Venus + Jupiter (man's chart)
  let maleBeejaSphuta: ProgenyAnalysisResult['maleBeejaSphuta'] = undefined;
  if (beejaChart) {
    const bp = beejaChart.planets;
    const beejaLong = (bp.Sun.siderealLongitude + bp.Venus.siderealLongitude + bp.Jupiter.siderealLongitude) % 360;
    const signIdx = Math.floor(beejaLong / 30);
    const sign = ZODIAC_SIGNS[signIdx].name;
    const degInSign = beejaLong - signIdx * 30;
    const isOddSign = signIdx % 2 === 0; // Aries(0), Gemini(2) are odd signs

    const navamsaSignIdx = getDivisionalSignIndex('D9', beejaLong);
    const navSign = ZODIAC_SIGNS[navamsaSignIdx].name;
    const isOddNavamsa = navamsaSignIdx % 2 === 0;

    let vitalityScore: 'Odd in Rasi and Navamsa' | 'Mixed' | 'Even in Rasi and Navamsa' =
      'Mixed';
    if (isOddSign && isOddNavamsa) vitalityScore = 'Odd in Rasi and Navamsa';
    else if (!isOddSign && !isOddNavamsa) vitalityScore = 'Even in Rasi and Navamsa';

    maleBeejaSphuta = {
      longitude: beejaLong,
      sign,
      degreeInSign: formatDegreesToDMS(degInSign),
      isOddSign,
      navamsaSign: navSign,
      isOddNavamsa,
      vitalityScore,
      interpretation:
        vitalityScore === 'Odd in Rasi and Navamsa'
          ? 'Beeja sphuta falls in odd signs in both Rasi and Navamsa — the classically favourable placement (Phaladeepika 12). A traditional indicator only, not a health assessment.'
          : 'Beeja sphuta is not in odd signs in both Rasi and Navamsa, so the classical favourable condition is not met. A traditional indicator only, not a health assessment.',
    };
  }

  // 2. Female Kshetra Sphuta = Moon + Mars + Jupiter (woman's chart)
  let femaleKshetraSphuta: ProgenyAnalysisResult['femaleKshetraSphuta'] = undefined;
  if (kshetraChart) {
    const kp = kshetraChart.planets;
    const kshetraLong = (kp.Moon.siderealLongitude + kp.Mars.siderealLongitude + kp.Jupiter.siderealLongitude) % 360;
    const signIdx = Math.floor(kshetraLong / 30);
    const sign = ZODIAC_SIGNS[signIdx].name;
    const degInSign = kshetraLong - signIdx * 30;
    const isEvenSign = signIdx % 2 !== 0; // Taurus(1), Cancer(3) are even signs

    const navamsaSignIdx = getDivisionalSignIndex('D9', kshetraLong);
    const navSign = ZODIAC_SIGNS[navamsaSignIdx].name;
    const isEvenNavamsa = navamsaSignIdx % 2 !== 0;

    let receptivityScore: 'Even in Rasi and Navamsa' | 'Mixed' | 'Odd in Rasi and Navamsa' =
      'Mixed';
    if (isEvenSign && isEvenNavamsa) receptivityScore = 'Even in Rasi and Navamsa';
    else if (!isEvenSign && !isEvenNavamsa) receptivityScore = 'Odd in Rasi and Navamsa';

    femaleKshetraSphuta = {
      longitude: kshetraLong,
      sign,
      degreeInSign: formatDegreesToDMS(degInSign),
      isEvenSign,
      navamsaSign: navSign,
      isEvenNavamsa,
      receptivityScore,
      interpretation:
        receptivityScore === 'Even in Rasi and Navamsa'
          ? 'Kshetra sphuta falls in even signs in both Rasi and Navamsa — the classically favourable placement (Phaladeepika 12). A traditional indicator only, not a health assessment.'
          : 'Kshetra sphuta is not in even signs in both Rasi and Navamsa, so the classical favourable condition is not met. A traditional indicator only, not a health assessment.',
    };
  }

  // 3. 5th House Analysis in Natal Chart
  const fifthHouse = chart.houses[4]; // index 4 is house 5
  const jupiterHouse = planets.Jupiter.house;
  // Count from Jupiter to the 5th: 1 = occupies it; Jupiter aspects the 5th, 7th and 9th from itself.
  const jupiterAspectsFifth = [1, 5, 7, 9].includes(((5 - jupiterHouse + 12) % 12) + 1);

  // 4. D7 Saptamsa
  const d7 = describeD7(chart);

  return {
    maleBeejaSphuta,
    femaleKshetraSphuta,
    fifthHouseD1Status: {
      sign: fifthHouse.sign.name,
      lord: fifthHouse.sign.lord,
      occupyingPlanets: fifthHouse.planets,
      jupiterAspect: jupiterAspectsFifth,
    },
    d7SaptamsaOverview: d7,
    sphutaSource,
    conceptionTimingGuidance:
      'Traditionally, family planning favours periods when Jupiter transits the 1st, 5th or 9th from the natal Moon, and the waxing half of the lunar month.',
  };
}

const D7_MALEFICS: PlanetName[] = ['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun'];
const D7_BENEFICS: PlanetName[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];

function describeD7(chart: ComprehensiveKundliResult): ProgenyAnalysisResult['d7SaptamsaOverview'] {
  const d7 = chart.shodashvarga.D7;
  const asc = d7.placements.find((p) => p.planet === 'Ascendant') ?? d7.placements[0];
  const ascIdx = asc.sign.index;
  const houseOf = (signIdx: number) => ((signIdx - ascIdx + 12) % 12) + 1;
  const fifthIdx = (ascIdx + 4) % 12;
  const fifthSign = ZODIAC_SIGNS[fifthIdx];
  const placementOf = (p: PlanetName) => d7.placements.find((x) => x.planet === p);
  const lord = fifthSign.lord as PlanetName;
  const lordPl = placementOf(lord);
  const lordHouse = lordPl ? houseOf(lordPl.sign.index) : 0;
  const jup = placementOf('Jupiter');
  const jupSign = jup ? jup.sign.name : '';
  const jupHouse = jup ? houseOf(jup.sign.index) : 0;
  const dig = DIGNITIES_MAP.Jupiter;
  const jupDignity: ProgenyAnalysisResult['d7SaptamsaOverview']['jupiterD7Dignity'] = !jup
    ? 'Ordinary'
    : jupSign === dig.exaltation.sign
      ? 'Exalted'
      : jupSign === dig.debilitation.sign
        ? 'Debilitated'
        : dig.ownSigns.includes(jup.sign.name)
          ? 'Own sign'
          : 'Ordinary';
  const inFifth = d7.placements.filter((x) => x.planet !== 'Ascendant' && x.sign.index === fifthIdx).map((x) => x.planet as PlanetName);
  const malefics = inFifth.filter((p) => D7_MALEFICS.includes(p));
  const benefics = inFifth.filter((p) => D7_BENEFICS.includes(p));

  const lordWell = [1, 4, 5, 7, 9, 10, 11].includes(lordHouse);
  const lordHard = [6, 8, 12].includes(lordHouse);
  const parts: string[] = [];
  parts.push(
    `In the D7 (Saptamsa) the 5th house is ${fifthSign.name}; its lord ${lord} sits in the ${ord(lordHouse)} house${lordWell ? ', a supportive placement' : lordHard ? ', a placement that traditionally asks for more patience' : ''}.`
  );
  parts.push(
    `Jupiter, the natural indicator of children, is in ${jupSign} (${ord(jupHouse)} house)${jupDignity === 'Exalted' ? ', exalted — a strong support' : jupDignity === 'Own sign' ? ', in its own sign — a steady support' : jupDignity === 'Debilitated' ? ', debilitated — weaker support' : ''}.`
  );
  if (malefics.length || benefics.length) {
    parts.push(
      `In the D7 5th house: ${[...benefics, ...malefics].join(', ')}${malefics.length && !benefics.length ? ' — malefics here traditionally point to delays or effort rather than denial' : benefics.length && !malefics.length ? ' — benefics here are a supportive sign' : ' — a mix of supportive and testing influences'}.`
    );
  } else {
    parts.push('No planets occupy the D7 5th house, so its lord carries the reading.');
  }
  return {
    fifthHouseD7Sign: fifthSign.name,
    fifthLordD7: lord,
    fifthLordD7House: lordHouse,
    jupiterD7Sign: jupSign,
    jupiterD7House: jupHouse,
    jupiterD7Dignity: jupDignity,
    maleficsInD7Fifth: malefics,
    beneficsInD7Fifth: benefics,
    progenySummary: parts.join(' '),
  };
}

function ord(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}
