import * as THREE from 'three';

interface Soft { mottle?: number; wear?: number; /** Fine relief, used when the material has the PACKED define. */ relief?: () => THREE.Texture; tilt?: number; /** Patches of pile brushed the other way. */ pile?: number }
/** Samples the pattern from three sides and blends by the direction of the surface, so a
 *  cushion has one continuous weave. Adds slow colour variation and lighter, worn edges.
 *  With relief it also gets threads that catch the light, sewn seams and a soft sheen. */
export function softMaterial(m: THREE.MeshStandardMaterial, scale: number, o: Soft = {}): THREE.MeshStandardMaterial {
  m.bumpMap = null; const mottle = (o.mottle ?? 0.07).toFixed(3), wear = (o.wear ?? 0.1).toFixed(3), k = scale.toFixed(3), pile = (o.pile ?? 0).toFixed(3), fine = o.relief ? `#ifdef PACKED\n#define FINE\n#endif` : '';
  m.onBeforeCompile = (s) => {
    if (o.relief && m.defines && 'PACKED' in m.defines) s.uniforms.uRelief = { value: o.relief() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 softPos; attribute vec3 softNor; varying vec3 vSoftP; varying vec3 vSoftN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoftP = softPos; vSoftN = softNor;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${fine}
      #include <common>
      varying vec3 vSoftP; varying vec3 vSoftN;
      #ifdef FINE
        uniform sampler2D uRelief;
      #endif
      float softHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float softNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(softHash(i), softHash(i + vec3(1,0,0)), f.x), mix(softHash(i + vec3(0,1,0)), softHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(softHash(i + vec3(0,0,1)), softHash(i + vec3(1,0,1)), f.x), mix(softHash(i + vec3(0,1,1)), softHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `vec3 sn = normalize(vSoftN), sw = pow(abs(sn), vec3(6.0)); sw /= sw.x + sw.y + sw.z; vec3 sp = vSoftP * ${k};
      #ifdef FINE
        vec4 rx = texture2D(uRelief, sp.zy), ry = texture2D(uRelief, sp.xz), rz = texture2D(uRelief, sp.xy);
        vec3 weave = vec3(dot(vec3(rx.a, ry.a, rz.a), sw));
        vec3 tilt = vec3(0.0, rx.y - 0.5, rx.x - 0.5) * sw.x + vec3(ry.x - 0.5, 0.0, ry.y - 0.5) * sw.y + vec3(rz.x - 0.5, rz.y - 0.5, 0.0) * sw.z;
      #else
        vec3 weave = texture2D(map, sp.zy).rgb * sw.x + texture2D(map, sp.xz).rgb * sw.y + texture2D(map, sp.xy).rgb * sw.z;
      #endif
      vec3 an = abs(sn); float hi = max(max(an.x, an.y), an.z), bend = 1.0 - hi;
      diffuseColor.rgb *= weave * (1.0 + ${mottle} * (softNoise(vSoftP * 5.0) + 0.5 * softNoise(vSoftP * 13.0) - 0.75)) * (1.0 + ${wear} * smoothstep(0.05, 0.3, bend));
      #ifdef FINE
        if (length(vSoftN) > 1.5) {
          // Cushions are sewn along the middle of each rounded edge.
          float lo = min(min(an.x, an.y), an.z), mid = an.x + an.y + an.z - hi - lo, off = hi - mid, on = smoothstep(0.42, 0.55, mid);
          vec3 along = step(an, vec3(lo + 1e-4)); float s = dot(vSoftP, along) * 62.0;
          float seam = 1.0 - smoothstep(0.03, 0.1, off), rib = smoothstep(0.06, 0.13, off) * (1.0 - smoothstep(0.16, 0.3, off)), thread = (1.0 - smoothstep(0.02, 0.06, abs(off - 0.36))) * smoothstep(0.3, 0.42, abs(fract(s) - 0.5) + 0.12);
          diffuseColor.rgb *= 1.0 + on * (-0.42 * seam + 0.13 * rib + 0.2 * thread);
        }
        float graze = 1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))); graze *= graze * graze;
        diffuseColor.rgb *= 1.0 + 0.5 * graze + ${pile} * (smoothstep(0.35, 0.65, softNoise(vSoftP * 3.1 + 7.0)) - 0.5);
      #endif`)
      .replace('#include <normal_fragment_maps>', `#ifdef FINE
        // The tilt is known in the cushion's own space. Neighbouring pixels say how that space is turned.
        { vec3 px = dFdx(vSoftP), py = dFdy(vSoftP), qx = dFdx(-vViewPosition), qy = dFdy(-vViewPosition); float xx = dot(px, px), xy = dot(px, py), yy = dot(py, py), det = xx * yy - xy * xy; vec2 t = vec2(dot(tilt, px), dot(tilt, py));
          if (det > 1e-18) normal = normalize(normal + (qx * (yy * t.x - xy * t.y) + qy * (xx * t.y - xy * t.x)) / det * ${((o.tilt ?? 1) * 2).toFixed(3)}); }
      #endif`);
  };
  const key = `soft|${k}|${mottle}|${wear}|${pile}|${fine ? 'fine' : ''}`; m.customProgramCacheKey = () => key; m.onBeforeCompile.toString = () => key; return m;
}
