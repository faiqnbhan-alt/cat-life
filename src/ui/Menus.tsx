import { useEffect, useState, type ReactNode } from 'react';
import { QUALITY, type QualityId } from '../config/quality';
import { CATS } from '../config/cats';
import { ROOM_BY_ID } from '../environment/layout';
import { actions, isTouch, lockPointer } from '../game/input';
import { audio } from '../audio/audio';
import { loadGame, newGame, quitToMenu, saveNow, useGame, world, type Settings } from '../game/store';
import { hsActive, stopHideSeek } from '../ai/hideSeek';
import { latestSlot, listSaves, SLOTS, type SaveData, type SlotId } from '../save/save';
import type { CatId, GameScreen } from '../game/types';
import { Icon } from './Icon';
import { clock } from './Hud';

export function Sheet({ title, children, wide, note }: { title: string; children: ReactNode; wide?: boolean; note?: ReactNode }) {
  const back = useGame((s) => s.back), go = useGame((s) => s.go);
  return <section className={`sheet ${wide ? 'wide' : ''}`} aria-label={title}><div className="sheet-head"><h2>{title}</h2>{note && <p>{note}</p>}<button className="close" onClick={() => go(back, back === 'paused' ? 'playing' : 'menu')}>Back</button></div><div className="sheet-body">{children}</div></section>;
}
export function MainMenu() {
  const go = useGame((s) => s.go), [slot, setSlot] = useState<SlotId | null>(null), [why, setWhy] = useState('');
  useEffect(() => { latestSlot().then(setSlot).catch(() => setSlot(null)); }, []);
  const item = (label: string, act: () => void, big = false, off = false): ReactNode => <li><button className={big ? 'big' : ''} aria-disabled={off} onClick={() => { audio.start(); act(); }}>{label}</button></li>;
  return (
    <main className="menu"><h1><span className="logo">Cat Life</span><svg className="slash" viewBox="0 0 300 120" aria-hidden="true"><path d="M40 6c34 34 44 74 38 112C98 78 84 34 40 6zM98 2c34 36 46 78 40 116 22-42 8-90-40-116zM156 4c34 36 44 76 38 112 22-40 8-86-38-112z" /></svg><span className="sub">The Little Troublemakers</span></h1>
      <nav><ul>{slot && item('Continue', () => void loadGame(slot).then((ok) => { if (ok) lockPointer(); }), true)}{item('New game', () => go('newgame', 'menu'), !slot)}{!slot && item('Continue', () => setWhy('There is no saved game yet. Start a new one.'), false, true)}{item('Character selection', () => go('characters', 'menu'))}{item('Achievements', () => go('achievements', 'menu'))}{item('Cat collection', () => go('collection', 'menu'))}{item('Settings', () => go('settings', 'menu'))}{item('Credits', () => go('credits', 'menu'))}</ul></nav>{why && <p className="why" role="status">{why}</p>}</main>
  );
}
export function NewGame() {
  const go = useGame((s) => s.go), [has, setHas] = useState(false), [cat, setCat] = useState<CatId>(world.player); useEffect(() => { void latestSlot().then((s) => setHas(!!s)); }, []);
  return <section className="picker" aria-label="New game"><h2>Who are you today?</h2><div className="who">{(Object.keys(CATS) as CatId[]).map((id) => <button key={id} aria-pressed={cat === id} onClick={() => { setCat(id); world.player = id; audio.meow(id); }}><b>{CATS[id].name}</b><span>{CATS[id].tagline}</span></button>)}</div><p className="fine">You can switch cats at any time{isTouch() ? ' with the Switch button' : ' with Tab'}.{has && ' This replaces your autosave. Saves in slots 1 to 3 stay as they are.'}</p><div className="row"><button className="primary" onClick={() => { newGame(cat); lockPointer(); }}>Start as {CATS[cat].name}</button><button onClick={() => go('menu')}>Back</button></div></section>;
}
export function PauseMenu() {
  const go = useGame((s) => s.go), last = useGame((s) => s.lastSave), [msg, setMsg] = useState(''); const to = (s: GameScreen) => () => go(s, 'paused'); const playing = hsActive(world);
  const resume = (): void => { go('playing'); lockPointer(); };
  return (
    <section className="pause" aria-label="Paused"><h2>Paused</h2><p className="fine">Day {world.day}, {clock(world.minutes)} in the {ROOM_BY_ID[world.cat.room].name.toLowerCase()}</p>
      <ul><li><button className="primary" autoFocus onClick={resume}>Resume</button></li>{playing ? <li><button onClick={() => { stopHideSeek(world); resume(); }}>Give up hide and seek</button></li> : <li><button onClick={() => { actions.seek(); resume(); }}>Play hide and seek</button></li>}<li><button onClick={to('missions')}>Mission board</button></li><li><button onClick={to('inventory')}>Wardrobe and toys</button></li><li><button onClick={to('stats')}>Cat stats</button></li><li><button onClick={to('achievements')}>Achievements</button></li><li><button onClick={to('collection')}>Cat collection</button></li><li><button onClick={to('characters')}>Characters</button></li><li><button onClick={to('saves')}>Save and load</button></li><li><button onClick={to('settings')}>Settings</button></li><li><button onClick={() => { setMsg('Saving…'); void quitToMenu(); }}>Save and quit to menu</button></li></ul>
      <p className="fine" role="status">{msg || (last ? `Last saved ${ago(last)}` : 'The game saves by itself every 30 seconds')}</p></section>
  );
}
const ago = (t: number): string => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); };

