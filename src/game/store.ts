import { create } from 'zustand';
import { AUTOSAVE_SECONDS } from '../config/balance';
import { ACHIEVEMENTS } from '../achievements/achievements';
import { audio, wireAudio } from '../audio/audio';
import type { QualityId } from '../config/quality';
import { ITEM_BY_ID } from '../inventory/items';
import { interactions, type Interaction } from '../interactions/prompts';
import { newProgress } from '../progression/progress';
import { loadFrom, restore, saveTo, type SlotId } from '../save/save';
import { stopHideSeek } from '../ai/hideSeek';
import { STORY_BY_ID, memoryOf } from '../missions/stories';
import { CATS } from '../config/cats';
import { SKILLS } from '../config/skills';
import { collect } from '../progression/progress';
import { createWorld, switchCat } from './sim';
import { LANGS, type Lang } from '../i18n';
import { FINISHED, STEPS, Tutorial } from './tutorial';
import type { CatId, GameScreen } from './types';

/** The one world. Everything on screen is a view of it. */
export const world = createWorld();
wireAudio(world);

export interface Settings { quality: QualityId; master: number; sfx: number; ambience: number; music: number; sensitivity: number; invertY: boolean; bubbles: boolean; reducedMotion: boolean; fps: boolean; touch: 'auto' | 'on' | 'off'; textScale: number; /** The camera drifts behind the cat by itself. */ follow: boolean; lang: Lang }
const phone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const DEFAULTS: Settings = { quality: phone ? 'low' : 'high', master: 0.8, sfx: 0.9, ambience: 0.6, music: 0.35, sensitivity: 1, invertY: false, bubbles: true, reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, fps: false, touch: 'auto', textScale: 1, follow: true, lang: typeof navigator !== 'undefined' && /^ms\b/i.test(navigator.language) ? 'ms' : 'en' };
function loadSettings(): Settings { try { const v = JSON.parse(localStorage.getItem('cat-life.settings') ?? '{}'); const s = { ...DEFAULTS }; for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (typeof v[k] === typeof DEFAULTS[k]) (s as Record<string, unknown>)[k] = v[k]; if (!['low', 'medium', 'high', 'ultra'].includes(s.quality)) s.quality = DEFAULTS.quality; if (!LANGS.some((l) => l.id === s.lang)) s.lang = DEFAULTS.lang; return s; } catch { return { ...DEFAULTS }; } }

export interface Toast { id: number; kind: 'exp' | 'notice' | 'event' | 'achievement' | 'mission' | 'unlock' | 'level'; title: string; text?: string; icon?: string; until: number }
export interface GameStore {
  screen: GameScreen; back: GameScreen; started: boolean; ready: boolean; tick: number; propIds: string; version: number;
  settings: Settings; toasts: Toast[]; expPop: { n: number; amount: number; reason: string } | null; prompts: Interaction[]; pick: number; slot: SlotId; busy: boolean; lastSave: number; hsResult: 'won' | 'lost' | null; fps: number; /** What the player touched last, so prompts name the right buttons. */ device: 'keys' | 'xbox' | 'ps'; /** The whole mission list is unfolded. */ goals: boolean;
  go: (s: GameScreen, back?: GameScreen) => void; set: (p: Partial<GameStore>) => void; setSettings: (p: Partial<Settings>) => void;
}
export const useGame = create<GameStore>((set, get) => ({
  screen: 'loading', back: 'menu', started: false, ready: false, tick: 0, propIds: '0', version: 0, settings: loadSettings(), toasts: [], expPop: null, prompts: [], pick: 0, slot: 'auto', busy: false, lastSave: 0, hsResult: null, fps: 0, device: 'keys', goals: false,
  go: (screen, back) => { audio.play(screen === 'playing' || screen === 'menu' ? 'uiBack' : 'ui'); set({ screen, back: back ?? get().back }); },
  set: (p) => set(p),
  setSettings: (p) => { const settings = { ...get().settings, ...p }; set({ settings }); try { localStorage.setItem('cat-life.settings', JSON.stringify(settings)); } catch { /* private mode: settings last until the tab closes */ } audio.setVolumes(settings); },
}));
audio.vol = { master: useGame.getState().settings.master, sfx: useGame.getState().settings.sfx, ambience: useGame.getState().settings.ambience, music: useGame.getState().settings.music };

