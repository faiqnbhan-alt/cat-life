import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { BREATH, startHideSeek, throwBell } from '../../src/ai/hideSeek';
import { hide, setAction } from '../../src/interactions/catActions';
import { dist2, type World } from '../../src/game/world';
import { EXP, HIDE_SEEK as K } from '../../src/config/balance';
import { CAT_IDS, HUMAN_IDS } from '../../src/game/types';

/** Bella in the TV box, Dhilah looking for her from across the room. */
const game = (): World => {
  const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; w.minutes = 600; w.tutorial = null; const c = w.cat, s = w.spotById['boxLiving2:hide0'];
  for (const o of CAT_IDS) if (o !== 'bella') w.cats[o].pos = { x: 6, y: 0, z: -5 }; for (const h of HUMAN_IDS) if (h !== 'dhilah') { w.humans[h].pos = { x: 6.5, y: 0, z: 12 }; w.humans[h].task = { kind: 'busy', state: 'Idle', anim: 'stand', pri: 200, dur: 9999 }; }
  w.humans.dhilah.pos = { x: -2, y: 0, z: 1.5 }; startHideSeek(w, 'dhilah'); c.pos = { ...s.pos }; setAction(w, c, hide(w, c, s, 9999)); run(w, 1); w.hs.t = 0.01; run(w, 0.1); expect(w.hs.phase).toBe('seek'); return w;
};
/** Sends the seeker to look exactly where the cat is. */
const lookHere = (w: World): void => { const s = w.cat.hidden!; w.hs.checked = w.spots.filter((q) => q.kind === 'hide' && q !== s).map((q) => q.id); w.hs.suspect = null; w.humans.dhilah.pos = { x: s.humanApproach!.x, y: 0, z: s.humanApproach!.z }; w.humans.dhilah.task = null; };
const checking = (w: World): boolean => w.humans.dhilah.task?.kind === 'hs.seek' && w.humans.dhilah.phase === 'do';

describe('holding your breath', () => {
  it('is how you survive somebody looking right at you', () => {
    const w = game(); let close = 0; w.bus.on('closeCall', () => close++); lookHere(w); run(w, K.checkSeconds + 1.5, () => { w.input.hold = checking(w); }); expect(w.hs.phase).toBe('seek'); expect(close).toBe(1); expect(w.hs.close).toBe(1);
  });
  it('fails if you do nothing', () => { const w = game(); lookHere(w); run(w, K.checkSeconds + 1.5); expect(w.hs.phase).toBe('lost'); });
  it('forgives a slow start, but not half the time', () => {
    const after = (late: number): string => { const w = game(); lookHere(w); let t = 0; run(w, K.checkSeconds + 1.5, () => { if (checking(w)) t += 1 / 30; w.input.hold = checking(w) && t > late; }); return w.hs.phase; };
    expect(after(0.5)).toBe('seek'); expect(after(K.checkSeconds * 0.6)).toBe('lost');
  });
  it('runs out, and the gasp gives you away', () => {
    const w = game(); let heard = 0; w.bus.on('noise', (e) => { if (e.cause === 'gasp') heard++; }); w.humans.dhilah.pos = { x: 6, y: 0, z: 3 }; w.input.hold = true; run(w, BREATH.seconds - 0.4); expect(heard).toBe(0); expect(w.hs.breath).toBeLessThan(0.2); run(w, 1); expect(heard).toBe(1);
    w.input.hold = false; run(w, 6); expect(w.hs.breath).toBeGreaterThan(0.95);
  });
  it('gets harder in the same place and never works three times', () => { const w = game(); for (let i = 0; i < 3; i++) { expect(w.hs.phase, `look ${i + 1}`).toBe('seek'); w.hs.breath = 1; lookHere(w); for (let k = 0; k < 200 && w.hs.phase === 'seek' && w.hs.close === i; k++) { run(w, 0.03); w.input.hold = checking(w); } w.input.hold = false; } expect(w.hs.phase).toBe('lost'); expect(w.hs.close).toBe(2); });
  it('tells the player when it matters', () => { const w = game(); lookHere(w); let said = false; run(w, 2, () => { if (w.hs.near) said = true; }); expect(said).toBe(true); });
});
describe('the jingle bell', () => {
  it('lures the seeker away from you', () => {
    const w = game(), h = w.humans.dhilah, c = w.cat; let lured = false; expect(w.hs.bells).toBe(2); expect(throwBell(w, Math.PI)).toBe(true); expect(w.hs.bells).toBe(1); const to = { ...w.hs.bell!.to }; expect(dist2(to, c.pos)).toBeGreaterThan(1.2);
    run(w, 8, () => { if (h.task?.kind === 'hs.lured' && h.phase === 'do' && dist2(h.pos, to) < 0.8) lured = true; }); expect(lured).toBe(true); expect(w.hs.phase).toBe('seek');
  });
  it('never flies through a wall', () => { const w = game(); for (let i = 0; i < 12; i++) { w.hs.bells = 2; throwBell(w, i * 0.52); const to = w.hs.bell!.to; expect(w.nav.cat.ok(to.x, to.z)).toBe(true); expect(w.col.canSee({ x: w.cat.pos.x, y: 0.7, z: w.cat.pos.z }, { x: to.x, y: 0.7, z: to.z })).toBe(true); } });
  it('is limited, and only for the game', () => { const w = game(); throwBell(w, 0); throwBell(w, 0); expect(throwBell(w, 0)).toBe(false); w.hs.phase = 'off'; w.hs.bells = 2; expect(throwBell(w, 0)).toBe(false); });
});
describe('sneaking', () => {
  const seenAt = (d: number, crouch: boolean): boolean => { const w = game(), h = w.humans.dhilah; setAction(w, w.cat, null); w.cat.hidden = null; w.cat.pos = { x: -2, y: 0, z: 3.5 }; h.pos = { x: -2, y: 0, z: 3.5 - d }; h.yaw = 0; w.cat.crouch = crouch; return w.humanSees(h, w.cat, K.sightRange, K.fov); };
  it('makes a crouching cat harder to spot', () => { expect(seenAt(4.4, false)).toBe(true); expect(seenAt(4.4, true)).toBe(false); expect(seenAt(2, true)).toBe(true); });
  it('makes running loud', () => {
    const suspects = (run_: boolean): number => { const w = game(), c = w.cat, h = w.humans.dhilah; let n = 0; setAction(w, c, null); c.hidden = null; c.pos = { x: -3, y: 0, z: 5.2 }; h.pos = { x: 0.4, y: 0, z: 0 }; w.bus.on('noise', (e) => { if (e.cause === 'running') n++; }); w.input.x = 1; w.input.run = run_; run(w, 0.9); return n; };
    expect(suspects(true)).toBeGreaterThan(0); expect(suspects(false)).toBe(0);
  });
});
it('pays extra for close calls', () => { const pay = (close: number): number => { const w = game(); for (const n in w.cat.needs) w.cat.needs[n as 'hunger'] = 40; const a = w.progress.totalExp; w.hs.close = close; w.hs.t = 0.001; w.humans.dhilah.pos = { x: 6, y: 0, z: 3 }; run(w, 0.2); expect(w.hs.phase).toBe('won'); return w.progress.totalExp - a; }; expect(pay(0)).toBe(EXP.hideWin); expect(pay(2)).toBe(EXP.hideWin + 2 * EXP.closeCall); });
