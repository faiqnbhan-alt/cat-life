import { NEEDS, TIME, CHAOS } from '../config/balance';
import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { PROPS, propHalfHeight } from '../config/props';
import { HEAVY } from '../config/skills';
import type { Box } from '../environment/builder';
import { buildHouse, roomAt, COLLECTIBLES, type House } from '../environment/layout';
import { makeDoors, type Door } from '../environment/doors';
import type { Guide } from './guide';
import type { Tutorial } from './tutorial';
import type { Treasure } from '../missions/stories';
import { CollisionWorld } from '../physics/collision';
import { NavGrid, type P2 } from '../ai/nav';
import { EventBus } from './events';
import { newProgress, type Progress } from '../progression/progress';
import type { CatAnim, CatId, CatState, HumanAnim, HumanId, HumanState, Mess, MessType, NeedId, Needs, RoomId, Spot, V3 } from './types';
import { CAT_IDS, HUMAN_IDS, NEED_IDS } from './types';

export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const angleTo = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.atan2(b.x - a.x, b.z - a.z);
export const turnTo = (cur: number, want: number, k: number): number => { let d = (want - cur) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return cur + d * Math.min(1, k); };

/** One thing a cat is doing. The player and the AI use exactly the same actions. */
export interface CatAction {
  kind: string; state: CatState; anim: CatAnim;
  /** Floor point to walk to first. */
  at: P2 | null;
  /** Exact place to end up, which may be on top of furniture. */
  to: V3 | null;
  yaw?: number; dur: number; run?: boolean;
  /** Moving target to chase instead of `at`. */
  track?: () => P2; reach?: number;
  look?: () => V3 | null;
  start?: () => void;
  /** Return true to finish early. */
  tick?: (dt: number, t: number) => boolean | void;
  end?: (done: boolean) => void;
  spot?: Spot;
  /** Player actions that last until they move. */
  hold?: boolean;
}
export interface Arc { from: V3; to: V3; t: number; dur: number; h: number; /** Creeping flat along the floor, not jumping. */ crawl?: boolean }
export interface Cat {
  id: CatId; pos: V3; vy: number; grounded: boolean; crouch: boolean; yaw: number; speed: number; dist: number;
  state: CatState; anim: CatAnim; animT: number;
  needs: Needs; rel: Record<HumanId, number>;
  action: CatAction | null; phase: 'go' | 'settle' | 'do'; actT: number;
  path: P2[] | null; pathI: number; repath: number; stuck: number;
  arcs: Arc[];
  cool: Record<string, number>; decideAt: number;
  hidden: Spot | null; room: RoomId;
  emote: { icon: string; until: number } | null;
  look: V3 | null; stepAcc: number; oneShot: { anim: CatAnim; until: number } | null;
  /** 0 to 1: something is right behind, so the tail goes up. */ tuck: number; /** 0 to 1: how fed up it looks. */ gloom: number;
  /** Which needs the player has been told about: 1 low, 2 urgent. */ told?: Partial<Record<NeedId, number>>;
  stats: Record<string, number>; follow: HumanId | null; zoom: number;
}
export type Carry = 'mop' | 'food' | 'phone' | 'wand' | 'prop' | 'cloth' | null;
export interface HumanTask {
  kind: string; state: HumanState; anim: HumanAnim; pri: number;
  at?: P2; seat?: Spot; yaw?: number; dur: number; run?: boolean; carry?: Carry;
  track?: () => P2; reach?: number; look?: () => V3 | null; goAnim?: HumanAnim;
  start?: () => void; tick?: (dt: number, t: number) => boolean | void; end?: (done: boolean) => void;
  next?: () => HumanTask | null;
}
export interface Human {
  id: HumanId; pos: V3; yaw: number; speed: number; dist: number;
  state: HumanState; anim: HumanAnim; animT: number;
  task: HumanTask | null; phase: 'go' | 'settle' | 'do'; taskT: number;
  path: P2[] | null; pathI: number; repath: number; stuck: number;
  seat: Spot | null; seatK: number; stand: P2 | null;
  carry: Carry; carryProp: string | null;
  say: { text: string; until: number; tone: string } | null;
  cool: Record<string, number>; room: RoomId; look: V3 | null; stepAcc: number; cleaned: number; cleaning: number | null;
}
export interface PropState {
  id: string; type: string; home: V3; homeYaw: number; pos: V3; speed: number;
  status: 'home' | 'displaced' | 'broken' | 'carried' | 'gone';
  lastCat: CatId | null; lastPlayer: boolean; touched: number; hits: number; respawnAt: number; counted: boolean; counted2: boolean;
  /** Read and cleared by the physics layer. */
  impulses: V3[]; reset: boolean; chased: number;
}
export interface Bowl { id: string; kind: 'food' | 'water'; level: number; spot: Spot; endless: boolean }
export interface HideSeek {
  phase: 'off' | 'count' | 'seek' | 'won' | 'lost'; seeker: HumanId; t: number; total: number; checked: string[]; suspect: P2 | null; seen: number; casual: boolean; checks: number; hint: string;
  /** 0 to 1. */ breath: number; /** Holding it right now. */ still: boolean; /** Cannot hold it again until then. */ gasp: number; /** Somebody is looking exactly here. */ near: boolean;
  close: number; /** How often each place was looked into with the cat inside. */ looked: Record<string, number>;
  bells: number; bell: { from: P2; to: P2; at: number; dur: number; rang: boolean } | null;
}
export interface Scar { x: number; y: number; z: number; yaw: number }
/** A claw mark on whatever is scratched from this spot. */
export function markAt(s: Spot): Scar {
  const flat = s.scratchType === 'carpet', k = flat ? 0.15 : 0.165, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  return { x: s.pos.x + fx * k + rand(-0.1, 0.1) * Math.abs(fz), y: flat ? 0.026 : rand(0.18, 0.36), z: s.pos.z + fz * k + rand(-0.1, 0.1) * Math.abs(fx), yaw: s.yaw };
}

