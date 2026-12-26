import { FurnitureBuilder as F } from '../environment/builder';
import type { Treasure } from '../missions/stories';

/** Things from the family stories, small enough for a cat to carry. Centre at the mouth. */
export const TREASURES: Record<Treasure, (b: F) => F> = {
  keys: (b) => b.torus(0.017, 0.0022, 0, 0, 0, 'metal', '#c5ced1').box(0.007, 0.044, 0.0025, -0.008, -0.036, 0, 'metal', '#d8b25a', { rz: -0.2, round: 0.001 }).box(0.007, 0.044, 0.0025, 0.009, -0.036, 0.002, 'metal', '#c5ced1', { rz: 0.24, round: 0.001 }).ball(0.012, 0.012, 0.005, 0, -0.026, 0.006, 'plastic', '#e8436a'),
  hibiscus: (b) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; b.ball(0.016, 0.022, 0.004, 0.045 + Math.sin(a) * 0.018, Math.cos(a) * 0.018, 0, 'fabric', '#e8436a', { rz: -a }); } return b.cyl(0.0025, 0.0025, 0.028, 0.045, 0, 0.014, 'fabric', '#ffcf3a', { rx: Math.PI / 2, seg: 6 }).cyl(0.0022, 0.0026, 0.07, -0.004, 0, -0.002, 'leaf', '#4f9a58', { rz: Math.PI / 2, seg: 6 }).ball(0.016, 0.006, 0.003, -0.02, 0.008, 0, 'leaf', '#6fb35c', { rz: 0.5 }); },
  photo: (b) => b.box(0.072, 0.054, 0.0025, 0, -0.02, 0, 'paper', '#fffdf6', { round: 0.001 }).box(0.058, 0.036, 0.0028, 0, -0.016, 0.0004, 'paper', '#8fc7d6', { round: 0 }).ball(0.008, 0.008, 0.002, -0.014, -0.014, 0.0014, 'paper', '#d17a34').ball(0.008, 0.008, 0.002, 0.003, -0.014, 0.0014, 'paper', '#fcf6ec').ball(0.008, 0.008, 0.002, 0.019, -0.014, 0.0014, 'paper', '#26262b'),
};
