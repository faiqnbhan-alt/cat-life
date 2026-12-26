import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { inSight, look } from '../../src/game/sight';

describe('who the camera can see', () => {
  it('keeps everybody in or just outside the picture, and drops the rest', () => {
    const c = new THREE.PerspectiveCamera(55, 0.5, 0.06, 130); c.position.set(1, 0.6, 2); c.lookAt(1, 0.6, -5); c.updateMatrixWorld(); look(c);
    expect(inSight(1, 0.3, -2, 0.6)).toBe(true); expect(inSight(1, 0.3, 6, 0.6)).toBe(false); expect(inSight(7, 0.3, 0, 0.6)).toBe(false);
    // Half a body in the picture still counts, and so does somebody right beside the lens.
    expect(inSight(1 + 4 * Math.tan(THREE.MathUtils.degToRad(27.5)) * 0.5 + 0.4, 0.6, -2, 0.6)).toBe(true); expect(inSight(1.2, 0.6, 2.2, 0.6)).toBe(true);
    c.lookAt(1, 0.6, 9); c.updateMatrixWorld(); look(c); expect(inSight(1, 0.3, 6, 0.6)).toBe(true); expect(inSight(1, 0.3, -2, 0.6)).toBe(false);
  });
});
