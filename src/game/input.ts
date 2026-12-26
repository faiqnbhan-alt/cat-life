import { hide, setAction, groom, sleep, accident } from '../interactions/catActions';
import { hideNear } from '../interactions/prompts';
import { hsActive, startHideSeek, throwBell } from '../ai/hideSeek';
import { callLaser } from './sim';
import { hasPerk } from '../inventory/items';
import { Steer } from './follow';
import { audio } from '../audio/audio';
import { changeCat, toast, useGame, world } from './store';
import { leadTo, worstNeed } from './care';
import { guideTo } from './guide';
import { leadStory, storyLead } from '../missions/stories';
import { NEEDS } from '../config/balance';
import type { NeedId } from './types';
import { clamp } from './world';
import type { Camera } from 'three';
import { t } from '../i18n';

/** Keyboard, mouse and touch all end up here. */
export const cam = {
  yaw: 2.6, pitch: 0.32, dist: 1.95, free: null as number[] | null,
  /** Seconds since the player last turned the camera. */ idle: 9,
  /** Seconds left of swinging round behind the cat. */ centre: 0,
  /** Photo mode: sideways and up from the cat, how wide the lens is, and whether the cat looks at it. */
  lens: null as Camera | null, pan: { x: 0, y: 0 }, before: null as { yaw: number; pitch: number; dist: number } | null, fov: 50, eyes: true,
  /** Where the character screens show the cat, whatever it was doing. */ stage: null as { x: number; z: number; yaw: number } | null,
};
const steer = new Steer();
export const stick = { x: 0, y: 0, run: false, hold: false };
/** The same, from a controller. */
export const padStick = { x: 0, y: 0, run: false, hold: false };
const keys = new Set<string>();
let canvas: HTMLElement | null = null;
let dragging = false;
const playing = (): boolean => useGame.getState().screen === 'playing';
export const isTouch = (): boolean => { const t = useGame.getState().settings.touch; return t === 'on' || (t === 'auto' && typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches); };
export function lookBy(dx: number, dy: number, k = 1): void { const s = useGame.getState().settings; const by = -dx * 0.0032 * s.sensitivity * k; cam.yaw += by; steer.look(by); world.tutorial?.looked(by); if (Math.abs(dx) + Math.abs(dy) > 0.5) { cam.idle = 0; cam.centre = 0; } cam.pitch = Math.max(-0.12, Math.min(1.15, cam.pitch + dy * 0.0026 * s.sensitivity * k * (s.invertY ? -1 : 1))); }

