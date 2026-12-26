import * as THREE from 'three';
import { CATS } from '../config/cats';
import { ROOM_BY_ID } from '../environment/layout';
import { t } from '../i18n';
import { collect } from '../progression/progress';
import { CAT_IDS, HUMAN_IDS, type V3 } from './types';
import type { Cat, World } from './world';

/** Photo mode, the part that needs no screen: film looks and knowing what is in a picture. */
type Matrix = readonly number[];
/** Colour as a 4 by 5 table, the same one the browser uses for the live preview. */
function film(sat: number, gain: [number, number, number], lift: [number, number, number]): Matrix {
  const L = [0.2126, 0.7152, 0.0722], out: number[] = [];
  for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) out.push(+((L[c] * (1 - sat) + (r === c ? sat : 0)) * gain[r]).toFixed(4)); out.push(0, lift[r]); }
  return [...out, 0, 0, 0, 1, 0];
}
export const FILMS: { id: string; name: string; matrix: Matrix }[] = [
  { id: 'plain', name: 'As it is', matrix: film(1, [1, 1, 1], [0, 0, 0]) },
  { id: 'sunny', name: 'Sunny', matrix: film(1.18, [1.08, 1.02, 0.9], [0.01, 0.005, 0]) },
  { id: 'album', name: 'Old album', matrix: film(0.55, [0.93, 0.86, 0.74], [0.09, 0.07, 0.06]) },
  { id: 'mint', name: 'Mint', matrix: film(0.85, [0.93, 1.02, 0.98], [0.02, 0.045, 0.05]) },
  { id: 'mono', name: 'Mono', matrix: film(0, [1.06, 1.06, 1.06], [-0.02, -0.02, -0.02]) },
];
export function tint(d: Uint8ClampedArray, m: Matrix): void {
  if (m === FILMS[0].matrix) return;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = m[0] * r + m[1] * g + m[2] * b + m[4] * 255; d[i + 1] = m[5] * r + m[6] * g + m[7] * b + m[9] * 255; d[i + 2] = m[10] * r + m[11] * g + m[12] * b + m[14] * 255; }
}

/** Things worth a picture. Each counts once. */
export const SUBJECTS: { id: string; text: string }[] = [
  { id: 'bella', text: 'A portrait of Bella' }, { id: 'tom', text: 'A portrait of Tom' }, { id: 'simba', text: 'A portrait of Simba' }, { id: 'trio', text: 'All three cats together' },
  { id: 'asleep', text: 'A sleeping cat' }, { id: 'boxed', text: 'A cat in its hiding place' }, { id: 'high', text: 'A cat on top of something' }, { id: 'garden', text: 'A cat in the garden' },
  { id: 'mess', text: 'A mess, as evidence' }, { id: 'mop', text: 'Juwan and the mop' }, { id: 'stroke', text: 'Somebody stroking a cat' }, { id: 'night', text: 'A cat at night' },
];
const v = new THREE.Vector3();
export function inPicture(w: World, camera: THREE.Camera): string[] {
  const from = camera.position, seen = (p: V3, h: number, far: number): boolean => { v.set(p.x, p.y + h, p.z); const d = v.distanceTo(from); if (d > far) return false; const at = { x: v.x, y: v.y, z: v.z }; v.project(camera); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && w.col.canSee({ x: from.x, y: from.y, z: from.z }, at); };
  const cats: Cat[] = CAT_IDS.map((i) => w.cats[i]).filter((c) => seen(c.pos, 0.22, 6)), out: string[] = [];
  for (const c of cats) if (from.distanceTo(v.set(c.pos.x, c.pos.y + 0.2, c.pos.z)) < 2.4) out.push(c.id);
  if (cats.length === 3) out.push('trio');
  if (cats.some((c) => c.state === 'Sleep' && c.phase === 'do')) out.push('asleep');
  if (cats.some((c) => c.hidden)) out.push('boxed');
  if (cats.some((c) => c.pos.y > 0.6)) out.push('high');
  if (cats.some((c) => c.room === 'garden')) out.push('garden');
  if (cats.length && w.isNight) out.push('night');
  if (w.messes.some((m) => seen(m, 0.03, 4))) out.push('mess');
  if (w.humans.juwan.carry === 'mop' && seen(w.humans.juwan.pos, 1, 7)) out.push('mop');
  if (cats.length && HUMAN_IDS.some((h) => w.humans[h].anim === 'pet' && seen(w.humans[h].pos, 0.7, 6))) out.push('stroke');
  return out;
}
/** Counts the picture and returns what is new in it. */
export function takePhoto(w: World, camera: THREE.Camera): string[] { const all = inPicture(w, camera), have = w.progress.sets.photos ?? [], fresh = all.filter((s) => !have.includes(s)); w.bus.emit('photo', { subjects: all }); return fresh; }
export const keepPhoto = (w: World, all: string[]): number => all.filter((s) => collect(w.progress, 'photos', s)).length;
export const caption = (w: World): string => t('{cat} in the {room}, day {n}', { cat: CATS[w.player].name, room: t(ROOM_BY_ID[w.cat.room].name).toLowerCase(), n: w.day });
export const fileName = (w: World): string => `cat-life-${w.player}-day-${w.day}-${Math.floor(w.minutes / 60) % 24}-${String(Math.floor(w.minutes % 60)).padStart(2, '0')}.jpg`;
