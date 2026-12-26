import { describe, expect, it } from 'vitest';
import { buildHouse } from '../../src/environment/layout';
import { mergeByMaterial } from '../../src/environment/partGeometry';

describe('curtains that make room for cats', () => {
  it('every point of the cloth knows which way the room is', () => {
    const cloth = mergeByMaterial(buildHouse().parts).get('cloth'); expect(cloth).toBeDefined();
    const hang = cloth!.attributes.hang; expect(hang).toBeDefined(); expect(hang.count).toBe(cloth!.attributes.position.count);
    for (let i = 0; i < hang.count; i++) { expect(Math.hypot(hang.getX(i), hang.getY(i))).toBeCloseTo(1, 4); expect(Math.abs(hang.getZ(i))).toBeLessThan(0.2); }
  });
});
