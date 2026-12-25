import { FurnitureBuilder, type Box, type Part } from './builder';
import { FURNITURE, type Opts } from './furnitureDefs';
import type { RoomId, Spot } from '../game/types';

export interface Room { id: RoomId; name: string; x0: number; x1: number; z0: number; z1: number; wall: string; floor: 'marble' | 'tile' | 'wood' | 'carpet' | 'deck' | 'grass' | 'check'; tint: string; indoor: boolean; lamp?: [number, number] }
export const ROOMS: Room[] = [
  { id: 'living', name: 'Living room', x0: -8, x1: -0.5, z0: -1, z1: 6, wall: '#f3dfb8', floor: 'marble', tint: '#e6e0d4', indoor: true, lamp: [-5, 2.4] },
  { id: 'kitchen', name: 'Kitchen', x0: -8, x1: -4, z0: -6, z1: -1, wall: '#cfe6dc', floor: 'check', tint: '#efe9dc', indoor: true, lamp: [-6, -3.4] },
  { id: 'dining', name: 'Dining area', x0: -4, x1: -0.5, z0: -6, z1: -1, wall: '#f5cdb4', floor: 'wood', tint: '#e4bd90', indoor: true, lamp: [-2.3, -3.6] },
  { id: 'bathroom', name: 'Bathroom', x0: -0.5, x1: 2.2, z0: -6, z1: -1, wall: '#bfdfe8', floor: 'tile', tint: '#e2f1f3', indoor: true, lamp: [0.9, -3.4] },
  { id: 'litter', name: 'Cat toilet room', x0: 2.2, x1: 4.4, z0: -6, z1: -1, wall: '#d9d3ee', floor: 'tile', tint: '#efeaf7', indoor: true, lamp: [3.3, -3.4] },
  { id: 'bedroom2', name: 'Second bedroom', x0: 4.4, x1: 8, z0: -6, z1: -1, wall: '#b9d3ea', floor: 'wood', tint: '#d9ab78', indoor: true, lamp: [6.2, -3.5] },
  { id: 'hallway', name: 'Hallway', x0: -0.5, x1: 8, z0: -1, z1: 0.8, wall: '#f6e9d2', floor: 'marble', tint: '#e6e0d4', indoor: true, lamp: [3.6, -0.1] },
  { id: 'bedroom1', name: 'Main bedroom', x0: -0.5, x1: 5, z0: 0.8, z1: 6, wall: '#f2c9d2', floor: 'wood', tint: '#c98f62', indoor: true, lamp: [2.2, 3.4] },
  { id: 'feeding', name: 'Cat café', x0: 5, x1: 8, z0: 0.8, z1: 6, wall: '#ffdf97', floor: 'check', tint: '#fff2d2', indoor: true, lamp: [6.5, 3.4] },
  { id: 'balcony', name: 'Balcony', x0: 8, x1: 10.4, z0: -2.6, z1: 2.8, wall: '#ffffff', floor: 'deck', tint: '#c6966a', indoor: false },
  { id: 'garden', name: 'Garden', x0: -9, x1: 8, z0: 6, z1: 15, wall: '#ffffff', floor: 'grass', tint: '#8cc067', indoor: false },
];
export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<RoomId, Room>;
export const WALL_H = 2.6, WALL_T = 0.14;

