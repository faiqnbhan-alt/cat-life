import type { CatId, HumanId, MessType, RoomId, V3, HideType } from './types';

/** Everything that happens in the house is announced here. Systems (EXP, missions,
 *  achievements, chaos, audio, UI) subscribe and never call each other directly. */
export interface GameEvents {
  ate: { cat: CatId; player: boolean };
  drank: { cat: CatId; player: boolean };
  slept: { cat: CatId; player: boolean; spot: string; room: RoomId; unusual: boolean };
  groomed: { cat: CatId; player: boolean; other?: CatId };
  scratched: { cat: CatId; player: boolean; furniture: string; type: string; damage: number; pos: V3 };
  furnitureRepaired: { by: HumanId; furniture: string };
  knocked: { cat: CatId | null; player: boolean; prop: string; type: string; pos: V3 };
  broke: { cat: CatId | null; player: boolean; prop: string; type: string; pos: V3 };
  propTidied: { by: HumanId; prop: string };
  impact: { material: string; strength: number; pos: V3 };
  played: { cat: CatId; player: boolean; toy: string; withCat?: CatId };
  messMade: { cat: CatId | null; player: boolean; type: MessType; id: number; room: RoomId; pos: V3 };
  messCleaned: { by: HumanId | 'player'; type: MessType; id: number; madeByPlayer: boolean; playerHelped: boolean };
  litterUsed: { cat: CatId; player: boolean };
  roomEntered: { cat: CatId; room: RoomId; player: boolean };
  hid: { cat: CatId; player: boolean; spot: string; type: HideType };
  /** A cat used the thing only it can do. */
  skill: { cat: CatId; player: boolean; id: string };
  hideWon: { cat: CatId; seeker: HumanId; close?: number };
  /** Somebody looked straight at a hidden cat that held its breath. */
  closeCall: { cat: CatId; seeker: HumanId };
  hideLost: { cat: CatId; seeker: HumanId };
  interactedHuman: { cat: CatId; human: HumanId; player: boolean; kind: string };
  petted: { cat: CatId; human: HumanId; player: boolean };
  catSocial: { cat: CatId; other: CatId; player: boolean; kind: string };
  meow: { cat: CatId; player: boolean; pos: V3 };
  noise: { pos: V3; loud: number; cat: CatId | null; cause: string };
  jump: { cat: CatId; pos: V3 };
  land: { cat: CatId; pos: V3; drop: number };
  step: { who: string; pos: V3; human: boolean; run: boolean };
  humanSay: { human: HumanId; text: string; tone: 'happy' | 'cross' | 'shock' | 'plain' };
  humanScold: { human: HumanId; cat: CatId; player: boolean };
  equipmentPlayed: { cat: CatId; player: boolean };
  collectible: { id: string; cat: CatId };
  rareAnim: { cat: CatId; anim: string };
  funnyEvent: { id: string; title: string; text: string };
  bowlFilled: { by: HumanId; bowl: string };
  sound: { name: string; pos?: V3; vol?: number };
  exp: { amount: number; reason: string };
  levelUp: { level: number };
  unlocked: { item: string };
  achievement: { id: string };
  missionDone: { id: string; title: string };
  notice: { text: string; icon?: string };
  activity: { kind: string; player: boolean };
  /** Everything recognised in a picture the player took. */
  photo: { subjects: string[] };
  storyStart: { id: string; who: HumanId };
  storyStep: { id: string; step: number };
  storyDone: { id: string; who: HumanId };
  tutorialDone: Record<string, never>;
}

type Handler<T> = (e: T) => void;

export class EventBus {
  private map = new Map<string, Set<Handler<never>>>();
  on<K extends keyof GameEvents>(k: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.map.get(k);
    if (!set) this.map.set(k, (set = new Set()));
    set.add(fn as Handler<never>);
    return () => set.delete(fn as Handler<never>);
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]): void {
    this.map.get(k)?.forEach((fn) => (fn as Handler<GameEvents[K]>)(e));
  }
}