export class World {
  house: House; col: CollisionWorld; camCol: CollisionWorld; nav: { cat: NavGrid; human: NavGrid };
  /** Heavy things that stand in the way until they are pushed over. */
  heavy: Record<string, Box>;
  bus = new EventBus(); doors: Door[] = makeDoors();
  /** Seconds of play. */
  clock = 0;
  /** In-game minutes since midnight of day 1. */
  minutes = TIME.startHour * 60;
  cats: Record<CatId, Cat>; humans: Record<HumanId, Human>;
  player: CatId = 'bella';
  /** False in menus: the player's cat then lives its own life. */
  controlled = false;
  input = { x: 0, z: 0, run: false, jump: false, crouch: false, /** Held down: stay perfectly still while hidden. */ hold: false };
  bowls: Bowl[]; spots: Spot[]; spotById: Record<string, Spot>;
  damage: Record<string, number> = {}; scars: Record<string, Scar[]> = {};
  props = new Map<string, PropState>();
  messes: Mess[] = []; private messId = 1;
  chaos = 0; tvOn = false;
  hs: HideSeek = { phase: 'off', seeker: 'fahim', t: 0, total: 0, checked: [], suspect: null, seen: 0, casual: false, checks: 0, hint: '', breath: 1, still: false, gasp: 0, near: false, close: 0, looked: {}, bells: 0, bell: null };
  progress: Progress = newProgress();
  /** The guided start, while it runs. */ tutorial: Tutorial | null = null; /** Paw prints on the floor. */ guide: Guide | null = null;
  /** Family stories: which step has begun, when the next one may start, what lies on the floor and what is in the cat's mouth. */
  storyLive = ''; storyNext = false; storyAt = 14; find: { what: Treasure; at: V3 } | null = null; holding: Treasure | null = null;
  nextEvent = 45; lastEvent = '';
  butterflies: V3[] = [{ x: -3, y: 0.7, z: 9 }, { x: 2, y: 0.8, z: 12 }, { x: 5, y: 0.6, z: 8 }];
  laser: { pos: P2; until: number } | null = null;

  constructor() {
    this.house = buildHouse();
    this.heavy = Object.fromEntries(HEAVY.map((h) => [h.id, { x0: h.x - h.r, x1: h.x + h.r, y0: 0, y1: h.h, z0: h.z - h.r, z1: h.z + h.r, f: h.id, cam: false, see: false }]));
    const all = [...this.house.boxes, ...Object.values(this.heavy)]; this.col = new CollisionWorld(all.slice());
    this.camCol = new CollisionWorld([...this.house.boxes, ...this.house.veils]);
    this.nav = { cat: new NavGrid(all, 'cat'), human: new NavGrid(all, 'human') };
    this.spots = this.house.spots;
    for (const s of this.spots) {
      s.catApproach = this.nav.cat.nearest(s.pos.x, s.pos.z) ?? undefined;
      s.humanApproach = this.nav.human.nearest(s.pos.x, s.pos.z) ?? undefined;
    }
    this.spotById = Object.fromEntries(this.spots.map((s) => [s.id, s]));
    this.bowls = this.spots.filter((s) => s.kind === 'food' || s.kind === 'water').map((s) => ({ id: s.furniture, kind: s.kind as 'food' | 'water', level: s.kind === 'food' ? 70 : 85, spot: s, endless: !s.furniture.startsWith('water') && s.kind === 'water' }));
    this.cats = {} as Record<CatId, Cat>; this.humans = {} as Record<HumanId, Human>;
    this.resetLife();
  }