export interface Opening { from: number; to: number; type: 'door' | 'arch' | 'window' | 'slider'; y0: number; y1: number; hinge?: 1 | -1 }
export interface WallLine { axis: 'x' | 'z'; at: number; from: number; to: number; open: Opening[] }
const door = (from: number, to: number, hinge: 1 | -1 = 1): Opening => ({ from, to, type: 'door', y0: 0, y1: 2.05, hinge });
const arch = (from: number, to: number): Opening => ({ from, to, type: 'arch', y0: 0, y1: 2.2 });
const win = (from: number, to: number, y0 = 0.8, y1 = 2.1): Opening => ({ from, to, type: 'window', y0, y1 });
/** axis 'x' means the wall runs along x at a fixed z. */
export const WALLS: WallLine[] = [
  { axis: 'x', at: -6, from: -8, to: 8, open: [win(-3.2, -1.3), win(0.35, 1.35, 1.5, 2.15), win(3.0, 3.8, 1.5, 2.15)] },
  { axis: 'x', at: 6, from: -8, to: 8, open: [win(-7.1, -5.4, 0.7), { from: -4.4, to: -2.6, type: 'slider', y0: 0, y1: 2.2 }, win(1.3, 3.5, 0.7), door(6.15, 7.1)] },
  { axis: 'z', at: -8, from: -6, to: 6, open: [win(-4.4, -2.8, 1.05), win(-0.1, 1.6, 0.6)] },
  { axis: 'z', at: 8, from: -6, to: 6, open: [win(-4.5, -2.8), door(-0.65, 0.35), win(2.7, 4.7, 0.7)] },
  { axis: 'x', at: -1, from: -8, to: 8, open: [arch(-5.2, -4.25), arch(-3.6, -0.95), door(0.3, 1.2), door(2.8, 3.7), door(5.05, 5.95)] },
  { axis: 'x', at: 0.8, from: -0.5, to: 8, open: [door(1.4, 2.3), arch(5.6, 7.2)] },
  { axis: 'z', at: -4, from: -6, to: -1, open: [arch(-4.5, -2.3)] },
  { axis: 'z', at: -0.5, from: -6, to: 6, open: [arch(-0.75, 0.55)] },
  { axis: 'z', at: 2.2, from: -6, to: -1, open: [] },
  { axis: 'z', at: 4.4, from: -6, to: -1, open: [] },
  { axis: 'z', at: 5, from: 0.8, to: 6, open: [] },
];

