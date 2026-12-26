import { memo, useMemo, useRef, type ReactNode } from 'react';
import { BallCollider, CapsuleCollider, CuboidCollider, CylinderCollider, Physics, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from '@react-three/rapier';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PROPS } from '../config/props';
import { FurnitureBuilder } from '../environment/builder';
import { mergeByMaterial } from '../environment/partGeometry';
import { materials } from '../environment/materials';
import { seeThrough } from '../environment/seeThrough';
import { rest } from '../characters/merge';
import { propImpact, propMoved } from '../game/sim';
import type { PropState, World } from '../game/world';
import { CAT_IDS, HUMAN_IDS, type CatId } from '../game/types';

const FRICTION: Record<string, number> = { glass: 0.35, ceramic: 0.45, wood: 0.6, metal: 0.4, plastic: 0.5, soft: 0.95, paper: 0.7 };
const BOUNCE: Record<string, number> = { glass: 0.08, ceramic: 0.1, wood: 0.2, metal: 0.25, plastic: 0.3, soft: 0.05, paper: 0.12 };
type Look = { mat: THREE.Material; geo: THREE.BufferGeometry }[];
const looks = new Map<string, Look>();
let solid: THREE.MeshStandardMaterial | null = null;
/** One mesh for the opaque part of an object, plus glass or glow where it has any. */
export function propLook(type: string): Look {
  const hit = looks.get(type); if (hit) return hit;
  solid ??= seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }));
  const b = new FurnitureBuilder(); PROPS[type].draw(b); const out: Look = [], rest: THREE.BufferGeometry[] = [];
  mergeByMaterial([{ parts: b.parts }]).forEach((g, m) => { if (m === 'glass' || m === 'glow' || m === 'water' || m === 'metal') out.push({ mat: materials()[m], geo: g }); else { g.deleteAttribute('softPos'); g.deleteAttribute('softNor'); rest.push(g); } });
  if (rest.length) out.unshift({ mat: solid, geo: mergeGeometries(rest) as THREE.BufferGeometry }); looks.set(type, out); return out;
}

