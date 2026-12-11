import type { PlanetPosition, AscendantInfo, ZodiacSignName, PlanetName } from '../types.ts';
import { ZODIAC_SIGNS } from './constants.ts';
import { formatDegreesToDMS } from './ayanamsha.ts';
import { calculateAscendant } from './ascendant.ts';
import { calculateSolarDay } from '../panchang/solar-day.ts';

export interface UpagrahaTiming {
  /** Start and end of the ruling planet's eighth of the day (or night). */
  start: Date;
  end: Date;
  /** The instant whose rising degree gives the upagraha (start, or middle for Mandi). */
  at: Date;
  isDay: boolean;
  /** 1..8: which eighth of the day/night. */
  part: number;
  lord: PlanetName;
}

export interface UpagrahaItem {
  name: string;
  sanskrit: string;
  longitude: number;
  sign: ZodiacSignName;
  degreeInSign: number;
  formattedDegree: string;
  house: number;
  /** Present for the time-based upagrahas (Gulika, Mandi, Kala, Mrityu, Ardhaprahara, Yamaghantaka). */
  timing?: UpagrahaTiming;
}

export interface UpagrahaResult {
  gulika: UpagrahaItem;
  mandi: UpagrahaItem;
  kala: UpagrahaItem;
  mrityu: UpagrahaItem;
  ardhaprahara: UpagrahaItem;
  yamaghantaka: UpagrahaItem;
  dhuma: UpagrahaItem;
  vyatipata: UpagrahaItem;
  parivesha: UpagrahaItem;
  indrachapa: UpagrahaItem;
  upaketu: UpagrahaItem;
}

export interface UpagrahaContext {
  latitude: number;
  longitude: number;
  /** UTC offset in hours at the place (used for the local weekday of sunrise), or an IANA zone. */
  timezone: number | string;
}

/** Weekday lords in weekday order, index 0 = Sunday. */
const WEEKDAY_LORD: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/**
 * The eighth of the day or night ruled by `lord`, BPHS ch. 3 / Phaladeepika ch. 25:
 * the day (sunrise→sunset) and night (sunset→next sunrise) are each divided into 8 equal parts.
 * Day parts are ruled in weekday order starting from the weekday lord; night parts start from the
 * lord 5th from the weekday lord. The 8th part has no lord.
 */
export function upagrahaSegment(birth: Date, ctx: UpagrahaContext, lord: PlanetName) {
  const solar = calculateSolarDay(birth, ctx.latitude, ctx.longitude, typeof ctx.timezone === 'string' ? ctx.timezone : 'UTC');
  const weekday = typeof ctx.timezone === 'string'
    ? solar.weekday
    : new Date(solar.sunrise.getTime() + ctx.timezone * 3_600_000).getUTCDay();
  const isDay = birth.getTime() < solar.sunset.getTime();
  const from = isDay ? solar.sunrise : solar.sunset;
  const to = isDay ? solar.sunset : solar.nextSunrise;
  const first = isDay ? weekday : (weekday + 4) % 7;
  const idx = (WEEKDAY_LORD.indexOf(lord) - first + 7) % 7; // 0..6
  const len = (to.getTime() - from.getTime()) / 8;
  const start = new Date(from.getTime() + idx * len);
  return { start, end: new Date(start.getTime() + len), isDay, part: idx + 1, weekday, solar };
}

/**
 * Upagrahas (BPHS ch. 3).
 *
 * Time-based (needs place): the sidereal ascendant at a moment inside the ruling planet's eighth —
 *   Gulika = Saturn's part, at its START; Mandi = Saturn's part, at its MIDDLE (Jagannatha Hora's
 *   default convention; some authors use the end, or treat Gulika and Mandi as one point).
 *   Kala (Sun), Mrityu (Mars), Ardhaprahara (Mercury), Yamaghantaka (Jupiter): at the START of
 *   their parts, as JHora.
 * Sun-based (Aprakasha grahas): Dhuma = Sun + 133°20′, Vyatipata = 360° − Dhuma,
 *   Parivesha = Vyatipata + 180°, Indrachapa = 360° − Parivesha, Upaketu = Indrachapa + 16°40′.
 *
 * Without a place context the time-based points use latitude/longitude 0 and UTC — pass `ctx`.
 */
export function calculateUpagrahas(
  sunPosition: PlanetPosition,
  ascendant: AscendantInfo,
  birthDate: Date,
  ctx: UpagrahaContext = { latitude: 0, longitude: 0, timezone: 0 }
): UpagrahaResult {
  const sunLong = sunPosition.siderealLongitude;
  const ascSignIdx = ascendant.sign.index;

  function makeItem(name: string, sanskrit: string, long: number, timing?: UpagrahaTiming): UpagrahaItem {
    const norm = ((long % 360) + 360) % 360;
    const signIdx = Math.floor(norm / 30) % 12;
    const degInSign = norm - signIdx * 30;
    return {
      name,
      sanskrit,
      longitude: norm,
      sign: ZODIAC_SIGNS[signIdx].name,
      degreeInSign: degInSign,
      formattedDegree: formatDegreesToDMS(degInSign),
      house: ((signIdx - ascSignIdx + 12) % 12) + 1,
      ...(timing ? { timing } : {}),
    };
  }

  const timed = (name: string, sanskrit: string, lord: PlanetName, at: 'start' | 'middle') => {
    const seg = upagrahaSegment(birthDate, ctx, lord);
    const t = at === 'start' ? seg.start : new Date((seg.start.getTime() + seg.end.getTime()) / 2);
    const asc = calculateAscendant(t, ctx.latitude, ctx.longitude).siderealLongitude;
    return makeItem(name, sanskrit, asc, { start: seg.start, end: seg.end, at: t, isDay: seg.isDay, part: seg.part, lord });
  };

  const dhumaLong = sunLong + 133 + 1 / 3; // 4 signs 13° 20'
  const vyatipataLong = 360 - dhumaLong;
  const pariveshaLong = vyatipataLong + 180;
  const indrachapaLong = 360 - pariveshaLong;
  const upaketuLong = indrachapaLong + 16 + 2 / 3;

  return {
    gulika: timed('Gulika', 'Gulika', 'Saturn', 'start'),
    mandi: timed('Mandi', 'Māndi', 'Saturn', 'middle'),
    kala: timed('Kala', 'Kāla', 'Sun', 'start'),
    mrityu: timed('Mrityu', 'Mṛtyu', 'Mars', 'start'),
    ardhaprahara: timed('Ardhaprahara', 'Ardhaprahara', 'Mercury', 'start'),
    yamaghantaka: timed('Yamaghantaka', 'Yamaghaṇṭaka', 'Jupiter', 'start'),
    dhuma: makeItem('Dhuma', 'Dhūma', dhumaLong),
    vyatipata: makeItem('Vyatipata', 'Vyatīpāta', vyatipataLong),
    parivesha: makeItem('Parivesha', 'Pariveṣa', pariveshaLong),
    indrachapa: makeItem('Indrachapa', 'Indracāpa', indrachapaLong),
    upaketu: makeItem('Upaketu', 'Upaketu', upaketuLong),
  };
}
