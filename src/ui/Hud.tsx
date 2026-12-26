import { useState } from 'react';
import { HIDE_SEEK, NEEDS, expForLevel } from '../config/balance';
import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { ROOM_BY_ID } from '../environment/layout';
import { hideNear } from '../interactions/prompts';
import { MISSION_BY_ID } from '../missions/missions';
import { actions, isTouch } from '../game/input';
import { changeCat, useGame, world } from '../game/store';
import { CAT_IDS, NEED_IDS, type CatId, type NeedId } from '../game/types';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { TutorialCard, met } from './Tutorial';

const NEED_ICON: Record<NeedId, string> = { hunger: 'fish', thirst: 'drop', energy: 'zzz', hygiene: 'comb', toilet: 'litter', happiness: 'smile', affection: 'heart' };
export const coatOf = (id: CatId) => world.progress.coats[id] ?? CATS[id].coat;
export const clock = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60 / 5) * 5).padStart(2, '0')}`;

function Needs() {
  const c = world.cat;
  return <ul className="needs" aria-label="Needs">{NEED_IDS.map((n) => { const v = Math.round(c.needs[n]), s = v <= NEEDS[n].urgent ? 'urgent' : v <= NEEDS[n].low ? 'low' : 'ok'; return <li key={n} className={`need ${s}`} title={`${NEEDS[n].label}: ${v} of ${NEEDS[n].max}. ${NEEDS[n].recovery}.`}><span className="need-ic"><Icon name={NEED_ICON[n]} size={17} /></span><span className="need-bar" role="meter" aria-label={NEEDS[n].label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v / 100})` }} /></span><span className="need-name">{NEEDS[n].label}</span></li>; })}</ul>;
}
/** A strip of curtain. The more chaos, the more of it has been clawed open. */
export function ChaosMeter() {
  const v = Math.round(world.chaos), rips = Math.round((v / 100) * 9), word = v < 12 ? 'Peaceful' : v < 30 ? 'A bit untidy' : v < 65 ? 'Getting wild' : 'Total chaos';
  return (
    <div className="chaos" role="meter" aria-label="Chaos" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 220 46" className="chaos-cloth" aria-hidden="true">
        <defs><pattern id="cloth" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#2fa58b" /><path d="M11 3c4 4 4 12 0 16-4-4-4-12 0-16zM3 11c4-4 12-4 16 0-4 4-12 4-16 0z" fill="#64cbb2" /><circle cx="11" cy="11" r="2.400" fill="#ffb930" /></pattern><clipPath id="clothclip"><path d="M4 4h212v34l-9 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-9 5z" /></clipPath></defs>
        <g clipPath="url(#clothclip)"><rect width="220" height="46" fill="url(#cloth)" />{Array.from({ length: rips }, (_, i) => { const x = 14 + i * 22.500; return <g key={i} className="rip"><path d={`M${x} 5c5 9 3 24-3 34 9-7 12-23 3-34z`} fill="#ef4d6e" /><path d={`M${x + 8} 3c5 11 4 26-2 36 9-8 12-26 2-36z`} fill="#7c1636" /></g>; })}</g><path d="M0 4h220" stroke="#d8b25a" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="chaos-label"><b>{word}</b><span>Chaos {v}</span></span>
    </div>
  );
}
function Missions() {
  const [open, setOpen] = useState(true), list = [...world.progress.daily, ...world.progress.weekly];
  return <div className="missions"><button className="missions-head" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="scroll" size={15} />Missions <span>{list.filter((m) => m.done).length}/{list.length}</span></button>{open && <ul>{list.map((m) => { const d = MISSION_BY_ID[m.id]; return d && <li key={m.id} className={m.done ? 'done' : ''}><Icon name={m.done ? 'check' : 'dot'} size={12} />{d.title}{d.goal > 1 && !m.done && <em>{m.progress}/{d.goal}</em>}</li>; })}</ul>}</div>;
}
function Prompt() {
  const { prompts, pick } = useGame(), touch = isTouch(), c = world.cat, a = c.action;
  if (a) {
    if (!a.hold || c.phase !== 'do') return null; const text = a.kind === 'sleep' ? 'Sleeping' : a.kind === 'hide' ? `Hidden: ${a.spot?.label.toLowerCase()}` : a.kind === 'groom' ? 'Grooming' : 'Relaxing';
    return <div className="prompt quiet"><span>{text}. Move to stop.</span></div>;
  }
  const h = hideNear(world), p = prompts[pick]; if (!p && !h) return null;
  return <div className="prompt">{p && <button className="prompt-main" onClick={actions.interact}>{!touch && <kbd>E</kbd>}<Icon name={p.icon} />{p.label}</button>}{prompts.length > 1 && <button className="prompt-alt" onClick={actions.cycle}>{!touch && <kbd>Q</kbd>}{prompts.length - 1} more</button>}{h && <button className="prompt-alt" onClick={actions.hide}>{!touch && <kbd>C</kbd>}<Icon name="box" size={15} />Hide: {h.label.toLowerCase()}</button>}</div>;
}
function HideSeekBar() {
  const h = world.hs; if (h.phase !== 'count' && h.phase !== 'seek') return null; const max = h.phase === 'count' ? HIDE_SEEK.countSeconds : h.total;
  return <div className={`hs ${h.phase} ${h.seen > 0 ? 'seen' : ''}`} role="status"><div className="hs-time">{Math.max(0, Math.ceil(h.t))}</div><div><b>{h.phase === 'count' ? `${HUMANS[h.seeker].name} is counting. Hide!` : `${HUMANS[h.seeker].name} is looking for you`}</b><span>{h.hint}</span><i style={{ transform: `scaleX(${Math.max(0, h.t / max)})` }} /></div></div>;
}
function CatSwitch() { return <div className="switch">{CAT_IDS.map((id) => { const c = world.cats[id], me = id === world.player, bad = NEED_IDS.some((n) => c.needs[n] <= NEEDS[n].urgent); return <button key={id} className={me ? 'me' : ''} aria-pressed={me} aria-label={`Play as ${CATS[id].name}`} title={`${CATS[id].name}: ${c.state.toLowerCase()}`} onClick={() => { if (!me) changeCat(id); }}><Portrait id={id} coat={coatOf(id)} size={34} sleepy={c.state === 'Sleep'} />{bad && <i className="alert" />}</button>; })}</div>; }

