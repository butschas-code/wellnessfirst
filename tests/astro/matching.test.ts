/**
 * Ashtakoota (Guna Milan) against the standard tables (AstroSage / Jagannatha Hora convention),
 * koota by koota, plus Nadi/Bhakoot/Manglik cancellations and synastry aspect geometry.
 * Expected values are worked by hand from the published tables.
 */
import { describe, it, expect } from 'vitest';
import {
  calculateAshtakoota,
  calculateAshtakootaBothWays,
  yoniScore,
  YONI_ORDER,
  YONI_MATRIX,
  vashyaGroup,
  vashyaScore,
  grahaMaitriScore,
  GANA,
} from '../../src/lib/astro-engine/matching/ashtakoota.ts';
import { angularSeparation, findCrossContacts } from '../../src/lib/astro-engine/relational/synastry.ts';
import type { ComprehensiveKundliResult } from '../../src/lib/astro-engine/types.ts';

const scores = (r: ReturnType<typeof calculateAshtakoota>) =>
  Object.fromEntries(Object.entries(r.categories).map(([k, c]) => [k, c.obtainedScore]));

describe('Ashtakoota reference pairs', () => {
  it('bride Ashwini (Aries) × groom Bharani (Aries) = 33', () => {
    const r = calculateAshtakoota(5, 20);
    expect(scores(r)).toEqual({ varna: 1, vashya: 2, tara: 3, yoni: 2, grahaMaitri: 5, gana: 5, bhakoot: 7, nadi: 8 });
    expect(r.totalScore).toBe(33);
    expect(r.maxScore).toBe(36);
    expect(r.verdict).toBe('Excellent');
  });

  it('reversed roles change only the directional Gana (Deva bride/Manushya groom 5 vs 6)', () => {
    const r = calculateAshtakoota(20, 5);
    expect(r.categories.gana.obtainedScore).toBe(6);
    expect(r.totalScore).toBe(34);
  });

  it('bride Krittika (Taurus) × groom Rohini (Taurus): Nadi dosha cancelled (same sign, different nakshatra)', () => {
    const r = calculateAshtakoota(35, 45);
    expect(scores(r)).toEqual({ varna: 1, vashya: 2, tara: 3, yoni: 2, grahaMaitri: 5, gana: 0, bhakoot: 7, nadi: 8 });
    expect(r.categories.nadi.cancelled).toBe(true);
    expect(r.categories.nadi.rawScore).toBe(0);
    expect(r.doshas?.nadi).toMatchObject({ present: true, cancelled: true });
    expect(r.totalScore).toBe(28);
    expect(r.rawTotalScore).toBe(20);
  });

  it('Tara: Ashwini bride × Krittika groom = 1.5 (3rd one way, 8th the other)', () => {
    expect(calculateAshtakoota(5, 30).categories.tara.obtainedScore).toBe(1.5);
  });
});

describe('Nadi cancellation rules', () => {
  it('same nakshatra and same pada: full Nadi dosha', () => {
    const r = calculateAshtakoota(4, 6); // Ashwini pada 2 both
    expect(r.categories.nadi.obtainedScore).toBe(0);
    expect(r.categories.nadi.cancelled).toBeUndefined();
    expect(r.doshas?.nadi).toMatchObject({ present: true, cancelled: false });
  });
  it('same nakshatra, different pada (same sign): cancelled', () => {
    const r = calculateAshtakoota(1, 10);
    expect(r.categories.nadi.obtainedScore).toBe(8);
    expect(r.categories.nadi.cancelled).toBe(true);
  });
  it('same nakshatra, different sign (Krittika in Aries vs Taurus): cancelled', () => {
    const r = calculateAshtakoota(28, 32);
    expect(r.categories.nadi.cancelled).toBe(true);
    expect(r.categories.nadi.obtainedScore).toBe(8);
  });
  it('same Nadi, different sign and nakshatra: not cancelled', () => {
    // Ashwini (Adi, Aries) × Ardra (Adi, Gemini)
    const r = calculateAshtakoota(5, 70);
    expect(r.categories.nadi.obtainedScore).toBe(0);
    expect(r.doshas?.nadi.cancelled).toBe(false);
  });
});

