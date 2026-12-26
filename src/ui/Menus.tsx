import { LANGS, getLang, loadLang, t } from '../i18n';
import { EXP } from '../config/balance';
import { SKILLS } from '../config/skills';
import { useEffect, useState, type ReactNode } from 'react';
import { QUALITY, type QualityId } from '../config/quality';
import { CATS } from '../config/cats';
import { ROOM_BY_ID } from '../environment/layout';
import { actions, isTouch, lockPointer } from '../game/input';
import { audio } from '../audio/audio';
import { loadGame, newGame, quitToMenu, saveNow, taught, useGame, world, type Settings } from '../game/store';
import { hsActive, stopHideSeek } from '../ai/hideSeek';
import { latestSlot, listSaves, SLOTS, type SaveData, type SlotId } from '../save/save';
import type { CatId, GameScreen } from '../game/types';
import { Icon } from './Icon';
import { clock } from './Hud';
import { KeyList } from './Help';
import { Sheet } from './Sheet';

/** Both names are always in their own language, so they can be found again. */
function Languages() { const now = useGame((s) => s.settings.lang), set = useGame((s) => s.setSettings); return <div className="langs" role="radiogroup" aria-label={t('Language')}>{LANGS.map((l) => <button key={l.id} role="radio" aria-checked={now === l.id} lang={l.id} onClick={() => { void loadLang(l.id).then(() => set({ lang: l.id })); }}>{l.name}</button>)}</div>; }
export function MainMenu() {
  const go = useGame((s) => s.go), [slot, setSlot] = useState<SlotId | null>(null), [why, setWhy] = useState('');
  useEffect(() => { latestSlot().then(setSlot).catch(() => setSlot(null)); }, []);
  const item = (label: string, act: () => void, big = false, off = false): ReactNode => <li><button className={big ? 'big' : ''} aria-disabled={off} onClick={() => { audio.start(); act(); }}>{t(label)}</button></li>;
  return (
    <main className="menu"><h1><span className="logo">Cat Life</span><svg className="slash" viewBox="0 0 300 120" aria-hidden="true"><path d="M40 6c34 34 44 74 38 112C98 78 84 34 40 6zM98 2c34 36 46 78 40 116 22-42 8-90-40-116zM156 4c34 36 44 76 38 112 22-40 8-86-38-112z" /></svg><span className="sub">{t('The Little Troublemakers')}</span></h1>
      <nav><ul>{slot && item('Continue', () => void loadGame(slot).then((ok) => { if (ok) lockPointer(); }), true)}{item('New game', () => go('newgame', 'menu'), !slot)}{!slot && item('Continue', () => setWhy('There is no saved game yet. Start a new one.'), false, true)}{item('How to play', () => go('help', 'menu'))}{item('Character selection', () => go('characters', 'menu'))}{item('Achievements', () => go('achievements', 'menu'))}{item('Cat collection', () => go('collection', 'menu'))}{item('Settings', () => go('settings', 'menu'))}{item('Credits', () => go('credits', 'menu'))}</ul><Languages /></nav>{why && <p className="why" role="status">{t(why)}</p>}</main>
  );
}
export function NewGame() {
  const go = useGame((s) => s.go), [has, setHas] = useState(false), [cat, setCat] = useState<CatId>(world.player), [teach, setTeach] = useState(!taught()); useEffect(() => { void latestSlot().then((s) => setHas(!!s)); }, []);
  return <section className="picker" aria-label={t('New game')}><h2>{t('Who are you today?')}</h2><div className="who">{(Object.keys(CATS) as CatId[]).map((id) => <button key={id} aria-pressed={cat === id} onClick={() => { setCat(id); world.player = id; audio.meow(id); }}><b>{CATS[id].name}</b><span>{t(CATS[id].tagline)}</span><em>{t(SKILLS[id].text)}</em></button>)}</div><p className="fine">{t(isTouch() ? 'You can switch cats at any time with the Switch button.' : 'You can switch cats at any time with Tab.')}{has && ` ${t('This replaces your autosave. Saves in slots 1 to 3 stay as they are.')}`}</p><label className="teach"><input type="checkbox" checked={teach} onChange={(e) => setTeach(e.target.checked)} />{t('Show me how to play')}</label><div className="row"><button className="primary" onClick={() => { newGame(cat, teach); lockPointer(); }}>{t('Start as {x}', { x: CATS[cat].name })}</button><button onClick={() => go('menu')}>{t('Back')}</button></div></section>;
}
export function PauseMenu() {
  const go = useGame((s) => s.go), last = useGame((s) => s.lastSave), [msg, setMsg] = useState(''); const to = (s: GameScreen) => () => go(s, 'paused'); const playing = hsActive(world);
  const resume = (): void => { go('playing'); lockPointer(); };
  return (
    <section className="pause" aria-label={t('Paused')}><h2>{t('Paused')}</h2><p className="fine">{t('Day {n}, {time} in the {room}', { n: world.day, time: clock(world.minutes), room: ROOM_BY_ID[world.cat.room].name.toLowerCase() })}</p>
      <ul><li><button className="primary" autoFocus onClick={resume}>{t('Resume')}</button></li>{playing ? <li><button onClick={() => { stopHideSeek(world); resume(); }}>{t('Give up hide and seek')}</button></li> : <li><button onClick={() => { actions.seek(); resume(); }}>{t('Play hide and seek')}</button></li>}{!playing && <li><button onClick={actions.photo}>{t('Take a photo')}</button></li>}<li><button onClick={to('missions')}>{t('Mission board')}</button></li><li><button onClick={to('help')}>{t('How to play')}</button></li><li><button onClick={to('inventory')}>{t('Wardrobe and toys')}</button></li><li><button onClick={to('stats')}>{t('Cat stats')}</button></li><li><button onClick={to('achievements')}>{t('Achievements')}</button></li><li><button onClick={to('collection')}>{t('Cat collection')}</button></li><li><button onClick={to('characters')}>{t('Characters')}</button></li><li><button onClick={to('saves')}>{t('Save and load')}</button></li><li><button onClick={to('settings')}>{t('Settings')}</button></li><li><button onClick={() => { setMsg('Saving…'); void quitToMenu(); }}>{t('Save and quit to menu')}</button></li></ul>
      <p className="fine" role="status">{msg ? t(msg) : last ? t('Last saved {when}', { when: ago(last) }) : t('The game saves by itself every 30 seconds')}</p></section>
  );
}
const ago = (at: number): string => { const s = Math.round((Date.now() - at) / 1000); return s < 60 ? t('just now') : s < 3600 ? t('{n} min ago', { n: Math.floor(s / 60) }) : new Date(at).toLocaleString(getLang() === 'ms' ? 'ms-MY' : [], { dateStyle: 'medium', timeStyle: 'short' }); };