export function Hud() {
  useGame((s) => s.tick); const { expPop, settings, fps } = useGame(), c = world.cat, p = world.progress, need = expForLevel(p.level), k = Math.min(1, p.exp / need);
  return (
    <div className="hud">
      <header className="hud-top"><div className="when"><b>{clock(world.minutes)}</b><span>Day {world.day}, {world.daypart.toLowerCase()}</span><span className="where">{ROOM_BY_ID[c.room].name}</span></div>{settings.fps && <div className="fps">{fps} FPS</div>}</header>
      <aside className="hud-right">{met('chaos') && <ChaosMeter />}{met('goals') && <Missions />}</aside><TutorialCard />
      <HideSeekBar />
      <footer className="hud-cat"><div className="face"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" className="ring-bg" /><circle cx="50" cy="50" r="46" className="ring" pathLength={100} strokeDasharray={`${k * 100} 100`} /></svg><Portrait id={c.id} coat={coatOf(c.id)} size={78} sleepy={c.state === 'Sleep'} /><span className="lvl" title={`${p.exp} of ${need} EXP`}>{p.level}</span></div>
        <div className="about"><div className="name"><b>{CATS[c.id].name}</b><span className="exp">Level {p.level}, {p.exp}/{need} EXP</span></div>{met('needs') && <Needs />}</div>{expPop && <div key={expPop.n} className="exp-pop">+{expPop.amount} EXP <span>{expPop.reason}</span></div>}</footer>
      {met('goals') && <CatSwitch />}{met('prompts') && <Prompt />}
    </div>
  );
}
