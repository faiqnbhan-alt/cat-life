import * as THREE from 'three';
import { NORTH, ROOMS, WALLS } from './layout';

/** Extends three.js's own light shaders, so every material in the game gets the same soft
 *  light without having to be changed one by one:
 *  - shadows that are sharp where things touch and blurrier further away
 *  - rooms lit through their windows, bright beside the glass and dimmer deep inside
 *  - thin things that glow with the sun behind them (materials with a BACKLIGHT define) */

/** Middle of the shadow radius setting: 1 is the plain filter, 2 and up the soft one. */
export const SOFT_SHADOW = { off: 1, high: 2, ultra: 3 } as const;
/** The sun camera, in metres. The shader needs its size to measure penumbras. */
export const SUN = { w: 28, h: 26, near: 0.5, far: 52 } as const;
const DEEP = SUN.far - SUN.near, m = (metres: number): string => (metres / DEEP).toFixed(6);

const softShadow = /* glsl */`
  // The comparison sampler cannot tell how deep a blocker is, but asking "is anything in the
  // way?" again a little nearer the light tells how far off it is.
  float softShadow( sampler2DShadow map, vec3 c, float quality ) {
    vec3 dx = dFdx( c ), dy = dFdy( c ); float det = dx.x * dy.y - dx.y * dy.x;
    vec2 slope = abs( det ) > 1e-12 ? vec2( dx.z * dy.y - dy.z * dx.y, dy.z * dx.x - dx.z * dy.x ) / det : vec2( 0.0 );
    slope = clamp( slope, vec2( -1.2 ), vec2( 1.2 ) );
    if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
    const vec2 METRE = vec2( ${(1 / SUN.w).toFixed(6)}, ${(1 / SUN.h).toFixed(6)} );
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, all = 0.0, mid = 0.0, off = 0.0; vec2 o;
    for ( int i = 0; i < 4; i ++ ) { o = vogelDiskSample( i, 4, phi ) * 0.24 * METRE; all += texture( map, vec3( c.xy + o, c.z + dot( slope, o ) ) ); }
    // Most of a picture is fully lit or fully shaded, and is finished here.
    if ( all > 3.99 ) return texture( map, c );
    if ( all < 0.01 && texture( map, c ) < 0.01 ) return 0.0;
    for ( int i = 0; i < 4; i ++ ) {
      o = vogelDiskSample( i, 4, phi ) * 0.24 * METRE; float z = c.z + dot( slope, o );
      mid += texture( map, vec3( c.xy + o, z - ${m(0.45)} ) );
      off += texture( map, vec3( c.xy + o, z - ${m(1.7)} ) );
    }
    float n = max( 4.0 - all, 0.001 ), away = 0.12 + 0.75 * ( 4.0 - mid ) / n + 2.2 * ( 4.0 - off ) / n;
    float r = clamp( away * 0.03, 0.014, 0.085 ), sum = 0.0; int taps = quality > 2.5 ? 24 : 14;
    for ( int i = 0; i < 24; i ++ ) { if ( i >= taps ) break; o = vogelDiskSample( i, taps, phi ) * r * METRE; sum += texture( map, vec3( c.xy + o, c.z + dot( slope, o ) ) ); }
    return sum / float( taps );
  }
`;

