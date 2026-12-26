import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HUMANS, LOOKS, type LookId } from '../config/humans';
import { PROPS } from '../config/props';
import type { HumanId } from '../game/types';
import type { World } from '../game/world';
import { HumanAnimator } from '../animations/humanAnimator';
import { bake, restWhenHidden } from '../characters/merge';
import { inSight } from '../game/sight';
import { FurnitureBuilder } from '../environment/builder';
import { mergeByMaterial } from '../environment/partGeometry';
import { materials } from '../environment/materials';
import { floral } from '../environment/textures';
import { EYE_AT, H, buildHuman, shirtMaterial } from './humanRig';

const ball = new THREE.SphereGeometry(1, 18, 12), white = new THREE.MeshStandardMaterial({ color: '#fbfaf7', roughness: 0.2 }), iris = new THREE.MeshStandardMaterial({ color: '#3b241a', roughness: 0.12 }), pup = new THREE.MeshStandardMaterial({ color: '#0b0808', roughness: 0.1 }), shine = new THREE.MeshBasicMaterial({ color: '#fff' }), lipM = new THREE.MeshStandardMaterial({ color: '#a4504a', roughness: 0.6 }), mouthM = new THREE.MeshStandardMaterial({ color: '#5a1d22', roughness: 0.7 }), browM = new THREE.MeshStandardMaterial({ color: '#1b1412', roughness: 0.9 });
const local = (x: number, y: number, z: number): [number, number, number] => [x, y - 1.45, z - 0.005];

function face(lashes: boolean) {
  const g = new THREE.Group(), eyes: THREE.Group[] = [], brows: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.position.set(...local(s * EYE_AT[0], EYE_AT[1], EYE_AT[2] - 0.0045)); e.rotation.y = s * 0.3;
    const w = new THREE.Mesh(ball, white); w.scale.set(0.0205, 0.0215, 0.0112); const i = new THREE.Mesh(ball, iris); i.scale.set(0.0138, 0.0152, 0.0042); i.position.z = 0.0082; const p = new THREE.Mesh(ball, pup); p.scale.set(0.0075, 0.0086, 0.003); p.position.z = 0.0106; const h = new THREE.Mesh(ball, shine); h.scale.setScalar(0.0035); h.position.set(0.0048, 0.0062, 0.0128);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.0206, lashes ? 0.0021 : 0.0014, 6, 14, Math.PI * 0.92), browM); lid.position.z = 0.0055; lid.rotation.z = Math.PI * 0.04; lid.scale.y = 1.04;
    const base = new THREE.Group(); base.add(w, i, p, h, lid); e.add(bake(base, 0.16)); g.add(e); eyes.push(e);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(lashes ? 0.0034 : 0.0046, 0.026, 4, 8), browM); b.position.set(...local(s * 0.043, EYE_AT[1] + 0.036, 0.1125)); b.rotation.set(0, s * 0.35, Math.PI / 2 - s * 0.1); g.add(b); brows.push(b);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0028, 6, 16, Math.PI * 0.8), lipM); smile.position.set(...local(0, 1.522, 0.1125)); smile.rotation.z = Math.PI + Math.PI * 0.1; g.add(smile);
  const mouth = new THREE.Mesh(ball, mouthM); mouth.position.set(...local(0, 1.502, 0.1045)); g.add(mouth);
  return { g, eyes, brows, smile, mouth };
}
/** Things people hold. Built once and shown when needed. */
function heldItems(): Record<string, THREE.Group> {
  const def: Record<string, (b: FurnitureBuilder) => void> = {
    mop: (b) => { b.cyl(0.012, 0.012, 1.25, 0, -0.2, 0.0, 'wood', '#ffb930', { seg: 8 }).box(0.24, 0.03, 0.09, 0, -0.82, 0, 'plastic', '#e8436a'); for (let i = 0; i < 18; i++) b.cyl(0.011, 0.014, 0.12, -0.105 + (i % 9) * 0.026, -0.88, i < 9 ? 0.025 : -0.025, 'fabric', i % 3 ? '#f4f1e6' : '#cfe6dc', { seg: 6 }); },
    phone: (b) => { b.box(0.066, 0.13, 0.009, 0, -0.06, 0.03, 'plastic', '#16181d').box(0.058, 0.118, 0.002, 0, -0.06, 0.0245, 'glow', '#a9d9ff'); },
    food: (b) => { b.box(0.17, 0.26, 0.09, 0, -0.12, 0.05, 'paper', '#e8436a', { round: 0.03 }).box(0.12, 0.1, 0.004, 0, -0.12, 0.097, 'paper', '#fff6e6').ball(0.03, 0.018, 0.004, 0, -0.12, 0.1, 'paper', '#2f7f9b'); },
    wand: (b) => { b.cyl(0.005, 0.006, 0.55, 0, -0.1, 0.25, 'wood', '#c79a62', { rx: 1.35, seg: 6 }).cyl(0.0015, 0.0015, 0.4, 0, -0.25, 0.52, 'fabric', '#ffffff', { seg: 4 }); for (let i = 0; i < 5; i++) b.ball(0.012, 0.05, 0.004, Math.sin(i * 1.3) * 0.02, -0.48, 0.52 + Math.cos(i * 1.3) * 0.02, 'fabric', ['#e8436a', '#ffb930', '#4f9bc4'][i % 3], { ry: i, rx: 0.3 }); },
    cloth: (b) => { b.box(0.17, 0.02, 0.13, 0, -0.09, 0.03, 'fabric', '#ffb930', { round: 0.008, rz: 0.2 }); },
  };
  const out: Record<string, THREE.Group> = {};
  for (const k in def) { const b = new FurnitureBuilder(); def[k](b); out[k] = meshGroup(b); out[k].visible = false; }
  return out;
}
export function meshGroup(b: FurnitureBuilder): THREE.Group { const g = new THREE.Group(); mergeByMaterial([{ parts: b.parts }]).forEach((geo, m) => { const o = new THREE.Mesh(geo, materials()[m]); o.castShadow = true; g.add(o); }); return g; }