describe('Bhakoot and its cancellations', () => {
  it('Aries × Scorpio (6/8) cancelled: same lord Mars', () => {
    const r = calculateAshtakoota(5, 215);
    expect(r.categories.bhakoot.cancelled).toBe(true);
    expect(r.categories.bhakoot.obtainedScore).toBe(7);
    expect(r.doshas?.bhakoot).toMatchObject({ present: true, cancelled: true });
  });
  it('Leo × Cancer (2/12) cancelled: Sun and Moon are mutual friends', () => {
    const r = calculateAshtakoota(125, 95);
    expect(r.categories.bhakoot.cancelled).toBe(true);
  });
  it('Leo × Sagittarius (5/9) cancelled: Sun and Jupiter are mutual friends', () => {
    expect(calculateAshtakoota(125, 245).categories.bhakoot.cancelled).toBe(true);
  });
  it('Aries × Virgo (6/8) stands: Mars and Mercury are not friends', () => {
    const r = calculateAshtakoota(5, 155);
    expect(r.categories.bhakoot.obtainedScore).toBe(0);
    expect(r.doshas?.bhakoot).toMatchObject({ present: true, cancelled: false });
  });
  it('Aries × Leo (trine, 5/9) is a Bhakoot dosha too; cancelled (Mars–Sun mutual friends)', () => {
    expect(calculateAshtakoota(5, 125).categories.bhakoot.cancelled).toBe(true);
  });
  it('Taurus × Capricorn (5/9): Venus–Saturn mutual friends cancel it', () => {
    expect(calculateAshtakoota(45, 285).categories.bhakoot.cancelled).toBe(true);
  });
  it('Gemini × Scorpio (6/8): Mercury–Mars not friends → 0', () => {
    expect(calculateAshtakoota(70, 215).categories.bhakoot.obtainedScore).toBe(0);
  });
  it('Aries × Libra (1/7) no dosha', () => {
    const r = calculateAshtakoota(5, 185);
    expect(r.categories.bhakoot.obtainedScore).toBe(7);
    expect(r.doshas?.bhakoot.present).toBe(false);
  });
});

describe('individual tables', () => {
  it('Yoni matrix is 14×14, symmetric, 4 on the diagonal, sworn enemies 0', () => {
    expect(YONI_MATRIX).toHaveLength(14);
    for (let i = 0; i < 14; i++) {
      expect(YONI_MATRIX[i]).toHaveLength(14);
      expect(YONI_MATRIX[i][i]).toBe(4);
      for (let j = 0; j < 14; j++) expect(YONI_MATRIX[i][j]).toBe(YONI_MATRIX[j][i]);
    }
    const enemies = [
      ['Horse', 'Buffalo'],
      ['Elephant', 'Lion'],
      ['Sheep', 'Monkey'],
      ['Serpent', 'Mongoose'],
      ['Dog', 'Deer'],
      ['Cat', 'Rat'],
      ['Cow', 'Tiger'],
    ];
    for (const [a, b] of enemies) expect(yoniScore(a, b)).toBe(0);
    // the only zeros are the seven enemy pairs
    let zeros = 0;
    for (let i = 0; i < 14; i++) for (let j = i + 1; j < 14; j++) if (YONI_MATRIX[i][j] === 0) zeros++;
    expect(zeros).toBe(7);
    expect(YONI_ORDER).toHaveLength(14);
  });

  it('Vashya groups incl. split Sagittarius and Capricorn', () => {
    expect(vashyaGroup(10)).toBe('Chatushpada'); // Aries
    expect(vashyaGroup(100)).toBe('Jalachara'); // Cancer
    expect(vashyaGroup(130)).toBe('Vanachara'); // Leo
    expect(vashyaGroup(220)).toBe('Keeta'); // Scorpio
    expect(vashyaGroup(245)).toBe('Manava'); // Sagittarius 5°
    expect(vashyaGroup(260)).toBe('Chatushpada'); // Sagittarius 20°
    expect(vashyaGroup(275)).toBe('Chatushpada'); // Capricorn 5°
    expect(vashyaGroup(290)).toBe('Jalachara'); // Capricorn 20°
    expect(vashyaGroup(310)).toBe('Manava'); // Aquarius
    expect(vashyaScore('Vanachara', 'Manava')).toBe(0);
    expect(vashyaScore('Chatushpada', 'Vanachara')).toBe(0.5);
    expect(vashyaScore('Manava', 'Jalachara')).toBe(0.5);
    expect(vashyaScore('Keeta', 'Keeta')).toBe(2);
    expect(calculateAshtakoota(290, 340).categories.vashya.obtainedScore).toBe(2); // Capricorn 2nd half × Pisces
  });

  it('Graha Maitri from natural friendships', () => {
    expect(grahaMaitriScore('Sun', 'Moon')).toBe(5); // friend–friend
    expect(grahaMaitriScore('Sun', 'Mercury')).toBe(4); // neutral–friend
    expect(grahaMaitriScore('Jupiter', 'Saturn')).toBe(3); // neutral–neutral
    expect(grahaMaitriScore('Moon', 'Mercury')).toBe(1); // friend–enemy
    expect(grahaMaitriScore('Mars', 'Mercury')).toBe(0.5); // enemy–neutral
    expect(grahaMaitriScore('Sun', 'Saturn')).toBe(0); // enemy–enemy
    expect(grahaMaitriScore('Venus', 'Venus')).toBe(5);
  });

  it('Gana table is directional (bride, groom)', () => {
    expect(GANA.Deva.Deva).toBe(6);
    expect(GANA.Manushya.Deva).toBe(6); // groom Deva, bride Manushya
    expect(GANA.Deva.Manushya).toBe(5); // bride Deva, groom Manushya
    expect(GANA.Rakshasa.Deva).toBe(1); // groom Deva, bride Rakshasa
    expect(GANA.Deva.Rakshasa).toBe(0); // bride Deva, groom Rakshasa
    expect(GANA.Manushya.Rakshasa).toBe(0);
    expect(GANA.Rakshasa.Manushya).toBe(0);
    expect(GANA.Rakshasa.Rakshasa).toBe(6);
  });
});