/** Hidden while somebody is looking: Space and E mean something else. */
export const sneaky = (): boolean => hsActive(world) && !!world.cat.hidden;
export const actions = {
  /** While hiding from somebody, the same key holds your breath instead. */
  jump(): void { if (sneaky()) return; world.input.jump = true; },
  bell(): void { if (sneaky() && !throwBell(world, cam.yaw + Math.PI)) toast({ kind: 'notice', title: t('No bells left'), icon: 'ball' }, 2); },
  interact(): void { const s = useGame.getState(), p = s.prompts[s.pick]; if (sneaky()) { actions.bell(); return; } if (world.cat.action) { if (world.cat.phase === 'do' && world.cat.action.hold) setAction(world, world.cat, null); return; } if (p) { setAction(world, world.cat, p.make()); s.set({ prompts: [], pick: 0 }); } },
  cycle(): void { const s = useGame.getState(); if (s.prompts.length > 1) s.set({ pick: (s.pick + 1) % s.prompts.length }); },
  meow(): void { const c = world.cat; if (c.action && c.phase === 'do' && c.action.kind === 'hide') { audio.meow(c.id, c.pos); world.noise(c.pos, 5, c.id, 'meow'); return; } if (c.action || !world.cooled(c, 'meowKey')) return; world.setCool(c, 'meowKey', 0.7); c.oneShot = { anim: 'meow', until: world.clock + 0.75 }; world.bus.emit('meow', { cat: c.id, player: true, pos: c.pos }); if (hsActive(world)) world.noise(c.pos, 5, c.id, 'meow'); for (const o of Object.values(world.cats)) if (o !== c && o.state !== 'Sleep' && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 3) { o.look = { x: c.pos.x, y: 0.3, z: c.pos.z }; if (Math.random() < 0.4) world.emote(o, 'note'); } },
  hide(): void { const c = world.cat; if (c.action?.kind === 'hide') { setAction(world, c, null); return; } if (c.action) setAction(world, c, null); const s = hideNear(world); if (s) { setAction(world, c, hide(world, c, s, 9999)); world.input.crouch = false; } else world.input.crouch = !world.input.crouch; },
  nap(): void { const c = world.cat; if (!c.action && c.grounded) setAction(world, c, sleep(world, c, null, 60)); },
  groom(): void { const c = world.cat; if (!c.action && c.grounded) setAction(world, c, groom(world, c)); },
  naughty(): void { const c = world.cat; if (c.action || !c.grounded) return; if (c.needs.toilet > 55) { toast({ kind: 'notice', title: 'Nothing to do yet', text: 'Try again when the toilet bar is lower', icon: 'litter' }, 2.5); return; } setAction(world, c, accident(world, c)); },
  laser(): void { if (hasPerk(world.progress, 'laser')) callLaser(world); else toast({ kind: 'notice', title: 'The laser dot unlocks at level 6', icon: 'star' }, 2.5); },
  seek(): void { if (hsActive(world) && !world.hs.casual) return; startHideSeek(world); useGame.setState({ hsResult: null }); },
  /** Paw prints to whatever helps with one need. Asking again takes them away. */
  seekNeed(n: NeedId): void { if (world.tutorial || hsActive(world)) return; if (world.guide?.need === n) { guideTo(world, null); return; } if (n === 'hygiene') { actions.groom(); return; } leadTo(world, n); },
  /** Paw prints to the next thing in the family story, on and off. */
  story(): void { if (world.tutorial || hsActive(world)) return; if (world.guide && !world.guide.need) { guideTo(world, null); return; } leadStory(world); },
  /** One key for "where do I go?": first what the cat needs, then the story. */
  need(): void { const n = world.guide?.need ?? worstNeed(world.cat); if (!world.guide?.need && world.cat.needs[n] > NEEDS[n].low && (storyLead(world) || (world.guide && !world.guide.need))) { actions.story(); return; } if (!world.guide?.need && world.cat.needs[n] > 78) { toast({ kind: 'notice', title: t('Nothing needed right now'), icon: 'smile' }, 2.5); return; } actions.seekNeed(n); },
  goals(): void { const s = useGame.getState(); s.set({ goals: !s.goals }); },
  switchCat(): void { changeCat(); cam.centre = 0.9; },
  centre(): void { cam.centre = 0.9; },
  pause(): void { useGame.getState().go('paused', 'playing'); },
  /** Everything stops, and the camera is free to move round the cat. */
  photo(): void { if (hsActive(world) || world.tutorial) { toast({ kind: 'notice', title: t('No photos right now'), icon: 'camera' }, 2.5); return; } releaseAll(); cam.pan.x = cam.pan.y = 0; cam.fov = 50; cam.before = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }; cam.dist = Math.min(cam.dist, 1.5); useGame.getState().go('photo', 'playing'); },
  endPhoto(): void { const b = cam.before; if (b) { cam.yaw = b.yaw; cam.pitch = b.pitch; cam.dist = b.dist; cam.before = null; } world.cat.look = null; keys.clear(); useGame.getState().go('playing'); lockPointer(); },
};
const KEYMAP: Record<string, () => void> = { Space: actions.jump, KeyE: actions.interact, KeyQ: actions.cycle, KeyF: actions.meow, KeyC: actions.hide, Tab: actions.switchCat, KeyZ: actions.nap, KeyG: actions.groom, KeyT: actions.naughty, KeyL: actions.laser, KeyH: actions.seek, KeyR: actions.centre, KeyV: actions.need, KeyM: actions.goals, KeyO: actions.photo, KeyN: () => world.tutorial?.skip() };

