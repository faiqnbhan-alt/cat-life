import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CATS, COATS, type CoatId } from '../config/cats';
import { CAT_IDS, type CatId } from '../game/types';
import type { World } from '../game/world';
import { CatAnimator } from '../animations/catAnimator';
import { furDetail, furGeometry, furMaterial, throughEars } from '../characters/fur';
import { bake, restWhenHidden } from '../characters/merge';
import { mergeByMaterial } from '../environment/partGeometry';
import { wornMaterial } from '../environment/materials';
import { seeThrough } from '../environment/seeThrough';
import { catSpots } from '../environment/catSpots';
import { cam } from '../game/input';
import { inSight } from '../game/sight';
import { WEARABLES } from './wearables';
import { TREASURES } from './treasures';
import { FurnitureBuilder } from '../environment/builder';
import type { Treasure } from '../missions/stories';
import { B, EYE, buildCat } from './catRig';
import type { Slot } from '../progression/progress';

const furTime = { value: 0 };
const black = new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.12 }), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' }), mouthMat = new THREE.MeshStandardMaterial({ color: '#7c2a35', roughness: 0.6 }), whisker = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }), lip = new THREE.MeshStandardMaterial({ color: '#4a3536', roughness: 0.8 });
const ball = new THREE.SphereGeometry(1, 20, 14);
const at = (o: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => { o.position.set(x, y - 0.3, z - 0.205); return o; };

function makeFace(coat: CoatId): { group: THREE.Group; eyes: THREE.Group[]; pupils: THREE.Mesh[]; mouth: THREE.Mesh; iris: THREE.MeshStandardMaterial } {
  const group = new THREE.Group(), eyes: THREE.Group[] = [], pupils: THREE.Mesh[] = [];
  const iris = new THREE.MeshStandardMaterial({ color: COATS[coat].eyes, roughness: 0.08, emissive: COATS[coat].eyes, emissiveIntensity: 0 }), nose = new THREE.MeshStandardMaterial({ color: COATS[coat].skin, roughness: 0.45 });
  for (const s of [1, -1]) {
    const e = new THREE.Group(); at(e, s * EYE[0], EYE[1], EYE[2]); e.rotation.y = s * 0.3; e.rotation.x = -0.06;
    const rim = new THREE.Mesh(ball, black); rim.scale.set(0.0208, 0.0208, 0.012); rim.position.z = -0.0015; const i = new THREE.Mesh(ball, iris); i.scale.set(0.0188, 0.0188, 0.0148); i.position.z = 0.0002;
    const p = new THREE.Mesh(ball, black); p.scale.set(0.007, 0.0145, 0.0045); p.position.z = 0.0118; const h = new THREE.Mesh(ball, shine); h.scale.setScalar(0.0037); h.position.set(0.0058, 0.0072, 0.0138); const h2 = new THREE.Mesh(ball, shine); h2.scale.setScalar(0.0018); h2.position.set(-0.0055, -0.0055, 0.0142);
    const base = new THREE.Group(); base.add(rim, i, h, h2); e.add(bake(base, 0.1), p); group.add(e); eyes.push(e); pupils.push(p);
  }
  const still = new THREE.Group(); const n = new THREE.Mesh(ball, nose); at(n, 0, 0.3125, 0.3385); n.scale.set(0.0092, 0.0064, 0.0052); still.add(n);
  const arc = new THREE.TorusGeometry(0.0078, 0.0011, 6, 12, Math.PI); for (const s of [1, -1]) { const m = new THREE.Mesh(arc, lip); at(m, s * 0.0076, 0.3, 0.3375); m.rotation.set(-0.1, s * 0.3, Math.PI); still.add(m); }
  const mouth = new THREE.Mesh(ball, mouthMat); at(mouth, 0, 0.2895, 0.3245); mouth.scale.set(0.012, 0.001, 0.008); group.add(mouth);
  const wg = new THREE.CylinderGeometry(0.00025, 0.0008, 0.1, 4); wg.translate(0, 0.05, 0);
  for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(wg, whisker); at(m, s * 0.027, 0.302 - k * 0.0035, 0.326); m.rotation.set(0.35, 0, -s * (1.28 + k * 0.14)); still.add(m); }
  for (const s of [1, -1]) for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(wg, whisker); at(m, s * 0.03, 0.357, 0.292); m.scale.setScalar(0.6); m.rotation.set(0.6, 0, -s * (0.35 + k * 0.3)); still.add(m); }
  group.add(bake(still, 0.5));
  group.traverse((o) => { o.castShadow = false; });
  return { group, eyes, pupils, mouth, iris };
}