const HOUSE = { x0: -8, x1: 8, z0: NORTH, z1: 6 }, CELL = 0.16;
const f = (n: number): string => n.toFixed(4);
/** How much daylight reaches each spot in the house, seen from above. Worked out once. */
export function skyMap(): { data: Uint8Array; w: number; h: number } {
  const w = Math.round((HOUSE.x1 - HOUSE.x0) / CELL), h = Math.round((HOUSE.z1 - HOUSE.z0) / CELL), data = new Uint8Array(w * h * 4);
  const lights: { x: number; z: number; nx: number; nz: number; a: number }[] = [];
  for (const l of WALLS) for (const o of l.open) {
    const outer = l.axis === 'x' ? l.at === 6 || l.at === NORTH : Math.abs(l.at) === 8; if (!outer) continue;
    const k = o.type === 'door' ? 0.35 : 1, sill = o.y1 - o.y0, dir = l.at > 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) { const p = o.from + ((o.to - o.from) * (i + 0.5)) / 3; lights.push({ x: l.axis === 'x' ? p : l.at, z: l.axis === 'x' ? l.at : p, nx: l.axis === 'x' ? 0 : dir, nz: l.axis === 'x' ? dir : 0, a: ((o.to - o.from) / 3) * sill * k }); }
  }
  const inner = WALLS.filter((l) => (l.axis === 'x' ? l.at !== 6 && l.at !== NORTH : Math.abs(l.at) !== 8));
  const blocked = (x: number, z: number, px: number, pz: number): boolean => inner.some((l) => {
    const a = l.axis === 'x' ? z : x, b = l.axis === 'x' ? pz : px; if ((a - l.at) * (b - l.at) >= 0) return false;
    const t = (l.at - a) / (b - a), q = l.axis === 'x' ? x + (px - x) * t : z + (pz - z) * t; return q > l.from && q < l.to && !l.open.some((o) => q > o.from && q < o.to);
  });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = HOUSE.x0 + (i + 0.5) * CELL, z = HOUSE.z0 + (j + 0.5) * CELL; let sum = 0;
    for (const l of lights) { const dx = x - l.x, dz = z - l.z, d2 = dx * dx + dz * dz, face = (dx * l.nx + dz * l.nz) / Math.sqrt(d2 + 0.01); if (face > 0.02 && !blocked(x, z, l.x, l.z)) sum += (l.a * (0.25 + 0.75 * face)) / (d2 + 1.6); }
    const v = 1 - Math.exp(-sum * 1.25), k = (j * w + i) * 4; data[k] = Math.round(v * 255); data[k + 3] = 255;
  }
  return { data, w, h };
}

/** three.js copies the uniforms it knows for every material. This one stays the same object. */
class SharedColor extends THREE.Color { override clone(): this { return this; } }
/** Light in the darkest corner of a room and right beside a window. Set by the sky. */
export const indoor = { corner: new SharedColor(0.8, 0.8, 0.8), window: new SharedColor(1.6, 1.6, 1.6) };

