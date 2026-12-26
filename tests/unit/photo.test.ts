import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createWorld, run } from './helpers';
import { FILMS, SUBJECTS, caption, fileName, inPicture, takePhoto, tint } from '../../src/game/photo';
import * as A from '../../src/interactions/catActions';
import { ACHIEVEMENTS } from '../../src/achievements/achievements';
import type { World } from '../../src/game/world';
import type { CatId } from '../../src/game/types';

const quiet = (): World => { const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; w.minutes = 600; run(w, 0.2); return w; };
const put = (w: World, id: CatId, x: number, y: number, z: number): void => { const c = w.cats[id]; A.setAction(w, c, null); c.arcs = []; c.pos = { x, y, z }; };
const far = (w: World): void => { put(w, 'bella', 6, 0, 13); put(w, 'tom', 6.5, 0, 13.4); put(w, 'simba', 5.5, 0, 13.4); };
const cam = (x: number, y: number, z: number, tx: number, ty: number, tz: number): THREE.PerspectiveCamera => { const c = new THREE.PerspectiveCamera(50, 16 / 9, 0.06, 130); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(true); return c; };

describe('films', () => {
  const px = (r: number, g: number, b: number): Uint8ClampedArray => new Uint8ClampedArray([r, g, b, 255]);
  it('leaves the picture alone without a film', () => { const d = px(12, 130, 240); tint(d, FILMS[0].matrix); expect([...d]).toEqual([12, 130, 240, 255]); });
  it('has a black and white film that really is', () => { const d = px(200, 40, 90); tint(d, FILMS.find((f) => f.id === 'mono')!.matrix); expect(d[0]).toBe(d[1]); expect(d[1]).toBe(d[2]); });
  it.each(FILMS.map((f) => f.id))('%s keeps light light, dark dark, and nothing see-through', (id) => { const m = FILMS.find((f) => f.id === id)!.matrix, w = px(255, 255, 255), k = px(0, 0, 0); tint(w, m); tint(k, m); expect(m).toHaveLength(20); for (const i of [0, 1, 2]) { expect(w[i]).toBeGreaterThan(190); expect(k[i]).toBeLessThan(60); } expect(w[3]).toBe(255); });
});
describe('what is in the picture', () => {
  it('sees the cat in front of the camera, not behind it, not through a wall', () => {
    const w = quiet(); far(w); put(w, 'bella', -3.5, 0, 3.6);
    expect(inPicture(w, cam(-3.5, 0.5, 5, -3.5, 0.2, 3.6))).toContain('bella'); expect(inPicture(w, cam(-3.5, 0.5, 5, -3.5, 0.2, 7))).not.toContain('bella');
    put(w, 'bella', 6.4, 0, -4.4); expect(inPicture(w, cam(-3.5, 0.5, 3, 6.4, 0.2, -4.4))).not.toContain('bella');
  });
  it('wants a portrait close enough to recognise', () => { const w = quiet(); far(w); put(w, 'tom', -3.5, 0, 3.6); expect(inPicture(w, cam(-3.5, 0.5, 5, -3.5, 0.2, 3.6))).toContain('tom'); expect(inPicture(w, cam(-3.5, 2.3, 5.4, -3.5, 0.2, 3.6))).not.toContain('tom'); });
  it.each(SUBJECTS.map((s) => s.id))('%s can be photographed', (id) => {
    const w = quiet(), near = cam(-3.5, 0.75, 5.2, -3.5, id === 'high' || id === 'mop' ? 0.75 : 0.2, 3.6); far(w); put(w, 'bella', -3.5, 0, 3.6);
    if (id === 'tom' || id === 'simba') put(w, id, -3.3, 0, 3.8);
    if (id === 'trio') { put(w, 'tom', -3.9, 0, 3.5); put(w, 'simba', -3.1, 0, 3.5); }
    if (id === 'asleep') { w.cats.bella.state = 'Sleep'; w.cats.bella.phase = 'do'; }
    if (id === 'boxed') w.cats.bella.hidden = w.spots.find((s) => s.kind === 'hide')!;
    if (id === 'high') w.cats.bella.pos.y = 0.8;
    if (id === 'mess') w.addMess('spill', -3.4, 3.4, 'bella', true);
    if (id === 'mop') { w.humans.juwan.carry = 'mop'; w.humans.juwan.pos = { x: -3.6, y: 0, z: 2.4 }; }
    if (id === 'stroke') { w.humans.dhilah.anim = 'pet'; w.humans.dhilah.pos = { x: -3.7, y: 0, z: 2.9 }; }
    if (id === 'garden') { put(w, 'bella', 2.5, 0, 12.6); run(w, 0.05); put(w, 'bella', 2.5, 0, 12.6); expect(inPicture(w, cam(2.5, 0.6, 14, 2.5, 0.2, 12.6))).toContain(id); return; }
    if (id === 'night') w.minutes = 23 * 60;
    expect(inPicture(w, near)).toContain(id);
  });
});
describe('taking it', () => {
  it('ticks each subject off once, with a little EXP', () => {
    const w = quiet(), c = cam(-3.5, 0.5, 5, -3.5, 0.2, 3.6); far(w); put(w, 'bella', -3.5, 0, 3.6); const a = w.progress.totalExp;
    expect(takePhoto(w, c)).toEqual(['bella']); const b = w.progress.totalExp; expect(b).toBeGreaterThan(a); expect(takePhoto(w, c)).toEqual([]); expect(w.progress.totalExp).toBe(b); expect(w.progress.counters.photos).toBe(2); expect(w.progress.sets.photos).toEqual(['bella']);
  });
  it('rewards a full enough album', () => { const w = quiet(), a = ACHIEVEMENTS.find((x) => x.id === 'photos')!; expect(a.goal).toBeLessThanOrEqual(SUBJECTS.length); w.bus.emit('photo', { subjects: SUBJECTS.map((s) => s.id) }); expect(w.progress.achievements.photos.done).toBe(true); expect(w.progress.unlocked).toContain(a.reward); });
  it('writes a caption and a plain file name', () => { const w = quiet(); expect(caption(w)).toMatch(/Bella/); expect(fileName(w)).toMatch(/^cat-life-bella-day-1-10-0\d\.jpg$/); });
});
