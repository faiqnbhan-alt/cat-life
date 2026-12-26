import { actions, cam, lookBy, padStick, sneaky } from './input';
import { PAD, axis, padEdges, pickFocus, type PadAction, type Way } from './gamepad';
import { useGame } from './store';
import { audio } from '../audio/audio';

/** Reads the controller once a frame, whatever is on screen. */
const down = new Set<number>(), NAME = Object.fromEntries(Object.entries(PAD).map(([k, v]) => [v, k])) as Record<number, PadAction>;
const DO: Partial<Record<PadAction, () => void>> = { jump: actions.jump, hide: actions.hide, interact: actions.interact, meow: actions.meow, cycle: actions.cycle, centre: actions.centre, need: actions.need, goals: actions.goals, groom: actions.groom, nap: actions.nap, switchCat: actions.switchCat, photo: actions.photo, pause: actions.pause };
const WAYS: Record<number, Way> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
let held: Way | null = null, again = 0;

export function pollPad(dt: number): void {
  const p = typeof navigator === 'undefined' || !navigator.getGamepads ? null : [...navigator.getGamepads()].find((g) => g?.connected && g.buttons.length > 9); if (!p) { if (padStick.x || padStick.y) padStick.x = padStick.y = 0; return; }
  const hit = padEdges(down, p), l = axis(p.axes[0] ?? 0, p.axes[1] ?? 0), r = axis(p.axes[2] ?? 0, p.axes[3] ?? 0), trig = (i: number): number => p.buttons[i]?.value ?? 0, s = useGame.getState();
  const brand = /playstation|dualsense|dualshock|054c/i.test(p.id) ? 'ps' : 'xbox'; if ((hit.length || l.x || l.y || r.x || r.y) && s.device !== brand) useGame.setState({ device: brand });
  if (hit.length) audio.start();
  const play = s.screen === 'playing' && !s.hsResult, photo = s.screen === 'photo';
  padStick.x = play || photo ? l.x : 0; padStick.y = play || photo ? -l.y : 0; padStick.run = play && Math.max(trig(PAD.runL), trig(PAD.runR)) > 0.3; padStick.hold = play && down.has(PAD.jump) && sneaky();
  if ((play || photo) && (r.x || r.y)) lookBy(r.x * 800 * dt, r.y * 520 * dt);
  if (play) { for (const i of hit) DO[NAME[i]]?.(); return; }
  if (photo) {
    cam.dist = Math.max(0.45, Math.min(3.6, cam.dist + (trig(PAD.runL) - trig(PAD.runR)) * dt * 1.6));
    for (const i of hit) { if (i === PAD.jump) key('Space'); else if (i === PAD.hide || i === PAD.photo) actions.endPhoto(); else if (i === PAD.interact || i === PAD.switchCat) film(1); else if (i === PAD.cycle) film(-1); } return;
  }
  menus(hit, l, r.y, dt);
}
function key(code: string): void { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })); }
function film(by: number): void { const all = [...document.querySelectorAll<HTMLElement>('.films button')], i = all.findIndex((b) => b.getAttribute('aria-checked') === 'true'); all[(i + by + all.length) % all.length]?.click(); }

/** Up, down, left and right go to the nearest button. A presses it, B goes back. */
function menus(hit: number[], l: { x: number; y: number }, scroll: number, dt: number): void {
  const root = document.querySelector<HTMLElement>('.result, .pause, .sheet, .picker, .menu'); if (!root) return;
  if (scroll) { const body = root.querySelector('.sheet-body') ?? root; body.scrollTop += scroll * 1100 * dt; }
  for (const i of hit) { if (i === PAD.hide || (i === PAD.pause && useGame.getState().screen === 'paused')) { key('Escape'); return; } if (i === PAD.jump) { (root.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null)?.click(); return; } }
  const pressed = [12, 13, 14, 15].find((i) => down.has(i)), way: Way | null = pressed ? WAYS[pressed] : Math.abs(l.y) > 0.35 && Math.abs(l.y) >= Math.abs(l.x) ? (l.y > 0 ? 'down' : 'up') : Math.abs(l.x) > 0.35 ? (l.x > 0 ? 'right' : 'left') : null;
  if (!way) { held = null; return; } again -= dt; if (way === held && again > 0) return; again = way === held ? 0.13 : 0.38; held = way; move(root, way);
}
function move(root: HTMLElement, way: Way): void {
  const now = document.activeElement as HTMLElement | null, side = way === 'right' ? 1 : way === 'left' ? -1 : 0;
  if (side && now instanceof HTMLInputElement && now.type === 'range') { const v = Math.max(+now.min, Math.min(+now.max, +now.value + side * +now.step)); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(now, String(v)); now.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (side && now instanceof HTMLSelectElement) { const i = now.selectedIndex + side; if (i >= 0 && i < now.options.length) { now.selectedIndex = i; now.dispatchEvent(new Event('change', { bubbles: true })); } return; }
  const list = [...root.querySelectorAll<HTMLElement>('button, input, select, a[href]')].filter((e) => !(e as HTMLButtonElement).disabled && e.offsetParent !== null), i = pickFocus(list.map((e) => e.getBoundingClientRect()), now ? list.indexOf(now) : -1, way);
  list[i]?.focus(); list[i]?.scrollIntoView({ block: 'nearest' });
}
if (typeof window !== 'undefined') addEventListener('gamepaddisconnected', () => { padStick.x = padStick.y = 0; padStick.run = padStick.hold = false; down.clear(); const s = useGame.getState(); if (s.device !== 'keys') { useGame.setState({ device: 'keys' }); if (s.screen === 'playing') actions.pause(); } });
