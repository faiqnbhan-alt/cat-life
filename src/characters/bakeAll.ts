import type * as THREE from 'three';
import { CATS } from '../config/cats';
import { HUMANS, LOOKS } from '../config/humans';
import { buildCat } from '../cats/catRig';
import { buildHuman } from '../humans/humanRig';
import { packModels } from './pack';

/** Runs while the site is being built (see vite.config.ts), never in the browser. */
export function bakeModels(): Uint8Array {
  const all: Record<string, THREE.BufferGeometry> = {};
  for (const c of Object.values(CATS)) all[`cat.${c.id}`] = buildCat(c, c.coat).base;
  for (const h of Object.values(HUMANS)) { const m = buildHuman(h, LOOKS[h.look]), k = `human.${h.id}.${h.look}`; all[`${k}.body`] = m.body; all[`${k}.shirt`] = m.shirt; if (m.scarf) all[`${k}.scarf`] = m.scarf; }
  return packModels(all);
}
