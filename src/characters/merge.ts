import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bakes a group of small coloured meshes into one mesh with vertex colours. */
export function bake(root: THREE.Object3D, roughness = 0.2): THREE.Mesh {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), list: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return; let g = (o.geometry as THREE.BufferGeometry).clone(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); const c = (o.material as THREE.MeshStandardMaterial).color, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g);
  });
  const m = new THREE.Mesh(mergeGeometries(list) as THREE.BufferGeometry, bakedMaterial(roughness)); list.forEach((g) => g.dispose()); return m;
}
const cache = new Map<number, THREE.MeshStandardMaterial>();
function bakedMaterial(r: number): THREE.MeshStandardMaterial { let m = cache.get(r); if (!m) cache.set(r, (m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, emissive: '#ffffff', emissiveIntensity: 0 }))); return m; }
/** Objects that never move do not need their matrices rebuilt every frame. */
export function freeze(o: THREE.Object3D | null): void { o?.traverse((q) => { q.updateMatrix(); q.matrixAutoUpdate = false; }); o?.updateMatrixWorld(true); }
/** The same, and the whole branch is skipped from then on. Only for what never moves again. */
export function rest(o: THREE.Object3D | null): void { if (!o) return; freeze(o); o.updateMatrixWorld = () => {}; }
/** Skips a branch while it is hidden. It catches up in the first frame it is shown. */
export function restWhenHidden(o: THREE.Object3D | null): void { if (o) o.updateMatrixWorld = function (force) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force); }; }
/** For what physics moves now and then: put it where it is now, with its parts. */
export function stir(o: THREE.Object3D): void { o.updateMatrix(); THREE.Object3D.prototype.updateMatrixWorld.call(o, true); }
/** …and skip it from then on. It stays exactly there until it is stirred again. */
const still = (): void => {};
export function settle(o: THREE.Object3D): void { o.updateMatrixWorld = still; }