export function releaseAll(): void { keys.clear(); stick.x = stick.y = 0; stick.run = stick.hold = false; world.input.hold = false; world.input.x = world.input.z = 0; world.input.run = false; world.input.jump = false; dragging = false; }
export function lockPointer(): void { if (!canvas || isTouch()) return; try { const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => undefined); } catch { /* the drag fallback still works */ } }
export function attachInput(el: HTMLElement): () => void {
  canvas = el; let wasLocked = false;
  const down = (e: KeyboardEvent): void => {
    audio.start(); if (e.isTrusted && useGame.getState().device !== 'keys') useGame.setState({ device: 'keys' });
    if (useGame.getState().screen === 'photo') { if (e.code === 'Escape' || e.code === 'KeyO') { e.preventDefault(); actions.endPhoto(); return; } if (/^(Key[WASDQE]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); } return; }
    if (!playing()) { if (e.code === 'Escape') { const s = useGame.getState(); if (s.screen === 'paused') { s.go('playing'); } else if (!['menu', 'loading', 'playing'].includes(s.screen)) s.go(s.back); } return; }
    if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); actions.pause(); return; }
    if (!keys.has(e.code)) KEYMAP[e.code]?.(); keys.add(e.code);
  };
  const up = (e: KeyboardEvent): void => { keys.delete(e.code); };
  const move = (e: PointerEvent): void => { if (!playing() || e.pointerType === 'touch') return; if (document.pointerLockElement === el || dragging) lookBy(e.movementX, e.movementY); };
  const press = (e: PointerEvent): void => { audio.start(); if (!playing() || e.pointerType === 'touch') return; if (e.button === 1) { e.preventDefault(); actions.centre(); return; } dragging = true; if (document.pointerLockElement !== el && !useGame.getState().hsResult) lockPointer(); };
  const lift = (): void => { dragging = false; };
  const wheel = (e: WheelEvent): void => { if (playing()) cam.dist = Math.max(0.9, Math.min(3.6, cam.dist + Math.sign(e.deltaY) * 0.2)); };
  // Browsers use Escape to let go of the mouse, so letting go also pauses.
  const lock = (): void => { const l = document.pointerLockElement === el; if (wasLocked && !l && playing() && !useGame.getState().hsResult) actions.pause(); wasLocked = l; };
  const blur = (): void => { releaseAll(); }, vis = (): void => { if (document.hidden) { releaseAll(); if (playing()) actions.pause(); audio.suspend(true); } else audio.suspend(false); };
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('pointermove', move); el.addEventListener('pointerdown', press); addEventListener('pointerup', lift); addEventListener('wheel', wheel, { passive: true }); addEventListener('blur', blur); document.addEventListener('pointerlockchange', lock); document.addEventListener('visibilitychange', vis);
  // Give the mouse back whenever there is something to click.
  const free = useGame.subscribe((s) => { if (document.pointerLockElement === el && (s.screen !== 'playing' || s.hsResult)) document.exitPointerLock(); });
  return () => { free(); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('pointermove', move); el.removeEventListener('pointerdown', press); removeEventListener('pointerup', lift); removeEventListener('wheel', wheel); removeEventListener('blur', blur); document.removeEventListener('pointerlockchange', lock); document.removeEventListener('visibilitychange', vis); };
}
/** Photo mode moves the picture, not the cat. */
export function photoMove(dt: number): void {
  const on = (...k: string[]): number => (k.some((q) => keys.has(q)) ? 1 : 0), x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + padStick.x, y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') + padStick.y, z = on('KeyE') - on('KeyQ');
  cam.pan.x = clamp(cam.pan.x + x * dt * 0.9, -1.1, 1.1); cam.pan.y = clamp(cam.pan.y + y * dt * 0.7, -0.22, 1); cam.fov = clamp(cam.fov - z * dt * 26, 22, 75);
}
/** Turns held keys and the joystick into a direction relative to the camera. */
export function readMovement(): void {
  let x = stick.x + padStick.x, y = stick.y + padStick.y; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  world.input.hold = sneaky() && (keys.has('Space') || stick.hold || padStick.hold);
  const analog = stick.x !== 0 || stick.y !== 0 || padStick.x !== 0 || padStick.y !== 0, m = steer.move(x, y, cam.yaw, analog ? '' : `${x},${y}`); world.input.x = m.x; world.input.z = m.z; world.input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run || padStick.run;
}
