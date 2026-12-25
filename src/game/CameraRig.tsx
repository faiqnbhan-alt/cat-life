import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM_BY_ID, roomAt } from '../environment/layout';
import type { Box } from '../environment/builder';
import { audio } from '../audio/audio';
import { cam } from './input';
import { useGame, world } from './store';

/** Sofas and beds block the view too, not just walls. */
const bulky = (b: Box): boolean => b.y1 > 0.5 && b.y1 - b.y0 > 0.25 && Math.min(b.x1 - b.x0, b.z1 - b.z0) > 0.18 && Math.max(b.x1 - b.x0, b.z1 - b.z0) > 0.5;
/** Third-person camera that never ends up inside a wall. Drifts in the menus. */
export function CameraRig() {
  const { camera } = useThree(), at = useRef(new THREE.Vector3(-5, 0.5, 1.5)), d = useRef(1.9), v = useMemo(() => new THREE.Vector3(), []), last = useRef('');
  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), st = useGame.getState(), t = s.clock.elapsedTime, k = (n: number): number => 1 - Math.exp(-n * dt), p = camera as THREE.PerspectiveCamera;
    if (cam.free) { const [a, b, c0, x, y, z, f] = cam.free; camera.position.set(a, b, c0); camera.lookAt(x, y, z); if (f && p.fov !== f) { p.fov = f; p.updateProjectionMatrix(); } return; }
    const mode = st.started ? (st.screen === 'characters' ? 'look' : 'play') : st.screen === 'characters' || st.screen === 'newgame' ? 'look' : 'menu', cut = mode !== last.current; last.current = mode; if (cut && mode === 'play') cam.yaw = world.clock < 1 ? 0.3 : world.cat.yaw + Math.PI;
    const c = world.cat, calm = st.settings.reducedMotion ? 0 : 1; let fov = 55;
    if (mode === 'menu') { const a = Math.sin(t * 0.06) * 0.3 * calm; v.set(-1.25 + Math.sin(a) * 1.4, 1.25 + Math.sin(t * 0.11) * 0.1 * calm, 4.95 - Math.cos(a) * 0.4); if (cut) { camera.position.copy(v); at.current.set(-4.6, 0.62, 1.2); } camera.position.lerp(v, k(1.4)); at.current.lerp(v.set(-4.7 + Math.sin(a) * 0.5, 0.62, 1.25), k(1.4)); fov = 50; }
    else if (mode === 'look') { const a = c.yaw + 0.42 + Math.sin(t * 0.3) * 0.16 * calm, off = p.aspect > 1.1 ? 0.3 : 0, r = p.aspect > 1.1 ? 1.32 : 1.75; const tx = c.pos.x, ty = c.pos.y + (p.aspect > 1.1 ? 0.27 : 0.08), tz = c.pos.z; const dist = Math.max(0.55, world.col.ray({ x: tx, y: ty + 0.15, z: tz }, Math.sin(a), 0.16, Math.cos(a), r, (b) => b.cam) - 0.1); v.set(tx + Math.sin(a) * dist, ty + 0.24, tz + Math.cos(a) * dist); if (cut) camera.position.copy(v); camera.position.lerp(v, k(6)); v.set(tx - Math.cos(a) * off * (dist / r), ty, tz + Math.sin(a) * off * (dist / r)); if (cut) at.current.copy(v); at.current.lerp(v, k(8)); fov = 42; }
    else {
      const hid = c.hidden ?? (c.action?.kind === 'hide' ? c.action.spot : null), base = hid?.catApproach && hid.hideType !== 'box' ? { x: c.pos.x * 0.35 + hid.catApproach.x * 0.65, z: c.pos.z * 0.35 + hid.catApproach.z * 0.65 } : c.pos; v.set(base.x, c.pos.y + 0.36, base.z); if (cut) at.current.copy(v); at.current.x += (v.x - at.current.x) * k(13); at.current.z += (v.z - at.current.z) * k(13); at.current.y += (v.y - at.current.y) * k(7);
      const o = at.current, cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp, want = cam.dist * (st.settings.touch === 'on' || p.aspect < 0.8 ? 1.2 : 1);
      const hit = world.camCol.ray({ x: o.x, y: o.y, z: o.z }, dx, dy, dz, want + 0.16, (b) => (b.cam || bulky(b)) && b.f !== hid?.furniture && !(c.pos.x > b.x0 - 0.04 && c.pos.x < b.x1 + 0.04 && c.pos.z > b.z0 - 0.04 && c.pos.z < b.z1 + 0.04 && b.f !== 'wall')), free = Math.max(0.42, hit - 0.16); d.current = free < d.current ? free : d.current + (free - d.current) * k(3.2);
      let y = o.y + dy * d.current + Math.max(0, Math.min(1.1, want - d.current) - 0.25) * 0.42; const x = o.x + dx * d.current, z = o.z + dz * d.current, g = world.col.ground(x, z, 0.06, 1.15); y = Math.max(y, g + 0.13); if (ROOM_BY_ID[roomAt(x, z)].indoor && x > -8 && x < 8 && z < 6) y = Math.min(y, 2.48); camera.position.set(x, y, z); fov = 55 + (c.state === 'Run' ? 5 * calm : 0);
    }
    camera.lookAt(at.current); if (Math.abs(p.fov - fov) > 0.02) { p.fov += (fov - p.fov) * k(5); p.updateProjectionMatrix(); }
    camera.getWorldDirection(v); audio.ear = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(-v.x, -v.z) };
  });
  return null;
}