export interface Placement { id: string; type: string; x: number; z: number; r: 0 | 1 | 2 | 3; o?: Opts }
const p = (id: string, type: string, x: number, z: number, r: 0 | 1 | 2 | 3 = 0, o?: Opts): Placement => ({ id, type, x, z, r, o });
export const PLACEMENTS: Placement[] = [
  // Living room
  p('rugLiving', 'rug', -6, 1.0, 0, { w: 2.9, d: 2.0 }), p('tv', 'tvStand', -6.4, -0.68, 0), p('sofaMain', 'sofa', -6, 2.75, 2), p('coffee', 'coffeeTable', -6, 1.15, 0),
  p('armchair', 'sofa', -3.75, 1.1, 3, { w: 1.05, color: '#e08a55', accent: '#3f8f86' }), p('benchLiving', 'windowBench', -7.7, 0.75, 1), p('books', 'bookshelf', -7.76, 4.75, 1),
  p('sideLiving', 'sideboard', -0.76, 2.6, 3), p('postLiving', 'scratchPost', -2.1, 0.0, 0), p('lampLiving', 'floorLamp', -7.65, 2.35, 0), p('stepsLiving', 'catSteps', -7.77, 3.62, 3), p('plantLiving', 'plant', -1.0, 5.55, 0, { h: 1.7 }),
  p('boxLiving1', 'catBox', -1.0, 4.4, 0, { label: 'Parcel box' }), p('boxLiving2', 'catBox', -4.7, 4.3, 1, { label: 'TV box', accent: '#2f7f9b' }), p('curtainLiving', 'curtain', -6.25, 5.72, 2, { w: 1.75, color: '#e9b6c6' }),
  p('curtainSlider', 'curtain', -3.5, 5.72, 2, { w: 1.95, color: '#e9b6c6' }),
  // Kitchen
  p('counterN', 'counter', -6.37, -5.64, 0, { w: 3.1 }), p('counterW', 'counter', -7.64, -3.95, 1, { w: 2.6 }), p('stove', 'stove', -6.9, -5.64, 0), p('sinkK', 'sinkTop', -7.64, -3.6, 1), p('cupK', 'wallCupboard', -6.3, -5.66, 0, { w: 2.4 }),
  p('fridge', 'fridge', -4.42, -5.62, 0), p('island', 'table', -5.8, -3.2, 0, { w: 1.2, d: 0.7, h: 0.8, color: '#e2c49a' }), p('pantry', 'pantry', -6.1, -1.3, 2), p('binK', 'bin', -7.55, -1.5, 0), p('boxK', 'catBox', -7.55, -2.15, 0, { label: 'Grocery box', accent: '#3f8f86' }),
  // Dining
  p('dining', 'table', -2.3, -3.6, 0), p('chairD1', 'chair', -2.72, -4.32, 0), p('chairD2', 'chair', -1.88, -4.32, 0), p('chairD3', 'chair', -2.72, -2.88, 2), p('chairD4', 'chair', -1.88, -2.88, 2),
  p('sideDining', 'sideboard', -0.76, -3.6, 3, { color: '#b98352' }), p('curtainDining', 'curtain', -2.25, -5.72, 0, { w: 1.9, color: '#3f8f86' }), p('plantDining', 'plant', -0.9, -5.6, 0, { color: '#2f7f9b' }), p('boxDining', 'catBox', -3.62, -5.55, 0, { label: 'Fruit box', accent: '#ffb930' }),
  // Bathroom
  p('tub', 'tub', -0.02, -5.0, 0), p('toilet', 'toilet', 1.15, -5.55, 0), p('basin', 'basin', 1.9, -4.0, 3), p('shelfBath', 'shelf', 1.95, -2.4, 3), p('rugBath', 'rug', 0.85, -3.4, 0, { w: 1.0, d: 0.7, color: '#7fb9c9' }), p('boxBath', 'catBox', -0.1, -1.5, 0, { label: 'Towel box' }),
  // Cat toilet room
  p('washer', 'washer', 2.62, -5.6, 0), p('closet', 'closet', 3.95, -5.72, 0), p('litter1', 'litterBox', 2.65, -2.5, 1, { label: 'Blue litter box' }), p('litter2', 'litterBox', 2.65, -3.6, 1, { color: '#e8436a', label: 'Pink litter box' }), p('boxLitter', 'catBox', 4.05, -2.6, 0, { label: 'Litter delivery box' }), p('binL', 'bin', 4.1, -1.45, 0, { label: 'binSmall' }),
  // Second bedroom
  p('bedFahim', 'bed', 5.0, -4.88, 0, { owner: 'fahim', color: '#2f7f9b', accent: '#d3cfa4' }), p('bedJuwan', 'bed', 7.42, -4.88, 0, { owner: 'juwan', color: '#e2492f', accent: '#f3f3f1' }), p('night2', 'nightstand', 6.2, -5.7, 0), p('desk', 'desk', 7.62, -1.95, 3), p('chairDesk', 'chair', 7.1, -1.95, 1, { label: 'desk', accent: '#7a5aa8' }),
  p('wardrobe2', 'wardrobe', 4.76, -2.75, 1, { w: 1.1, color: '#7b4f33' }), p('rugBed2', 'rug', 6.2, -3.6, 0, { w: 1.2, d: 1.7, color: '#6f8fb5' }), p('boxBed2', 'catBox', 6.5, -1.4, 0, { label: 'Sneaker box', accent: '#ffb930' }),
  // Hallway
  p('console', 'console', 3.9, 0.56, 2), p('shoes', 'shoeRack', 6.9, -0.78, 0), p('rugHall', 'rug', 3.4, -0.12, 0, { w: 4.2, d: 0.75, color: '#a94a5f', accent: '#c96a77' }), p('boxHall', 'catBox', 0.35, 0.44, 0, { label: 'Delivery box', accent: '#7a5aa8' }),
  // Main bedroom
  p('bedDhilah', 'bed', 0.62, 3.6, 1, { w: 1.65, owner: 'dhilah', color: '#d9748c', accent: '#fbe9ec' }), p('night1a', 'nightstand', -0.22, 2.3, 1), p('night1b', 'nightstand', -0.22, 4.9, 1, { label: 'perfume' }), p('wardrobe1', 'wardrobe', 4.68, 1.85, 3, { w: 1.4 }), p('dresser', 'dresser', 4.7, 4.0, 3),
  p('benchBed1', 'windowBench', 2.4, 5.6, 2, { color: '#b98ae0', accent: '#f0c6cf' }), p('curtainBed1', 'curtain', 2.4, 5.84, 2, { w: 2.3, color: '#cbb8ec' }), p('rugBed1', 'rug', 2.7, 3.5, 0, { w: 1.6, d: 2.2, color: '#f0e2d6' }), p('boxBed1', 'catBox', 4.6, 5.5, 0, { label: 'Hat box' }),
  // Cat café (feeding)
  p('matFood', 'mat', 5.38, 3.4, 0), p('food1', 'foodBowl', 5.36, 2.75, 1), p('food2', 'foodBowl', 5.36, 3.35, 1, { color: '#ffb930' }), p('food3', 'foodBowl', 5.36, 3.95, 1, { color: '#7a5aa8' }), p('water1', 'waterBowl', 5.36, 4.5, 1), p('water2', 'waterBowl', 5.36, 2.25, 1),
  p('foodCab', 'foodCabinet', 5.28, 1.45, 1), p('catTree', 'catTree', 7.4, 3.7, 3), p('postCafe', 'scratchPost', 7.6, 1.6, 0), p('toys', 'toyBasket', 7.62, 5.3, 0), p('boxCafe', 'catBox', 5.4, 5.5, 0, { label: 'Cat food box', accent: '#3f8f86' }),
  // Pictures and clocks
  p('art1', 'art', -0.58, 3.4, 3, { label: 'hills', w: 0.9, h: 0.6 }), p('art2', 'art', -0.58, 1.75, 3, { label: 'paws', color: '#ffe3a6' }), p('art3', 'art', -7.92, -0.6, 1, { label: 'clock' }), p('art4', 'art', -0.58, -3.6, 3, { label: 'fish', w: 0.8, h: 0.55, color: '#8fd0e6' }),
  p('art5', 'art', -0.42, -3.2, 1, { label: 'fish', color: '#d9f2f5' }), p('art6', 'art', 2.28, -4.3, 1, { label: 'paws', color: '#f3e6ff', accent: '#7a5aa8' }), p('art7', 'art', 4.32, -3.5, 3, { label: 'fish', color: '#fff0cf' }), p('art8', 'art', 6.2, -5.92, 0, { label: 'hills', w: 1.0, h: 0.5, color: '#ffd9b0' }),
  p('art9', 'art', 2.0, -0.92, 0, { label: 'paws', color: '#ffe3a6', accent: '#2fa58b' }), p('art10', 'art', 4.5, -0.92, 0, { label: 'hills' }), p('art11', 'art', -0.42, 3.6, 1, { label: 'hills', w: 1.1, h: 0.5, color: '#fbd5dd' }), p('art12', 'art', 5.08, 3.4, 1, { label: 'fish', w: 0.9, h: 0.5, color: '#cfe6dc' }), p('art13', 'art', 7.6, 0.88, 0, { label: 'clock' }),
  // Balcony
  p('lounger', 'lounger', 9.55, 1.5, 0), p('tableBalc', 'sideTable', 9.95, 0.35, 0), p('planterB1', 'planter', 9.4, -2.3, 0), p('planterB2', 'planter', 10.1, -1.0, 1), p('litter3', 'litterBox', 8.45, -2.1, 0, { color: '#3f8f86', label: 'Balcony litter box' }), p('boxBalc', 'catBox', 8.5, 2.35, 0, { label: 'Plant pot box' }),
  // Garden
  p('tree', 'tree', -6.6, 10.6, 0), p('tree2', 'tree', 6.4, 9.4, 0, { h: 2.7 }), p('bushA', 'bush', 3.4, 14, 2), p('bushB', 'bush', -2.6, 14.2, 2, { accent: '#ffb930' }), p('shed', 'shed', 6.7, 13.7, 2), p('benchG', 'bench', -1.2, 7.0, 0), p('pond', 'pond', 2.3, 10.6, 0),
  p('planterG1', 'planter', -7.2, 6.5, 0, { w: 1.6 }), p('planterG2', 'planter', 3.4, 6.5, 0, { w: 1.8 }), p('boxG1', 'catBox', 0.4, 13.9, 0, { label: 'Garden tool box' }), p('boxG2', 'catBox', -8.2, 8.2, 0, { label: 'Seed box', accent: '#3f8f86' }), p('binG', 'bin', -0.0, 6.5, 0),
];

