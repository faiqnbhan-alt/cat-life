import { assign } from '../ai/humanRunner';
import { PROPS } from '../config/props';
import { CATS } from '../config/cats';
import { guideTo } from './guide';
import { dist2, type World } from './world';
import type { GameEvents } from './events';
import type { Spot } from './types';

/** The first few minutes. One thing at a time, learned by doing it, in as few words as
 *  possible. Everything happens in the real house with the real people. */
export type StepId = 'look' | 'walk' | 'jump' | 'hello' | 'knock' | 'watch' | 'eat' | 'hide' | 'done';
export interface Step { id: StepId; title: string; keys: string[]; touch: string; /** Shown if the player is still here after a while. */ help: string }
export const STEPS: Step[] = [
  { id: 'look', title: 'Look around', keys: ['Mouse'], touch: 'Drag anywhere', help: 'Click the game first, then move the mouse' },
  { id: 'walk', title: 'Take a walk', keys: ['W', 'A', 'S', 'D'], touch: 'Use the joystick', help: 'The camera follows you by itself' },
  { id: 'jump', title: 'Jump', keys: ['Space'], touch: 'Tap Jump', help: 'You can jump onto sofas, tables and shelves' },
  { id: 'hello', title: 'Say good morning to Dhilah', keys: ['E'], touch: 'Tap Interact', help: 'Follow the paw prints and stand next to her' },
  { id: 'knock', title: 'Knock the vase off the table', keys: ['E'], touch: 'Tap Interact', help: 'Q picks a different thing when several are close' },
  { id: 'watch', title: 'Watch what Juwan does', keys: [], touch: '', help: 'Messes raise the chaos. Juwan brings it down again' },
  { id: 'eat', title: 'Time for breakfast', keys: ['E'], touch: 'Tap Interact', help: 'Follow the paw prints to the cat café' },
  { id: 'hide', title: 'Hide in a box', keys: ['C'], touch: 'Tap Hide', help: 'Stand beside the box first' },
  { id: 'done', title: 'You know the basics', keys: [], touch: '', help: '' },
];
export const FINISHED = 99;

export class Tutorial {
  t = 0; private turn = 0; private walked = 0; private last = { x: 0, z: 0 }; private ok = false; private rest = 0; private off: (() => void)[] = [];
  /** The object the player is asked to knock over. */
  prop: string | null = null;
  constructor(private w: World, public step = 0, private onEnd?: () => void) {
    const on = <K extends keyof GameEvents>(k: K, id: StepId, test: (e: GameEvents[K]) => boolean): void => { this.off.push(w.bus.on(k, (e) => { if (STEPS[this.step].id === id && test(e)) this.ok = true; })); };
    on('jump', 'jump', (e) => e.cat === w.player); on('interactedHuman', 'hello', (e) => e.player && e.human === 'dhilah');
    on('knocked', 'knock', (e) => e.player); on('broke', 'knock', (e) => e.player);
    on('messCleaned', 'watch', () => true); on('ate', 'eat', (e) => e.player); on('hid', 'hide', (e) => e.player);
    this.begin();
  }
  get id(): StepId { return STEPS[this.step].id; }
  /** Radians the player has turned the camera. */
  looked(by: number): void { this.turn += Math.abs(by); }
  skip(): void { this.close(); }

