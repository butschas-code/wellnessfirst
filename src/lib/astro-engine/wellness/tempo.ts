import type { ElementType, PlanetPosition } from '../types.ts';

export function calculateElementBalance(
  ascendantElement: ElementType,
  planets: Record<string, PlanetPosition>
): Record<ElementType, number> {
  const balance: Record<ElementType, number> = {
    Fire: 0,
    Earth: 0,
    Air: 0,
    Water: 0,
  };

  // Weight Ascendant heavily (2 points)
  balance[ascendantElement] += 2;

  // Weight Sun and Moon heavily (2 points each)
  balance[planets.Sun.sign.element] += 2;
  balance[planets.Moon.sign.element] += 2;

  // Other planets (1 point each)
  const remaining = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  for (const name of remaining) {
    const el = planets[name].sign.element;
    balance[el] += 1;
  }

  return balance;
}
