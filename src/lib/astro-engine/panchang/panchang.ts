import * as Astronomy from 'astronomy-engine';
import { calculateLahiriAyanamsha } from '../core/ayanamsha.ts';
import { apparentBody, earthTilt, norm360 } from '../core/precision.ts';
import { calculateSolarDay, calculateDayMuhurats } from './solar-day.ts';
import { getNakshatraPlacement } from '../core/nakshatra.ts';
import type { PanchangResult, PlanetName } from '../types.ts';

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashti',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dvadashi',
  'Trayodashi',
  'Chaturdashi',
  'Purnima', // 15
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashti',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dvadashi',
  'Trayodashi',
  'Chaturdashi',
  'Amavasya', // 30
];

const VARA_INFO: Array<{ name: string; lord: PlanetName }> = [
  { name: 'Ravivara (Sunday)', lord: 'Sun' },
  { name: 'Somavara (Monday)', lord: 'Moon' },
  { name: 'Mangalavara (Tuesday)', lord: 'Mars' },
  { name: 'Budhavara (Wednesday)', lord: 'Mercury' },
  { name: 'Guruvara (Thursday)', lord: 'Jupiter' },
  { name: 'Shukravara (Friday)', lord: 'Venus' },
  { name: 'Shanivara (Saturday)', lord: 'Saturn' },
];

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shoola', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti'
];

const KARANA_NAMES = [
  'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti',
  'Shakuni', 'Chatushpada', 'Naga', 'Kintughna'
];

/** Sidereal (Lahiri) longitudes of the Sun and Moon, apparent, mean equinox of date. */
function sunMoon(date: Date): { sun: number; moon: number } {
  const ayanamsha = calculateLahiriAyanamsha(date);
  const dpsi = earthTilt(date).dpsi;
  return {
    sun: norm360(apparentBody(Astronomy.Body.Sun, date).longitude - dpsi - ayanamsha),
    moon: norm360(apparentBody(Astronomy.Body.Moon, date).longitude - dpsi - ayanamsha),
  };
}

type Limb = 'tithi' | 'nakshatra' | 'yoga' | 'karana';
const STEP: Record<Limb, number> = { tithi: 12, nakshatra: 360 / 27, yoga: 360 / 27, karana: 6 };
/** Mean daily motion of each limb's angle, degrees/day (for the first guess only). */
const MEAN_RATE: Record<Limb, number> = { tithi: 12.19, nakshatra: 13.18, yoga: 14.17, karana: 12.19 };
const angleOf = (limb: Limb, sm: { sun: number; moon: number }) =>
  limb === 'nakshatra' ? sm.moon : limb === 'yoga' ? norm360(sm.sun + sm.moon) : norm360(sm.moon - sm.sun);
const wrap180 = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

/**
 * The instant the limb (tithi / nakshatra / yoga / karana) running at `date` ends: the next multiple
 * of its step (12°, 13°20′, 13°20′, 6°) of Moon − Sun, Moon, Sun + Moon, Moon − Sun. Newton
 * iteration on the ephemeris (all four angles increase monotonically), to under a second.
 */
export function limbEnd(limb: Limb, date: Date): Date {
  const step = STEP[limb];
  const a0 = angleOf(limb, sunMoon(date));
  const target = norm360((Math.floor(a0 / step) + 1) * step);
  const DAY = 86_400_000;
  let t = date.getTime() + (norm360(target - a0) / MEAN_RATE[limb]) * DAY;
  for (let i = 0; i < 10; i++) {
    const a = angleOf(limb, sunMoon(new Date(t)));
    const a2 = angleOf(limb, sunMoon(new Date(t + 600_000)));
    const rate = wrap180(a2 - a) / 600_000; // degrees per ms
    const dt = wrap180(target - a) / rate;
    t += dt;
    if (Math.abs(dt) < 500) break;
  }
  return new Date(Math.round(t));
}

function tithiAt(date: Date) {
  const sm = sunMoon(date);
  const idx = Math.floor(norm360(sm.moon - sm.sun) / 12) % 30;
  return { number: idx + 1, name: TITHI_NAMES[idx], paksha: (idx < 15 ? 'Shukla' : 'Krishna') as 'Shukla' | 'Krishna' };
}