  /** Puts everyone and everything back to a fresh morning. */
  resetLife(): void {
    this.clock = 0; this.minutes = TIME.startHour * 60; this.chaos = 0; this.messes = []; this.damage = {}; this.scars = {}; this.nextEvent = 45; this.hs.phase = 'off'; this.laser = null; this.tutorial?.skip(); this.guide = null; this.tvOn = false; this.storyLive = ''; this.storyNext = false; this.storyAt = 14; this.find = null; this.holding = null;
    const cp: Record<CatId, [number, number]> = { bella: [-4.6, 3.0], tom: [3.0, 4.2], simba: [6.4, 3.0] };
    CAT_IDS.forEach((id, i) => {
      const [x, z] = cp[id];
      this.cats[id] = {
        id, pos: { x, y: 0, z }, tuck: 0, gloom: 0, vy: 0, grounded: true, crouch: false, yaw: 0.4 * i, speed: 0, dist: 0, state: 'Idle', anim: 'sit', animT: 0,
        needs: { hunger: 72 - i * 5, thirst: 74 - i * 4, energy: [86, 62, 95][i], hygiene: 80 - i * 4, toilet: 78 - i * 6, happiness: 75, affection: 70 },
        rel: id === 'bella' ? { fahim: 50, dhilah: 62, juwan: 32 } : id === 'tom' ? { fahim: 46, dhilah: 55, juwan: 38 } : { fahim: 50, dhilah: 50, juwan: 42 },
        action: null, phase: 'go', actT: 0, path: null, pathI: 0, repath: 0, stuck: 0, arcs: [], cool: {}, decideAt: 1 + i, hidden: null, room: roomAt(x, z), emote: null, look: null, stepAcc: 0, oneShot: null, stats: {}, follow: null, zoom: 0,
      };
    });
    const hp: Record<HumanId, [number, number]> = { fahim: [-1.8, 1.4], dhilah: [6.4, 1.6], juwan: [3.3, -1.6] };
    for (const id of HUMAN_IDS) {
      const at = this.nav.human.nearest(...hp[id]) as P2;
      this.humans[id] = { id, pos: { x: at.x, y: 0, z: at.z }, yaw: 0, speed: 0, dist: 0, state: 'Idle', anim: 'stand', animT: 0, task: null, phase: 'go', taskT: 0, path: null, pathI: 0, repath: 0, stuck: 0, seat: null, seatK: 0, stand: null, carry: null, carryProp: null, say: null, cool: {}, room: roomAt(at.x, at.z), look: null, stepAcc: 0, cleaned: 0, cleaning: null };
    }
    for (const b of this.bowls) b.level = b.kind === 'food' ? 70 : 85;
    this.props.clear();
    for (const p of this.house.props) this.addProp(p.id, p.type, p.x, p.y, p.z, p.yaw);
    for (const h of HEAVY) this.addProp(h.id, h.type, h.x, 0, h.z, h.x);
  }
  addProp(id: string, type: string, x: number, baseY: number, z: number, yaw = 0): PropState {
    const y = baseY + propHalfHeight(PROPS[type]) + 0.004;
    const st: PropState = { id, type, home: { x, y, z }, homeYaw: yaw, pos: { x, y, z }, speed: 0, status: 'home', lastCat: null, lastPlayer: false, touched: -99, hits: 0, respawnAt: 0, counted: false, counted2: false, impulses: [], reset: true, chased: 0 };
    this.props.set(id, st);
    return st;
  }

