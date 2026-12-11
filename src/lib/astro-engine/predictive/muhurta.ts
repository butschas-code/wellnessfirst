import type { ComprehensiveKundliResult, PlanetName, PlanetPosition } from '../types.ts';
import { calculatePanchang } from '../panchang/panchang.ts';
import { calculateTimedChoghadiya, type SolarDay } from '../panchang/solar-day.ts';
import { calculatePlanetaryPositions } from '../core/ephemeris.ts';
import { calculateAscendant } from '../core/ascendant.ts';
import { ZODIAC_SIGNS } from '../core/constants.ts';
import { isCombust } from './yogas.ts';

/**
 * Muhurta finder — scans the coming days for the best windows for an activity.
 *
 * Classical filters (Muhurta Chintamani conventions):
 *  - Tithi: avoid Rikta (4, 9, 14) and Amavasya; prefer the bright fortnight for auspicious starts.
 *  - Nakshatra: activity-specific favourable stars.
 *  - Vara: activity-specific favourable weekdays (sunrise-based).
 *  - Karana: avoid Vishti (Bhadra).
 *  - Kharmas: no marriage or house-warming while the Sun is in sidereal Sagittarius or Pisces.
 *  - Personal: Tarabala and Chandrabala from the person's birth Moon.
 *  - Panchaka: Moon from Dhanishta 3rd pada to the end of Revati (sidereal 300°–360°): no southward
 *    travel, roofing/house work or collecting fuel (Muhurta Chintamani, Panchaka prakarana).
 *  - Guru/Shukra asta: no marriage (or griha pravesha) while Jupiter or Venus is combust.
 *  - Disha Shoola (travel): Sun/Fri west, Mon/Sat east, Tue/Wed north, Thu south.
 *  - Window: Abhijit (not on Wednesdays) or an Amrit/Shubh/Labh choghadiya, with Rahu Kalam,
 *    Yamaganda and Gulika kala cut out; inside it the best muhurta lagna is chosen (Lagna shuddhi:
 *    strong lagna and lagna lord, 8th house empty, benefics in kendra/trikona, malefics in 3/6/11).
 */

export type MuhurtaActivity = 'marriage' | 'moving' | 'travel' | 'venture' | 'contract' | 'learning';

