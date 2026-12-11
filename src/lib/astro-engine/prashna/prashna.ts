/**
 * Prashna (horary): the chart of the moment a question is asked, judged by fixed classical rules.
 * Fully deterministic — the same question at the same moment and place always gets the same answer.
 *
 * Two independent methods are run and both are shown:
 *  1. Tajika / Parashari prashna (Tajika Neelakanthi, Prashna Tantra, Prashna Marga):
 *     the querent's significator (lagna lord) and the matter's significator (lord of the karya bhava),
 *     their Tajika yogas — Ithasala, Ishrafa, Nakta, Yamaya, Kamboola, Khallasara, Manau, Radda,
 *     mutual reception, Ikkabala / Induvara — plus their strength, the Moon, benefics and malefics.
 *  2. KP horary (KP Reader VI): the sub lord of the cusp of the matter, with ruling planets.
 *
 * Every factor becomes a testimony with a sign and a weight; the verdict is their sum, and the page shows
 * each one, so a reader can see exactly why. The two methods agreeing or not sets the confidence.
 */
import { calculateAscendant } from '../core/ascendant.ts';
import { calculatePlanetaryPositions } from '../core/ephemeris.ts';
import { ZODIAC_SIGNS } from '../core/constants.ts';
import type { ComprehensiveKundliResult, DignityType, PlanetName, PlanetPosition } from '../types.ts';
import { PRASHNA_TOPICS, readQuestionTopic, type PrashnaTopic, type PrashnaTopicId } from './topics.ts';
import {
  TAJIKA_PLANETS,
  findPerfection,
  isCombust,
  isFaster,
  tajikaContact,
  type Perfection,
  type TajikaContact,
  type TajikaPlanet,
} from './tajika.ts';
import { kpHorary, type KPHoraryResult } from './kp-horary.ts';

export interface PrashnaQueryOptions {
  question: string;
  queryTime: Date;
  latitude: number;
  longitude: number;
  /** IANA time zone of the place (for the KP day lord). */
  timeZone?: string;
  /** Override the topic read from the question. */
  topic?: PrashnaTopicId;
  /** KP horary number 1..249 (optional). */
  horaryNumber?: number;
  /** The person's birth chart, for the optional "your own chart" context (never changes the verdict). */
  natal?: ComprehensiveKundliResult;
}

export type Strength = 'strong' | 'fair' | 'weak';

export interface SignificatorState {
  planet: PlanetName;
  sign: string;
  degree: string;
  house: number;
  dignity: DignityType;
  retrograde: boolean;
  combust: boolean;
  strength: Strength;
  /** Short technical notes (Pro view). */
  notes: string[];
}

export type YogaId =
  | 'ithasala'
  | 'ishrafa'
  | 'refranation'
  | 'mutual-reception'
  | 'nakta'
  | 'yamaya'
  | 'kamboola'
  | 'khallasara'
  | 'manau'
  | 'radda'
  | 'ikkabala'
  | 'induvara';

export interface Testimony {
  id: string;
  side: 'for' | 'against' | 'neutral';
  weight: number;
  /** Plain-English line for the normal view. */
  plain: string;
  /** Technical line for the Pro view. */
  pro: string;
  method: 'tajika' | 'kp' | 'chart';
}

export interface PrashnaResult {
  question: string;
  queryTime: Date;
  location: { latitude: number; longitude: number };
  topic: PrashnaTopic;
  topicReading: { matched: string[]; clarity: number; alternative?: PrashnaTopic; overridden: boolean };
  lagna: { sign: string; degree: string; degreeInSign: number; lord: PlanetName };
  /** Significator of the person asking (lagna lord; the Moon when one planet rules both houses). */
  querent: SignificatorState;
  /** Significator of the matter (lord of the karya bhava). */
  matter: SignificatorState & { houseOfMatter: number; houseSign: string };
  moon: SignificatorState & { waxing: boolean; voidOfCourse: boolean };
  sameLord: boolean;
  contact: TajikaContact | null;
  perfection?: Perfection;
  yogas: YogaId[];
  kp: KPHoraryResult;
  testimonies: Testimony[];
  /** Points that limit how far the chart can be read (early/late lagna, void Moon). */
  cautions: Array<{ plain: string; pro: string }>;
  score: number;
  level: 'green' | 'amber' | 'red';
  /** Whether Tajika and KP point the same way. */
  confidence: 'clear' | 'moderate' | 'mixed';
  timing: { at: Date | null; plain: string; pro: string };
  natalContext?: {
    mahadasha: PlanetName;
    antardasha: PlanetName;
    linked: boolean;
    houseScore: number;
    plain: string;
  };
  planets: Record<PlanetName, PlanetPosition>;
}

