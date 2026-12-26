import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode, type BloomEffect, type DepthOfFieldEffect, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { QUALITY } from '../config/quality';
import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { CatView } from '../cats/CatView';
import { HumanView } from '../humans/HumanView';
import { Daylight, Outdoors } from '../environment/Outdoors';
import { SunShafts } from '../environment/SunShafts';
import { nightGlow, setDetail } from '../environment/materials';
import { ContactShadows } from '../environment/ContactShadows';
import { PawTrail } from '../environment/PawTrail';
import { HouseView } from '../environment/HouseView';
import { LivingDetails } from '../environment/LivingDetails';
import { setAnisotropy } from '../environment/textures';
import { PhysicsWorld } from '../physics/Physics';
import { audio } from '../audio/audio';
import { bubblesFrame } from '../ui/bubbles';
import { CameraRig } from './CameraRig';
import { Grade } from './Grade';
import { attachInput, readMovement } from './input';
import { pollPad } from './padInput';
import { step } from './sim';
import { syncHud, useGame, world } from './store';
import { CAT_IDS, HUMAN_IDS } from './types';
import { opened, progress } from '../ui/boot';

/** Builds the house a piece at a time, so the page can draw its progress in between. */
const PIECES = 6;
function usePieces(): number { const [n, set] = useState(0); useEffect(() => { progress(0.3 + (n / PIECES) * 0.5); if (n >= PIECES) return; let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => set(n + 1)); }); return () => cancelAnimationFrame(id); }, [n]); return n; }
const paused = (): boolean => { const s = useGame.getState(); return s.started && s.screen !== 'playing' && s.screen !== 'characters'; };
/** Runs the simulation once per frame, before anything is drawn. */
function Loop() {
  const frames = useRef({ n: 0, t: 0 });
  useFrame((st, dtRaw) => {
    const f = frames.current; f.n++; f.t += dtRaw; if (f.t >= 0.5) { useGame.setState({ fps: Math.round(f.n / f.t) }); f.n = 0; f.t = 0; }
    pollPad(Math.min(dtRaw, 0.1));
    if (!paused()) { if (world.controlled && useGame.getState().screen === 'playing') readMovement(); else { world.input.x = 0; world.input.z = 0; } let left = Math.min(dtRaw, 0.1); while (left > 1e-5) { const dt = Math.min(left, 1 / 30); step(world, dt); left -= dt; } }
    audio.tick(world, Math.min(dtRaw, 0.1)); syncHud(dtRaw); bubblesFrame(st.camera, st.size.width, st.size.height);
  }, -10);
  return null;
}
/** The screen effects have shaders of their own, tucked away inside each pass. */
function passScene(c: Composer | null): THREE.Scene { const s = new THREE.Scene(), g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), seen = new Set<unknown>(); for (const p of c?.passes ?? []) for (const v of Object.values(p) as ({ material?: unknown } | null)[]) for (const m of [v, v?.material]) if (m instanceof THREE.Material && !seen.has(m)) { seen.add(m); s.add(new THREE.Mesh(g, m)); } return s; }
/** People turn see-through when they come close to the camera, which is a shader of its own.
 *  Preparing it here keeps the first meeting from freezing the picture. */
function compileFading(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  const list: THREE.Mesh[] = []; scene.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.fades) list.push(o); });
  for (const see of [true, false]) for (const o of list) { const m = o.material as THREE.Material; m.transparent = see; m.needsUpdate = true; if (see) gl.compile(o, camera, scene); }
}
/** Holds the loading screen until shaders are compiled and a few frames are drawn. */
function Ready({ go, fx, composer }: { go: () => void; fx: boolean; composer: { current: Composer | null } }) {
  const n = useRef(0), { gl, scene, camera } = useThree();
  useEffect(() => { let on = true; const start = (): void => { progress(0.95); if (on) go(); }; scene.updateMatrixWorld(true); performance.mark('built'); progress(0.8);
    // Shaders depend on where the picture goes. With effects on, that is a buffer, not the screen.
    const to = fx ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null, tone = gl.toneMapping; if (fx) gl.toneMapping = THREE.NoToneMapping; gl.setRenderTarget(to); compileFading(gl, scene, camera); const done = Promise.all([gl.compileAsync(scene, camera), fx && gl.compileAsync(passScene(composer.current), camera)]); gl.setRenderTarget(null); gl.toneMapping = tone;
    done.then(start, start).finally(() => { performance.mark(`compiled ${gl.info.programs?.length}`); to?.dispose(); }); return () => { on = false; }; }, [gl, scene, camera, go, fx, composer]);
  useFrame(() => { if (++n.current === 8 && !useGame.getState().ready) { performance.mark(`ready ${gl.info.programs?.length}`); opened(); useGame.setState({ ready: true, screen: 'menu' }); } }); return null;
}
function PauseGate({ propIds, far, rate }: { propIds: string; far: number; rate: number }) { const p = useGame((s) => s.started && s.screen !== 'playing' && s.screen !== 'characters'); return <PhysicsWorld world={world} paused={p} propIds={propIds} far={far} rate={rate} />; }

/** Lamps, the television and lit windows glow after dark. By day the bar is so high that only
 *  a glint of sun on metal passes it, never a white wall or a white cat. */
function Glow() {
  const fx = useRef<BloomEffect>(null);
  useFrame(() => { const b = fx.current; if (!b) return; const k = Math.min(1, nightGlow.value * 1.15); b.intensity = 0.2 + k * 0.4; b.luminanceMaterial.threshold = 3.4 - k * 2.2; });
  return <Bloom ref={fx} mipmapBlur intensity={0.2} luminanceThreshold={3.4} luminanceSmoothing={0.3} radius={0.72} />;
}