  get hour(): number { return (this.minutes / 60) % 24; }
  get day(): number { return Math.floor(this.minutes / 1440) + 1; }
  get daypart(): 'Morning' | 'Afternoon' | 'Evening' | 'Night' { const h = this.hour; return h >= 6 && h < 12 ? 'Morning' : h >= 12 && h < 18 ? 'Afternoon' : h >= 18 && h < 22 ? 'Evening' : 'Night'; }
  get isNight(): boolean { return this.daypart === 'Night'; }
  get cat(): Cat { return this.cats[this.player]; }
  isPlayer(id: CatId): boolean { return this.controlled && id === this.player; }
  need(cat: Cat, n: NeedId, d: number): void { cat.needs[n] = clamp(cat.needs[n] + d, 0, NEEDS[n].max); }
  rel(cat: Cat, h: HumanId, d: number): void { cat.rel[h] = clamp(cat.rel[h] + d, 0, 100); }
  addChaos(d: number): void { this.chaos = clamp(this.chaos + d, 0, 100); }
  cooled(who: { cool: Record<string, number> }, k: string): boolean { return (who.cool[k] ?? -1e9) <= this.clock; }
  setCool(who: { cool: Record<string, number> }, k: string, s: number): void { who.cool[k] = this.clock + s; }
  emote(cat: Cat, icon: string, s = 2.2): void { cat.emote = { icon, until: this.clock + s }; }
  say(h: Human, text: string, tone: 'happy' | 'cross' | 'shock' | 'plain' = 'plain', s = 2.8): void { h.say = { text, until: this.clock + s, tone }; this.bus.emit('humanSay', { human: h.id, text, tone }); }
  line(h: Human, k: keyof (typeof HUMANS)['fahim']['lines'], tone: 'happy' | 'cross' | 'shock' | 'plain' = 'plain', s?: number): void { this.say(h, pick(HUMANS[h.id].lines[k]), tone, s); }
  noise(pos: V3, loud: number, cat: CatId | null, cause: string): void { this.bus.emit('noise', { pos: { ...pos }, loud, cat, cause }); }

  addMess(type: MessType, x: number, z: number, by: CatId | null, byPlayer: boolean, y = 0): Mess {
    const m: Mess = { id: this.messId++, type, x, y, z, room: roomAt(x, z), by, byPlayer, progress: 0, known: false, age: 0, seed: Math.random() * 100 };
    this.messes.push(m);
    if (this.messes.length > 24) this.messes.shift();
    this.addChaos(CHAOS.mess);
    if (by) this.cats[by].stats.messes = (this.cats[by].stats.messes ?? 0) + 1;
    this.bus.emit('messMade', { cat: by, player: byPlayer, type, id: m.id, room: m.room, pos: { x, y, z } });
    return m;
  }
  removeMess(m: Mess, by: HumanId | 'player', helped: boolean): void {
    const i = this.messes.indexOf(m); if (i < 0) return;
    this.messes.splice(i, 1); this.addChaos(CHAOS.clean);
    this.bus.emit('messCleaned', { by, type: m.type, id: m.id, madeByPlayer: m.byPlayer, playerHelped: helped });
  }
  bowlAt(furniture: string): Bowl | undefined { return this.bowls.find((b) => b.id === furniture); }
  spotTaken(s: Spot, by?: CatId): boolean { return CAT_IDS.some((c) => c !== by && this.cats[c].action?.spot === s); }
  seatTaken(s: Spot, by?: HumanId): boolean { return HUMAN_IDS.some((h) => h !== by && (this.humans[h].seat === s || this.humans[h].task?.seat === s)); }
  /** Can this person see this cat right now? */
  humanSees(h: Human, c: Cat, range = 7, fov = 1.25): boolean {
    if (h.state === 'Sleep' || c.hidden) return false;
    const d = dist2(h.pos, c.pos); if (d > range * (c.crouch && c.speed < 1 ? 0.62 : 1)) return false;
    if (d > 0.7) { let a = angleTo(h.pos, c.pos) - h.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > fov) return false; }
    return this.col.canSee({ x: h.pos.x, y: 1.35, z: h.pos.z }, { x: c.pos.x, y: c.pos.y + 0.2, z: c.pos.z });
  }
  collectiblesLeft(): typeof COLLECTIBLES { const got = new Set(this.progress.sets.collectibles ?? []); return COLLECTIBLES.filter((c) => !got.has(c.id)); }
  averageNeed(c: Cat): number { return NEED_IDS.reduce((s, n) => s + c.needs[n], 0) / NEED_IDS.length; }
  traits(id: CatId): (typeof CATS)['bella']['traits'] { return CATS[id].traits; }
}