let installed = false;
export function installLighting(): void {
  if (installed) return; installed = true; const C = THREE.ShaderChunk as Record<string, string>;
  const swap = (chunk: string, a: string, b: string): void => { if (!C[chunk].includes(a)) throw new Error(`three.js changed: ${chunk}`); C[chunk] = C[chunk].replace(a, b); };
  swap('shadowmap_pars_fragment', 'float getShadow( sampler2DShadow shadowMap', `${softShadow}\nfloat getShadow( sampler2DShadow shadowMap`);
  swap('shadowmap_pars_fragment', 'bool inFrustum = shadowCoord.x', 'if ( shadowRadius > 1.5 ) return mix( 1.0, softShadow( shadowMap, shadowCoord.xyz, shadowRadius ), shadowIntensity );\nbool inFrustum = shadowCoord.x');

  // A sliver seen edge-on can give a wild value at its border. The glow would then spread that
  // one pixel over the whole picture, so nothing below zero or absurdly bright gets through.
  swap('opaque_fragment', 'vec4( outgoingLight, diffuseColor.a )', 'vec4( min( max( outgoingLight, vec3( 0.0 ) ), vec3( 48.0 ) ), diffuseColor.a )');

  // Relief maps hold the tilt in two channels and the roughness in the third.
  swap('roughnessmap_fragment', 'float roughnessFactor = roughness;', '#if defined( PACKED ) && defined( USE_NORMALMAP_TANGENTSPACE )\nvec4 relief = texture2D( normalMap, vNormalMapUv ); float roughnessFactor = clamp( roughness * relief.b * 4.0, 0.03, 1.0 );\n#else\nfloat roughnessFactor = roughness;\n#endif');
  swap('normal_fragment_maps', 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', '#ifdef PACKED\nvec3 mapN = vec3( relief.xy * 2.0 - 1.0, 0.0 ); mapN.z = sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) );\n#else\nvec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n#endif');

  const s = skyMap(), map = new THREE.DataTexture(s.data, s.w, s.h, THREE.RGBAFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; map.clone = () => map;
  const u = THREE.ShaderLib.physical.uniforms as Record<string, THREE.IUniform>; u.uSkyMap = { value: map }; u.uCorner = { value: indoor.corner }; u.uWindow = { value: indoor.window };
  C.lights_physical_pars_fragment += /* glsl */`
    #if NUM_DIR_LIGHT_SHADOWS > 0
      uniform sampler2D uSkyMap; uniform vec3 uCorner, uWindow;
      vec3 skyLight( vec3 viewPos, vec3 n ) {
        vec3 p = ( vec4( viewPos, 0.0 ) * viewMatrix ).xyz + cameraPosition + ( vec4( n, 0.0 ) * viewMatrix ).xyz * 0.11;
        if ( p.x < ${f(HOUSE.x0)} || p.x > ${f(HOUSE.x1)} || p.z < ${f(HOUSE.z0)} || p.z > ${f(HOUSE.z1)} || p.y > 2.66 ) return vec3( 1.0 );
        float v = texture2D( uSkyMap, vec2( ( p.x - ${f(HOUSE.x0)} ) / ${f(HOUSE.x1 - HOUSE.x0)}, ( p.z - ${f(HOUSE.z0)} ) / ${f(HOUSE.z1 - HOUSE.z0)} ) ).r;
        return mix( uCorner, uWindow, v );
      }
    #endif`;
  C.lights_fragment_end = /* glsl */`
    #if defined( STANDARD ) && NUM_DIR_LIGHT_SHADOWS > 0
      // Polished floors catch the sun without turning into a white sheet.
      reflectedLight.directSpecular /= 1.0 + max( reflectedLight.directSpecular.r, max( reflectedLight.directSpecular.g, reflectedLight.directSpecular.b ) ) * 1.6;
      { vec3 sky = skyLight( geometryPosition, geometryNormal ); irradiance *= sky; iblIrradiance *= sky; radiance *= min( sky, vec3( 1.15 ) ); }
    #endif
    ${C.lights_fragment_end}`;
  C.lights_fragment_begin += /* glsl */`
    #if defined( BACKLIGHT ) && NUM_DIR_LIGHTS > 0 && defined( RE_Direct )
      {
        float lit = 1.0, through = saturate( dot( - geometryNormal, directionalLights[ 0 ].direction ) * 0.65 + 0.35 );
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          lit = receiveShadow ? getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, - ${m(0.3)}, 1.0, vDirectionalShadowCoord[ 0 ] ) : 1.0;
        #endif
        #ifdef BACKCOLOR
          vec3 thin = BACKCOLOR;
        #else
          vec3 thin = material.diffuseColor * sqrt( material.diffuseColor + 0.02 );
        #endif
        reflectedLight.directDiffuse += thin * directionalLights[ 0 ].color * through * lit * float( BACKLIGHT ) * RECIPROCAL_PI;
      }
    #endif`;
}
/** What shiny things reflect: a warm room with daylight coming in from the garden side. */
export function cosyRoom(): THREE.Scene {
  const s = new THREE.Scene(), basic = (r: number, g: number, b: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.BackSide });
  const wall = basic(0.4, 0.375, 0.345), room = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 12), [wall, wall, basic(0.62, 0.6, 0.57), basic(0.36, 0.32, 0.28), wall, wall]); s.add(room);
  const pane = (x: number, y: number, z: number, w: number, h: number, turn: number, k: number): void => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 1.02, k * 1.04), side: THREE.DoubleSide })); p.position.set(x, y, z); p.rotation.y = turn; s.add(p); };
  pane(-3.4, 0.1, 5.9, 1.7, 2.6, 0, 4.2); pane(0.2, 0, 5.9, 2, 2.9, 0, 4.6); pane(3.8, 0.1, 5.9, 1.7, 2.6, 0, 4.2); pane(-5.9, 0.3, 1, 2, 2, Math.PI / 2, 3); pane(5.9, 0.3, 0, 1.6, 2, Math.PI / 2, 2.4);
  return s;
}
/** Rooms, for the parts that need to know where a beam of light has to stop. */
export const roomBox = (id: string): { x0: number; x1: number; z0: number; z1: number } => { const r = ROOMS.find((q) => q.id === id); if (!r) throw new Error(`No room ${id}`); return r; };
