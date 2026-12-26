import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM_BY_ID, roomAt } from '../environment/layout';
import { doorBlocks, doorDistance } from '../environment/doors';
import { aimSeeThrough, doorFade } from '../environment/seeThrough';
import { CATS } from '../config/cats';
import { partAt, poseOf } from '../physics/body';
import { audio } from '../audio/audio';
import { look } from './sight';
import { cameraSpace, clipTo, coverOf, reach, nearSpace, solveCamera, viewBlocked } from './cameraMath';
import { followYaw } from './follow';
import { cam, padStick, photoMove, stick } from './input';
import { useGame, world } from './store';

/** Where a cat stands to be looked at in the character screens: open floor, good light. */
const STAGE = { x: -2.9, z: 3.1, yaw: 0.9 };

/** Third-person camera. It follows the cat, never ends up inside a wall, climbs when there is
 *  no room behind, and shows the cat through anything still in the way. */
export function CameraRig() {
  const { camera } = useThree(), at = useRef(new THREE.Vector3(-5, 0.5, 1.5)), d = useRef(1.9), lift = useRef(0.32), hole = useRef(0), v = useMemo(() => new THREE.Vector3(), []), last = useRef(''), space = useMemo(() => cameraSpace(world.camCol.boxes), []);
  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), st = useGame.getState(), t = s.clock.elapsedTime, k = (n: number): number => 1 - Math.exp(-n * dt), p = camera as THREE.PerspectiveCamera;
    if (cam.free) { const [a, b, c0, x, y, z, f] = cam.free; camera.position.set(a, b, c0); camera.lookAt(x, y, z); if (f && p.fov !== f) { p.fov = f; p.updateProjectionMatrix(); } aimSeeThrough(camera, x, y, z, 0); look(camera); return; }
    const looking = st.screen === 'characters' || st.screen === 'newgame', mode = looking ? 'look' : st.screen === 'photo' ? 'photo' : st.started ? 'play' : 'menu', cut = mode !== last.current; last.current = mode; cam.stage = looking ? STAGE : null;
    const c = world.cat, calm = st.settings.reducedMotion ? 0 : 1; let fov = 55;
    if (cut && mode === 'play') { if (world.clock < 1) { cam.yaw = c.yaw + Math.PI - 0.35; cam.pitch = 0.32; cam.idle = 0; } d.current = 1.9; lift.current = cam.pitch; }
    if (mode === 'menu') { const a = Math.sin(t * 0.06) * 0.3 * calm; v.set(-1.25 + Math.sin(a) * 1.4, 1.25 + Math.sin(t * 0.11) * 0.1 * calm, 4.95 - Math.cos(a) * 0.4); if (cut) { camera.position.copy(v); at.current.set(-4.6, 0.62, 1.2); } camera.position.lerp(v, k(1.4)); at.current.lerp(v.set(-4.7 + Math.sin(a) * 0.5, 0.62, 1.25), k(1.4)); fov = 50; }
    else if (mode === 'look') { const wide = p.aspect > 1.1, a = STAGE.yaw + 0.42 + Math.sin(t * 0.3) * 0.16 * calm, off = wide ? 0.3 : 0, r = wide ? 1.32 : 1.75, ty = wide ? 0.27 : 0.08; v.set(STAGE.x + Math.sin(a) * r, ty + 0.24, STAGE.z + Math.cos(a) * r); if (cut) camera.position.copy(v); camera.position.lerp(v, k(6)); v.set(STAGE.x - Math.cos(a) * off, ty, STAGE.z + Math.sin(a) * off); if (cut) at.current.copy(v); at.current.lerp(v, k(8)); fov = 42; }
    else if (mode === 'photo') {
      // Round the cat, sideways and up and down, as close as walls allow. Nothing is made see-through.
      photoMove(dt); const x = c.pos.x + Math.cos(cam.yaw) * cam.pan.x, z = c.pos.z - Math.sin(cam.yaw) * cam.pan.x, room = ROOM_BY_ID[roomAt(c.pos.x, c.pos.z)], q = { indoor: room.indoor, skip: coverOf(world.camCol.boxes, c.pos) }; v.set(x, c.pos.y + 0.26 + cam.pan.y, z);
      at.current.lerp(v, cut ? 0.35 : k(14)); const o = { x: at.current.x, y: at.current.y, z: at.current.z }, free = reach(space, o, cam.yaw, cam.pitch, cam.dist, q); d.current += (free - d.current) * k(free < d.current ? 30 : 12);
      const cp = Math.cos(cam.pitch), to = clipTo(space, o, { x: o.x + Math.sin(cam.yaw) * cp * d.current, y: Math.max(0.1, o.y + Math.sin(cam.pitch) * d.current), z: o.z + Math.cos(cam.yaw) * cp * d.current }, q); camera.position.set(to.x, to.y, to.z); lift.current = cam.pitch; fov = cam.fov;
      cam.lens = camera; if (cam.eyes) c.look = { x: to.x, y: to.y - 0.2, z: to.z };
    }
    else {
      const hid = c.hidden ?? (c.action?.kind === 'hide' ? c.action.spot : null), peek = hid?.catApproach && hid.hideType !== 'box' ? hid.catApproach : null, bx = peek ? c.pos.x * 0.35 + peek.x * 0.65 : c.pos.x, bz = peek ? c.pos.z * 0.35 + peek.z * 0.65 : c.pos.z;
      v.set(bx, c.pos.y + 0.36, bz); if (cut) at.current.copy(v); at.current.x += (v.x - at.current.x) * k(16); at.current.z += (v.z - at.current.z) * k(16); at.current.y += (v.y - at.current.y) * k(7);
      cam.idle += dt; const busy = !!c.action && c.phase !== 'go';
      if (cam.centre > 0) { const q = Math.atan2(Math.sin(c.yaw + Math.PI - cam.yaw), Math.cos(c.yaw + Math.PI - cam.yaw)); cam.yaw += q * k(9); cam.pitch += (0.32 - cam.pitch) * k(9); cam.centre = Math.abs(q) < 0.02 ? 0 : cam.centre - dt; }
      else if (st.settings.follow && !busy && c.arcs.length === 0) cam.yaw = followYaw(cam.yaw, c.yaw, { idle: cam.idle, speed: c.speed, keys: stick.x === 0 && stick.y === 0 && padStick.x === 0 && padStick.y === 0, calm: !calm }, dt);
      const o = { x: bx, y: at.current.y, z: bz }, room = ROOM_BY_ID[roomAt(o.x, o.z)], skip = coverOf(world.camCol.boxes, c.pos); if (hid) skip.add(hid.furniture);
      const q = { indoor: room.indoor, skip }, want = cam.dist * (st.settings.touch === 'on' || p.aspect < 0.8 ? 1.2 : 1), near = nearSpace(space, o, want), best = solveCamera(near, o, cam.yaw, cam.pitch, want, q);
      lift.current += (best.pitch - lift.current) * k(best.pitch > lift.current ? 9 : 3.5); const free = reach(near, o, cam.yaw, lift.current, want, q); d.current = free < d.current ? free : d.current + (free - d.current) * k(3.2);
      const cp = Math.cos(lift.current), to = clipTo(space, o, { x: at.current.x + Math.sin(cam.yaw) * cp * d.current, y: Math.max(0.12, o.y + Math.sin(lift.current) * d.current), z: at.current.z + Math.cos(cam.yaw) * cp * d.current }, q);
      camera.position.set(to.x, to.y, to.z); fov = 55 + (c.state === 'Run' ? 5 * calm : 0);
    }
    camera.lookAt(at.current); if (Math.abs(p.fov - fov) > 0.02) { p.fov += (fov - p.fov) * k(5); p.updateProjectionMatrix(); }
    if (mode === 'play') {
      const pose = poseOf(c), pts = [0.24, 0.05, -0.14].map((a) => { const q = partAt(c.pos, pose, a); q.y = c.pos.y + 0.24; return q; }), hid = viewBlocked(world.camCol.boxes, camera.position, pts);
      hole.current += (0.2 + hid * 0.3 * CATS[c.id].scale - hole.current) * k(9);
      const boxed = c.action?.spot?.furniture.startsWith('box') && c.phase !== 'go'; aimSeeThrough(camera, c.pos.x, c.pos.y + 0.22, c.pos.z, hole.current, boxed && !c.hidden ? 0.34 : 0.16);
      world.doors.forEach((q, i) => { const hit = doorDistance(q, camera.position) < 0.3 || pts.some((x) => doorBlocks(q, camera.position, x)); doorFade[i].value += ((hit ? 0.94 : 0) - doorFade[i].value) * k(hit ? 16 : 7); });
    } else { aimSeeThrough(camera, 0, 0, 0, 0); for (const f of doorFade) f.value = 0; }
    look(camera); camera.getWorldDirection(v); audio.ear = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(-v.x, -v.z) };
  });
  return null;
}