/** Free-standing objects and toys that do not belong to a piece of furniture. */
export const LOOSE_PROPS: { type: string; x: number; y: number; z: number }[] = [
  { type: 'ball', x: -4.4, y: 0.06, z: 2.2 }, { type: 'yarn', x: -2.6, y: 0.06, z: 3.4 }, { type: 'mouse', x: 6.6, y: 0.04, z: 4.6 }, { type: 'ballBell', x: 6.3, y: 0.05, z: 2.4 }, { type: 'springToy', x: 1.6, y: 0.05, z: 1.4 },
  { type: 'fishToy', x: 5.9, y: 0.05, z: -2.4 }, { type: 'ball', x: 0.8, y: 0.06, z: 9 }, { type: 'pinecone', x: -5.6, y: 0.06, z: 9.6 }, { type: 'pinecone', x: 5.4, y: 0.06, z: 10.4 },
  { type: 'cushion', x: -3.0, y: 0.01, z: 4.9 }, { type: 'slipper', x: 1.0, y: 0.03, z: 0.3 }, { type: 'glass', x: -5.2, y: 0.92, z: -5.6 }, { type: 'bottle', x: -4.95, y: 0.92, z: -5.72 }, { type: 'jar', x: -6.05, y: 0.92, z: -5.72 }, { type: 'jar', x: -5.85, y: 0.92, z: -5.72 }, { type: 'plate', x: -7.68, y: 0.92, z: -2.95 }, { type: 'mug', x: -7.65, y: 0.92, z: -4.75 },
  { type: 'wateringCan', x: 4.8, y: 0.02, z: 7.0 },
];