  tick(dt: number): void {
    const w = this.w, c = w.cat; this.t += dt; w.nextEvent = Math.max(w.nextEvent, w.clock + 25); w.progress.tutorial = this.step + 1;
    this.walked += Math.hypot(c.pos.x - this.last.x, c.pos.z - this.last.z); this.last = { x: c.pos.x, z: c.pos.z };
    if (this.id === 'look' && this.turn > 1) this.ok = true;
    if (this.id === 'walk' && this.walked > 2) this.ok = true;
    if (this.step <= 3) this.callDhilah();
    if (this.id === 'knock' && this.prop && w.props.get(this.prop)?.status !== 'home' && !this.ok && this.t > 1) this.pickProp();
    if (this.id === 'watch') this.watchJuwan();
    if (this.id === 'done') { if (this.t > 9) this.close(); return; }
    // A short pause after each success, so the player can enjoy it.
    if (this.ok) { this.rest += dt; if (this.rest > (this.id === 'watch' ? 1.6 : 1)) this.next(); }
  }
  private next(): void { this.step++; this.begin(); if (this.id === 'done') { this.w.setCool(this.w.cat, 'missing', 60); this.w.progress.tutorial = FINISHED; this.w.bus.emit('tutorialDone', {}); } }
  private begin(): void {
    const w = this.w, c = w.cat; this.t = 0; this.ok = false; this.rest = 0; this.turn = 0; this.walked = 0; this.last = { x: c.pos.x, z: c.pos.z }; guideTo(w, null);
    if (this.id === 'hello') guideTo(w, w.humans.dhilah.pos, { who: w.humans.dhilah });
    if (this.id === 'knock') this.pickProp();
    if (this.id === 'watch') guideTo(w, null);
    if (this.id === 'eat') { c.needs.hunger = Math.min(c.needs.hunger, 52); for (const b of w.bowls) if (b.kind === 'food') b.level = Math.max(b.level, 60); this.lead(w.bowls.filter((b) => b.kind === 'food').map((b) => b.spot)); }
    if (this.id === 'hide') this.lead(w.spots.filter((s) => s.kind === 'hide' && s.hideType === 'box'));
  }
  private lead(spots: Spot[]): void {
    const w = this.w, free = spots.filter((s) => s.catApproach && !w.spotTaken(s, w.player)).sort((a, b) => dist2(a.pos, w.cat.pos) - dist2(b.pos, w.cat.pos))[0];
    if (free) guideTo(w, free.pos, { spot: free });
  }
  private pickProp(): void {
    const w = this.w, all = [...w.props.values()].filter((p) => p.status === 'home' && PROPS[p.type].breakAt !== null && p.home.y > 0.3 && p.home.y < 0.75);
    const best = all.sort((a, b) => dist2(a.pos, w.cat.pos) - (a.type === 'vase' ? 3 : 0) - (dist2(b.pos, w.cat.pos) - (b.type === 'vase' ? 3 : 0)))[0]; this.prop = best?.id ?? null; if (best) guideTo(w, best.pos);
  }
  /** Dhilah comes to the living room, so the first friend is never far away. */
  private callDhilah(): void {
    const w = this.w, h = w.humans.dhilah; if (h.task?.kind === 'morning') return; const to = w.nav.human.nearest(-3.3, 3.6); if (!to) return;
    assign(w, h, { kind: 'morning', state: 'Idle', anim: 'wave', pri: 29, at: to, dur: 120, look: () => ({ x: w.cat.pos.x, y: 0.3, z: w.cat.pos.z }), start: () => w.say(h, `Good morning, ${CATS[w.player].name}!`, 'happy', 4), tick: (_d, t) => { if (h.task && t > 3) h.task.anim = 'stand'; h.yaw = Math.atan2(w.cat.pos.x - h.pos.x, w.cat.pos.z - h.pos.z); return this.step > 3; } }, true);
  }
  /** Makes sure there is something to clean and that Juwan knows about it. */
  private watchJuwan(): void {
    const w = this.w; if (this.t < 1.5) return; let m = w.messes.find((q) => q.byPlayer);
    if (!m && !this.ok && this.t < 3) { const p = this.prop ? w.props.get(this.prop) : null, at = w.nav.cat.nearest(p?.pos.x ?? w.cat.pos.x, p?.pos.z ?? w.cat.pos.z + 0.6); if (at) m = w.addMess('spill', at.x, at.z, w.player, true); }
    if (m) { m.known = true; if (!w.guide) guideTo(w, w.humans.juwan.pos, { who: w.humans.juwan }); if (w.guide) w.guide.trail = []; }
    if (this.t > 45) this.ok = true;
  }
  private close(): void { for (const f of this.off) f(); this.off = []; guideTo(this.w, null); this.w.progress.tutorial = FINISHED; this.w.tutorial = null; this.onEnd?.(); }
}
