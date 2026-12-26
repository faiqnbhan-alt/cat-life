import type { CatId, HumanId } from '../game/types';
import type { StoryState } from '../missions/stories';
import type { CoatId } from '../config/cats';
import type { LookId } from '../config/humans';

export type Slot = 'neck' | 'head' | 'face' | 'back';
export interface MissionState { id: string; base: number; progress: number; done: boolean; extra: string[] }
export interface Progress {
  level: number; exp: number; totalExp: number;
  unlocked: string[]; seenItems: string[];
  equipped: Record<CatId, Partial<Record<Slot, string>>>;
  toysOut: string[];
  achievements: Record<string, { progress: number; done: boolean; at: number }>;
  counters: Record<string, number>; sets: Record<string, string[]>;
  daily: MissionState[]; weekly: MissionState[]; missionDay: number; missionWeek: number;
  coats: Partial<Record<CatId, CoatId>>; looks: Partial<Record<HumanId, LookId>>;
  tutorial: number;
  /** The family story being played, and who was there for the finished ones. */
  story: StoryState | null; memories?: Record<string, CatId>;
}
export const newProgress = (): Progress => ({
  level: 1, exp: 0, totalExp: 0, unlocked: [], seenItems: [], equipped: { bella: {}, tom: {}, simba: {} }, toysOut: [],
  achievements: {}, counters: {}, sets: {}, daily: [], weekly: [], missionDay: 0, missionWeek: 0, coats: {}, looks: {}, tutorial: 0, story: null,
});
export const count = (p: Progress, k: string): number => p.counters[k] ?? 0;
export const size = (p: Progress, k: string): number => p.sets[k]?.length ?? 0;
export const bump = (p: Progress, k: string, n = 1): void => { p.counters[k] = (p.counters[k] ?? 0) + n; };
export const collect = (p: Progress, k: string, v: string): boolean => { const s = (p.sets[k] ??= []); if (s.includes(v)) return false; s.push(v); return true; };