const DUSTHANA = [6, 8, 12];
const KENDRA = [1, 4, 7, 10];
const APOKLIMA = [3, 6, 9, 12];

const DIGNITY_SCORE: Record<DignityType, number> = {
  Exalted: 2,
  Moolatrikona: 1.5,
  OwnSign: 1.5,
  Friendly: 0.5,
  Neutral: 0,
  Enemy: -0.5,
  Debilitated: -2,
};

const DIGNITY_PLAIN: Record<DignityType, string> = {
  Exalted: 'at its very strongest',
  Moolatrikona: 'strong, in its own territory',
  OwnSign: 'strong, in its own territory',
  Friendly: 'comfortable',
  Neutral: 'neutral',
  Enemy: 'uncomfortable',
  Debilitated: 'at its weakest',
};

function stateOf(p: PlanetName, planets: Record<PlanetName, PlanetPosition>): SignificatorState {
  const pos = planets[p];
  const combust = isCombust(p, planets);
  let s = DIGNITY_SCORE[pos.dignity] ?? 0;
  const notes: string[] = [pos.dignity];
  if (combust) { s -= 1.5; notes.push('combust'); }
  if (DUSTHANA.includes(pos.house)) { s -= 1; notes.push(`in the ${ord(pos.house)} (dusthana)`); }
  if (KENDRA.includes(pos.house)) { s += 0.5; notes.push(`in the ${ord(pos.house)} (kendra)`); }
  if (pos.isRetrograde && p !== 'Rahu' && p !== 'Ketu') { s -= 0.5; notes.push('retrograde'); }
  return {
    planet: p,
    sign: pos.sign.name,
    degree: pos.formattedDegree,
    house: pos.house,
    dignity: pos.dignity,
    retrograde: pos.isRetrograde,
    combust,
    strength: s >= 1.5 ? 'strong' : s <= -1 ? 'weak' : 'fair',
    notes,
  };
}

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const fmtDate = (d: Date, timeZone?: string) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone });

