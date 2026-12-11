/**
 * KP (Krishnamurti Paddhati) horary.
 *
 * The 249 horary numbers: each of the 27 nakshatras is divided into 9 subs in Vimshottari proportion,
 * starting from the nakshatra's own lord (243 subs); the six subs that straddle a sign boundary are split
 * in two, giving 249. Number n sets the ascendant at the START of the n-th division (KP Reader VI). The
 * other cusps are the Placidus cusps for the moment that degree rises at the place of judgement; the
 * planets stay where they are at the moment of the question.
 *
 * Judgement: the sub lord of the cusp of the matter decides. It promises the matter when it — chiefly
 * through its star lord — signifies the promising house group, and denies it when it signifies the
 * denial group. Ruling planets at the moment of judgement confirm.
 */
import { VIMSHOTTARI_DASHA_CYCLE } from '../core/constants.ts';
import { calculateAyanamsha } from '../core/ayanamsha.ts';
import { norm360 } from '../core/precision.ts';
import { placidusCusps, calculateKPAnalysis, calculateRulingPlanets, type KPAnalysis, type RulingPlanets } from '../core/kp-system.ts';
import type { PlanetName, PlanetPosition } from '../types.ts';
import type { PrashnaTopic } from './topics.ts';

const NAK = 360 / 27;

export interface HoraryDivision {
  number: number;
  start: number;
  end: number;
  starLord: PlanetName;
  subLord: PlanetName;
}

/** The 249 KP horary divisions, in zodiacal order (built once). */
export const KP_HORARY_TABLE: HoraryDivision[] = (() => {
  const out: HoraryDivision[] = [];
  for (let n = 0; n < 27; n++) {
    const starIdx = n % 9;
    const starLord = VIMSHOTTARI_DASHA_CYCLE[starIdx].lord;
    let at = n * NAK;
    for (let i = 0; i < 9; i++) {
      const sub = VIMSHOTTARI_DASHA_CYCLE[(starIdx + i) % 9];
      const end = at + (sub.years / 120) * NAK;
      const boundary = Math.ceil(at / 30 - 1e-9) * 30;
      if (boundary > at + 1e-9 && boundary < end - 1e-9) {
        out.push({ number: 0, start: at, end: boundary, starLord, subLord: sub.lord });
        out.push({ number: 0, start: boundary, end, starLord, subLord: sub.lord });
      } else {
        out.push({ number: 0, start: at, end, starLord, subLord: sub.lord });
      }
      at = end;
    }
  }
  return out.map((d, i) => ({ ...d, number: i + 1 }));
})();

/**
 * The moment, within one sidereal day from `from`, when the given KP-sidereal degree rises at the place.
 * Returns null where that degree never rises (polar latitudes).
 */
export function momentAscendantRises(degree: number, from: Date, latitude: number, longitude: number): Date | null {
  const kpAyan = calculateAyanamsha(from, 'KP');
  const ascAt = (t: number) => placidusCusps(new Date(t), latitude, longitude, kpAyan)[0];
  const diff = (t: number) => {
    const d = norm360(ascAt(t) - degree);
    return d > 180 ? d - 360 : d;
  };
  const step = 4 * 60_000;
  let t0 = from.getTime();
  let d0 = diff(t0);
  for (let t = t0 + step; t <= from.getTime() + 86_400_000 + step; t += step) {
    const d1 = diff(t);
    if (d0 < 0 && d1 >= 0 && d1 - d0 < 90) {
      let lo = t0, hi = t;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (diff(mid) < 0) lo = mid; else hi = mid;
      }
      return new Date((lo + hi) / 2);
    }
    t0 = t;
    d0 = d1;
  }
  return null;
}

export type KPVerdict = 'promised' | 'denied' | 'mixed';

export interface KPHoraryResult {
  /** 'number' when a horary number set the ascendant, otherwise the moment's own chart. */
  basis: 'number' | 'moment';
  horaryNumber?: number;
  /** True when the number's degree never rises here and the moment's chart was used instead. */
  numberFellBack?: boolean;
  analysis: KPAnalysis;
  cusp: number;
  cuspSubLord: PlanetName;
  subLordStarLord: PlanetName;
  /** Houses the sub lord signifies through its star lord (primary) and itself (secondary). */
  viaStarLord: number[];
  viaSelf: number[];
  yesHits: number[];
  noHits: number[];
  verdict: KPVerdict;
  ruling: RulingPlanets;
  /** True when the cusp sub lord or its star lord is among the ruling planets. */
  rulingConfirms: boolean;
}

export function kpHorary(opts: {
  topic: PrashnaTopic;
  queryTime: Date;
  latitude: number;
  longitude: number;
  timeZone?: string;
  planets: Record<PlanetName, PlanetPosition>;
  horaryNumber?: number;
}): KPHoraryResult {
  const { topic, queryTime, latitude, longitude, planets } = opts;
  let castAt = queryTime;
  let basis: KPHoraryResult['basis'] = 'moment';
  let numberFellBack = false;
  const n = opts.horaryNumber;
  if (n && Number.isInteger(n) && n >= 1 && n <= 249) {
    const rises = momentAscendantRises(KP_HORARY_TABLE[n - 1].start + 1e-6, queryTime, latitude, longitude);
    if (rises) {
      castAt = rises;
      basis = 'number';
    } else numberFellBack = true;
  }

  // Cusps from the cast moment; planets from the moment of the question.
  const analysis = calculateKPAnalysis(castAt, latitude, longitude, planets);
  const cusp = analysis.cusps[topic.house - 1];
  const cuspSubLord = cusp.kp.subLord;
  const subLordStarLord = analysis.planetKP[cuspSubLord].starLord;
  const viaStarLord = analysis.planetSignifies[subLordStarLord] ?? [];
  const viaSelf = analysis.planetSignifies[cuspSubLord] ?? [];

  // Star-lord significations carry the result (weight 2); the sub lord's own add confirmation (weight 1).
  const score = (houses: number[]) =>
    houses.reduce((s, h) => s + (viaStarLord.includes(h) ? 2 : 0) + (viaSelf.includes(h) ? 1 : 0), 0);
  const yesScore = score(topic.kpYes);
  const noScore = score(topic.kpNo);
  const yesHits = topic.kpYes.filter((h) => viaStarLord.includes(h) || viaSelf.includes(h));
  const noHits = topic.kpNo.filter((h) => viaStarLord.includes(h) || viaSelf.includes(h));
  const verdict: KPVerdict = yesScore > noScore && yesHits.length > 0 ? 'promised' : noScore > yesScore ? 'denied' : 'mixed';

  const ruling = calculateRulingPlanets(queryTime, latitude, longitude, opts.timeZone ?? 'UTC');
  const rulingConfirms = ruling.ordered.includes(cuspSubLord) || ruling.ordered.includes(subLordStarLord);

  return {
    basis,
    horaryNumber: basis === 'number' ? n : undefined,
    numberFellBack: numberFellBack || undefined,
    analysis,
    cusp: topic.house,
    cuspSubLord,
    subLordStarLord,
    viaStarLord,
    viaSelf,
    yesHits,
    noHits,
    verdict,
    ruling,
    rulingConfirms,
  };
}
