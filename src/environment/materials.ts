import * as THREE from 'three';
import type { Mat } from './builder';
import { curtainCloth } from './curtainCloth';
import { detailMaps } from './textures';
import { RELIEF, relief, type ReliefId } from './relief';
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
    glow: std('glow', 0.6, 0, { emissive: '#ffcf87', emissiveIntensity: 0.25 }), cloth: std('cloth', 0.9, 0, { side: THREE.DoubleSide, bumpScale: 0.8 }),
  };
  // A shade is brightest where the bulb is behind it.
  mats.glow.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= mix(0.55, 1.35, pow(saturate(dot(normalize(vNormal), normalize(vViewPosition))), 1.6));'); };
  softMaterial(mats.fabric, 5, { relief: () => relief('fabric'), tilt: 0.75 }); softMaterial(mats.leaf, 1.6, { mottle: 0.3, wear: 0 }); softMaterial(mats.shag, 2.2, { mottle: 0.1, wear: 0, relief: () => relief('shag'), tilt: 1.1, pile: 0.2 });
  curtainCloth(mats.cloth); for (const m of Object.values(mats)) seeThrough(m);
  return mats;
}
/** Which relief each material uses, and how deep it looks. */
const FINE: Partial<Record<Mat, [ReliefId, number]>> = { wood: ['wood', 0.8], paper: ['paper', 0.6], rattan: ['rattan', 1.1], cloth: ['linen', 0.7] };
let fine = false, plain: Partial<Record<Mat, THREE.Texture | null>> = {};
/** Switches every shared material between plain bump maps and the fine relief, and lets light
 *  through the thin ones. Weaker devices keep the plain look. */
export function setDetail(on: boolean): void {
  if (on === fine) return; fine = on; const all = materials(); if (on) plain = Object.fromEntries((Object.keys(FINE) as Mat[]).map((k) => [k, all[k].bumpMap]));
  for (const k of Object.keys(FINE) as Mat[]) { const m = all[k], [id, deep] = FINE[k] as [ReliefId, number]; m.normalMap = on ? relief(id) : null; m.normalScale.setScalar(deep); m.bumpMap = on ? null : plain[k] ?? null; }
  for (const m of Object.values(all)) { const thin = m === all.cloth ? '0.95' : m === all.leaf ? '0.7' : m === all.glow ? '0.5' : ''; m.defines = { ...(on ? RELIEF : { STANDARD: '' }), ...(on && thin ? { BACKLIGHT: thin } : {}) }; m.needsUpdate = true; }
}
/** For hats and collars, which must never be cut away from the cat that wears them. */
const worn = new Map<Mat, THREE.MeshStandardMaterial>();
export function wornMaterial(m: Mat): THREE.MeshStandardMaterial {
  const hit = worn.get(m); if (hit) return hit; const s = materials()[m];
  const c = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: s.roughness, metalness: s.metalness, map: s.map, bumpMap: s.bumpMap ?? plain[m] ?? null, bumpScale: s.bumpScale, side: s.side, transparent: s.transparent, opacity: s.opacity, depthWrite: s.depthWrite, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity }); worn.set(m, c); return c;
}
/** Copies for one door, so it can fade without its neighbours. */
export const doorMaterials = (ghost: { value: number }): Partial<Record<Mat, THREE.MeshStandardMaterial>> => Object.fromEntries((['paint', 'plastic', 'metal'] as Mat[]).map((k) => { const m = materials()[k], c = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, map: m.map, bumpMap: m.bumpMap, bumpScale: m.bumpScale }); return [k, seeThrough(c, ghost)]; }));