let toastId = 1;
export function toast(t: Omit<Toast, 'id' | 'until'>, secs = 4.5): void { const now = performance.now(); useGame.setState((s) => ({ toasts: [...s.toasts.filter((x) => x.until > now && !(x.title === t.title && x.text === t.text)), { ...t, id: toastId++, until: now + secs * 1000 }].slice(-4) })); }
const b = world.bus, playing = (): boolean => useGame.getState().started;
let expN = 0;
b.on('exp', (e) => { if (playing()) useGame.setState({ expPop: { n: ++expN, amount: e.amount, reason: e.reason } }); });
b.on('levelUp', (e) => { if (playing()) toast({ kind: 'level', title: `Level ${e.level}`, text: 'Your troublemaking has been recognised', icon: 'star' }, 6); });
b.on('achievement', (e) => { const a = ACHIEVEMENTS.find((x) => x.id === e.id); if (a && playing()) toast({ kind: 'achievement', title: a.title, text: a.text, icon: 'trophy' }, 6.5); });
b.on('unlocked', (e) => { const i = ITEM_BY_ID[e.item]; if (i && playing()) toast({ kind: 'unlock', title: `Unlocked: ${i.name}`, text: i.kind === 'wear' ? 'Try it on in the wardrobe' : i.note, icon: 'gift' }, 6); if (i?.kind === 'toy') bumpProps(); });
b.on('missionDone', (e) => { if (playing()) toast({ kind: 'mission', title: 'Mission complete', text: e.title, icon: 'check' }, 6); });
b.on('funnyEvent', (e) => { if (playing()) toast({ kind: 'event', title: e.title, text: e.text, icon: 'paw' }, 5.5); });
b.on('notice', (e) => { if (playing()) toast({ kind: 'notice', title: e.text, icon: e.icon ?? 'paw' }, 3.5); });
b.on('messCleaned', (e) => { if (playing() && e.by === 'juwan' && e.madeByPlayer && [...world.progress.daily, ...world.progress.weekly].some((m) => m.id === 'dJuwan')) toast({ kind: 'notice', title: 'Juwan cleaned one of your messes', icon: 'mop' }, 3); });
b.on('storyStart', (e) => { const s = STORY_BY_ID[e.id]; if (playing()) toast({ kind: 'event', title: s.title, text: 'A new family story', icon: 'heart' }, 5); });
b.on('storyDone', (e) => { const s = STORY_BY_ID[e.id]; if (playing()) toast({ kind: 'mission', title: `${s.title}: finished`, text: memoryOf(s, CATS[world.player].name), icon: 'heart' }, 7); });
b.on('hideWon', () => useGame.setState({ hsResult: 'won' })); b.on('hideLost', () => useGame.setState({ hsResult: 'lost' }));

/** Physics needs to know when objects were added. The first number changes on a full reload. */
let epoch = 0;
export function bumpProps(full = false): void { if (full) epoch++; useGame.setState({ propIds: `${epoch}|${world.props.size}` }); }
/** Has somebody finished or skipped the tutorial in this browser? */
export const taught = (): boolean => { try { return localStorage.getItem('cat-life.taught') === '1'; } catch { return false; } };
const learned = (): void => { try { localStorage.setItem('cat-life.taught', '1'); } catch { /* private mode */ } };
export function newGame(cat: CatId, teach = false): void { const keep = { coats: world.progress.coats, looks: world.progress.looks }; world.progress = { ...newProgress(), ...keep }; world.resetLife(); world.player = cat; world.progress.tutorial = FINISHED; if (teach) world.tutorial = new Tutorial(world, 0, learned); begin(); void saveNow('auto'); }
export async function loadGame(slot: SlotId): Promise<boolean> { useGame.setState({ busy: true }); try { const r = await loadFrom(slot); if (!r) { toast({ kind: 'notice', title: 'That save could not be read', icon: 'paw' }); return false; } restore(world, r.data); const at = world.progress.tutorial; if (at > 0 && at < STEPS.length) world.tutorial = new Tutorial(world, at - 1, learned); begin(); if (r.recovered) toast({ kind: 'notice', title: 'Recovered from the backup copy', text: 'The newest save was damaged', icon: 'check' }, 6); return true; } finally { useGame.setState({ busy: false }); } }
function begin(): void { world.controlled = true; bumpProps(true); useGame.setState((s) => ({ started: true, screen: 'playing', toasts: [], hsResult: null, prompts: [], version: s.version + 1 })); }
export async function saveNow(slot: SlotId): Promise<void> { if (!world.controlled) return; try { await saveTo(slot, world); useGame.setState({ lastSave: Date.now() }); } catch (e) { console.warn('Save failed', e); toast({ kind: 'notice', title: 'Could not save. Storage may be full or blocked.', icon: 'paw' }); } }
export async function quitToMenu(): Promise<void> { stopHideSeek(world); await saveNow('auto'); world.controlled = false; world.input.x = world.input.z = 0; useGame.setState({ started: false, screen: 'menu', toasts: [], hsResult: null }); }
/** The first time you play as each cat, a word about what it can do. */
function introduce(): void { const c = world.player; if (collect(world.progress, 'met', c)) toast({ kind: 'notice', title: `${CATS[c].name}: ${SKILLS[c].name.toLowerCase()}`, text: SKILLS[c].text, icon: SKILLS[c].icon }, 5); }
export function changeCat(to?: CatId): void { const order: CatId[] = ['bella', 'tom', 'simba']; if (world.hs.phase === 'count' || world.hs.phase === 'seek') { toast({ kind: 'notice', title: 'Finish hide and seek before switching', icon: 'eye' }, 2.5); return; } switchCat(world, to ?? order[(order.indexOf(world.player) + 1) % 3]); audio.play('ui'); introduce(); useGame.setState((s) => ({ version: s.version + 1, prompts: [], pick: 0 })); }

let acc = 0, auto = 0;
/** Copies what the HUD needs out of the simulation a few times a second. */
export function syncHud(dt: number): void {
  acc += dt; auto += dt; if (acc < 0.12) return; acc = 0; const s = useGame.getState(), now = performance.now(), prompts = s.started ? interactions(world) : []; const old = s.prompts[s.pick]?.id, i = prompts.findIndex((p) => p.id === old);
  useGame.setState({ tick: s.tick + 1, prompts, pick: Math.max(0, i), toasts: s.toasts.some((t) => t.until < now) ? s.toasts.filter((t) => t.until >= now) : s.toasts });
  if (auto > AUTOSAVE_SECONDS && s.started) { auto = 0; void saveNow('auto'); }
}
