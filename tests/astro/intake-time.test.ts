/** Birth-time intake: clock-change nights, unreadable zones and pre-IST city times in India. */
import { describe, it, expect } from 'vitest';
import {
  checkLocalTime,
  offsetForLocal,
  getTimezoneOffsetHours,
  historicIndiaTime,
  resolveBirthOffset,
  TimeZoneError,
  type UserBirthProfile,
} from '../../src/scripts/astro-ui.ts';

describe('clock changes', () => {
  it('spring-forward gap: 01:30 on 28 Mar 2021 did not exist in London', () => {
    expect(checkLocalTime('Europe/London', '2021-03-28', '01:30')).toEqual({ kind: 'gap', earlier: 0, later: 1 });
    expect(offsetForLocal('Europe/London', '2021-03-28', '01:30')).toBe(0);
    expect(offsetForLocal('Europe/London', '2021-03-28', '01:30', 'later')).toBe(1);
  });
  it('fall-back overlap: 01:30 on 31 Oct 2021 happened twice in London', () => {
    expect(checkLocalTime('Europe/London', '2021-10-31', '01:30')).toEqual({ kind: 'ambiguous', earlier: 1, later: 0 });
  });
  it('normal times are unaffected', () => {
    expect(checkLocalTime('Europe/London', '2021-10-31', '03:30')).toEqual({ kind: 'normal', earlier: 0, later: 0 });
    expect(checkLocalTime('America/New_York', '2021-03-14', '02:30').kind).toBe('gap');
    expect(offsetForLocal('America/New_York', '2021-07-01', '12:00')).toBe(-4);
    expect(offsetForLocal('UTC', '2021-07-01', '12:00')).toBe(0);
  });
  it('an unreadable zone throws instead of silently using UTC', () => {
    expect(() => getTimezoneOffsetHours('Bogus/Zone', new Date())).toThrow(TimeZoneError);
    expect(() => getTimezoneOffsetHours('', new Date())).toThrow(TimeZoneError);
  });
});

describe('pre-IST India', () => {
  const p = (lat: number, lon: number, birthDate: string, extra: Partial<UserBirthProfile> = {}): UserBirthProfile => ({
    name: '', birthDate, birthTime: '10:00', isTimeUnknown: false, cityName: '', latitude: lat, longitude: lon, timezone: 5.5, ianaTimezone: 'Asia/Kolkata', ...extra,
  });
  it('Pune 1950 → Bombay Time (+4:51), unless IST was chosen', () => {
    expect(historicIndiaTime(18.52, 73.85, 'Asia/Kolkata', '1950-05-01')?.label).toBe('Bombay Time');
    expect(resolveBirthOffset(p(18.52, 73.85, '1950-05-01'))).toBeCloseTo(4.85, 6);
    expect(resolveBirthOffset(p(18.52, 73.85, '1950-05-01', { useIST: true }))).toBe(5.5);
  });
  it('Kolkata 1947 → Calcutta Time (+5:53:20); 1948 onwards IST', () => {
    expect(resolveBirthOffset(p(22.57, 88.36, '1947-03-01'))).toBeCloseTo(5 + 53 / 60 + 20 / 3600, 6);
    expect(resolveBirthOffset(p(22.57, 88.36, '1948-03-01'))).toBe(5.5);
  });
  it('Delhi 1950 and Mumbai 1956 use the zone data', () => {
    expect(historicIndiaTime(28.6, 77.2, 'Asia/Kolkata', '1950-05-01')).toBeNull();
    expect(resolveBirthOffset(p(19.07, 72.88, '1956-01-01'))).toBe(5.5);
  });
  it('war-time 1942–45 is left to the zone data', () => {
    expect(historicIndiaTime(19.07, 72.88, 'Asia/Kolkata', '1943-06-01')).toBeNull();
  });
  it('no IANA zone → the stored offset', () => {
    expect(resolveBirthOffset(p(51.5, 0, '1990-01-01', { ianaTimezone: undefined, timezone: 2 }))).toBe(2);
  });
});