/** Hidden golden fish biscuits. */
export const COLLECTIBLES: { id: string; x: number; y: number; z: number; hint: string }[] = [
  { id: 'c1', x: -7.76, y: 1.95, z: 4.6, hint: 'A reader would look up' }, { id: 'c2', x: -4.42, y: 1.82, z: -5.6, hint: 'Cold below, warm on top' }, { id: 'c3', x: 0.1, y: 0.05, z: 3.6, hint: 'Monsters hide here too' },
  { id: 'c4', x: 7.5, y: 1.78, z: 3.57, hint: 'King of the cat café' }, { id: 'c5', x: 0.0, y: 0.2, z: -5.5, hint: 'Rub-a-dub-dub' }, { id: 'c6', x: 7.7, y: 0.05, z: -5.6, hint: 'Under Juwan’s dreams' },
  { id: 'c7', x: -8.5, y: 0.05, z: 14.5, hint: 'The far corner of the lawn' }, { id: 'c8', x: 7.6, y: 0.05, z: 12.2, hint: 'The shed keeps a secret' }, { id: 'c9', x: 10.0, y: 0.05, z: 2.5, hint: 'A room with a view' },
  { id: 'c10', x: -6.1, y: 0.05, z: -1.25, hint: 'Snacks are kept here' }, { id: 'c11', x: 4.72, y: 0.1, z: 2.2, hint: 'Among the coats' }, { id: 'c12', x: 4.15, y: 0.05, z: -4.6, hint: 'Near the mops' },
];

export interface WorldPart extends Part { f: string; x: number; z: number; r: number }
export interface PropPlacement { id: string; type: string; x: number; y: number; z: number; yaw: number }
export interface House { boxes: Box[]; /** Curtains: they stop the camera but nobody else. */ veils: Box[]; spots: Spot[]; parts: { f: string; type: string; x: number; z: number; r: number; parts: Part[] }[]; props: PropPlacement[] }

const rotXZ = (x: number, z: number, r: number): [number, number] => (r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]);

export function roomAt(x: number, z: number): RoomId {
  for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.id;
  return 'garden';
}

