import type { CatId } from '../game/types';

/** What each cat can do that the others cannot. */
export const SKILLS: Record<CatId, { name: string; text: string; icon: string }> = {
  bella: { name: 'Slips through gaps', text: 'Squeezes through the little holes in the walls', icon: 'paw' },
  tom: { name: 'Heavy pusher', text: 'Topples things nobody else can move', icon: 'bang' },
  simba: { name: 'High jumper', text: 'Jumps onto shelves the others cannot reach', icon: 'jump' },
};
interface P { x: number; z: number }
/** Holes in the walls along the back of the house, plus one between bedroom and café. */
export interface Gap { id: string; name: string; at: P; sides: [P, P] }
const gap = (id: string, name: string, x: number, z: number): Gap => ({ id, name, at: { x, z }, sides: [{ x: x - 0.36, z }, { x: x + 0.36, z }] });
export const GAPS: Gap[] = [
  gap('gap.dining', 'From the dining area to the bathroom', -0.5, -3.1), gap('gap.bath', 'From the bathroom to the cat toilet', 2.2, -1.8),
  gap('gap.litter', 'From the cat toilet to the second bedroom', 4.75, -4.6), gap('gap.cafe', 'From the main bedroom to the cat café', 5, 5.05),
];
/** Too heavy for anyone but Tom. They stand on the floor and are solid until they fall. */
export const HEAVY: { id: string; type: string; x: number; z: number; r: number; h: number }[] = [
  { id: 'heavy.hamper', type: 'hamper', x: 1.88, z: -4.15, r: 0.19, h: 0.5 }, { id: 'heavy.jug', type: 'waterJug', x: -7.68, z: -2.45, r: 0.14, h: 0.5 }, { id: 'heavy.palm', type: 'palmPot', x: -1.95, z: 5.66, r: 0.17, h: 0.44 },
];
/** Wall shelves at 1.5 m with nothing nearby to climb. */
export const HIGH: { id: string; name: string; x: number; z: number; r: 0 | 1 | 2 | 3; prop: string }[] = [
  { id: 'high.hall', name: 'Hallway shelf', x: 7.05, z: -0.79, r: 0, prop: 'figurine' }, { id: 'high.dining', name: 'Dining shelf', x: -3.79, z: -1.7, r: 1, prop: 'vase' }, { id: 'high.bedroom', name: 'Bedroom shelf', x: 3.05, z: 1.01, r: 0, prop: 'candle' },
];
export const SHELF_Y = 1.5;
export const ALL_SKILLS = [...GAPS, ...HEAVY, ...HIGH].map((x) => x.id);