export function Saves() {
  const [list, setList] = useState<Record<SlotId, SaveData | null> | null>(null), [ask, setAsk] = useState<string | null>(null), started = useGame((s) => s.started); const refresh = (): void => { void listSaves().then(setList); }; useEffect(refresh, []);
  const name = (s: SlotId): string => (s === 'auto' ? 'Autosave' : `Slot ${s.slice(4)}`);
  const save = async (s: SlotId): Promise<void> => { if (list?.[s] && ask !== `s${s}`) { setAsk(`s${s}`); return; } setAsk(null); await saveNow(s); refresh(); };
  const load = async (s: SlotId): Promise<void> => { if (started && ask !== `l${s}`) { setAsk(`l${s}`); return; } setAsk(null); await loadGame(s); };
  return <Sheet title="Save and load" note="Saves stay in this browser, on this device."><ul className="saves">{SLOTS.map((s) => { const d = list?.[s]; return <li key={s}><div><b>{name(s)}</b>{d ? <span>{CATS[d.player].name}, level {d.progress.level}, day {Math.floor(d.minutes / 1440) + 1} at {clock(d.minutes)}. Saved {ago(d.savedAt)}.</span> : <span>{list ? 'Empty' : 'Reading…'}</span>}</div><div className="row">{s !== 'auto' && started && <button onClick={() => void save(s)}>{ask === `s${s}` ? 'Replace it?' : 'Save here'}</button>}{d && <button onClick={() => void load(s)}>{ask === `l${s}` ? 'Leave this game?' : 'Load'}</button>}</div></li>; })}</ul></Sheet>;
}
export function SettingsScreen() {
  const s = useGame((x) => x.settings), set = useGame((x) => x.setSettings), fps = useGame((x) => x.fps);
  const range = (k: keyof Settings, label: string, min: number, max: number, step: number, show: (v: number) => string): ReactNode => <label className="set"><span>{label}</span><input type="range" min={min} max={max} step={step} value={s[k] as number} onChange={(e) => { audio.start(); set({ [k]: Number(e.target.value) }); }} /><output>{show(s[k] as number)}</output></label>;
  const flag = (k: keyof Settings, label: string): ReactNode => <label className="set"><span>{label}</span><input type="checkbox" checked={s[k] as boolean} onChange={(e) => set({ [k]: e.target.checked })} /></label>; const pc = (v: number): string => `${Math.round(v * 100)}%`;
  return <Sheet title="Settings"><h3>Graphics</h3><div className="quality" role="radiogroup" aria-label="Graphics quality">{(Object.keys(QUALITY) as QualityId[]).map((q) => <button key={q} role="radio" aria-checked={s.quality === q} onClick={() => set({ quality: q })}><b>{QUALITY[q].name}</b><span>{QUALITY[q].note}</span></button>)}</div><p className="fine">Running at {fps} FPS right now.</p>{flag('fps', 'Show frame rate while playing')}<h3>Sound</h3>{range('master', 'Overall', 0, 1, 0.05, pc)}{range('sfx', 'Cats, people and objects', 0, 1, 0.05, pc)}{range('ambience', 'House and garden', 0, 1, 0.05, pc)}{range('music', 'Music', 0, 1, 0.05, pc)}<h3>Controls</h3>{range('sensitivity', 'Camera speed', 0.3, 2.5, 0.1, (v) => `${v.toFixed(1)}×`)}{flag('follow', 'Camera follows the cat by itself')}{flag('invertY', 'Invert camera up and down')}<label className="set"><span>On-screen buttons</span><select value={s.touch} onChange={(e) => set({ touch: e.target.value as Settings['touch'] })}><option value="auto">Automatic</option><option value="on">Always</option><option value="off">Never</option></select></label><h3>Comfort</h3>{flag('bubbles', 'Speech and mood bubbles')}{flag('reducedMotion', 'Reduce camera and menu motion')}{range('textScale', 'Text size', 0.9, 1.3, 0.05, pc)}<h3>Keys</h3><dl className="keys">{[['W A S D', 'Move'], ['Mouse', 'Look around'], ['Space', 'Jump'], ['Shift', 'Run'], ['E', 'Interact'], ['Q', 'Next choice'], ['F', 'Meow'], ['C', 'Hide or crouch'], ['Tab', 'Switch cats'], ['Z', 'Nap right here'], ['G', 'Groom'], ['T', 'Go right here'], ['H', 'Hide and seek'], ['L', 'Laser dot'], ['Esc', 'Pause']].map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl></Sheet>;
}
export function Credits() { return <Sheet title="Credits"><div className="prose"><p>Starring Bella, Tom and Simba, with Fahim, Dhilah and Juwan. Juwan would like it known that he did all the mopping.</p><p>Every model, texture, sound and note of music is generated by the game’s own code. No outside art or recordings are used.</p><p>Built with React, Three.js, React Three Fiber, Drei, Rapier and Zustand, under their MIT and Apache licences. Type is set in Bagel Fat One and Lexend, under the SIL Open Font License.</p><p>No real furniture was harmed.</p></div></Sheet>; }
export function HideSeekResult() {
  const r = useGame((s) => s.hsResult), set = useGame((s) => s.set); if (!r) return null; const won = r === 'won'; const done = (): void => { set({ hsResult: null }); world.hs.phase = 'off'; };
  return <div className={`result ${r}`} role="dialog" aria-label={won ? 'You won' : 'Found'}><Icon name={won ? 'trophy' : 'eye'} size={44} /><h2>{won ? 'Never found you' : 'Found!'}</h2><p>{won ? `They checked ${world.hs.checks} hiding ${world.hs.checks === 1 ? 'place' : 'places'} and never saw a whisker.` : 'Good game. Try somewhere darker, and keep the meowing down.'}</p><div className="row"><button className="primary" autoFocus onClick={() => { done(); actions.seek(); }}>Play again</button><button onClick={done}>Carry on</button></div></div>;
}