function wallBoxes(out: Box[]): void {
  const t = WALL_T / 2;
  const add = (w: WallLine, a: number, b: number, y0: number, y1: number, glass = false): void => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const k = glass ? 0.02 : t;
    const box = w.axis === 'x' ? { x0: a, x1: b, z0: w.at - k, z1: w.at + k } : { x0: w.at - k, x1: w.at + k, z0: a, z1: b };
    out.push({ ...box, y0, y1, f: glass ? 'glass' : 'wall', cam: true, see: !glass });
  };
  for (const w of WALLS) {
    let c = w.from - (w.axis === 'x' ? t : -t);
    const end = w.to + (w.axis === 'x' ? t : -t);
    for (const o of [...w.open].sort((a, b) => a.from - b.from)) {
      add(w, c, o.from, 0, WALL_H);
      add(w, o.from, o.to, 0, o.y0);
      add(w, o.from, o.to, o.y1, WALL_H);
      if (o.type === 'window') add(w, o.from, o.to, o.y0, o.y1, true);
      if (o.type === 'slider') add(w, o.from, (o.from + o.to) / 2, o.y0, o.y1, true);
      c = o.to;
    }
    add(w, c, end, 0, WALL_H);
  }
  // Balcony railing and garden fence. Taller than any jump so nobody falls off the hill.
  const fence = (x0: number, x1: number, z0: number, z1: number): void => { out.push({ x0, x1, z0, z1, y0: 0, y1: 4, f: 'fence', cam: false, see: false }); };
  const b = ROOM_BY_ID.balcony, g = ROOM_BY_ID.garden;
  // Thick on the outside, so a crowded cat is always pushed back in.
  fence(b.x1 - 0.06, b.x1 + 1, b.z0 - 1, b.z1 + 1); fence(b.x0 + 0.07, b.x1, b.z0 - 1, b.z0 + 0.06); fence(b.x0 + 0.07, b.x1, b.z1 - 0.06, b.z1 + 1);
  fence(g.x0 - 1, g.x0 + 0.06, g.z0, g.z1 + 1); fence(g.x1 - 0.06, g.x1 + 1, g.z0 + 0.07, g.z1 + 1); fence(g.x0, g.x1, g.z1 - 0.06, g.z1 + 1); fence(g.x0, -8.07, g.z0 - 1, g.z0 + 0.06);
}

export function buildHouse(): House {
  const house: House = { boxes: [], veils: [], spots: [], parts: [], props: [] };
  wallBoxes(house.boxes);
  const yawOf = (r: number): number => (r * Math.PI) / 2;
  for (const pl of PLACEMENTS) {
    const def = FURNITURE[pl.type];
    if (!def) throw new Error(`Unknown furniture ${pl.type}`);
    const b = new FurnitureBuilder();
    def(b, pl.o ?? {});
    house.parts.push({ f: pl.id, type: pl.type, x: pl.x, z: pl.z, r: pl.r, parts: b.parts });
    if (pl.type === 'curtain') { const w = pl.o?.w ?? 1.8; for (const k of [-1, 1]) house.veils.push({ x0: pl.x + k * (w / 2) - 0.3, x1: pl.x + k * (w / 2) + 0.3, z0: pl.z - 0.1, z1: pl.z + 0.1, y0: 0, y1: 2.3, f: pl.id, cam: true, see: true }); }
    for (const s of b.solids) {
      const [cx, cz] = rotXZ(s.x, s.z, pl.r);
      const w = pl.r % 2 ? s.d : s.w, d = pl.r % 2 ? s.w : s.d;
      house.boxes.push({ x0: pl.x + cx - w / 2, x1: pl.x + cx + w / 2, z0: pl.z + cz - d / 2, z1: pl.z + cz + d / 2, y0: s.y, y1: s.y + s.h, f: pl.id, cam: s.cam, see: s.see });
    }
    b.spots.forEach((s, i) => {
      const [sx, sz] = rotXZ(s.x, s.z, pl.r);
      const { x: _x, y, z: _z, yaw, ...rest } = s;
      const pos = { x: pl.x + sx, y, z: pl.z + sz };
      house.spots.push({ ...rest, id: `${pl.id}:${s.kind}${i}`, pos, yaw: yaw + yawOf(pl.r), room: roomAt(pos.x, pos.z), furniture: pl.id });
    });
    b.props.forEach((q, i) => {
      const [sx, sz] = rotXZ(q.x, q.z, pl.r);
      house.props.push({ id: `${pl.id}.${q.type}${i}`, type: q.type, x: pl.x + sx, y: q.y, z: pl.z + sz, yaw: q.yaw + yawOf(pl.r) });
    });
  }
  LOOSE_PROPS.forEach((q, i) => house.props.push({ id: `loose.${q.type}${i}`, type: q.type, x: q.x, y: q.y, z: q.z, yaw: i }));
  return house;
}
