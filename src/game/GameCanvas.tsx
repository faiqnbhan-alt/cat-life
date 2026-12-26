import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { QUALITY } from '../config/quality';
import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { CatView } from '../cats/CatView';
import { HumanView } from '../humans/HumanView';
import { Daylight, Outdoors } from '../environment/Outdoors';
import { PawTrail } from '../environment/PawTrail';
import { HouseView } from '../environment/HouseView';
import { LivingDetails } from '../environment/LivingDetails';
import { setAnisotropy } from '../environment/textures';
import { PhysicsWorld } from '../physics/Physics';
import { audio } from '../audio/audio';
import { bubblesFrame } from '../ui/bubbles';
import { CameraRig } from './CameraRig';
import { attachInput, readMovement } from './input';
import { step } from './sim';
import { syncHud, useGame, world } from './store';
import { CAT_IDS, HUMAN_IDS } from './types';

const paused = (): boolean => { const s = useGame.getState(); return s.started && s.screen !== 'playing' && s.screen !== 'characters'; };
/** Runs the simulation once per frame, before anything is drawn. */
function Loop() {
  const frames = useRef({ n: 0, t: 0 });
  useFrame((st, dtRaw) => {
    const f = frames.current; f.n++; f.t += dtRaw; if (f.t >= 0.5) { useGame.setState({ fps: Math.round(f.n / f.t) }); f.n = 0; f.t = 0; }
    if (!paused()) { if (world.controlled && useGame.getState().screen === 'playing') readMovement(); else { world.input.x = 0; world.input.z = 0; } let left = Math.min(dtRaw, 0.1); while (left > 1e-5) { const dt = Math.min(left, 1 / 30); step(world, dt); left -= dt; } }
    audio.tick(world, Math.min(dtRaw, 0.1)); syncHud(dtRaw); bubblesFrame(st.camera, st.size.width, st.size.height);
  }, -10);
  return null;
}
/** Holds the loading screen until shaders are compiled and a few frames are drawn. */
function Ready({ go }: { go: () => void }) {
  const n = useRef(0), { gl, scene, camera } = useThree();
  useEffect(() => { let on = true; const start = (): void => { if (on) go(); }; scene.updateMatrixWorld(true); gl.compileAsync(scene, camera).then(start, start); return () => { on = false; }; }, [gl, scene, camera, go]);
  useFrame(() => { if (++n.current === 8 && !useGame.getState().ready) useGame.setState({ ready: true, screen: 'menu' }); }); return null;
}
function PauseGate({ propIds, far, rate }: { propIds: string; far: number; rate: number }) { const p = useGame((s) => s.started && s.screen !== 'playing' && s.screen !== 'characters'); return <PhysicsWorld world={world} paused={p} propIds={propIds} far={far} rate={rate} />; }

export function GameCanvas() {
  const q = useGame((s) => s.settings.quality), Q = QUALITY[q], propIds = useGame((s) => s.propIds), version = useGame((s) => s.version), wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = wrap.current?.querySelector('canvas'); return el ? attachInput(el) : undefined; }, [Q.shadows]);
  useEffect(() => setAnisotropy(Q.aniso), [Q.aniso]);
  const p = world.progress, looks = useMemo(() => ({ coats: { ...p.coats }, looks: { ...p.looks }, worn: structuredClone(p.equipped) }), [p, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const fx = Q.ao || Q.bloom, [live, setLive] = useState(false), go = useCallback(() => setLive(true), []);
  return (
    <div ref={wrap} className="stage">
      <Canvas frameloop={live ? 'always' : 'never'} shadows={Q.shadows ? { type: THREE.PCFShadowMap } : false} dpr={[0.6, Q.dpr]} camera={{ fov: 55, near: 0.06, far: 130, position: [-1.2, 1.3, 4.6] }} gl={{ antialias: !fx, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }} onCreated={({ gl }) => { gl.domElement.tabIndex = -1; }}>
        <Loop /><CameraRig />
        <Suspense fallback={null}>
          <Daylight world={world} shadows={Q.shadows} shadowSize={Q.shadowSize} />
          <HouseView world={world} reflections={Q.reflections} lamps={Q.lampShadows} /><Outdoors world={world} grass={Q.grass} /><LivingDetails world={world} /><PawTrail world={world} />
          <PauseGate propIds={propIds} far={Q.far} rate={Q.physics} />
          {CAT_IDS.map((id) => <CatView key={id} world={world} id={id} coat={looks.coats[id] ?? CATS[id].coat} shells={Q.furShells} worn={looks.worn[id] ?? {}} />)}
          {HUMAN_IDS.map((id) => <HumanView key={id} world={world} id={id} look={looks.looks[id] ?? HUMANS[id].look} />)}
          <Ready go={go} />
        </Suspense>
        {fx && <EffectComposer key={q} multisampling={q === 'ultra' ? 8 : 4}>{[<N8AO key="ao" aoRadius={0.55} distanceFalloff={0.6} intensity={3} quality={q === 'ultra' ? 'high' : 'performance'} halfRes={q !== 'ultra'} color="#2a1a22" />, ...(Q.bloom ? [<Bloom key="b" mipmapBlur intensity={0.35} luminanceThreshold={1.05} luminanceSmoothing={0.25} />] : []), <ToneMapping key="t" mode={ToneMappingMode.ACES_FILMIC} />]}</EffectComposer>}
      </Canvas>
    </div>
  );
}
