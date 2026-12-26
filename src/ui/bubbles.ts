import * as THREE from 'three';
import { CATS } from '../config/cats';
import { CAT_IDS, HUMAN_IDS } from '../game/types';
import { useGame, world } from '../game/store';
import { HUMANS } from '../config/humans';
import { t } from '../i18n';

/** Speech and emote bubbles are plain elements moved every frame, outside React. */
export const bubbleEls: Record<string, HTMLDivElement | null> = {};
const v = new THREE.Vector3(), shown: Record<string, string> = {};
export function bubblesFrame(camera: THREE.Camera, w: number, h: number): void {
  const st = useGame.getState(), on = st.settings.bubbles && (st.screen === 'playing' || (!st.started && st.screen === 'menu'));
  const place = (id: string, x: number, y: number, z: number, text: string | null, far: number): void => {
    const el = bubbleEls[id]; if (!el) return; v.set(x, y, z); const d = v.distanceTo(camera.position); let vis = on && !!text && d < far; if (vis) { v.project(camera); vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; }
    if (vis && d > 1) vis = world.col.canSee({ x: camera.position.x, y: camera.position.y, z: camera.position.z }, { x, y, z });
    if (!vis) { if (el.style.opacity !== '0') el.style.opacity = '0'; return; } if (shown[id] !== text) { shown[id] = text as string; el.dataset.icon = text as string; if (!CAT_IDS.includes(id as never)) el.textContent = text; el.dispatchEvent(new CustomEvent('bubble', { detail: text })); }
    const k = Math.max(0.72, Math.min(1, 3.4 / d)); el.style.opacity = '1'; el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%) scale(${k.toFixed(3)})`;
  };
  for (const id of HUMAN_IDS) { const m = world.humans[id]; place(id, m.pos.x, (m.anim === 'sleep' ? 0.95 : m.seat ? 1.45 : m.anim === 'pet' || m.anim === 'despair' || m.anim === 'search' ? 1.35 : 1.86) * (HUMANS[id].height / 1.7), m.pos.z, m.say ? t(m.say.text) : null, 9); }
  for (const id of CAT_IDS) { const c = world.cats[id]; place(id, c.pos.x, c.pos.y + 0.56 * CATS[id].scale, c.pos.z, c.emote?.icon ?? (c.state === 'Sleep' && c.phase === 'do' && c.actT > 3 ? 'zzz' : null), 7); }
}
