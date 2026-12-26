import type { CatId } from '../game/types';

export type CoatId = 'blackWhite' | 'whiteBlack' | 'orangeWhite' | 'greyTabby' | 'calico' | 'cream';
export type CoatPattern = 'mask' | 'patches' | 'bicolour' | 'tabby' | 'calico' | 'points';
/** The first three coats follow the reference photos. The others are extra choices. */
export const COATS: Record<CoatId, { name: string; dark: string; light: string; accent: string; pattern: CoatPattern; skin: string; eyes: string }> = {
  blackWhite: { name: 'Black with white blaze', dark: '#231f20', light: '#f8f4ec', accent: '#3a2f2b', pattern: 'mask', skin: '#e2939a', eyes: '#c3cf5a' },
  whiteBlack: { name: 'White with black patches', dark: '#1f1d20', light: '#fbf8f2', accent: '#2c282a', pattern: 'patches', skin: '#eba0a6', eyes: '#e0a02e' },
  orangeWhite: { name: 'Orange and white', dark: '#d17a34', light: '#fcf6ec', accent: '#a9561f', pattern: 'bicolour', skin: '#eda39a', eyes: '#c98a2f' },
  greyTabby: { name: 'Grey tabby', dark: '#8f979f', light: '#eceeee', accent: '#4c545e', pattern: 'tabby', skin: '#c98d92', eyes: '#8fc96a' },
  calico: { name: 'Calico', dark: '#df8a45', light: '#fdf9f2', accent: '#2f2b2b', pattern: 'calico', skin: '#eaa2a4', eyes: '#a6c95a' },
  cream: { name: 'Cream point', dark: '#6f5140', light: '#f4e8d4', accent: '#8a6a54', pattern: 'points', skin: '#d99a98', eyes: '#6db4dd' },
};

export interface CatConfig {
  id: CatId; name: string; tagline: string; coat: CoatId;
  /** Body shape: overall scale, belly size, leg length feel, tail thickness. */
  scale: number; chub: number; tailThick: number; fluff: number; voice: number;
  /** AI weights, 0 to 2. 1 is an ordinary cat. */
  traits: { curious: number; lazy: number; foodie: number; energetic: number; mischief: number; affectionate: number; social: number };
  speed: number; /** Take-off speed, 1 is an ordinary cat. */ jump: number;
  /** Hours when this cat likes to nap, so the three never share one schedule. */
  napHours: [number, number][];
  likes: string[];
}

export const CATS: Record<CatId, CatConfig> = {
  bella: {
    id: 'bella', name: 'Bella', tagline: 'Curious, cuddly and always up to something',
    coat: 'whiteBlack', scale: 1.12, chub: 1, tailThick: 1, fluff: 1.1, voice: 1.12,
    traits: { curious: 1.7, lazy: 0.7, foodie: 0.9, energetic: 1, mischief: 1.7, affectionate: 1.6, social: 1 },
    speed: 1, jump: 1, napHours: [[13, 15], [23, 5]], likes: ['Shiny things', 'Tall shelves', 'Dhilah'],
  },
  tom: {
    id: 'tom', name: 'Tom', tagline: 'Professional napper, part-time food critic',
    coat: 'blackWhite', scale: 1.24, chub: 1.28, tailThick: 1.25, fluff: 1, voice: 0.78,
    traits: { curious: 0.6, lazy: 1.9, foodie: 1.9, energetic: 0.45, mischief: 0.6, affectionate: 0.9, social: 0.7 },
    speed: 0.86, jump: 1, napHours: [[10, 12], [14, 17], [21, 6]], likes: ['Dinner', 'Second dinner', 'Boxes that fit'],
  },
  simba: {
    id: 'simba', name: 'Simba', tagline: 'Small lion, enormous ideas',
    coat: 'orangeWhite', scale: 1.02, chub: 0.88, tailThick: 0.9, fluff: 1.15, voice: 1.3,
    traits: { curious: 1.4, lazy: 0.45, foodie: 1, energetic: 1.9, mischief: 1.3, affectionate: 1, social: 1.7 },
    speed: 1.14, jump: 1.17, napHours: [[12, 13], [2, 6]], likes: ['Running', 'Anything that moves', 'Juwan’s mop'],
  },
};
