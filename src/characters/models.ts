import type * as THREE from 'three';
import { unpackModels } from './pack';

/** Bodies sculpted when the game was built. Without them the game sculpts its own, which
 *  looks the same and takes a few seconds longer. */
let baked: Map<string, THREE.BufferGeometry> | null = null;
export const useBaked = (m: Map<string, THREE.BufferGeometry> | null): void => { baked = m; };
export const ready = (key: string): THREE.BufferGeometry | null => baked?.get(key)?.clone() ?? null;
export async function fetchModels(url: string): Promise<void> {
  try {
    const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
    baked = unpackModels(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  } catch (e) { console.info('Building the models here instead.', e instanceof Error ? e.message : e); }
}
