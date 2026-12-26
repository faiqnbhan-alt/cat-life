import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Effect } from 'postprocessing';
import * as THREE from 'three';
import type { World } from './world';

/** A gentle colour grade for each time of day, and a very light vignette. It runs last, in the
 *  same pass as the tone curve, so it costs next to nothing. */
const fragment = /* glsl */`
  uniform vec3 uShade, uLight; uniform vec3 uTune; // saturation, contrast, vignette
  void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) {
    vec3 q = clamp(c.rgb, 0.0, 1.0); float l = dot(q, vec3(0.2126, 0.7152, 0.0722)), s = sqrt(l);
    q = mix(vec3(l), q, uTune.x) * mix(uShade, uLight, smoothstep(0.08, 0.8, s)); q = mix(q, q * q * (3.0 - 2.0 * q), uTune.y);
    vec2 d = (uv - 0.5) * vec2(1.0, 0.86); q *= 1.0 - uTune.z * smoothstep(0.32, 0.86, length(d) * 1.25); o = vec4(q, c.a);
  }`;
type Look = [hour: number, shade: [number, number, number], light: [number, number, number], tune: [number, number, number]];
const LOOKS: Look[] = [
  [0, [0.93, 0.98, 1.12], [1.04, 1.0, 0.94], [1.0, 0.03, 0.2]], [5.5, [0.94, 0.98, 1.11], [1.04, 1.0, 0.95], [1.02, 0.02, 0.18]], [7, [0.98, 1.0, 1.07], [1.06, 1.02, 0.97], [1.06, 0.05, 0.11]], [9.5, [1.01, 1.02, 1.05], [1.05, 1.045, 1.03], [1.06, 0.05, 0.08]],
  [15, [1.01, 1.02, 1.05], [1.05, 1.045, 1.03], [1.06, 0.05, 0.08]], [17.8, [1.0, 0.99, 1.05], [1.06, 1.02, 0.95], [1.08, 0.05, 0.12]], [19, [0.98, 0.98, 1.08], [1.06, 1.01, 0.95], [1.06, 0.04, 0.15]], [20.5, [0.93, 0.98, 1.12], [1.04, 1.0, 0.94], [1.0, 0.03, 0.2]], [24, [0.93, 0.98, 1.12], [1.04, 1.0, 0.94], [1.0, 0.03, 0.2]],
];
class GradeEffect extends Effect {
  constructor() { super('Grade', fragment, { uniforms: new Map<string, THREE.Uniform>([['uShade', new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ['uLight', new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ['uTune', new THREE.Uniform(new THREE.Vector3(1, 0, 0))]]) }); }
  at(h: number): void { let i = 0; while (i < LOOKS.length - 2 && h > LOOKS[i + 1][0]) i++; const a = LOOKS[i], b = LOOKS[i + 1], k = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1); (['uShade', 'uLight', 'uTune'] as const).forEach((n, j) => { const p = a[j + 1] as number[], q = b[j + 1] as number[]; (this.uniforms.get(n) as THREE.Uniform<THREE.Vector3>).value.set(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k); }); }
}
export function Grade({ world }: { world: World }) {
  const fx = useMemo(() => new GradeEffect(), []); useEffect(() => () => fx.dispose(), [fx]);
  useFrame(() => fx.at(world.hour)); return <primitive object={fx} dispose={null} />;
}