const NAK = (names: string[]) => new Set(names);
export const MUHURTA_RULES: Record<MuhurtaActivity, { naks: Set<string>; days: number[]; kharmas: boolean; brightOnly: boolean }> = {
  marriage: { naks: NAK(['Rohini', 'Mrigashira', 'Magha', 'Uttara Phalguni', 'Hasta', 'Swati', 'Anuradha', 'Mula', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati']), days: [1, 3, 4, 5], kharmas: true, brightOnly: false },
  moving: { naks: NAK(['Rohini', 'Mrigashira', 'Uttara Phalguni', 'Chitra', 'Anuradha', 'Uttara Ashadha', 'Dhanishta', 'Shatabhisha', 'Uttara Bhadrapada', 'Revati']), days: [1, 3, 4, 5, 6], kharmas: true, brightOnly: true },
  travel: { naks: NAK(['Ashwini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Anuradha', 'Shravana', 'Dhanishta', 'Revati']), days: [1, 3, 4, 5], kharmas: false, brightOnly: false },
  venture: { naks: NAK(['Ashwini', 'Rohini', 'Pushya', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Anuradha', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati']), days: [3, 4, 5], kharmas: false, brightOnly: true },
  contract: { naks: NAK(['Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Uttara Ashadha', 'Shravana', 'Revati']), days: [1, 3, 4, 5], kharmas: false, brightOnly: false },
  learning: { naks: NAK(['Ashwini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Revati']), days: [0, 3, 4], kharmas: false, brightOnly: false },
};

const TARA_GOOD = [false, true, false, true, false, true, false, true, true]; // Janma … Parama Mitra

export interface MuhurtaWindow {
  start: Date;
  end: Date;
  score: number; // 0–100
  weekday: number;
  tithi: string;
  tithiNumber: number;
  paksha: string;
  nakshatra: string;
  karana: string;
  windowKind: 'Abhijit' | 'Amrit' | 'Shubh' | 'Labh';
  /** Muhurta lagna (rising sign) chosen inside the window, and its Lagna-shuddhi score. */
  lagna?: string;
  lagnaScore?: number;
  /** Moon in Panchaka (Dhanishta 3rd pada → Revati). */
  panchaka?: boolean;
  /** Direction of Disha Shoola for the weekday (travel). */
  dishaShoola?: TravelDirection;
  reasons: string[];
  cautions: string[];
}

export type TravelDirection = 'North' | 'South' | 'East' | 'West';
/** Disha Shoola by weekday (0 = Sunday), Muhurta Chintamani: Sun/Fri west, Mon/Sat east, Tue/Wed north, Thu south. */
export const DISHA_SHOOLA: TravelDirection[] = ['West', 'East', 'North', 'North', 'South', 'West', 'East'];

/** Panchaka: Moon from the 3rd pada of Dhanishta (300° sidereal) to the end of Revati. */
export const inPanchaka = (moonSidereal: number) => ((moonSidereal % 360) + 360) % 360 >= 300;

const MIN = 60_000;
type Span = { start: Date; end: Date };
/** `span` minus the forbidden intervals; pieces shorter than `minMs` are dropped. */
function subtract(span: Span, forbidden: Span[], minMs: number): Span[] {
  let pieces: Span[] = [span];
  for (const f of forbidden) {
    const next: Span[] = [];
    for (const p of pieces) {
      if (f.end <= p.start || f.start >= p.end) { next.push(p); continue; }
      if (f.start > p.start) next.push({ start: p.start, end: f.start });
      if (f.end < p.end) next.push({ start: f.end, end: p.end });
    }
    pieces = next;
  }
  return pieces.filter((p) => p.end.getTime() - p.start.getTime() >= minMs);
}

/** Split a span into stretches of constant rising sign (boundaries bisected to under a minute). */
function lagnaSegments(span: Span, lat: number, lon: number): Array<Span & { sign: number }> {
  const signAt = (t: number) => calculateAscendant(new Date(t), lat, lon).sign.index;
  const out: Array<Span & { sign: number }> = [];
  let t = span.start.getTime();
  const end = span.end.getTime();
  let cur = signAt(t);
  let segStart = t;
  while (t < end) {
    const t2 = Math.min(end, t + 10 * MIN);
    const s2 = signAt(t2);
    if (s2 !== cur) {
      let a = t, b = t2;
      while (b - a > 30_000) {
        const m = (a + b) / 2;
        if (signAt(m) === cur) a = m; else b = m;
      }
      out.push({ start: new Date(segStart), end: new Date(b), sign: cur });
      segStart = b;
      cur = s2;
    }
    t = t2;
  }
  out.push({ start: new Date(segStart), end: new Date(end), sign: cur });
  return out;
}

const NATURAL_BENEFICS: PlanetName[] = ['Jupiter', 'Venus', 'Mercury'];
const NATURAL_MALEFICS: PlanetName[] = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];

/**
 * Lagna shuddhi (Muhurta Chintamani, Vivaha/Lagna prakarana): the muhurta lagna and its lord strong,
 * the 8th house empty (and the 7th for marriage — Jamitra), benefics in kendras/trikonas, malefics in
 * 3/6/11, the Moon not in 6/8/12 from the lagna.
 */
export function lagnaShuddhi(
  lagnaSign: number,
  sky: Record<PlanetName, PlanetPosition>,
  activity: MuhurtaActivity
): { score: number; reasons: string[]; cautions: string[] } {
  const house = (p: PlanetName) => ((sky[p].sign.index - lagnaSign + 12) % 12) + 1;
  const all = Object.keys(sky) as PlanetName[];
  const reasons: string[] = [];
  const cautions: string[] = [];
  let score = 0;
  const lord = ZODIAC_SIGNS[lagnaSign].lord;
  const lh = house(lord);
  const lordWeak = [6, 8, 12].includes(lh) || sky[lord].dignity === 'Debilitated' || isCombust(lord, sky);
  if (!lordWeak && ([1, 4, 5, 7, 9, 10].includes(lh) || ['Exalted', 'OwnSign', 'Moolatrikona'].includes(sky[lord].dignity))) {
    score += 6; reasons.push('Strong rising sign (lagna lord well placed)');
  } else if (lordWeak) {
    score -= 8; cautions.push('Lagna lord weak (6/8/12, debilitated or combust)');
  }
  const in8 = all.filter((p) => house(p) === 8);
  if (in8.length === 0) { score += 6; reasons.push('8th house from the lagna empty'); }
  else { score -= 12; cautions.push(`Planet in the 8th from the lagna (${in8.join(', ')})`); }
  if (activity === 'marriage') {
    const in7 = all.filter((p) => house(p) === 7);
    if (in7.length) { score -= 8; cautions.push(`Jamitra dosha: planet in the 7th (${in7.join(', ')})`); }
  }
  const goodBen = NATURAL_BENEFICS.filter((p) => [1, 4, 5, 7, 9, 10].includes(house(p)) && !(activity === 'marriage' && house(p) === 7));
  if (goodBen.length) { score += 3 * goodBen.length; reasons.push(`Benefics in kendra/trikona (${goodBen.join(', ')})`); }
  const malInLagna = NATURAL_MALEFICS.filter((p) => p !== 'Sun' && house(p) === 1);
  if (malInLagna.length) { score -= 6; cautions.push(`Malefic in the lagna (${malInLagna.join(', ')})`); }
  const malUpachaya = NATURAL_MALEFICS.filter((p) => [3, 6, 11].includes(house(p)));
  score += Math.min(4, malUpachaya.length * 2);
  if ([6, 8, 12].includes(house('Moon'))) { score -= 6; cautions.push('Moon in 6/8/12 from the lagna'); }
  return { score, reasons, cautions };
}

export function findMuhurtas(
  chart: ComprehensiveKundliResult,
  activity: MuhurtaActivity,
  opts: { from?: Date; days?: number; latitude: number; longitude: number; timeZone: string; limit?: number; direction?: TravelDirection }
): MuhurtaWindow[] {
  const rule = MUHURTA_RULES[activity];
  const from = opts.from ?? new Date();
  const days = opts.days ?? 90;
  const birthNak = chart.planets.Moon.nakshatra.index;
  const birthMoonSign = chart.planets.Moon.sign.index;
  const results: MuhurtaWindow[] = [];

  for (let d = 0; d < days; d++) {
    // Evaluate each solar day at local noon-ish to get its sunrise frame.
    const probe = new Date(from.getTime() + d * 86_400_000 + 3_600_000);
    const day0 = calculatePanchang(probe, opts.latitude, opts.longitude, opts.timeZone);
    const solar = day0.solarDay as SolarDay;
    const mu = day0.muhuratTimes!;
    const slots = calculateTimedChoghadiya(solar).filter((s) => s.isDay && ['Amrit', 'Shubh', 'Labh'].includes(s.name));
    // Rahu Kalam, Yamaganda and Gulika kala are cut out of every window (solar-day.ts octants).
    const forbidden: Span[] = [mu.rahuKalam, mu.yamagandam, mu.gulikaKalam];

    const candidates: Array<{ start: Date; end: Date; kind: MuhurtaWindow['windowKind'] }> = [];
    // Abhijit is not used on Wednesdays (Muhurta Chintamani).
    if (solar.weekday !== 3) candidates.push({ start: mu.abhijitMuhurat.start, end: mu.abhijitMuhurat.end, kind: 'Abhijit' });
    for (const s of slots) candidates.push({ start: s.start, end: s.end, kind: s.name as MuhurtaWindow['windowKind'] });

    let best: MuhurtaWindow | null = null;
    for (const cand of candidates) {
      if (cand.end <= from) continue;
      // Choose the best muhurta lagna inside the window, outside the forbidden kalas.
      let chosen: { span: Span; sign: number; sky: Record<PlanetName, PlanetPosition>; ls: ReturnType<typeof lagnaShuddhi> } | null = null;
      for (const piece of subtract({ start: cand.start < from ? from : cand.start, end: cand.end }, forbidden, 12 * MIN)) {
        for (const seg of lagnaSegments(piece, opts.latitude, opts.longitude)) {
          if (seg.end.getTime() - seg.start.getTime() < 12 * MIN) continue;
          const segMid = new Date((seg.start.getTime() + seg.end.getTime()) / 2);
          const segSky = calculatePlanetaryPositions(segMid, seg.sign);
          const ls = lagnaShuddhi(seg.sign, segSky, activity);
          if (!chosen || ls.score > chosen.ls.score) chosen = { span: seg, sign: seg.sign, sky: segSky, ls };
        }
      }
      if (!chosen) continue;
      const c = { start: chosen.span.start, end: chosen.span.end, kind: cand.kind };
      const mid = new Date((c.start.getTime() + c.end.getTime()) / 2);
      const p = calculatePanchang(mid, opts.latitude, opts.longitude, opts.timeZone);
      const sky = chosen.sky;
      const reasons: string[] = [];
      const cautions: string[] = [];
      let score = 50;

      const t = p.tithi.number;
      const inPaksha = ((t - 1) % 15) + 1;
      if ([4, 9, 14].includes(inPaksha) || t === 30) {
        score -= 40;
        cautions.push(t === 30 ? 'New Moon day (Amavasya)' : `Rikta tithi (${p.tithi.name})`);
      } else if (p.tithi.paksha === 'Shukla') {
        score += 10;
        reasons.push('Waxing Moon');
      } else if (rule.brightOnly) {
        score -= 10;
        cautions.push('Waning Moon');
      }

      if (rule.naks.has(p.nakshatra.name)) {
        score += 20;
        reasons.push(`Favourable star (${p.nakshatra.name})`);
      } else {
        score -= 15;
      }
      if (rule.days.includes(solar.weekday)) {
        score += 8;
        reasons.push('Favourable weekday');
      }
      if (p.karana.name === 'Vishti') {
        score -= 30;
        cautions.push('Vishti (Bhadra) karana');
      }
      if (rule.kharmas && [8, 11].includes(sky.Sun.sign.index)) {
        score -= 45;
        cautions.push('Kharmas — Sun in Sagittarius/Pisces');
      }
      const tara = ((sky.Moon.nakshatra.index - birthNak + 27) % 27) % 9;
      if (TARA_GOOD[tara]) {
        score += 10;
        reasons.push('Good for your birth star (Tarabala)');
      } else {
        score -= 12;
        cautions.push('Weak Tarabala for you');
      }
      const ch = ((sky.Moon.sign.index - birthMoonSign + 12) % 12) + 1;
      if ([1, 3, 6, 7, 10, 11].includes(ch)) {
        score += 8;
        reasons.push('Moon well placed for you (Chandrabala)');
      } else {
        score -= 8;
      }
      if (c.kind === 'Abhijit') {
        score += 6;
        reasons.push('Abhijit — the midday window');
      } else if (c.kind === 'Amrit') {
        score += 5;
      }

      // Panchaka (Muhurta Chintamani): no southward journey, roofing / house work or gathering fuel.
      const panchaka = inPanchaka(sky.Moon.siderealLongitude);
      if (panchaka) {
        if (activity === 'travel') {
          if (opts.direction === 'South') { score -= 40; cautions.push('Panchaka — no journey to the south'); }
          else cautions.push('Panchaka — avoid travelling south');
        } else if (activity === 'moving') {
          score -= 20;
          cautions.push('Panchaka — avoid house work and moving in');
        }
      }
      // Guru / Shukra asta: combust Jupiter or Venus forbids marriage (and griha pravesha).
      if (activity === 'marriage' || activity === 'moving') {
        const asta = (['Jupiter', 'Venus'] as PlanetName[]).filter((q) => isCombust(q, sky));
        if (asta.length) {
          score -= activity === 'marriage' ? 50 : 30;
          cautions.push(`${asta.join(' and ')} combust (${asta.map((q) => (q === 'Jupiter' ? 'Guru' : 'Shukra')).join('/')} asta)`);
        }
      }
      // Disha Shoola: the weekday's forbidden direction for travel.
      const shoola = DISHA_SHOOLA[solar.weekday];
      if (activity === 'travel') {
        if (opts.direction === shoola) { score -= 40; cautions.push(`Disha Shoola — ${shoola.toLowerCase()} is blocked today`); }
        else if (!opts.direction) cautions.push(`Disha Shoola — avoid heading ${shoola.toLowerCase()} today`);
      }
      // Lagna shuddhi of the chosen rising sign, scaled into the day score.
      score += Math.round(chosen.ls.score / 2);
      reasons.push(...chosen.ls.reasons.map((r) => `${r} (${ZODIAC_SIGNS[chosen!.sign].name} rising)`).slice(0, 2));
      cautions.push(...chosen.ls.cautions);

      score = Math.max(0, Math.min(100, score));
      const w: MuhurtaWindow = {
        start: c.start, end: c.end, score, weekday: solar.weekday,
        tithi: p.tithi.name, tithiNumber: t, paksha: p.tithi.paksha, nakshatra: p.nakshatra.name, karana: p.karana.name,
        windowKind: c.kind, lagna: ZODIAC_SIGNS[chosen.sign].name, lagnaScore: chosen.ls.score, panchaka,
        dishaShoola: activity === 'travel' ? shoola : undefined, reasons, cautions,
      };
      if (!best || w.score > best.score) best = w;
    }
    if (best && best.score >= 60 && !results.some((r) => r.start.getTime() === best!.start.getTime())) results.push(best);
  }
  // Keep the best-scoring windows, then present them in date order.
  return results
    .sort((a, b) => b.score - a.score || a.start.getTime() - b.start.getTime())
    .slice(0, opts.limit ?? 8)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}
