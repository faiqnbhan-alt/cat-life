import * as THREE from 'three';

/** Samples the pattern from three sides and blends by the direction of the surface, so a
 *  cushion has one continuous weave. Adds slow colour variation and lighter, worn edges. */
export function softMaterial(m: THREE.MeshStandardMaterial, scale: number, o: { mottle?: number; wear?: number } = {}): THREE.MeshStandardMaterial {
  m.bumpMap = null; const mottle = (o.mottle ?? 0.07).toFixed(3), wear = (o.wear ?? 0.1).toFixed(3), k = scale.toFixed(3);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 softPos; attribute vec3 softNor; varying vec3 vSoftP; varying vec3 vSoftN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoftP = softPos; vSoftN = softNor;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSoftP; varying vec3 vSoftN;
      float softHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float softNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(softHash(i), softHash(i + vec3(1,0,0)), f.x), mix(softHash(i + vec3(0,1,0)), softHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(softHash(i + vec3(0,0,1)), softHash(i + vec3(1,0,1)), f.x), mix(softHash(i + vec3(0,1,1)), softHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `vec3 sn = normalize(vSoftN), sw = pow(abs(sn), vec3(6.0)); sw /= sw.x + sw.y + sw.z; vec3 sp = vSoftP * ${k};
      vec3 weave = texture2D(map, sp.zy).rgb * sw.x + texture2D(map, sp.xz).rgb * sw.y + texture2D(map, sp.xy).rgb * sw.z;
      float bend = 1.0 - max(max(abs(sn.x), abs(sn.y)), abs(sn.z));
      diffuseColor.rgb *= weave * (1.0 + ${mottle} * (softNoise(vSoftP * 5.0) + 0.5 * softNoise(vSoftP * 13.0) - 0.75)) * (1.0 + ${wear} * smoothstep(0.05, 0.3, bend));`);
  };
  const key = `soft|${k}|${mottle}|${wear}`; m.customProgramCacheKey = () => key; m.onBeforeCompile.toString = () => key; return m;
}
