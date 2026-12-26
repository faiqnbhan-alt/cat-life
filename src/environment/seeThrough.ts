import * as THREE from 'three';

/** Keeps the cat in sight. Anything drawn between the camera and the cat gets a round hole
 *  with a dotted edge, cut in the shader, so it works on merged furniture and costs almost
 *  nothing. Nothing at or below the cat's feet is cut, so floors and shelves stay whole. */
const cat = { value: new THREE.Vector3(0, 0, -1) }, up = { value: new THREE.Vector3(0, 1, 0) }, radius = { value: 0 }, margin = { value: 0.16 };
const wrapped = new WeakSet<THREE.Material>();
const none = { value: 0 };
/** One fade per inside door, set by the camera and read by the door's own material. */
export const doorFade: { value: number }[] = Array.from({ length: 16 }, () => ({ value: 0 }));

export function seeThrough<T extends THREE.Material>(m: T, ghost: { value: number } = none, hole = true): T {
  if (wrapped.has(m)) return m; wrapped.add(m);
  const before = m.onBeforeCompile, key = before === THREE.Material.prototype.onBeforeCompile ? '' : before.toString(), open = { value: hole ? 1 : 0 };
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, { uSeeCat: cat, uSeeUp: up, uSeeR: radius, uSeeM: margin, uGhost: ghost, uSeeOn: open });
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uSeeCat; uniform vec3 uSeeUp; uniform float uSeeR; uniform float uSeeM; uniform float uGhost; uniform float uSeeOn;
      void seeThrough() {
        float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (uGhost > 0.01 && dots < uGhost) discard;
        if (uSeeR * uSeeOn < 0.01) return;
        vec3 p = -vViewPosition; float far = length(uSeeCat); vec3 dir = uSeeCat / far; float t = dot(p, dir);
        if (t > far - uSeeM || dot(p - uSeeCat, uSeeUp) < -0.2) return;
        float r = max(0.05, uSeeR * t / far), d = length(p - dir * t);
        if (d < r && smoothstep(r * 0.7, r, d) <= dots) discard;
      }
      void main() {
        seeThrough();`);
  };
  m.customProgramCacheKey = () => `see|${key}`;
  return m;
}
/** Runs something with every hole closed, such as drawing a reflection from another place. */
export function seeThroughOff(fn: () => void): void { const r = radius.value; radius.value = 0; fn(); radius.value = r; }
/** Called once a frame, after the camera has moved. `r` is 0 to switch the effect off. */
export function aimSeeThrough(camera: THREE.Camera, x: number, y: number, z: number, r: number, m = 0.16): void {
  camera.updateMatrixWorld(); cat.value.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); radius.value = r; margin.value = m;
}
