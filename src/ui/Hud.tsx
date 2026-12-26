import { HIDE_SEEK, NEEDS, expForLevel } from '../config/balance';
import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { ROOM_BY_ID } from '../environment/layout';
import { hideNear } from '../interactions/prompts';
import { MISSION_BY_ID } from '../missions/missions';
import { useEffect } from 'react';
import { actions, isTouch, sneaky, stick } from '../game/input';
import { changeCat, useGame, world } from '../game/store';
import { CAT_IDS, NEED_IDS, type CatId, type NeedId } from '../game/types';
import { Icon } from './Icon';
import { Key } from './Key';
import { Portrait } from './Portrait';
import { TutorialCard, met } from './Tutorial';
import { HELP, thriving, worstNeed } from '../game/care';
import { storyGoal, storyLead, storyNow, storyText } from '../missions/stories';
import { t } from '../i18n';

export const NEED_ICON: Record<NeedId, string> = { hunger: 'fish', thirst: 'drop', energy: 'zzz', hygiene: 'comb', toilet: 'litter', happiness: 'smile', affection: 'heart' };
export const coatOf = (id: CatId) => world.progress.coats[id] ?? CATS[id].coat;
export const clock = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60 / 5) * 5).padStart(2, '0')}`;

/** Seven small gauges, and one line about whichever needs attention most. */
function Needs() {
  const c = world.cat, n = worstNeed(c), v = c.needs[n], low = v <= NEEDS[n].low, touch = isTouch(), going = world.guide?.need;
  return <div className="needs"><ul aria-label={t('Needs')}>{NEED_IDS.map((k) => { const q = Math.round(c.needs[k]), s = q <= NEEDS[k].urgent ? 'urgent' : q <= NEEDS[k].low ? 'low' : 'ok'; return <li key={k}><button className={`need ${s} ${going === k ? 'going' : ''}`} role="meter" aria-label={t(NEEDS[k].label)} aria-valuenow={q} aria-valuemin={0} aria-valuemax={100} title={`${t(NEEDS[k].label)}: ${q}. ${t(NEEDS[k].recovery)}.`} onClick={() => actions.seekNeed(k)}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" className="need-bg" /><circle cx="20" cy="20" r="17" className="need-v" pathLength={100} strokeDasharray={`${q} 100`} /></svg><Icon name={NEED_ICON[k]} size={18} /></button></li>; })}</ul>
    <p className={`mood ${low ? (v <= NEEDS[n].urgent ? 'urgent' : 'low') : ''}`}>{going ? <>{t('Follow the paw prints')}{!touch && <><Key id="need" />{t('Stop')}</>}</> : low ? <><b>{t(v <= NEEDS[n].urgent ? HELP[n].urgent : HELP[n].low)}</b><Key id="need" />{t(HELP[n].find)}</> : thriving(c) ? <><Icon name="sparkle" size={15} />{t('Feeling great: 25% more EXP')}</> : t('Doing fine')}</p></div>;
}
/** A strip of curtain. The more chaos, the more of it has been clawed open. */
export function ChaosMeter() {
  const v = Math.round(world.chaos), rips = Math.round((v / 100) * 9), word = v < 12 ? 'Peaceful' : v < 30 ? 'A bit untidy' : v < 65 ? 'Getting wild' : 'Total chaos';
  return (
    <div className="chaos" role="meter" aria-label={t('Chaos')} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 220 46" className="chaos-cloth" aria-hidden="true">
        <defs><pattern id="cloth" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#2fa58b" /><path d="M11 3c4 4 4 12 0 16-4-4-4-12 0-16zM3 11c4-4 12-4 16 0-4 4-12 4-16 0z" fill="#64cbb2" /><circle cx="11" cy="11" r="2.400" fill="#ffb930" /></pattern><clipPath id="clothclip"><path d="M4 4h212v34l-9 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-10 5-10-5-9 5z" /></clipPath></defs>
        <g clipPath="url(#clothclip)"><rect width="220" height="46" fill="url(#cloth)" />{Array.from({ length: rips }, (_, i) => { const x = 14 + i * 22.500; return <g key={i} className="rip"><path d={`M${x} 5c5 9 3 24-3 34 9-7 12-23 3-34z`} fill="#ef4d6e" /><path d={`M${x + 8} 3c5 11 4 26-2 36 9-8 12-26 2-36z`} fill="#7c1636" /></g>; })}</g><path d="M0 4h220" stroke="#d8b25a" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="chaos-label"><b>{t(word)}</b><span>{t('Chaos {n}', { n: v })}</span></span>
    </div>
  );
}
/** The family story: whose it is, what to do now, and how far along. */
function StoryCard() {
  const s = storyNow(world); if (!s) return null; const way = !!storyLead(world), going = world.guide && !world.guide.need, g = storyGoal(world);
  return <button className={`story w-${s.story.who}`} disabled={!way} onClick={actions.story} title={way ? t('Show the way') : undefined}><b>{t(s.story.title)}<span className="story-dots" aria-label={t('Step {n} of {all}', { n: s.step + 1, all: 3 })}>{[0, 1, 2].map((i) => <i key={i} className={i < s.step ? 'did' : i === s.step ? 'now' : ''} />)}</span></b><span>{t(storyText(world))}{g && <em> {g[0]}/{g[1]}</em>}</span>{way && <small><Key id="need" /><Icon name="paw" size={12} />{t(going ? 'Hide the paw prints' : 'Show the way')}</small>}</button>;
}
/** One goal at a time. The rest unfold when asked for. */
function Goals() {
  const open = useGame((s) => s.goals), set = useGame((s) => s.set), list = [...world.progress.daily, ...world.progress.weekly], now = list.find((m) => !m.done);
  const row = (m: (typeof list)[number]): React.ReactNode => { const d = MISSION_BY_ID[m.id]; return d && <li key={m.id} className={m.done ? 'done' : ''}><Icon name={m.done ? 'check' : 'dot'} size={12} /><span>{t(d.title)}</span>{d.goal > 1 && !m.done && <em>{m.progress}/{d.goal}</em>}</li>; };
  return <div className={`missions ${open ? 'open' : ''}`}><button className="missions-head" aria-expanded={open} onClick={() => set({ goals: !open })}><Icon name="scroll" size={15} />{t(open ? 'Missions' : 'Next goal')}<span>{list.filter((m) => m.done).length}/{list.length}</span><Key id="goals" /></button><ul>{open ? list.map(row) : now ? row(now) : <li><Icon name="check" size={12} /><span>{t('All done for today')}</span></li>}</ul></div>;
}
function Prompt() {
  const { prompts, pick } = useGame(), c = world.cat, a = c.action;
  if (sneaky() && c.phase === 'do') return <Sneak />;
  if (a) {
    if (!a.hold || c.phase !== 'do') return null; const text = a.kind === 'sleep' ? 'Sleeping' : a.kind === 'hide' ? `Hidden: ${a.spot?.label.toLowerCase()}` : a.kind === 'groom' ? 'Grooming' : 'Relaxing';
    return <div className="prompt quiet"><span>{t(`${text}. Move to stop.`)}</span></div>;
  }
  const h = hideNear(world), p = prompts[pick]; if (!p && !h) return null;
  return <div className="prompt">{p && <button className="prompt-main" onClick={actions.interact}><Key id="interact" /><Icon name={p.icon} />{t(p.label)}</button>}{prompts.length > 1 && <button className="prompt-alt" onClick={actions.cycle}><Key id="cycle" />{t('{n} more', { n: prompts.length - 1 })}</button>}{h && <button className="prompt-alt" onClick={actions.hide}><Key id="hide" /><Icon name="box" size={15} />{t('Hide: {x}', { x: h.label.toLowerCase() })}</button>}</div>;
}
/** What a hidden cat can do while somebody searches. Works with keys, mouse and fingers. */
function Sneak() {
  const h = world.hs, hold = (on: boolean) => (e: React.PointerEvent) => { e.preventDefault(); stick.hold = on; };
  useEffect(() => () => { stick.hold = false; }, []);
  return <div className={`prompt sneak ${h.near ? 'near' : ''}`}><button className={`prompt-main breath ${h.still ? 'on' : ''}`} style={{ '--v': h.breath } as React.CSSProperties} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerLeave={hold(false)} onPointerCancel={hold(false)} onContextMenu={(e) => e.preventDefault()}><Key id="jump" />{t('Hold your breath')}</button><button className="prompt-alt" disabled={!h.bells} onClick={actions.bell}><Key id="interact" /><Icon name="ball" size={15} />{t('Throw a bell')} <b>{h.bells}</b></button><button className="prompt-alt" onClick={actions.hide}><Key id="hide" />{t('Come out')}</button></div>;
}
function HideSeekBar() {
  const h = world.hs; if (h.phase !== 'count' && h.phase !== 'seek') return null; const max = h.phase === 'count' ? HIDE_SEEK.countSeconds : h.total;
  return <div className={`hs ${h.phase} ${h.seen > 0 ? 'seen' : ''}`} role="status"><div className="hs-time">{Math.max(0, Math.ceil(h.t))}</div><div><b>{t(h.phase === 'count' ? '{x} is counting. Hide!' : '{x} is looking for you', { x: HUMANS[h.seeker].name })}</b><span>{t(h.hint)}</span><i style={{ transform: `scaleX(${Math.max(0, h.t / max)})` }} /></div></div>;
}
function CatSwitch() { return <div className="switch">{CAT_IDS.map((id) => { const c = world.cats[id], me = id === world.player, bad = NEED_IDS.some((n) => c.needs[n] <= NEEDS[n].urgent); return <button key={id} className={me ? 'me' : ''} aria-pressed={me} aria-label={t('Play as {x}', { x: CATS[id].name })} title={`${CATS[id].name}: ${t(c.state).toLowerCase()}`} onClick={() => { if (!me) changeCat(id); }}><Portrait id={id} coat={coatOf(id)} size={34} sleepy={c.state === 'Sleep'} />{bad && <i className="alert" />}</button>; })}</div>; }

export function Hud() {
  useGame((s) => s.tick); const { expPop, settings, fps } = useGame(), c = world.cat, p = world.progress, need = expForLevel(p.level), k = Math.min(1, p.exp / need);
  return (
    <div className="hud">
      <header className="hud-top"><div className="when"><b>{clock(world.minutes)}</b><span>{t('Day {n}, {part}', { n: world.day, part: world.daypart.toLowerCase() })}</span><span className="where">{t(ROOM_BY_ID[c.room].name)}</span></div>{settings.fps && <div className="fps">{fps} FPS</div>}</header>
      <aside className="hud-right">{met('chaos') && <ChaosMeter />}{met('goals') && world.hs.phase !== 'seek' && world.hs.phase !== 'count' && <StoryCard />}{met('goals') && <Goals />}</aside><TutorialCard />
      <HideSeekBar />
      <footer className="hud-cat"><div className="face"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" className="ring-bg" /><circle cx="50" cy="50" r="46" className="ring" pathLength={100} strokeDasharray={`${k * 100} 100`} /></svg><Portrait id={c.id} coat={coatOf(c.id)} size={78} sleepy={c.state === 'Sleep'} /><span className="lvl" title={t('{a} of {b} EXP', { a: p.exp, b: need })}>{p.level}</span></div>
        <div className="about"><div className="name"><b>{CATS[c.id].name}</b><span className="exp">{t('Level {n}, {a}/{b} EXP', { n: p.level, a: p.exp, b: need })}</span></div>{met('needs') && <Needs />}</div>{expPop && <div key={expPop.n} className="exp-pop">+{expPop.amount} EXP <span>{t(expPop.reason)}</span></div>}</footer>
      {met('goals') && <CatSwitch />}{met('prompts') && <Prompt />}
    </div>
  );
}
