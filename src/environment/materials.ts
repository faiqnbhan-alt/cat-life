import * as THREE from 'three';
import type { Mat } from './builder';
import { detailMaps } from './textures';
import { seeThrough } from './seeThrough';
import { softMaterial } from './softMaterial';

/** Shared materials. Colour comes from the vertices, grain from the texture. */
let mats: Record<Mat, THREE.MeshStandardMaterial> | null = null;
export const nightGlow = { value: 0 };
export function materials(): Record<Mat, THREE.MeshStandardMaterial> {
  if (mats) return mats;
  const d = detailMaps(), std = (m: Mat, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, map: d[m], bumpMap: d[m], bumpScale: d[m] ? 0.6 : 0, ...extra });
  mats = {
    wood: std('wood', 0.5), paint: std('paint', 0.42), fabric: std('fabric', 0.95, 0, { bumpScale: 1.2 }), metal: std('metal', 0.28, 0.75), ceramic: std('ceramic', 0.16), plastic: std('plastic', 0.4), leaf: std('leaf', 0.7, 0, { side: THREE.DoubleSide }), paper: std('paper', 0.85), rattan: std('rattan', 0.75, 0, { bumpScale: 2 }), shag: std('shag', 1, 0, { bumpScale: 3 }),
    glass: std('glass', 0.06, 0, { transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.6 }), mirror: std('mirror', 0.08, 0.6, { envMapIntensity: 2 }), water: std('water', 0.05, 0.1, { transparent: true, opacity: 0.8 }),
    glow: std('glow', 0.6, 0, { emissive: '#ffcf87', emissiveIntensity: 0.25 }),
  };
  softMaterial(mats.fabric, 5); softMaterial(mats.leaf, 1.6, { mottle: 0.3, wear: 0 }); softMaterial(mats.shag, 2.2, { mottle: 0.1, wear: 0 });
  for (const m of Object.values(mats)) seeThrough(m);
  return mats;
}
/** For hats and collars, which must never be cut away from the cat that wears them. */
const worn = new Map<Mat, THREE.MeshStandardMaterial>();
export function wornMaterial(m: Mat): THREE.MeshStandardMaterial {
  const hit = worn.get(m); if (hit) return hit; const s = materials()[m];
  const c = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: s.roughness, metalness: s.metalness, map: s.map, bumpMap: s.bumpMap, bumpScale: s.bumpScale, side: s.side, transparent: s.transparent, opacity: s.opacity, depthWrite: s.depthWrite, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity }); worn.set(m, c); return c;
}
/** Copies for one door, so it can fade without its neighbours. */
export const doorMaterials = (ghost: { value: number }): Partial<Record<Mat, THREE.MeshStandardMaterial>> => Object.fromEntries((['paint', 'plastic', 'metal'] as Mat[]).map((k) => { const m = materials()[k], c = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, map: m.map, bumpMap: m.bumpMap, bumpScale: m.bumpScale }); return [k, seeThrough(c, ghost)]; }));
