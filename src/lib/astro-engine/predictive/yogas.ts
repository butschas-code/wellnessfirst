import type { PlanetPosition, AscendantInfo, PlanetName } from '../types.ts';
import { ZODIAC_SIGNS, DIGNITIES_MAP } from '../core/constants.ts';

export interface YogaResult {
  name: string;
  sanskrit: string;
  category: 'Raja' | 'Dhana' | 'Mahapurusha' | 'Benefic' | 'Special' | 'Chandra' | 'Surya' | 'Viparita';
  description: string;
  wellnessMeaning: string;
  /** Set when a classical condition weakens the yoga (e.g. a combust or ill-placed participant). */
  strength?: 'strong' | 'moderate' | 'weak';
}

const KENDRA = [1, 4, 7, 10];

/** Combustion orbs from the Sun (Surya Siddhanta / BPHS): [direct, retrograde]. */
export const COMBUSTION_ORB: Partial<Record<PlanetName, [number, number]>> = {
  Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15],
};

/** True when `p` lies within its classical combustion orb of the Sun. */
export function isCombust(p: PlanetName, planets: Record<PlanetName, PlanetPosition>): boolean {
  const orb = COMBUSTION_ORB[p];
  if (!orb) return false;
  const d = Math.abs(((planets[p].siderealLongitude - planets.Sun.siderealLongitude + 540) % 360) - 180);
  return d <= (planets[p].isRetrograde ? orb[1] : orb[0]);
}

/** Parashari graha drishti by whole sign: all planets the 7th; Mars 4/8, Jupiter 5/9, Saturn 3/10. */
export function grahaAspects(a: PlanetName, b: PlanetName, planets: Record<PlanetName, PlanetPosition>): boolean {
  if (a === b) return false;
  const d = ((planets[b].sign.index - planets[a].sign.index + 12) % 12) + 1;
  if (d === 7) return true;
  if (a === 'Mars' && (d === 4 || d === 8)) return true;
  if (a === 'Jupiter' && (d === 5 || d === 9)) return true;
  if (a === 'Saturn' && (d === 3 || d === 10)) return true;
  return false;
}

export interface NeechaBhangaResult {
  planet: PlanetName;
  cancelled: boolean;
  /** Which classical rules apply. */
  reasons: string[];
  /** Planets that bring about the cancellation. */
  cancellers: PlanetName[];
  /**
   * Bare cancellation removes the weakness; it is only read as a Raja Yoga when two or more
   * independent cancellation rules apply (convention: a single rule merely neutralises debilitation).
   */
  rajaYoga: boolean;
}

/**
 * Neecha Bhanga (cancellation of debilitation) — BPHS ch.28 / Phaladeepika 7.26–27, evaluated for
 * every debilitated planet:
 *  1. the dispositor (lord of the debilitation sign) in a kendra from the Lagna or the Moon;
 *  2. the lord of the planet's exaltation sign in a kendra from the Lagna or the Moon;
 *  3. the planet that is exalted in the debilitation sign in a kendra from the Lagna or the Moon;
 *  4. the dispositor aspecting the debilitated planet;
 *  5. the debilitated planet exalted in the navamsha.
 */