export function calculatePrashnaKundli(opts: PrashnaQueryOptions): PrashnaResult {
  const { question, queryTime, latitude, longitude, timeZone } = opts;

  // ── The question ──
  const reading = readQuestionTopic(question);
  const topic = opts.topic ? PRASHNA_TOPICS[opts.topic] : reading.topic;

  // ── The chart of the moment ──
  const asc = calculateAscendant(queryTime, latitude, longitude);
  const planets = calculatePlanetaryPositions(queryTime, asc.sign.index);
  const lagnaLord = asc.sign.lord as TajikaPlanet;
  const houseSignIdx = (asc.sign.index + topic.house - 1) % 12;
  const houseSign = ZODIAC_SIGNS[houseSignIdx];
  const matterLord = houseSign.lord as TajikaPlanet;

  // When one planet rules both the querent and the matter, the Moon stands for the querent (Prashna Tantra).
  const sameLord = lagnaLord === matterLord;
  const querentLord: TajikaPlanet = sameLord ? (matterLord === 'Moon' ? 'Sun' : 'Moon') : lagnaLord;

  const querent = stateOf(querentLord, planets);
  const matter = { ...stateOf(matterLord, planets), houseOfMatter: topic.house, houseSign: houseSign.name };
  const moonBase = stateOf('Moon', planets);
  const elong = ((planets.Moon.siderealLongitude - planets.Sun.siderealLongitude) % 360 + 360) % 360;
  const waxing = elong < 180;
  const moonContacts = TAJIKA_PLANETS.filter((p) => p !== 'Moon').map((p) => tajikaContact('Moon', p, planets));
  const voidOfCourse = !moonContacts.some((c) => c?.kind === 'ithasala');
  const moon = { ...moonBase, waxing, voidOfCourse };

  const testimonies: Testimony[] = [];
  const yogas: YogaId[] = [];
  const add = (t: Omit<Testimony, 'side'>) =>
    testimonies.push({ ...t, side: t.weight > 0 ? 'for' : t.weight < 0 ? 'against' : 'neutral' });

  // ── 1. The main link: querent ↔ matter ──
  const contact = tajikaContact(querentLord, matterLord, planets);
  let perfection: Perfection | undefined;
  const pair = `${querentLord}–${matterLord}`;
  if (contact?.kind === 'ithasala') {
    perfection = findPerfection(contact, queryTime);
    if (perfection.refranation) {
      yogas.push('refranation');
      add({ id: 'refranation', weight: -1.5, method: 'tajika', plain: 'You and the matter are moving towards each other, but one side turns back before they meet — a promise that may be withdrawn.', pro: `${pair} applying ${contact.aspect.name}, but a station intervenes before perfection (refranation).` });
    } else {
      yogas.push('ithasala');
      const base = contact.grade === 'poorna' ? 4 : contact.grade === 'vartamana' ? 3 : 2;
      const late = perfection.at && perfection.at.getTime() - queryTime.getTime() > 365 * 86_400_000;
      const effort = contact.aspect.nature === 'inimical';
      const w = (late ? base / 2 : base) - (effort ? 1 : 0);
      add({
        id: 'ithasala',
        weight: w,
        method: 'tajika',
        plain: effort
          ? 'You and the matter are moving towards each other — it can come together, though with some effort or friction along the way.'
          : contact.grade === 'bhavishyat'
          ? 'You and the matter are about to start moving towards each other — it is lining up, a little later.'
          : 'You and the matter are moving towards each other — things are coming together.',
        pro: `Ithasala (${contact.grade}) ${pair} by ${contact.aspect.name}, ${contact.orbNow.toFixed(2)}° from exact (orb ${contact.orbAllowed}°)${late ? ', perfects only after a year' : ''}.`,
      });
    }
  } else if (contact?.kind === 'ishrafa') {
    yogas.push('ishrafa');
    add({ id: 'ishrafa', weight: -3, method: 'tajika', plain: 'You and the matter have just moved past each other — the moment for this may already have passed, or it needs a new approach.', pro: `Ishrafa ${pair}: separating ${contact.aspect.name}, ${contact.orbNow.toFixed(2)}° past exact.` });
  } else {
    add({ id: 'no-link', weight: 0, method: 'tajika', plain: 'There is no direct link yet between you and the matter.', pro: `No Tajika contact between ${pair} within orb.` });
  }

  // ── 2. Mutual reception (exchange of signs) ──
  if (!sameLord && planets[querentLord].sign.lord === matterLord && planets[matterLord].sign.lord === querentLord) {
    yogas.push('mutual-reception');
    add({ id: 'mutual-reception', weight: 2.5, method: 'tajika', plain: 'You and the matter sit in each other’s territory — a strong natural bond.', pro: `Mutual reception (parivartana) ${pair}.` });
  }

  // ── 3. Third-party yogas when there is no direct Ithasala ──
  const directIthasala = yogas.includes('ithasala');
  if (!directIthasala && !sameLord) {
    for (const p of TAJIKA_PLANETS) {
      if (p === querentLord || p === matterLord) continue;
      const cq = tajikaContact(p, querentLord, planets);
      const cm = tajikaContact(p, matterLord, planets);
      if (!cq || !cm) continue;
      const fasterThanBoth = isFaster(p, querentLord) && isFaster(p, matterLord);
      const slowerThanBoth = !isFaster(p, querentLord) && !isFaster(p, matterLord);
      const transfer = (cq.kind === 'ithasala' && cm.kind === 'ithasala') || (cq.kind !== cm.kind);
      if (fasterThanBoth && transfer && !yogas.includes('nakta')) {
        yogas.push('nakta');
        add({ id: 'nakta', weight: 2, method: 'tajika', plain: `A go-between links you and the matter — help from someone in the middle (${p === 'Moon' ? 'often a quick contact or helper' : 'an intermediary'}) can bring it together.`, pro: `Nakta: ${p} transfers light between ${querentLord} (${cq.kind}) and ${matterLord} (${cm.kind}).` });
      }
      if (slowerThanBoth && cq.kind === 'ithasala' && cm.kind === 'ithasala' && !yogas.includes('yamaya')) {
        yogas.push('yamaya');
        add({ id: 'yamaya', weight: 2, method: 'tajika', plain: 'A third party gathers both sides — someone more senior or established can make it happen.', pro: `Yamaya: ${p} collects the light of ${querentLord} and ${matterLord}.` });
      }
    }
  }

  // ── 4. Moon: Kamboola / Khallasara ──
  if (directIthasala && querentLord !== 'Moon' && matterLord !== 'Moon') {
    const mq = tajikaContact('Moon', querentLord, planets);
    const mm = tajikaContact('Moon', matterLord, planets);
    if (mq?.kind === 'ithasala' || mm?.kind === 'ithasala') {
      yogas.push('kamboola');
      add({ id: 'kamboola', weight: 1, method: 'tajika', plain: 'The Moon backs the connection — support from the general mood and timing.', pro: `Kamboola: Moon in Ithasala with ${mq?.kind === 'ithasala' ? querentLord : matterLord} while ${pair} are in Ithasala.` });
    }
  }
  if (voidOfCourse) {
    yogas.push('khallasara');
    add({ id: 'khallasara', weight: -1, method: 'tajika', plain: 'The Moon makes no new connections right now — things may drift or stay as they are.', pro: 'Khallasara: the Moon is in Ithasala with no planet (void of course).' });
  }

  // ── 5. Manau and Radda: spoilers of an Ithasala ──
  if (directIthasala && contact) {
    for (const m of ['Mars', 'Saturn'] as TajikaPlanet[]) {
      if (m === querentLord || m === matterLord) continue;
      const hit = [querentLord, matterLord].find((x) => {
        const c = tajikaContact(m, x, planets);
        return c?.kind === 'ithasala' && c.aspect.nature === 'inimical';
      });
      if (hit && !yogas.includes('manau')) {
        yogas.push('manau');
        add({ id: 'manau', weight: -2, method: 'tajika', plain: 'Something or someone may get in the way — expect an obstacle or a competing interest.', pro: `Manau: ${m} in inimical Ithasala with ${hit}, cutting across the ${pair} Ithasala.` });
      }
    }
    const applying = planets[contact.fast];
    // Radda (Neelakanthi): the applying planet is retrograde, combust or debilitated.
    const weakApplier = applying.isRetrograde || isCombust(contact.fast, planets) || applying.dignity === 'Debilitated';
    if (weakApplier) {
      yogas.push('radda');
      add({ id: 'radda', weight: -1.5, method: 'tajika', plain: 'The side doing the reaching out is weak — it may falter, change its mind or need a second try.', pro: `Radda: applying planet ${contact.fast} is ${[applying.isRetrograde && 'retrograde', isCombust(contact.fast, planets) && 'combust', applying.dignity === 'Debilitated' && 'debilitated'].filter(Boolean).join(', ')}.` });
    }
  }

  // ── 6. Where the significators stand ──
  if (topic.house !== 1 && !sameLord) {
    if (planets[querentLord].house === topic.house)
      add({ id: 'querent-in-matter', weight: 1.5, method: 'tajika', plain: 'You are already standing in the middle of this matter — it is within reach.', pro: `Querent's significator ${querentLord} occupies the ${ord(topic.house)} house of the matter.` });
    if (planets[matterLord].house === 1)
      add({ id: 'matter-in-lagna', weight: 1.5, method: 'tajika', plain: 'The matter is coming to you.', pro: `Matter's significator ${matterLord} occupies the lagna.` });
  }
  const strengthW = (s: Strength, strong: number, weak: number) => (s === 'strong' ? strong : s === 'weak' ? weak : 0);
  const qW = strengthW(querent.strength, 1, -1);
  if (qW) add({ id: 'querent-strength', weight: qW, method: 'tajika', plain: qW > 0 ? 'Your own position is strong.' : 'Your own position is stretched — look after your energy and leverage first.', pro: `${sameLord ? 'Moon (querent co-significator)' : `Lagna lord ${querentLord}`}: ${querent.notes.join(', ')}.` });
  const mW = strengthW(matter.strength, 1, -1.5);
  if (mW) add({ id: 'matter-strength', weight: mW, method: 'tajika', plain: mW > 0 ? `The matter itself is in good shape (${DIGNITY_PLAIN[matter.dignity]}).` : 'The matter itself is weak right now — check whether it is as solid as it looks.', pro: `Karyesh ${matterLord} (lord of ${ord(topic.house)}): ${matter.notes.join(', ')}.` });
  if (!sameLord && querentLord !== 'Moon' && matterLord !== 'Moon') {
    const mw = DUSTHANA.includes(moon.house) || moon.dignity === 'Debilitated' ? -0.5 : waxing && moon.strength !== 'weak' ? 0.5 : 0;
    if (mw) add({ id: 'moon', weight: mw, method: 'chart', plain: mw > 0 ? 'The Moon is growing and well placed — a good mood for this.' : 'The Moon is poorly placed — feelings may run ahead of facts.', pro: `Moon ${waxing ? 'waxing' : 'waning'}, ${moon.notes.join(', ')}.` });
  }
  const karaka = topic.karaka;
  if (karaka !== querentLord && karaka !== matterLord) {
    const ks = stateOf(karaka, planets);
    const kw = strengthW(ks.strength, 0.5, -0.5);
    if (kw) add({ id: 'karaka', weight: kw, method: 'chart', plain: kw > 0 ? 'The natural indicator for this kind of matter is strong.' : 'The natural indicator for this kind of matter is weak.', pro: `Karaka ${karaka}: ${ks.notes.join(', ')}.` });
  }

  // ── 7. Benefics and malefics in the chart ──
  const beneficsInKendra = (['Jupiter', 'Venus'] as PlanetName[]).filter((p) => KENDRA.includes(planets[p].house));
  if (beneficsInKendra.length)
    add({ id: 'benefics', weight: Math.min(1, beneficsInKendra.length * 0.5), method: 'chart', plain: 'Helpful influences are prominent in the chart.', pro: `Benefic in kendra: ${beneficsInKendra.join(', ')}.` });
  const malefics: PlanetName[] = ['Saturn', 'Mars', 'Rahu', 'Ketu'];
  const inLagna = malefics.filter((p) => planets[p].house === 1);
  const inMatter = topic.house !== 1 ? malefics.filter((p) => planets[p].house === topic.house) : [];
  if (inLagna.length || inMatter.length)
    add({ id: 'malefics', weight: -0.5 * Math.min(2, inLagna.length + inMatter.length), method: 'chart', plain: 'There are heavy influences on you or on the matter — expect some pressure or delay.', pro: `Malefic in lagna: ${inLagna.join(', ') || '—'}; in the ${ord(topic.house)}: ${inMatter.join(', ') || '—'}.` });
  const apoklima = TAJIKA_PLANETS.filter((p) => APOKLIMA.includes(planets[p].house)).length;
  if (apoklima === 0) {
    yogas.push('ikkabala');
    add({ id: 'ikkabala', weight: 1, method: 'tajika', plain: 'The whole chart is well positioned — a good basis for action.', pro: 'Ikkabala: no planet in an apoklima (3, 6, 9, 12).' });
  } else if (apoklima === 7) {
    yogas.push('induvara');
    add({ id: 'induvara', weight: -1, method: 'tajika', plain: 'The whole chart is weakly positioned — little backing for action now.', pro: 'Induvara: all seven planets in apoklimas.' });
  }

  // ── 8. KP horary ──
  const kp = kpHorary({ topic, queryTime, latitude, longitude, timeZone, planets, horaryNumber: opts.horaryNumber });
  const kpW = kp.verdict === 'promised' ? 2.5 + (kp.rulingConfirms ? 0.5 : 0) : kp.verdict === 'denied' ? -2.5 : 0;
  add({
    id: 'kp',
    weight: kpW,
    method: 'kp',
    plain: kp.verdict === 'promised' ? 'A second, independent method also says yes.' : kp.verdict === 'denied' ? 'A second, independent method says no.' : 'A second, independent method is undecided.',
    pro: `KP: ${ord(kp.cusp)} cusp sub lord ${kp.cuspSubLord} (star lord ${kp.subLordStarLord}) signifies ${[...new Set([...kp.viaStarLord, ...kp.viaSelf])].sort((a, b) => a - b).join(', ') || '—'}; promising ${topic.kpYes.join(',')} → hits ${kp.yesHits.join(',') || 'none'}; denying ${topic.kpNo.join(',')} → hits ${kp.noHits.join(',') || 'none'}.${kp.rulingConfirms ? ' Ruling planets confirm.' : ''}${kp.basis === 'number' ? ` Ascendant from horary number ${kp.horaryNumber}.` : ''}`,
  });

  // ── Cautions (radicality) ──
  const cautions: PrashnaResult['cautions'] = [];
  if (asc.degreeInSign < 3)
    cautions.push({ plain: 'It may be a little early to ask — the situation is still forming. Ask again once it is clearer.', pro: `Lagna at ${asc.degreeInSign.toFixed(2)}° (< 3°): early, matter not yet ripe.` });
  else if (asc.degreeInSign > 27)
    cautions.push({ plain: 'Much of this may already be decided — the answer may mostly confirm what is happening.', pro: `Lagna at ${asc.degreeInSign.toFixed(2)}° (> 27°): late, matter largely settled.` });
  if (voidOfCourse)
    cautions.push({ plain: 'With the Moon making no new connections, nothing much may change soon either way.', pro: 'Moon void of course (Khallasara).' });

  // ── Verdict ──
  const score = Math.round(testimonies.reduce((s, t) => s + t.weight, 0) * 10) / 10;
  // A lean either way needs at least one substantive testimony (a main link, a third-party yoga, a
  // spoiler or KP) — small chart factors alone never tip the answer.
  const majorFor = testimonies.some((t) => t.weight >= 2);
  const majorAgainst = testimonies.some((t) => t.weight <= -1.5);
  const level: PrashnaResult['level'] = score >= 3.5 && majorFor ? 'green' : score <= -1.5 && majorAgainst ? 'red' : 'amber';
  const tajikaScore = testimonies.filter((t) => t.method !== 'kp').reduce((s, t) => s + t.weight, 0);
  const tajikaDir = tajikaScore >= 2 ? 1 : tajikaScore <= -1 ? -1 : 0;
  const kpDir = kp.verdict === 'promised' ? 1 : kp.verdict === 'denied' ? -1 : 0;
  const confidence: PrashnaResult['confidence'] = tajikaDir === kpDir ? 'clear' : tajikaDir === 0 || kpDir === 0 ? 'moderate' : 'mixed';

  // ── Timing ──
  let timing: PrashnaResult['timing'];
  if (perfection?.at && !perfection.refranation) {
    const days = Math.max(0, Math.round((perfection.at.getTime() - queryTime.getTime()) / 86_400_000));
    const when = days <= 1 ? 'within a day or so' : days <= 10 ? `in about ${days} days` : days <= 60 ? `in about ${Math.round(days / 7)} weeks` : `in about ${Math.round(days / 30)} months`;
    timing = { at: perfection.at, plain: `The two sides meet exactly ${when} — around ${fmtDate(perfection.at, timeZone)}. Watch for movement then.`, pro: `Ithasala perfects ${perfection.at.toISOString().slice(0, 16).replace('T', ' ')} UTC (ephemeris search).` };
  } else if (perfection?.refranation) {
    timing = { at: null, plain: 'No clear date — the connection turns back before it completes.', pro: 'Refranation: no perfection.' };
  } else {
    timing = { at: null, plain: 'No date shows in the chart — there is no direct coming-together to time.', pro: 'No applying Ithasala between the significators.' };
  }

  // ── Optional: the person's own chart (context only) ──
  let natalContext: PrashnaResult['natalContext'];
  if (opts.natal) {
    const n = opts.natal;
    const md = n.dasha.currentDasha.mahadasha.lord;
    const ad = n.dasha.currentDasha.antardasha.lord;
    const natalHouseSign = (n.ascendant.sign.index + topic.house - 1) % 12;
    const natalHouseLord = ZODIAC_SIGNS[natalHouseSign].lord;
    const linkedTo = (p: PlanetName) => p === natalHouseLord || n.planets[p].house === topic.house;
    const linked = linkedTo(md) || linkedTo(ad);
    const houseScore = (n.ashtakavarga?.housePoints?.[topic.house - 1] as number | undefined) ?? 28;
    natalContext = {
      mahadasha: md,
      antardasha: ad,
      linked,
      houseScore,
      plain: `${linked ? 'Your current life chapter is directly connected to this area, so it is likely to be on your mind and in motion.' : 'Your current life chapter is not centred on this area, so it may take more deliberate effort.'} ${houseScore >= 30 ? 'This is one of the better-supported areas of your birth chart.' : houseScore <= 24 ? 'This is a less-supported area of your birth chart — build in extra margin.' : ''}`.trim(),
    };
  }

  return {
    question,
    queryTime,
    location: { latitude, longitude },
    topic,
    topicReading: { matched: reading.matched, clarity: reading.clarity, alternative: reading.alternative, overridden: !!opts.topic && opts.topic !== reading.topic.id },
    lagna: { sign: asc.sign.name, degree: asc.formattedDegree, degreeInSign: asc.degreeInSign, lord: lagnaLord },
    querent,
    matter,
    moon,
    sameLord,
    contact,
    perfection,
    yogas,
    kp,
    testimonies,
    cautions,
    score,
    level,
    confidence,
    timing,
    natalContext,
    planets,
  };
}

export { PRASHNA_TOPICS, PRASHNA_TOPIC_LIST, readQuestionTopic } from './topics.ts';
export type { PrashnaTopic, PrashnaTopicId } from './topics.ts';
export { KP_HORARY_TABLE } from './kp-horary.ts';