export function Saves() {
  const [list, setList] = useState<Record<SlotId, SaveData | null> | null>(null), [ask, setAsk] = useState<string | null>(null), started = useGame((s) => s.started); const refresh = (): void => { void listSaves().then(setList); }; useEffect(refresh, []);
  const name = (s: SlotId): string => (s === 'auto' ? t('Autosave') : t('Slot {n}', { n: s.slice(4) }));
  const save = async (s: SlotId): Promise<void> => { if (list?.[s] && ask !== `s${s}`) { setAsk(`s${s}`); return; } setAsk(null); await saveNow(s); refresh(); };
  const load = async (s: SlotId): Promise<void> => { if (started && ask !== `l${s}`) { setAsk(`l${s}`); return; } setAsk(null); await loadGame(s); };
  return <Sheet title={t('Save and load')} note={t('Saves stay in this browser, on this device.')}><ul className="saves">{SLOTS.map((s) => { const d = list?.[s]; return <li key={s}><div><b>{name(s)}</b>{d ? <span>{t('{cat}, level {level}, day {day} at {time}. Saved {when}.', { cat: CATS[d.player].name, level: d.progress.level, day: Math.floor(d.minutes / 1440) + 1, time: clock(d.minutes), when: ago(d.savedAt) })}</span> : <span>{t(list ? 'Empty' : 'Reading…')}</span>}</div><div className="row">{s !== 'auto' && started && <button onClick={() => void save(s)}>{t(ask === `s${s}` ? 'Replace it?' : 'Save here')}</button>}{d && <button onClick={() => void load(s)}>{t(ask === `l${s}` ? 'Leave this game?' : 'Load')}</button>}</div></li>; })}</ul></Sheet>;
}
export function SettingsScreen() {
  const s = useGame((x) => x.settings), set = useGame((x) => x.setSettings), fps = useGame((x) => x.fps);
  const range = (k: keyof Settings, label: string, min: number, max: number, step: number, show: (v: number) => string): ReactNode => <label className="set"><span>{t(label)}</span><input type="range" min={min} max={max} step={step} value={s[k] as number} onChange={(e) => { audio.start(); set({ [k]: Number(e.target.value) }); }} /><output>{show(s[k] as number)}</output></label>;
  const flag = (k: keyof Settings, label: string): ReactNode => <label className="set"><span>{t(label)}</span><input type="checkbox" checked={s[k] as boolean} onChange={(e) => set({ [k]: e.target.checked })} /></label>; const pc = (v: number): string => `${Math.round(v * 100)}%`;
  return <Sheet title={t('Settings')}><h3>{t('Language')}</h3><Languages /><h3>{t('Graphics')}</h3><div className="quality" role="radiogroup" aria-label={t('Graphics quality')}>{(Object.keys(QUALITY) as QualityId[]).map((q) => <button key={q} role="radio" aria-checked={s.quality === q} onClick={() => set({ quality: q })}><b>{t(QUALITY[q].name)}</b><span>{t(QUALITY[q].note)}</span></button>)}</div><p className="fine">{t('Running at {n} FPS right now.', { n: fps })}</p>{flag('fps', 'Show frame rate while playing')}<h3>{t('Sound')}</h3>{range('master', 'Overall', 0, 1, 0.05, pc)}{range('sfx', 'Cats, people and objects', 0, 1, 0.05, pc)}{range('ambience', 'House and garden', 0, 1, 0.05, pc)}{range('music', 'Music', 0, 1, 0.05, pc)}<h3>{t('Controls')}</h3>{range('sensitivity', 'Camera speed', 0.3, 2.5, 0.1, (v) => `${v.toFixed(1)}×`)}{flag('follow', 'Camera follows the cat by itself')}{flag('invertY', 'Invert camera up and down')}<label className="set"><span>{t('On-screen buttons')}</span><select value={s.touch} onChange={(e) => set({ touch: e.target.value as Settings['touch'] })}><option value="auto">{t('Automatic')}</option><option value="on">{t('Always')}</option><option value="off">{t('Never')}</option></select></label><h3>{t('Comfort')}</h3>{flag('bubbles', 'Speech and mood bubbles')}{flag('reducedMotion', 'Reduce camera and menu motion')}{range('textScale', 'Text size', 0.9, 1.3, 0.05, pc)}<h3>{t('Keys')}</h3><KeyList /></Sheet>;
}
export function Credits() { return <Sheet title={t('Credits')}><div className="prose"><p>{t('Starring Bella, Tom and Simba, with Fahim, Dhilah and Juwan. Juwan would like it known that he did all the mopping.')}</p><p>{t('Every model, texture, sound and note of music is generated by the game’s own code. No outside art or recordings are used.')}</p><p>{t('Built with React, Three.js, React Three Fiber, Drei, Rapier and Zustand, under their MIT and Apache licences. Type is set in Bagel Fat One and Lexend, under the SIL Open Font License.')}</p><p>{t('No real furniture was harmed.')}</p></div></Sheet>; }
export function HideSeekResult() {
  const r = useGame((s) => s.hsResult), set = useGame((s) => s.set); if (!r) return null; const won = r === 'won'; const done = (): void => { set({ hsResult: null }); world.hs.phase = 'off'; };
  return <div className={`result ${r}`} role="dialog" aria-label={t(won ? 'You won' : 'Found')}><Icon name={won ? 'trophy' : 'eye'} size={44} /><h2>{t(won ? 'Never found you' : 'Found!')}</h2><p>{won ? t(world.hs.checks === 1 ? 'They checked one hiding place and never saw a whisker.' : 'They checked {n} hiding places and never saw a whisker.', { n: world.hs.checks }) : t('Good game. Hold your breath when they look your way, or throw a bell to send them somewhere else.')}</p>{world.hs.close > 0 && <p className="close"><Icon name="eye" size={18} />{t(world.hs.close === 1 ? 'One close call' : '{n} close calls', { n: world.hs.close })}{won && `: +${Math.min(4, world.hs.close) * EXP.closeCall} EXP`}</p>}<div className="row"><button className="primary" autoFocus onClick={() => { done(); actions.seek(); }}>{t('Play again')}</button><button onClick={done}>{t('Carry on')}</button></div></div>;
}