export function evaluateNeechaBhanga(
  ascendant: AscendantInfo,
  planets: Record<PlanetName, PlanetPosition>
): NeechaBhangaResult[] {
  const out: NeechaBhangaResult[] = [];
  const moonSign = planets.Moon.sign.index;
  const kendraFrom = (q: PlanetName): string | null => {
    const s = planets[q].sign.index;
    if (KENDRA.includes(((s - ascendant.sign.index + 12) % 12) + 1)) return 'the Lagna';
    // From the Moon only for other planets (the Moon is trivially in the 1st from itself).
    if (q !== 'Moon' && KENDRA.includes(((s - moonSign + 12) % 12) + 1)) return 'the Moon';
    return null;
  };
  const seven: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  for (const p of seven) {
    const pos = planets[p];
    if (pos.dignity !== 'Debilitated') continue;
    const reasons: string[] = [];
    const cancellers = new Set<PlanetName>();
    const dispositor = pos.sign.lord;
    const exSignName = DIGNITIES_MAP[p].exaltation.sign;
    const exLord = ZODIAC_SIGNS.find((s) => s.name === exSignName)!.lord;
    const exaltedHere = seven.find((q) => DIGNITIES_MAP[q].exaltation.sign === pos.sign.name);

    const k1 = kendraFrom(dispositor);
    if (k1) { reasons.push(`dispositor ${dispositor} in a kendra from ${k1}`); cancellers.add(dispositor); }
    const k2 = kendraFrom(exLord);
    if (k2) { reasons.push(`exaltation-sign lord ${exLord} in a kendra from ${k2}`); cancellers.add(exLord); }
    if (exaltedHere && exaltedHere !== p) {
      const k3 = kendraFrom(exaltedHere);
      if (k3) { reasons.push(`${exaltedHere}, exalted in ${pos.sign.name}, in a kendra from ${k3}`); cancellers.add(exaltedHere); }
    }
    if (grahaAspects(dispositor, p, planets)) { reasons.push(`dispositor ${dispositor} aspects ${p}`); cancellers.add(dispositor); }
    const navSign = Math.floor(pos.siderealLongitude / (30 / 9)) % 12;
    if (ZODIAC_SIGNS[navSign].name === exSignName) reasons.push(`${p} is exalted in the navamsha`);

    out.push({ planet: p, cancelled: reasons.length > 0, reasons, cancellers: [...cancellers], rajaYoga: reasons.length >= 2 });
  }
  return out;
}