describe('totals', () => {
  it('every pair of nakshatra quarters stays within 0..36 and the total is the sum of the kootas', () => {
    const span = 360 / 108;
    for (let i = 0; i < 108; i += 1) {
      for (let j = 0; j < 108; j += 3) {
        const r = calculateAshtakoota(i * span + 1, j * span + 1);
        const cats = Object.values(r.categories);
        expect(cats.reduce((s, c) => s + c.maxScore, 0)).toBe(36);
        for (const c of cats) {
          expect(c.obtainedScore).toBeGreaterThanOrEqual(0);
          expect(c.obtainedScore).toBeLessThanOrEqual(c.maxScore);
        }
        expect(r.totalScore).toBeCloseTo(cats.reduce((s, c) => s + c.obtainedScore, 0), 9);
        expect(r.rawTotalScore!).toBeLessThanOrEqual(r.totalScore);
      }
    }
  });
});

describe('Manglik by matching', () => {
  it('both Manglik → cancelled by matching', () => {
    const r = calculateAshtakoota(5, 20, { brideManglik: true, groomManglik: true });
    expect(r.doshas?.manglik).toMatchObject({ present: true, cancelled: true, bride: true, groom: true });
  });
  it('one Manglik → present, not cancelled', () => {
    const r = calculateAshtakoota(5, 20, { brideManglik: true, groomManglik: false });
    expect(r.doshas?.manglik).toMatchObject({ present: true, cancelled: false });
  });
  it('status unknown → no Manglik entry', () => {
    expect(calculateAshtakoota(5, 20).doshas?.manglik).toBeUndefined();
  });
});

describe('both directions (roles not applicable)', () => {
  it('averages the two directions', () => {
    const r = calculateAshtakootaBothWays(5, 20);
    expect(r.aAsBride.totalScore).toBe(33);
    expect(r.bAsBride.totalScore).toBe(34);
    expect(r.averageTotal).toBe(33.5);
  });
});

/* ── Synastry geometry ── */

const fakeChart = (longs: Partial<Record<string, number>>): ComprehensiveKundliResult => {
  const planets: Record<string, unknown> = {};
  for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
    const l = longs[p] ?? 0;
    planets[p] = { siderealLongitude: l, sign: { index: Math.floor(l / 30) } };
  }
  return { planets, ascendant: { sign: { index: 0 } } } as unknown as ComprehensiveKundliResult;
};
// Spread the unused bodies so they don't form accidental aspects.
const base = { Sun: 3, Mercury: 47, Venus: 101, Mars: 152, Saturn: 203, Rahu: 254, Ketu: 74, Moon: 305, Jupiter: 337 };

describe('synastry contacts', () => {
  it('angular separation wraps to 0..180', () => {
    expect(angularSeparation(10, 350)).toBe(20);
    expect(angularSeparation(350, 10)).toBe(20);
    expect(angularSeparation(0, 240)).toBe(120);
    expect(angularSeparation(240, 0)).toBe(120);
    expect(angularSeparation(90, 270)).toBe(180);
  });

  const moonJup = (moonA: number, jupB: number) =>
    findCrossContacts(fakeChart({ ...base, Moon: moonA }), fakeChart({ ...base, Jupiter: jupB })).find(
      (c) => c.planetA === 'Moon' && c.contactPartnerPlanet === 'Jupiter'
    );

  it('Moon–Jupiter at 120° and 240° both count as trines; 0° as conjunction', () => {
    expect(moonJup(10, 130)?.aspect).toBe('Trine');
    expect(moonJup(130, 10)?.aspect).toBe('Trine'); // 240° the other way round
    expect(moonJup(355, 5)?.aspect).toBe('Conjunction'); // across 0° Aries
    expect(moonJup(10, 100)?.aspect).toBe('Square');
    expect(moonJup(10, 190)?.aspect).toBe('Opposition');
    expect(moonJup(10, 70)?.aspect).toBe('Sextile');
    expect(moonJup(10, 45)).toBeUndefined();
  });

  it('nodes count only by conjunction', () => {
    const c = findCrossContacts(fakeChart({ ...base, Venus: 100 }), fakeChart({ ...base, Rahu: 280 })).find(
      (x) => x.planetA === 'Venus' && x.contactPartnerPlanet === 'Rahu'
    );
    expect(c).toBeUndefined();
  });
});