const START: [number, number, number] = [0, 0, 0];
/** Photo mode only: the cat stays sharp and what is behind it softens. */
function Blur() {
  const fx = useRef<DepthOfFieldEffect>(null); useFrame(() => { const c = world.cat, k = CATS[world.player].scale; fx.current?.target?.set(c.pos.x + Math.sin(c.yaw) * 0.12 * k, c.pos.y + 0.28 * k, c.pos.z + Math.cos(c.yaw) * 0.12 * k); });
  return <DepthOfField ref={fx} target={START} worldFocusRange={1.5} bokehScale={2.6} resolutionScale={0.5} />;
}

/** The scene is smoothed once, in the first buffer. The second only ever holds a finished
 *  picture, so smoothing it again is wasted. Nothing uses alpha either, which halves the memory
 *  both need. Together this is several milliseconds a frame on a laptop's own graphics. */
const slimmed = new WeakSet<Composer>();
function slim(c: Composer | null): void {
  if (!c || slimmed.has(c)) return; slimmed.add(c); const both = [c.inputBuffer, c.outputBuffer], type = (t: THREE.TextureDataType): void => { for (const b of both) b.texture.type = t; };
  for (const b of both) { b.texture.format = THREE.RGBFormat; b.dispose(); } type(THREE.UnsignedInt101111Type); c.outputBuffer.samples = 0;
  // Each effect copies this type for buffers of its own, which do need alpha. Show it the usual one.
  const add = c.addPass.bind(c); c.addPass = (p, i) => { type(THREE.HalfFloatType); add(p, i); type(THREE.UnsignedInt101111Type); };
}

export function GameCanvas() {
  const q = useGame((s) => s.settings.quality), Q = QUALITY[q], propIds = useGame((s) => s.propIds), version = useGame((s) => s.version), wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = wrap.current?.querySelector('canvas'); return el ? attachInput(el) : undefined; }, [Q.shadows]);
  useEffect(() => setAnisotropy(Q.aniso), [Q.aniso]);
  useMemo(() => setDetail(Q.detail), [Q.detail]);
  const p = world.progress, looks = useMemo(() => ({ coats: { ...p.coats }, looks: { ...p.looks }, worn: structuredClone(p.equipped) }), [p, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const photo = useGame((s) => s.screen === 'photo'), fx = Q.ao || Q.bloom, [live, setLive] = useState(false), go = useCallback(() => setLive(true), []);
  const n = usePieces(), composer = useRef<Composer | null>(null);
  return (
    <div ref={wrap} className="stage">
      <Canvas frameloop={live ? 'always' : 'never'} shadows={Q.shadows ? { type: THREE.PCFShadowMap } : false} dpr={photo && !fx ? [1.5, 2] : [0.6, Q.dpr]} camera={{ fov: 55, near: 0.06, far: 130, position: [-1.2, 1.3, 4.6] }} gl={{ alpha: false, antialias: !fx, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }} onCreated={({ gl, scene }) => { gl.domElement.tabIndex = -1; const test = (window as unknown as { __cat?: Record<string, unknown> }).__cat; if (test) Object.assign(test, { gl, scene }); }}>
        <Loop /><CameraRig />
        <Suspense fallback={null}>
          <Daylight world={world} shadows={Q.shadows} shadowSize={Q.shadowSize} every={Q.shadowEvery} soft={Q.soft} rich={Q.sky} />
          {n > 0 && <HouseView world={world} reflections={Q.reflections} lamps={Q.lampShadows} detail={Q.detail} garden={Q.garden} />}{n > 1 && <Outdoors world={world} grass={Q.grass} level={Q.garden} />}{n > 1 && Q.shafts > 0 && <SunShafts world={world} steps={Q.shafts} motes={Q.motes} />}{n > 2 && <><LivingDetails world={world} /><PawTrail world={world} /><ContactShadows world={world} /></>}
          {n > 2 && <PauseGate propIds={propIds} far={Q.far} rate={Q.physics} />}
          {n > 3 && CAT_IDS.map((id) => <CatView key={id} world={world} id={id} coat={looks.coats[id] ?? CATS[id].coat} shells={Q.furShells} thin={Q.detail} worn={looks.worn[id] ?? {}} shadows={Q.shadows} />)}
          {n > 4 && HUMAN_IDS.map((id) => <HumanView key={id} world={world} id={id} look={looks.looks[id] ?? HUMANS[id].look} shadows={Q.shadows} />)}
          {n >= PIECES && <Ready go={go} fx={fx} composer={composer} />}
        </Suspense>
        {fx && <EffectComposer ref={(c: Composer | null) => { composer.current = c; slim(c); }} key={q} multisampling={Q.msaa}>{[<N8AO key="ao" aoRadius={0.55} distanceFalloff={0.6} intensity={3} quality={q === 'ultra' ? 'high' : 'performance'} halfRes={q !== 'ultra'} color="#2a1a22" />, ...(photo && Q.blur ? [<Blur key="d" />] : []), ...(Q.bloom ? [<Glow key="b" />] : []), <ToneMapping key="t" mode={ToneMappingMode.ACES_FILMIC} />, ...(Q.grade ? [<Grade key="g" world={world} />] : [])]}</EffectComposer>}
      </Canvas>
    </div>
  );
}