export function detectYogas(
  ascendant: AscendantInfo,
  planets: Record<PlanetName, PlanetPosition>
): YogaResult[] {
  const yogas: YogaResult[] = [];
  const kendras = KENDRA;
  const trikonas = [1, 5, 9];
  const dusthanas = [6, 8, 12];

  const moon = planets.Moon;
  const sun = planets.Sun;
  const jupiter = planets.Jupiter;
  const mars = planets.Mars;
  const mercury = planets.Mercury;
  const venus = planets.Venus;
  const saturn = planets.Saturn;

  // Helper: Find lord of a house
  const getHouseLord = (houseNum: number): PlanetName => {
    const signIdx = (ascendant.sign.index + houseNum - 1) % 12;
    return ZODIAC_SIGNS[signIdx].lord;
  };

  // 1. Gaja Kesari Yoga — Jupiter in a kendra from the Moon. Phaladeepika 6.2 commentary: Jupiter must
  // not be debilitated, combust or in an enemy's sign, otherwise the yoga does not form.
  const jupHouseFromMoon = ((jupiter.sign.index - moon.sign.index + 12) % 12) + 1;
  const jupiterAfflicted = jupiter.dignity === 'Debilitated' || jupiter.dignity === 'Enemy' || isCombust('Jupiter', planets);
  if (kendras.includes(jupHouseFromMoon) && !jupiterAfflicted) {
    yogas.push({
      name: 'Gaja Kesari Yoga',
      sanskrit: 'Gajakesarī Yoga',
      category: 'Benefic',
      description: 'Jupiter is in a Kendra from the Moon: emotional resilience, noble character, and lasting respect.',
      wellnessMeaning: 'Natural mental equanimity; protects against depressive fatigue and supports calm leadership.',
    });
  }

  // 2. Budhaditya Yoga — Sun and Mercury together; a combust Mercury (within 14°, 12° when
  // retrograde) gives only a weak yoga (Mercury's significations are burnt up).
  if (sun.sign.index === mercury.sign.index) {
    const combust = isCombust('Mercury', planets);
    yogas.push({
      name: 'Budhaditya Yoga',
      sanskrit: 'Buddhāditya Yoga',
      category: 'Benefic',
      description: combust
        ? 'Sun and Mercury conjunct in the same sign, but Mercury is combust: the yoga is weak.'
        : 'Sun and Mercury conjunct in the same sign with Mercury clear of combustion: analytical sharpness and articulate delivery.',
      wellnessMeaning: 'Strong executive function, swift cognitive recovery, and effective speech cadence.',
      strength: combust ? 'weak' : 'moderate',
    });
  }

  // 3. Chandra-Mangala Yoga
  if (moon.sign.index === mars.sign.index) {
    yogas.push({
      name: 'Chandra-Mangala Yoga',
      sanskrit: 'Candra-Maṅgala Yoga',
      category: 'Special',
      description: 'Moon conjunct Mars: heightened commercial enterprise, vital courage, and passionate focus.',
      wellnessMeaning: 'Lots of drive; regular wind-down time helps avoid irritability.',
    });
  }

  // 4. Pancha Mahapurusha Yogas — the planet in a kendra in its own sign, Moolatrikona or exaltation (BPHS 75.1–2).
  const mahapurushaDignity = (p: PlanetPosition) => p.dignity === 'Exalted' || p.dignity === 'OwnSign' || p.dignity === 'Moolatrikona';
  if (kendras.includes(mars.house) && mahapurushaDignity(mars)) {
    yogas.push({
      name: 'Ruchaka Yoga',
      sanskrit: 'Rucaka Yoga',
      category: 'Mahapurusha',
      description: 'Mars sovereign in a Kendra: commanding leadership, physical strength, and protective instincts.',
      wellnessMeaning: 'High physical stamina; benefits from demanding physical training and athletic challenges.',
    });
  }
  if (kendras.includes(mercury.house) && mahapurushaDignity(mercury)) {
    yogas.push({
      name: 'Bhadra Yoga',
      sanskrit: 'Bhadra Yoga',
      category: 'Mahapurusha',
      description: 'Mercury sovereign in a Kendra: intellectual dexterity, deep learning, and commercial brilliance.',
      wellnessMeaning: 'Adaptable and quick; does best with less information overload and some quiet time each day.',
    });
  }
  if (kendras.includes(jupiter.house) && mahapurushaDignity(jupiter)) {
    yogas.push({
      name: 'Hamsa Yoga',
      sanskrit: 'Haṃsa Yoga',
      category: 'Mahapurusha',
      description: 'Jupiter sovereign in a Kendra: profound wisdom, spiritual nobility, and philosophical poise.',
      wellnessMeaning: 'Deep parasympathetic tone and innate trust; highly responsive to restorative breathwork.',
    });
  }
  if (kendras.includes(venus.house) && mahapurushaDignity(venus)) {
    yogas.push({
      name: 'Malavya Yoga',
      sanskrit: 'Mālavya Yoga',
      category: 'Mahapurusha',
      description: 'Venus sovereign in a Kendra: exquisite aesthetic sense, sensory charm, and life contentment.',
      wellnessMeaning: 'Refined sensory regulation; flourishes through beautiful surroundings and restorative arts.',
    });
  }
  if (kendras.includes(saturn.house) && mahapurushaDignity(saturn)) {
    yogas.push({
      name: 'Sasa Yoga',
      sanskrit: 'Śaśa Yoga',
      category: 'Mahapurusha',
      description: 'Saturn sovereign in a Kendra: endurance, organizational grit, and mastery over adversity.',
      wellnessMeaning: 'Exceptional long-range stamina; steady pacing prevents depletion when culture rushes.',
    });
  }

  // 5. Neecha Bhanga (cancellation of debilitation) — full rule set, every debilitated planet.
  const candidatePlanets = [sun, moon, mars, mercury, jupiter, venus, saturn];
  for (const nb of evaluateNeechaBhanga(ascendant, planets)) {
    if (!nb.cancelled) continue;
    yogas.push({
      name: nb.rajaYoga ? `Neechabhanga Raja Yoga (${nb.planet})` : `Neechabhanga (${nb.planet})`,
      sanskrit: nb.rajaYoga ? 'Nīcabhaṅga Rāja Yoga' : 'Nīcabhaṅga',
      category: nb.rajaYoga ? 'Raja' : 'Special',
      description: `Debilitation of ${nb.planet} is cancelled: ${nb.reasons.join('; ')}.`,
      wellnessMeaning: `An early difficulty in ${nb.planet}'s area of life can turn into real understanding and resilience over time.`,
    });
  }

  // 6. Lunar Yogas: Sunapha, Anapha, Durudhara, Kemadruma
  const planetPositionsFromMoon = candidatePlanets
    .filter((p) => p.name !== 'Moon' && p.name !== 'Sun')
    .map((p) => ({
      name: p.name,
      diff: ((p.sign.index - moon.sign.index + 12) % 12) + 1,
    }));

  const has2ndFromMoon = planetPositionsFromMoon.some((p) => p.diff === 2);
  const has12thFromMoon = planetPositionsFromMoon.some((p) => p.diff === 12);

  if (has2ndFromMoon && has12thFromMoon) {
    yogas.push({
      name: 'Durudhara Yoga',
      sanskrit: 'Durudharā Yoga',
      category: 'Chandra',
      description: 'Benefic or active planets flank both the 2nd and 12th houses from Moon: financial balance and life stability.',
      wellnessMeaning: 'Balanced emotional input and output; sustained psychological equilibrium.',
    });
  } else if (has2ndFromMoon) {
    yogas.push({
      name: 'Sunapha Yoga',
      sanskrit: 'Sunaphā Yoga',
      category: 'Chandra',
      description: 'Planets in the 2nd house from Moon: self-earned prosperity, eloquence, and sound intellect.',
      wellnessMeaning: 'A healthy appetite for life and a steady ability to build things up.',
    });
  } else if (has12thFromMoon) {
    yogas.push({
      name: 'Anapha Yoga',
      sanskrit: 'Anaphā Yoga',
      category: 'Chandra',
      description: 'Planets in the 12th house from Moon: refined tastes, moral poise, and generous spirit.',
      wellnessMeaning: 'Healthy sleep architecture and easy release of tension.',
    });
  } else {
    // Check if Kemadruma has cancellation
    const planetsInKendraFromLagnaOrMoon = candidatePlanets.some(
      (p) => p.name !== 'Moon' && (kendras.includes(p.house) || kendras.includes(((p.sign.index - moon.sign.index + 12) % 12) + 1))
    );
    if (!planetsInKendraFromLagnaOrMoon) {
      yogas.push({
        name: 'Kemadruma Yoga',
        sanskrit: 'Kemadruma Yoga',
        category: 'Chandra',
        description: 'Moon stands in isolation without flanking planets: feelings of solitary independence.',
        wellnessMeaning: 'A greater need for company, emotional support and reassurance from people close by.',
      });
    }
  }

  // 7. Solar Yogas: Vesi, Vosi, Ubhayachari
  const planetPositionsFromSun = candidatePlanets
    .filter((p) => p.name !== 'Sun' && p.name !== 'Moon')
    .map((p) => ({
      name: p.name,
      diff: ((p.sign.index - sun.sign.index + 12) % 12) + 1,
    }));

  const has2ndFromSun = planetPositionsFromSun.some((p) => p.diff === 2);
  const has12thFromSun = planetPositionsFromSun.some((p) => p.diff === 12);

  if (has2ndFromSun && has12thFromSun) {
    yogas.push({
      name: 'Ubhayachari Yoga',
      sanskrit: 'Ubhayācarī Yoga',
      category: 'Surya',
      description: 'Planets on both sides of the Sun: poised public delivery, broad vision, and consistent energy.',
      wellnessMeaning: 'Balanced diurnal energy; smooth transition from morning focus to evening wind-down.',
    });
  } else if (has2ndFromSun) {
    yogas.push({
      name: 'Vesi Yoga',
      sanskrit: 'Veśi Yoga',
      category: 'Surya',
      description: 'Planets in the 2nd house from the Sun: truthful speech, focused memory, and ethical fortitude.',
      wellnessMeaning: 'Solid morning vitality and healthy sustained alertness.',
    });
  } else if (has12thFromSun) {
    yogas.push({
      name: 'Vosi Yoga',
      sanskrit: 'Vośi Yoga',
      category: 'Surya',
      description: 'Planets in the 12th house from the Sun: philanthropic instincts, deep spiritual insight, and tact.',
      wellnessMeaning: 'Intuitive night-time restoration and creative dream recall.',
    });
  }

  // 8. Viparita Raja Yogas (Dusthana lords in Dusthanas)
  const lord6 = planets[getHouseLord(6)];
  const lord8 = planets[getHouseLord(8)];
  const lord12 = planets[getHouseLord(12)];

  if (dusthanas.includes(lord6.house)) {
    yogas.push({
      name: 'Harsha Yoga',
      sanskrit: 'Harṣa Yoga',
      category: 'Viparita',
      description: '6th lord placed in a dusthana (6th, 8th, or 12th house): classically, overcoming adversaries and difficulties.',
      wellnessMeaning: 'An ability to bounce back from setbacks.',
    });
  }
  if (dusthanas.includes(lord8.house)) {
    yogas.push({
      name: 'Sarala Yoga',
      sanskrit: 'Sarala Yoga',
      category: 'Viparita',
      description: '8th lord placed in a dusthana: fearlessness, longevity, and capacity to thrive under psychological pressure.',
      wellnessMeaning: 'Courage and natural composure when things get difficult.',
    });
  }
  if (dusthanas.includes(lord12.house)) {
    yogas.push({
      name: 'Vimala Yoga',
      sanskrit: 'Vimala Yoga',
      category: 'Viparita',
      description: '12th lord placed in a dusthana: financial prudence, ethical independence, and spiritual purity.',
      wellnessMeaning: 'Efficient energetic economy; resists burnout and preserves vital reserves.',
    });
  }

  // 9. Amala Yoga (Benefics in 10th from Lagna or Moon)
  const benefics: PlanetName[] = ['Jupiter', 'Venus', 'Mercury'];
  const hasBeneficIn10thLagna = benefics.some((b) => planets[b].house === 10);
  const hasBeneficIn10thMoon = benefics.some(
    (b) => ((planets[b].sign.index - moon.sign.index + 12) % 12) + 1 === 10
  );

  if (hasBeneficIn10thLagna || hasBeneficIn10thMoon) {
    yogas.push({
      name: 'Amala Yoga',
      sanskrit: 'Amalā Yoga',
      category: 'Benefic',
      description: 'Unblemished benefic in the 10th house from Ascendant or Moon: stainless public reputation and noble accomplishments.',
      wellnessMeaning: 'Work and public actions generate vitality rather than chronic depletion.',
    });
  }

  // 10. Saraswati Yoga (Phaladeepika 6.20): Mercury, Jupiter and Venus in kendras, trikonas or the 2nd,
  // with Jupiter in its own, exalted or a friend's sign.
  const intellectualHouses = [1, 2, 4, 5, 7, 9, 10];
  if (
    ['Exalted', 'OwnSign', 'Moolatrikona', 'Friendly'].includes(jupiter.dignity) &&
    intellectualHouses.includes(mercury.house) &&
    intellectualHouses.includes(jupiter.house) &&
    intellectualHouses.includes(venus.house)
  ) {
    yogas.push({
      name: 'Saraswati Yoga',
      sanskrit: 'Sarasvatī Yoga',
      category: 'Benefic',
      description: 'Mercury, Jupiter, and Venus aligned in benefic quadrants: refined scholarship, literary mastery, and aesthetic genius.',
      wellnessMeaning: 'High synaptic plasticity and natural protection against neuro-cognitive fatigue.',
    });
  }

  // 11. Dhana Yoga (Wealth alignment between 1st, 2nd, 5th, 9th, and 11th)
  const lord1 = planets[getHouseLord(1)];
  const lord2 = planets[getHouseLord(2)];
  const lord11 = planets[getHouseLord(11)];
  if (
    (lord2.house === 11 || lord11.house === 2 || lord1.house === 2 || lord1.house === 11) &&
    (trikonas.includes(lord2.house) || trikonas.includes(lord11.house))
  ) {
    yogas.push({
      name: 'Dhana Yoga',
      sanskrit: 'Dhana Yoga',
      category: 'Dhana',
      description: 'Harmonious mutual connection between houses of self, resources, and expansion: steady compounding of wealth.',
      wellnessMeaning: 'A relaxed relationship with money and resources, with less worry about scarcity.',
    });
  }

  return yogas;
}
