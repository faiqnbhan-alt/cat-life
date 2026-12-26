import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { World } from '../game/world';

const MAX = 90;
function pawTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d') as CanvasRenderingContext2D; c.fillStyle = '#fff';
  for (const [x, y, a, b] of [[32, 42, 15, 12], [12, 27, 6, 8], [24, 15, 6, 8.5], [40, 15, 6, 8.5], [52, 27, 6, 8]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Glowing paw prints to wherever the guide points, and a bouncing arrow over the target. */
export function PawTrail({ world }: { world: World }) {
  const paws = useRef<THREE.InstancedMesh>(null), arrow = useRef<THREE.Group>(null), o = useMemo(() => new THREE.Object3D(), []), tint = useMemo(() => new THREE.Color(), []);
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(0.17, 0.17); g.rotateX(-Math.PI / 2); return g; }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: pawTexture(), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }), []);
  const cone = useMemo(() => { const g = new THREE.ConeGeometry(0.075, 0.13, 4); g.rotateX(Math.PI); return g; }, []), glow = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb930', depthTest: false, transparent: true, opacity: 0.95, toneMapped: false }), []);
  useFrame(() => {
    const m = paws.current, a = arrow.current, g = world.guide; if (!m || !a) return; const list = g?.trail ?? [], t = world.clock;
    list.slice(0, MAX).forEach((p, i) => {
      const q = list[i + 1] ?? list[i - 1] ?? p, yaw = (i < list.length - 1 ? 0 : Math.PI) + Math.atan2(q.x - p.x, q.z - p.z), side = i % 2 ? 0.055 : -0.055, wave = 0.55 + 0.45 * Math.sin(t * 5 - i * 0.7);
      o.position.set(p.x + Math.cos(yaw) * side, 0.02, p.z - Math.sin(yaw) * side); o.rotation.set(0, yaw + Math.PI, 0); o.scale.setScalar(0.85 + wave * 0.25); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, tint.set('#ffb930').multiplyScalar(0.75 + wave * 0.7));
    });
    m.count = Math.min(MAX, list.length); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    a.visible = !!g; if (g) { const tall = g.who ? ('needs' in g.who ? 0.62 : 1.95) : 0.32; a.position.set(g.at.x, g.at.y + tall + Math.abs(Math.sin(t * 3.4)) * 0.1, g.at.z); a.rotation.y = t * 1.8; }
  });
  return <><instancedMesh ref={paws} args={[geo, mat, MAX]} frustumCulled={false} renderOrder={2} /><group ref={arrow} visible={false}><mesh geometry={cone} material={glow} renderOrder={20} /></group></>;
}
