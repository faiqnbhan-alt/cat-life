import { describe, expect, it } from 'vitest';
import { axis, padEdges, pickFocus, PAD, PAD_NAMES } from '../../src/game/gamepad';
import { KEYS } from '../../src/config/keys';

const pad = (down: number[] = [], axes = [0, 0, 0, 0]): { buttons: { pressed: boolean; value: number }[]; axes: number[] } => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })), axes });
describe('controller', () => {
  it('ignores a stick that does not rest exactly in the middle', () => { expect(axis(0.12, -0.1)).toEqual({ x: 0, y: 0 }); });
  it('gives full speed at the edge and fine control near the middle', () => { const f = axis(1, 0), h = axis(0.5, 0); expect(f.x).toBeCloseTo(1); expect(h.x).toBeGreaterThan(0.1); expect(h.x).toBeLessThan(0.5); const d = axis(1, 1); expect(Math.hypot(d.x, d.y)).toBeCloseTo(1); });
  it('reports a button once, when it goes down', () => { const was = new Set<number>(); expect(padEdges(was, pad([0, 2]))).toEqual([0, 2]); expect(padEdges(was, pad([0, 2]))).toEqual([]); expect(padEdges(was, pad([2]))).toEqual([]); expect(padEdges(was, pad([0, 2]))).toEqual([0]); });
  it('gives every key in the list a button, or says plainly that it has none', () => { for (const k of KEYS) expect(PAD_NAMES[k.id] !== undefined || k.keysOnly, k.id).toBeTruthy(); const used = Object.values(PAD).flat(); expect(new Set(used).size).toBe(used.length); });
});
describe('moving through menus', () => {
  const r = (x: number, y: number, w = 100, h = 20) => ({ left: x, top: y, right: x + w, bottom: y + h });
  it('goes to the nearest button in that direction', () => { const list = [r(0, 0), r(0, 40), r(0, 80), r(200, 42)]; expect(pickFocus(list, 0, 'down')).toBe(1); expect(pickFocus(list, 1, 'right')).toBe(3); expect(pickFocus(list, 2, 'up')).toBe(1); expect(pickFocus(list, 3, 'left')).toBe(1); });
  it('does not skip small things at the left edge, like the new game screen has', () => { const list = [r(0, 0, 400, 60), r(0, 80, 20, 20), r(0, 120, 180, 44), r(200, 120, 90, 44)]; expect(pickFocus(list, 0, 'down')).toBe(1); expect(pickFocus(list, 1, 'down')).toBe(2); expect(pickFocus(list, 2, 'right')).toBe(3); expect(pickFocus(list, 3, 'up')).toBe(0); expect(pickFocus([list[0], list[2], list[3]], 0, 'down')).toBe(1); });
  it('starts at the first one, and wraps round at the end', () => { const list = [r(0, 0), r(0, 40)]; expect(pickFocus(list, -1, 'down')).toBe(0); expect(pickFocus(list, 1, 'down')).toBe(0); expect(pickFocus(list, 0, 'up')).toBe(1); expect(pickFocus([], -1, 'down')).toBe(-1); });
});
