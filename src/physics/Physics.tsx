import { memo, useMemo, useRef, type ReactNode } from 'react';
import { BallCollider, CapsuleCollider, CuboidCollider, CylinderCollider, Physics, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PROPS } from '../config/props';
import { FurnitureBuilder } from '../environment/builder';
import { mergeByMaterial } from '../environment/partGeometry';
import { materials } from '../environment/materials';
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
  solid ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 });
  const b = new FurnitureBuilder(); PROPS[type].draw(b); const out: Look = [], rest: THREE.BufferGeometry[] = [];
  mergeByMaterial([{ parts: b.parts }]).forEach((g, m) => { if (m === 'glass' || m === 'glow' || m === 'water' || m === 'metal') out.push({ mat: materials()[m], geo: g }); else rest.push(g); });
  if (rest.length) out.unshift({ mat: solid, geo: mergeGeometries(rest) as THREE.BufferGeometry }); looks.set(type, out); return out;
}

const Prop = memo(function Prop({ p, world }: { p: PropState; world: World }) {
  const d = PROPS[p.type], body = useRef<RapierRigidBody>(null), vis = useRef<THREE.Group>(null), prev = useRef(0), last = useRef(-1), was = useRef(true), look = useMemo(() => propLook(p.type), [p.type]);
  const q = useMemo(() => new THREE.Quaternion(), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useBeforePhysicsStep(() => {
    const b = body.current; if (!b) return; const live = p.status === 'home' || p.status === 'displaced';
    if (live !== was.current) { was.current = live; b.setEnabled(live); if (vis.current) vis.current.visible = live; }
    if (p.reset) { p.reset = false; b.setTranslation(p.pos, true); b.setRotation(q.setFromAxisAngle(up, p.homeYaw), true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); p.impulses.length = 0; prev.current = 0; last.current = world.clock; return; }
    if (!live) return;
    for (const i of p.impulses) { b.applyImpulse(i, true); b.applyTorqueImpulse({ x: i.z * 0.018, y: 0.002, z: -i.x * 0.018 }, true); } p.impulses.length = 0;
    if (b.isSleeping()) { p.speed = 0; return; } const v = b.linvel(); prev.current = Math.hypot(v.x, v.y, v.z); propMoved(world, p, b.translation(), prev.current);
  });
  const props = { mass: d.mass, friction: d.friction ?? FRICTION[d.sound], restitution: d.bounce ?? BOUNCE[d.sound] };
  return (
    <RigidBody ref={body} colliders={false} position={[p.pos.x, p.pos.y, p.pos.z]} rotation={[0, p.homeYaw, 0]} linearDamping={d.shape === 'ball' ? 0.55 : 0.25} angularDamping={d.shape === 'ball' ? 0.6 : 0.5} ccd={d.mass < 0.12}
      onCollisionEnter={({ other }) => {
        const who = other.rigidBody?.userData as { cat?: CatId } | undefined; if (who?.cat && world.cats[who.cat]) { p.lastCat = who.cat; p.lastPlayer = world.isPlayer(who.cat); p.touched = world.clock; return; }
        if (prev.current > 0.55 && world.clock - last.current > 0.09) { last.current = world.clock; propImpact(world, p, prev.current); }
      }}>
      {d.shape === 'box' ? <CuboidCollider args={d.size} {...props} /> : d.shape === 'cyl' ? <CylinderCollider args={[d.size[1], d.size[0]]} {...props} /> : <BallCollider args={[d.size[0]]} {...props} />}
      <group ref={vis}>{look.map((l, i) => <mesh key={i} geometry={l.geo} material={l.mat} castShadow receiveShadow />)}</group>
    </RigidBody>
  );
});
const House = memo(function House({ world }: { world: World }) {
  return <RigidBody type="fixed" colliders={false}>{world.house.boxes.map((b, i) => <CuboidCollider key={i} args={[(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2]} position={[(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]} friction={0.6} />)}<CuboidCollider args={[14, 0.5, 14]} position={[0, -0.5, 4]} friction={0.7} /></RigidBody>;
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
export function PhysicsWorld({ world, paused, propIds, children }: { world: World; paused: boolean; propIds: string; children?: ReactNode }) {
  const list = useMemo(() => [...world.props.values()], [world, propIds]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={paused} interpolate><House world={world} /><Bodies world={world} />{list.map((p) => <Prop key={`${p.id}:${propIds.split('|')[0]}`} p={p} world={world} />)}{children}</Physics>;
}