const triplanar = (tex: THREE.Texture): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uTex = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vRN = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec3 vRN; uniform sampler2D uTex;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 bw = pow(abs(normalize(vRN)), vec3(6.0)); bw /= (bw.x + bw.y + bw.z); vec3 qq = vR * 3.4; diffuseColor.rgb *= texture2D(uTex, qq.zy).rgb * bw.x + texture2D(uTex, qq.xz).rgb * bw.y + texture2D(uTex, qq.xy).rgb * bw.z;'); };
  return m;
};

export function HumanView({ world, id, look, shadows }: { world: World; id: HumanId; look: LookId; /** People out of view still throw shadows into it. */ shadows: boolean }) {
  const group = useRef<THREE.Group>(null), cfg = HUMANS[id], scale = cfg.height / 1.7;
  const model = useMemo(() => {
    const L = LOOKS[look], m = buildHuman(cfg, L), f = face(L.hair === 'headscarf' || L.hair === 'long');
    const body = new THREE.SkinnedMesh(m.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })); body.add(m.root); body.bind(m.skeleton); body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false;
    const shirt = new THREE.SkinnedMesh(m.shirt, shirtMaterial(L, look === 'olive' ? 1 : look === 'jersey' ? 2 : 0, cfg.build)); shirt.bind(m.skeleton, new THREE.Matrix4()); shirt.castShadow = true; shirt.receiveShadow = true; shirt.frustumCulled = false;
    let scarf: THREE.SkinnedMesh | null = null; if (m.scarf) { scarf = new THREE.SkinnedMesh(m.scarf, L.scarf === 'floral' ? triplanar(floral()) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); scarf.bind(m.skeleton, new THREE.Matrix4()); scarf.castShadow = true; scarf.receiveShadow = true; scarf.frustumCulled = false; }
    m.bones[H.head].add(f.g); const held = heldItems(); for (const k in held) { held[k].position.set(-0.012, -0.03, 0.02); held[k].visible = true; }
    m.bones[H.head].position.y -= 0.024;
    // Children and shorter adults have proportionally larger heads.
    m.bones[H.head].scale.setScalar(1.08 + (1.7 - cfg.height) * 0.35);
    const quilt = meshGroup(new FurnitureBuilder().box(0.72, 0.36, 1.3, 0, 0.15, 0.4, 'fabric', look === 'jersey' ? '#e2492f' : look === 'olive' ? '#2f7f9b' : '#d9748c', { round: 0.15 })); quilt.visible = false;
    return { m, f, body, shirt, scarf, held, quilt, anim: new HumanAnimator(m, cfg.id.length * 1.7, scale) };
  }, [cfg, look, scale]);
  const carried = useRef<{ type: string | null; g: THREE.Group | null }>({ type: null, g: null });
  useMemo(() => { for (const m of [model.body, model.shirt, model.scarf]) if (m) m.userData.fades = true; }, [model]);
  useEffect(() => () => { model.body.geometry.dispose(); model.shirt.geometry.dispose(); model.scarf?.geometry.dispose(); }, [model]);
  const fade = useRef(1);
  useFrame(({ camera }, dtRaw) => {
    const h = world.humans[id], g = group.current; if (!g) return;
    // See-through while standing between the camera and the player's cat.
    const c = world.cat.pos, ax = c.x - camera.position.x, az = c.z - camera.position.z, l2 = ax * ax + az * az || 1, u = Math.max(0, Math.min(1, ((h.pos.x - camera.position.x) * ax + (h.pos.z - camera.position.z) * az) / l2)), off = Math.hypot(camera.position.x + ax * u - h.pos.x, camera.position.z + az * u - h.pos.z);
    const block = world.controlled && ((u > 0.02 && u < 0.93 && off < 0.26) || Math.hypot(camera.position.x - h.pos.x, camera.position.z - h.pos.z) < 0.5); fade.current += ((block ? 0.16 : 1) - fade.current) * Math.min(1, dtRaw * 9);
    for (const m of [model.body, model.shirt, model.scarf]) { if (!m) continue; const mt = m.material as THREE.MeshStandardMaterial, see = fade.current < 0.97; if (mt.transparent !== see) { mt.transparent = see; mt.needsUpdate = true; } mt.opacity = see ? fade.current : 1; }
    model.f.g.visible = fade.current > 0.5; model.anim.update(h, Math.min(dtRaw, 0.05));
    g.visible = shadows || inSight(h.pos.x, h.pos.y + 0.9, h.pos.z, 1.5); g.position.set(h.pos.x, h.pos.y, h.pos.z); g.rotation.y = h.yaw; g.scale.setScalar(scale);
    const a = model.anim.face, f = model.f; for (const e of f.eyes) e.scale.y = Math.max(0.07, Math.min(1.25, a.eye));
    f.brows.forEach((b, i) => { const s = i ? -1 : 1; b.position.y = EYE_AT[1] + 0.036 - 1.45 + a.brow * 0.008 - Math.max(0, a.browIn) * 0.004; b.rotation.z = Math.PI / 2 - s * (0.1 - a.browIn * 0.42); });
    const op = a.open; f.smile.scale.set(1, op > 0.12 ? 0.02 : Math.abs(a.smile) * 0.75 + 0.08, 1); f.smile.rotation.z = a.smile >= 0 ? Math.PI * 1.1 : Math.PI * 0.1; f.smile.position.y = 1.51 - 1.45 + (a.smile >= 0 ? 0.008 * a.smile : -0.018); f.smile.visible = op <= 0.12;
    f.mouth.visible = op > 0.12; f.mouth.scale.set(0.014 + Math.max(0, a.smile) * 0.007, 0.004 + op * 0.017, 0.0085);
    for (const k in model.held) { const o = model.held[k], use = h.carry === k && h.anim !== 'sleep' && fade.current > 0.5; if (use && !o.parent) model.m.bones[H.hR].add(o); else if (!use && o.parent) o.removeFromParent(); }
    model.held.mop.rotation.set(h.anim === 'clean' ? 0.95 : 0.55, 0, h.anim === 'clean' ? 0.25 : 0.05); model.held.phone.rotation.set(2.5, 0, 0);
    model.quilt.visible = h.anim === 'sleep' && h.seatK > 0.95;
    const want = h.carry === 'prop' ? h.carryProp : null; if (want !== carried.current.type) { carried.current.g?.removeFromParent(); carried.current = { type: want, g: null }; if (want) { const b = new FurnitureBuilder(); PROPS[want].draw(b); const q = meshGroup(b); q.position.set(0, -0.12, 0.05); model.m.bones[H.hR].add(q); carried.current.g = q; } }
  });
  return <group ref={(g) => { group.current = g; restWhenHidden(g); }}><primitive object={model.body} /><primitive object={model.shirt} />{model.scarf && <primitive object={model.scarf} />}<primitive object={model.quilt} /></group>;
}