/** One cat: skinned body, fur shells, face and whatever it is wearing. */
export function CatView({ world, id, coat, shells, thin, worn, showAlways, shadows }: { world: World; id: CatId; coat: CoatId; shells: number; /** The sun shines through the ears. */ thin?: boolean; worn: Partial<Record<Slot, string>>; showAlways?: boolean; /** A cat out of view still throws shadows into it. */ shadows: boolean }) {
  const group = useRef<THREE.Group>(null), cfg = CATS[id];
  const ghost = useMemo(() => ({ value: 0 }), []);
  const model = useMemo(() => {
    const rig = buildCat(cfg, coat), face = makeFace(coat);
    const hide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); if (thin) { throughEars(hide); hide.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;'); }; }
    const skin = new THREE.SkinnedMesh(rig.base, seeThrough(hide, ghost, false)); skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false; skin.add(rig.root); skin.bind(rig.skeleton);
    rig.bones[B.head].add(face.group);
    return { rig, face, skin, anim: new CatAnimator(rig, cfg.id.length * 2.3, cfg.scale) };
  }, [cfg, coat, ghost, thin]);
  const fur = useMemo(() => {
    if (!shells) return null; const coatMat = furMaterial(0.0155 * cfg.fluff, furTime); if (thin) throughEars(coatMat); const m = new THREE.SkinnedMesh(furGeometry(model.rig.base, shells), seeThrough(coatMat, ghost, false)); m.bind(model.rig.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; /* after everything solid, as it writes no depth */ return m;
  }, [model, shells, cfg, ghost, thin]);
  useEffect(() => () => { model.skin.geometry.dispose(); (model.skin.material as THREE.Material).dispose(); }, [model]);
  useEffect(() => () => { fur?.geometry.dispose(); (fur?.material as THREE.Material | undefined)?.dispose(); }, [fur]);
  // Accessories ride on the bones.
  const key = JSON.stringify(worn);
  useEffect(() => {
    const added: THREE.Object3D[] = [];
    for (const item of Object.values(worn)) {
      const def = item ? WEARABLES[item] : undefined; if (!def) continue; const g = new THREE.Group();
      mergeByMaterial([{ parts: def.build().parts }]).forEach((geo, mat) => { const m = new THREE.Mesh(geo, wornMaterial(mat)); m.castShadow = true; g.add(m); });
      const bone = def.on === 'head' ? B.head : def.on === 'neck' ? B.neck : B.chest; g.position.set(...def.at); model.rig.bones[bone].add(g); added.push(g);
    }
    return () => added.forEach((g) => { g.removeFromParent(); g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, model]);

  // Whatever the story has put in its mouth.
  const bite = useMemo(() => { const g = new THREE.Group(), of: Record<string, THREE.Group> = {}; g.position.set(0, -0.012, 0.137); for (const k of Object.keys(TREASURES) as Treasure[]) { const b = new FurnitureBuilder(), q = (of[k] = new THREE.Group()); TREASURES[k](b); mergeByMaterial([{ parts: b.parts }]).forEach((geo, mat) => { const m = new THREE.Mesh(geo, wornMaterial(mat)); m.castShadow = true; q.add(m); }); q.visible = false; g.add(q); } return { g, of }; }, []);
  useEffect(() => { model.rig.bones[B.head].add(bite.g); return () => { bite.g.removeFromParent(); }; }, [model, bite]);
  useFrame(({ camera }, dtRaw) => {
    for (const k in bite.of) bite.of[k].visible = world.player === id && world.controlled && world.holding === k;
    const c = world.cats[id], g = group.current; if (!g) return; const dt = Math.min(dtRaw, 0.05); furTime.value = world.clock;
    model.anim.update(c, dt, world.isNight ? 1 : 0);
    const me = world.player === id, stage = cam.stage; if (stage && me) { g.position.set(stage.x, 0, stage.z); g.rotation.y = stage.yaw; } else { g.position.set(c.pos.x, c.pos.y, c.pos.z); g.rotation.y = c.yaw; } g.scale.setScalar(cfg.scale); catSpots.value[CAT_IDS.indexOf(id)].set(g.position.x, g.position.y, g.position.z, g.rotation.y);
    // Another cat right in front of the camera turns see-through, like people do.
    let block = false; if (!me && world.controlled && !stage) { const p = world.cat.pos, ax = p.x - camera.position.x, ay = p.y + 0.24 - camera.position.y, az = p.z - camera.position.z, l2 = ax * ax + ay * ay + az * az || 1, u = Math.max(0, Math.min(1, ((c.pos.x - camera.position.x) * ax + (c.pos.y + 0.24 - camera.position.y) * ay + (c.pos.z - camera.position.z) * az) / l2)); block = u < 1 - 0.32 / Math.sqrt(l2) && Math.hypot(camera.position.x + ax * u - c.pos.x, camera.position.y + ay * u - c.pos.y - 0.24, camera.position.z + az * u - c.pos.z) < 0.42; }
    ghost.value += ((block ? 0.86 : 0) - ghost.value) * Math.min(1, dt * 9); model.face.group.visible = ghost.value < 0.45;
    // Out of sight inside a cupboard or behind a curtain, but only for people. The player still sees their cat.
    g.visible = showAlways !== false && !(stage && !me && Math.hypot(c.pos.x - stage.x, c.pos.z - stage.z) < 1.6) && (!!stage || shadows || inSight(c.pos.x, c.pos.y + 0.3, c.pos.z, 0.85)); if (fur) { const far = Math.hypot(c.pos.x - camera.position.x, c.pos.y - camera.position.y, c.pos.z - camera.position.z); fur.visible = !!stage || inSight(c.pos.x, c.pos.y + 0.3, c.pos.z, 0.85); furDetail(fur.geometry as THREE.InstancedBufferGeometry, far < 2.6 || stage ? shells : Math.max(5, Math.round(shells * (far < 5 ? 0.6 : 0.36)))); }
    const f = model.face, a = model.anim.face;
    f.iris.emissiveIntensity += ((world.isNight ? 0.85 : 0) - f.iris.emissiveIntensity) * dt * 2; for (const e of f.eyes) e.scale.y = Math.max(0.09, Math.min(1.1, a.eye)); const w = 0.0045 + a.pupil * 0.0085; for (const p of f.pupils) p.scale.x = w;
    const mo = Math.max(0, a.mouth); f.mouth.scale.set(0.0085 + mo * 0.003, 0.001 + mo * 0.0115, 0.008 + mo * 0.003); f.mouth.visible = mo > 0.06;
  });
  return <group ref={(g) => { group.current = g; restWhenHidden(g); }}><primitive object={model.skin} />{fur && <primitive object={fur} />}</group>;
}