/** Objects physics is currently moving. Everything else keeps its last matrix. */
const moving = new Map<string, { o: THREE.Object3D; left: number }>();
const shown = new Map<string, { o: THREE.Object3D; p: PropState }>();
const Prop = memo(function Prop({ p, world }: { p: PropState; world: World }) {
  const d = PROPS[p.type], body = useRef<RapierRigidBody>(null), vis = useRef<THREE.Group>(null), prev = useRef(0), frame = useRef(-1), last = useRef(-1), was = useRef(true), look = useMemo(() => propLook(p.type), [p.type]);
  const q = useMemo(() => new THREE.Quaternion(), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useBeforePhysicsStep(() => {
    const b = body.current; if (!b) return; const live = p.status === 'home' || p.status === 'displaced';
    if (live !== was.current) { was.current = live; b.setEnabled(live); }
    const root = vis.current?.parent; if (root && (p.reset || !b.isSleeping())) { root.matrixAutoUpdate = false; moving.set(p.id, { o: root, left: 4 }); }
    if (p.reset) { p.reset = false; if (d.heavy) b.setBodyType(p.status === 'home' ? 1 : 0, true); b.setTranslation(p.pos, true); b.setRotation(q.setFromAxisAngle(up, p.homeYaw), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); p.impulses.length = 0; prev.current = 0; last.current = world.clock; return; }
    if (!live) return;
    // Fixed until now, so it has no mass to push against yet: set it falling instead.
    if (d.heavy && p.impulses.length) { const { x, z } = p.impulses[0], h = d.size[1]; p.impulses.length = 0; b.setBodyType(0, true); b.setLinvel({ x: x * h * 6, y: 0.2, z: z * h * 6 }, true); b.setAngvel({ x: z * 6, y: 0, z: -x * 6 }, true); }
    for (const i of p.impulses) { b.applyImpulse(i, true); b.applyTorqueImpulse({ x: i.z * 0.018, y: 0.002, z: -i.x * 0.018 }, true); } p.impulses.length = 0;
    if (b.isSleeping()) { p.speed = 0; return; } const v = b.linvel(), now = Math.hypot(v.x, v.y, v.z);
    // Landings are reported once per frame, but a slow device takes several steps per frame. Keep the fastest one, or nothing would ever break there.
    prev.current = frame.current === world.clock ? Math.max(prev.current, now) : now; frame.current = world.clock; propMoved(world, p, b.translation(), now);
  });
  const props = { mass: d.mass, friction: d.friction ?? FRICTION[d.sound], restitution: d.bounce ?? BOUNCE[d.sound] };
  return (
    <RigidBody ref={body} colliders={false} position={[p.pos.x, p.pos.y, p.pos.z]} rotation={[0, p.homeYaw, 0]} linearDamping={d.shape === 'ball' ? 0.55 : 0.25} angularDamping={d.shape === 'ball' ? 0.6 : 0.5} ccd={d.mass < 0.12}
      onCollisionEnter={({ other }) => {
        const who = other.rigidBody?.userData as { cat?: CatId } | undefined; if (who?.cat && world.cats[who.cat]) { p.lastCat = who.cat; p.lastPlayer = world.isPlayer(who.cat); p.touched = world.clock; return; }
        if (prev.current > 0.55 && world.clock - last.current > 0.09) { last.current = world.clock; propImpact(world, p, prev.current); }
      }}>
      {d.shape === 'box' ? <CuboidCollider args={d.size} {...props} /> : d.shape === 'cyl' ? <CylinderCollider args={[d.size[1], d.size[0]]} {...props} /> : <BallCollider args={[d.size[0]]} {...props} />}
      <group ref={(g) => { vis.current = g; if (g) shown.set(p.id, { o: g, p }); else shown.delete(p.id); }} matrixAutoUpdate={false}>{look.map((l, i) => <mesh key={i} geometry={l.geo} material={l.mat} castShadow receiveShadow matrixAutoUpdate={false} />)}</group>
    </RigidBody>
  );
});
/** Three hundred invisible walls that never move. */
const hush = (g: THREE.Group | null): void => rest(g);
const House = memo(function House({ world }: { world: World }) {
  return <group ref={hush} visible={false}><RigidBody type="fixed" colliders={false}>{world.house.boxes.map((b, i) => <CuboidCollider key={i} args={[(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2]} position={[(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]} friction={0.6} />)}<CuboidCollider args={[14, 0.5, 14]} position={[0, -0.5, 4]} friction={0.7} /></RigidBody></group>;
});
/** Characters push objects but are not pushed back. */
function Bodies({ world }: { world: World }) {
  const cats = useRef<Record<string, RapierRigidBody | null>>({}), people = useRef<Record<string, RapierRigidBody | null>>({});
  useBeforePhysicsStep(() => { for (const id of CAT_IDS) { const c = world.cats[id]; cats.current[id]?.setNextKinematicTranslation({ x: c.pos.x, y: c.pos.y + 0.14 - (c.hidden ? 5 : 0), z: c.pos.z }); } for (const id of HUMAN_IDS) { const h = world.humans[id]; people.current[id]?.setNextKinematicTranslation({ x: h.pos.x, y: h.pos.y + 0.75 - (h.seat ? 8 : 0), z: h.pos.z }); } });
  return (<>
    {CAT_IDS.map((id) => <RigidBody key={id} ref={(b) => { cats.current[id] = b; }} type="kinematicPosition" colliders={false} userData={{ cat: id }} position={[world.cats[id].pos.x, 0.14, world.cats[id].pos.z]}><BallCollider args={[0.115]} /></RigidBody>)}
    {HUMAN_IDS.map((id) => <RigidBody key={id} ref={(b) => { people.current[id] = b; }} type="kinematicPosition" colliders={false} userData={{ human: id }} position={[world.humans[id].pos.x, 0.75, world.humans[id].pos.z]}><CapsuleCollider args={[0.55, 0.15]} /></RigidBody>)}
  </>);
}
function PropDrawing({ far }: { far: number }) {
  const t = useRef(0);
  useFrame(({ camera }, dt) => {
    moving.forEach((m, id) => { m.o.updateMatrix(); m.o.matrixWorldNeedsUpdate = true; if (--m.left <= 0) moving.delete(id); });
    if ((t.current -= dt) > 0) return; t.current = 0.2; const c = camera.position;
    shown.forEach(({ o, p }) => { const d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z); o.visible = (p.status === 'home' || p.status === 'displaced') && d < far; const near = d < 5.5; if (o.userData.near !== near) { o.userData.near = near; for (const m of o.children) m.castShadow = near; } });
  });
  return null;
}
export function PhysicsWorld({ world, paused, propIds, far, rate, children }: { world: World; paused: boolean; propIds: string; far: number; rate: number; children?: ReactNode }) {
  const list = useMemo(() => [...world.props.values()], [world, propIds]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Physics gravity={[0, -9.81, 0]} timeStep={1 / rate} paused={paused} interpolate><House world={world} /><Bodies world={world} />{list.map((p) => <Prop key={`${p.id}:${propIds.split('|')[0]}`} p={p} world={world} />)}<PropDrawing far={far} />{children}</Physics>;
}
