import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { rest, restWhenHidden, settle, stir } from '../../src/characters/merge';

const pair = (): { root: THREE.Group; child: THREE.Object3D; seen: () => number } => { const root = new THREE.Group(), child = new THREE.Object3D(); child.position.set(0, 1, 0); root.position.set(2, 0, 0); root.add(child); let n = 0; const up = child.updateMatrix.bind(child); child.updateMatrix = () => { n++; up(); }; return { root, child, seen: () => n }; };
const x = (o: THREE.Object3D): number[] => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray();

describe('things that need no work every frame', () => {
  it('leaves hidden things alone, and puts them in the right place once shown', () => {
    const { root, child, seen } = pair(), scene = new THREE.Scene(); scene.add(root); restWhenHidden(root); root.visible = false; for (let i = 0; i < 5; i++) scene.updateMatrixWorld(); expect(seen()).toBe(0);
    root.position.set(5, 0, 0); root.visible = true; scene.updateMatrixWorld(); expect(x(child)).toEqual([5, 1, 0]); root.position.x = 6; scene.updateMatrixWorld(); expect(x(child)).toEqual([6, 1, 0]);
  });
  it('works out fixed things once, and physics can still ask where they are', () => {
    const { root, child, seen } = pair(), scene = new THREE.Scene(); scene.add(root); rest(root); const n = seen(); expect(x(child)).toEqual([2, 1, 0]); for (let i = 0; i < 5; i++) scene.updateMatrixWorld(); expect(seen()).toBe(n);
    child.updateWorldMatrix(true, false); expect(x(child)).toEqual([2, 1, 0]); expect(root.visible).toBe(true);
  });
});

describe('things physics can move', () => {
  const pair = () => { const root = new THREE.Object3D(), child = new THREE.Mesh(), scene = new THREE.Scene(); root.add(child); scene.add(root); scene.updateMatrixWorld(true); return { root, child, scene }; };
  it('are skipped while they lie still', () => {
    const { root, child, scene } = pair(); let visits = 0; const look = child.updateMatrixWorld.bind(child); child.updateMatrixWorld = (f) => { visits++; look(f); };
    settle(root); scene.updateMatrixWorld(); scene.updateMatrixWorld(); expect(visits).toBe(0);
  });
  it('are drawn in the right place as soon as they move again', () => {
    const { root, child, scene } = pair(); settle(root); root.position.set(1, 2, 3); stir(root); scene.updateMatrixWorld(); expect(child.matrixWorld.elements.slice(12, 15)).toEqual([1, 2, 3]);
  });
  it('keep the last place they were moved to', () => {
    const { root, child, scene } = pair(); root.position.set(4, 5, 6); stir(root); settle(root); scene.updateMatrixWorld(); expect(child.matrixWorld.elements.slice(12, 15)).toEqual([4, 5, 6]);
  });
});