/**
 * Panchang for an instant at a place. Limbs are those running at `date`; each carries `endsAt`.
 * `udayaTithi` is the tithi current at the local sunrise of the Vedic day containing `date` — the
 * tithi that names the civil day in the calendars. Sunrise convention: see solar-day.ts.
 */
export function calculatePanchang(
  date: Date,
  latitude: number = 28.6139,
  longitude: number = 77.209,
  timeZone: string = 'UTC'
): PanchangResult {
  const ayanamsha = calculateLahiriAyanamsha(date);
  const dpsi = earthTilt(date).dpsi;

  // Apparent tropical coordinates (mean equinox of date), consistent with the natal ephemeris
  const sunTropLong = norm360(apparentBody(Astronomy.Body.Sun, date).longitude - dpsi);
  const moonTropLong = norm360(apparentBody(Astronomy.Body.Moon, date).longitude - dpsi);

  // The Vedic day runs sunrise to sunrise at the observer's location
  const solarDay = calculateSolarDay(date, latitude, longitude, timeZone);
  const dayMuhurats = calculateDayMuhurats(solarDay);
  const hhmm = (d: Date) =>
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(d);
  const span = (x: { start: Date; end: Date }) => ({ start: hhmm(x.start), end: hhmm(x.end) });

  // Sidereal coordinates
  const sunSidLong = ((sunTropLong - ayanamsha) % 360 + 360) % 360;
  const moonSidLong = ((moonTropLong - ayanamsha) % 360 + 360) % 360;

  // 1. Tithi: (Moon - Sun) % 360 / 12
  let tithiDiff = (moonSidLong - sunSidLong + 360) % 360;
  const tithiIndex = Math.floor(tithiDiff / 12); // 0..29
  const tithiNumber = tithiIndex + 1;
  const tithiName = TITHI_NAMES[tithiIndex];
  const paksha: 'Shukla' | 'Krishna' = tithiIndex < 15 ? 'Shukla' : 'Krishna';
  const tithiPercentageElapsed = ((tithiDiff % 12) / 12) * 100;

  // 2. Vara (Weekday)
  const dayOfWeek = solarDay.weekday; // 0 = Sunday, sunrise-based
  const vara = VARA_INFO[dayOfWeek];

  // 3. Nakshatra
  const moonNakPlacement = getNakshatraPlacement(moonSidLong);

  // 4. Yoga: (Sun + Moon) % 360 / (360 / 27)
  const yogaAngle = (sunSidLong + moonSidLong) % 360;
  const yogaIndex = Math.floor(yogaAngle / (360 / 27));
  const yogaNumber = yogaIndex + 1;
  const yogaName = YOGA_NAMES[Math.min(yogaIndex, 26)];

  // 5. Karana: half of a tithi (6 degrees)
  const karanaIndex = Math.floor(tithiDiff / 6);
  let karanaName: string;
  if (karanaIndex === 0) karanaName = 'Kintughna';
  else if (karanaIndex >= 57) {
    const fixedKaranas = ['Shakuni', 'Chatushpada', 'Naga'];
    karanaName = fixedKaranas[karanaIndex - 57];
  } else {
    karanaName = KARANA_NAMES[(karanaIndex - 1) % 7];
  }

  return {
    date,
    tithi: {
      number: tithiNumber,
      name: tithiName,
      paksha,
      percentageElapsed: Math.round(tithiPercentageElapsed),
      endsAt: limbEnd('tithi', date),
    },
    udayaTithi: { ...tithiAt(solarDay.sunrise), at: solarDay.sunrise },
    vara,
    nakshatra: {
      name: moonNakPlacement.nakshatra.name,
      number: moonNakPlacement.nakshatra.index + 1,
      lord: moonNakPlacement.nakshatra.lord,
      pada: moonNakPlacement.pada,
      endsAt: limbEnd('nakshatra', date),
    },
    yoga: {
      name: yogaName,
      number: yogaNumber,
      endsAt: limbEnd('yoga', date),
    },
    karana: {
      name: karanaName,
      number: karanaIndex + 1,
      endsAt: limbEnd('karana', date),
    },
    muhurats: {
      rahuKalam: span(dayMuhurats.rahuKalam),
      yamagandam: span(dayMuhurats.yamagandam),
      gulikaKalam: span(dayMuhurats.gulikaKalam),
      abhijitMuhurat: span(dayMuhurats.abhijitMuhurat),
    },
    solarDay,
    muhuratTimes: dayMuhurats,
  };
}
