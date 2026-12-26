import { t } from '../i18n';
import { useState } from 'react';
import { ACHIEVEMENTS } from '../achievements/achievements';
import { NEEDS, expForLevel } from '../config/balance';
import { CATS, COATS, type CoatId } from '../config/cats';
import { HUMANS, LOOKS, type LookId } from '../config/humans';
import { PROPS } from '../config/props';
import { BASE_TOYS } from '../achievements/achievements';
import { COLLECTIBLES, ROOMS } from '../environment/layout';
import { ITEMS, ITEM_BY_ID, owned } from '../inventory/items';
import { MISSION_BY_ID, swapMission } from '../missions/missions';
import type { Slot } from '../progression/progress';
import { audio } from '../audio/audio';
import { changeCat, saveNow, useGame, world } from '../game/store';
import { CAT_IDS, HUMAN_IDS, NEED_IDS, type CatId, type HumanId } from '../game/types';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { coatOf } from './Hud';
import { Sheet } from './Sheet';
import { WearIcon } from './WearIcon';
import { SUBJECTS } from '../game/photo';
import { STORIES, memoryOf, storyPerson } from '../missions/stories';
import { ALL_SKILLS, GAPS, HEAVY, HIGH, SKILLS } from '../config/skills';

const redraw = (): void => useGame.setState((s) => ({ version: s.version + 1 }));
const Bar = ({ v, max = 100, label }: { v: number; max?: number; label: string }) => <span className="bar" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={max}><i style={{ transform: `scaleX(${Math.min(1, v / max)})` }} /></span>;
function CatTabs({ id, set }: { id: CatId; set: (c: CatId) => void }) { return <div className="tabs" role="tablist">{CAT_IDS.map((c) => <button key={c} role="tab" aria-selected={c === id} onClick={() => { set(c); audio.play('ui'); }}><Portrait id={c} coat={coatOf(c)} size={36} />{CATS[c].name}</button>)}</div>; }

export function Achievements() {
  const p = world.progress, done = ACHIEVEMENTS.filter((a) => p.achievements[a.id]?.done).length;
  return <Sheet wide title={t('Achievements')} note={t('{n} of {all} earned', { n: done, all: ACHIEVEMENTS.length })}><ul className="ach">{ACHIEVEMENTS.map((a) => { const s = p.achievements[a.id], v = Math.min(a.goal, s?.done ? a.goal : a.value(p)), it = ITEM_BY_ID[a.reward]; return <li key={a.id} className={s?.done ? 'done' : ''}><span className="medal"><Icon name={s?.done ? 'trophy' : 'lock'} size={22} /></span><div><b>{t(a.title)}</b><span>{t(a.text)}</span><div className="prog"><Bar v={v} max={a.goal} label={t(a.title)} /><em>{v}/{a.goal}</em></div><small>{t('{n} EXP and {x}', { n: a.exp, x: it.name.toLowerCase() })}</small></div></li>; })}</ul></Sheet>;
}
export function Collection() {
  const p = world.progress, got = new Set(p.sets.collectibles ?? []), toys = new Set(p.sets.toys ?? []), rooms = new Set(p.sets.rooms ?? []), rare = p.sets.rare ?? [], spots = world.spots.filter((s) => s.kind === 'hide'), hid = new Set(p.sets.hideSpots ?? []);
  const grid = (title: string, n: number, of: number, body: React.ReactNode): React.ReactNode => <section><h3>{t(title)} <em>{t('{n} of {all}', { n, all: of })}</em></h3>{body}</section>;
  return <Sheet wide title={t('Cat collection')}>
    {grid('Golden fish biscuits', got.size, COLLECTIBLES.length, <ul className="chips">{COLLECTIBLES.map((c) => <li key={c.id} className={got.has(c.id) ? 'got' : ''}><Icon name="fish" size={16} />{t(got.has(c.id) ? 'Found' : c.hint)}</li>)}</ul>)}
    {grid('Toys', BASE_TOYS.filter((k) => toys.has(k)).length, BASE_TOYS.length, <ul className="chips">{BASE_TOYS.map((k) => <li key={k} className={toys.has(k) ? 'got' : ''}><Icon name="ball" size={16} />{t(toys.has(k) ? PROPS[k].name : 'Undiscovered')}</li>)}</ul>)}
    {grid('Rooms', rooms.size, ROOMS.length, <ul className="chips">{ROOMS.map((r) => <li key={r.id} className={rooms.has(r.id) ? 'got' : ''}><Icon name={rooms.has(r.id) ? 'check' : 'dot'} size={14} />{t(r.name)}</li>)}</ul>)}
    {grid('Hiding places', spots.filter((s) => hid.has(s.id)).length, spots.length, <ul className="places">{ROOMS.map((r) => { const here = spots.filter((s) => s.room === r.id), n = here.filter((s) => hid.has(s.id)).length; return here.length > 0 && <li key={r.id} className={n === here.length ? 'got' : ''}><b>{t(r.name)}</b><span className="dots" role="img" aria-label={t('{n} of {all}', { n, all: here.length })}>{here.map((s) => <i key={s.id} className={hid.has(s.id) ? 'did' : ''} title={hid.has(s.id) ? t(s.label) : undefined} />)}</span><em>{t('{n} of {all}', { n, all: here.length })}</em><small>{here.filter((s) => hid.has(s.id)).map((s) => t(s.label)).join(', ')}</small></li>; })}</ul>)}
    {grid('Family stories', (p.sets.stories ?? []).length, STORIES.length, <ul className="album">{STORIES.map((s) => { const got = (p.sets.stories ?? []).includes(s.id); return <li key={s.id} className={got ? 'got' : ''}><Icon name={got ? 'heart' : 'lock'} size={18} /><div><b>{t(got ? s.title : 'Not yet')}</b><span>{got ? t(memoryOf(s, CATS[p.memories?.[s.id] ?? 'bella'].name)) : t('A story with {x}', { x: storyPerson(s) })}</span></div></li>; })}</ul>)}
    {grid('Photos', (p.sets.photos ?? []).length, SUBJECTS.length, <ul className="chips">{SUBJECTS.map((s) => { const got = (p.sets.photos ?? []).includes(s.id); return <li key={s.id} className={got ? 'got' : ''}><Icon name="camera" size={16} />{t(s.text)}</li>; })}</ul>)}
    {grid('Special skills', (p.sets.skills ?? []).length, ALL_SKILLS.length, <ul className="places">{([['bella', GAPS.map((g) => [g.id, g.name])], ['tom', HEAVY.map((h) => [h.id, PROPS[h.type].name])], ['simba', HIGH.map((h) => [h.id, h.name])]] as [CatId, string[][]][]).map(([c, list]) => { const got = list.filter(([k]) => (p.sets.skills ?? []).includes(k)); return <li key={c} className={got.length === list.length ? 'got' : ''}><b>{CATS[c].name}</b><span className="dots" role="img" aria-label={t('{n} of {all}', { n: got.length, all: list.length })}>{list.map(([k]) => <i key={k} className={got.some((g) => g[0] === k) ? 'did' : ''} />)}</span><em>{t('{n} of {all}', { n: got.length, all: list.length })}</em><small>{t(SKILLS[c].text)}{got.length > 0 && `. ${got.map((g) => t(g[1])).join(', ')}`}</small></li>; })}</ul>)}
    {grid('Rare animations', rare.length, 3, <ul className="chips">{['Belly-up snooze', 'Tail chase', 'Tiny sneeze'].map((r) => <li key={r} className={rare.includes(r) ? 'got' : ''}><Icon name="star" size={16} />{t(rare.includes(r) ? r : 'Keep watching the cats')}</li>)}</ul>)}
  </Sheet>;
}
export function Inventory() {
  const p = world.progress, [id, setId] = useState<CatId>(world.player), eq = p.equipped[id]; const wear = (slot: Slot, item: string): void => { if (eq[slot] === item) delete eq[slot]; else eq[slot] = item; audio.play('ui'); redraw(); void saveNow('auto'); };
  const cell = (it: (typeof ITEMS)[number]): React.ReactNode => { const has = owned(p, it.id), on = it.slot && eq[it.slot] === it.id; return <li key={it.id} className={has ? (on ? 'on' : '') : 'locked'}><button disabled={!has || it.kind !== 'wear'} aria-pressed={!!on} onClick={() => it.slot && wear(it.slot, it.id)}>{it.kind === 'wear' ? <WearIcon id={it.id} locked={!has} /> : <Icon name={has ? (it.kind === 'toy' ? 'ball' : 'sparkle') : 'lock'} size={20} />}<b>{t(it.name)}</b><span>{t(has ? it.note : it.from)}</span>{it.kind === 'wear' && has && <em>{t(on ? 'Wearing' : 'Put on')}</em>}</button></li>; };
  return <Sheet wide title={t('Wardrobe and toys')} note={t('{n} of {all} unlocked', { n: p.unlocked.length, all: ITEMS.length })}><CatTabs id={id} set={setId} /><h3>{t('Things to wear')}</h3><ul className="items">{ITEMS.filter((i) => i.kind === 'wear').map(cell)}</ul><h3>{t('Toys in the house')}</h3><ul className="items">{ITEMS.filter((i) => i.kind === 'toy').map(cell)}</ul><h3>{t('New tricks')}</h3><ul className="items">{ITEMS.filter((i) => i.kind === 'perk').map(cell)}</ul></Sheet>;
}
const STATS: [string, string][] = [['meals', 'Meals eaten'], ['drinks', 'Drinks'], ['naps', 'Naps'], ['grooms', 'Grooming sessions'], ['scratches', 'Things scratched'], ['plays', 'Play sessions'], ['litter', 'Litter box visits'], ['messes', 'Messes made']];
export function Stats() {
  const [id, setId] = useState<CatId>(world.player), c = world.cats[id], traits = CATS[id].traits, p = world.progress;
  return <Sheet wide title={t('Cat stats')} note={t('Household level {n}, {a} of {b} EXP', { n: p.level, a: p.exp, b: expForLevel(p.level) })}><CatTabs id={id} set={setId} /><div className="cols"><section><h3>{t('Needs')}</h3><dl className="meters">{NEED_IDS.map((n) => <div key={n}><dt>{t(NEEDS[n].label)}</dt><dd><Bar v={c.needs[n]} label={t(NEEDS[n].label)} /><small>{t(NEEDS[n].recovery)}</small></dd></div>)}</dl></section><section><h3>{t('Friends')}</h3><dl className="meters">{HUMAN_IDS.map((h) => <div key={h}><dt>{HUMANS[h].name}</dt><dd><Bar v={c.rel[h]} label={HUMANS[h].name} /><small>{t(c.rel[h] > 75 ? 'Best friends' : c.rel[h] > 55 ? 'Close friends' : c.rel[h] > 35 ? 'Getting along' : 'Wary')}</small></dd></div>)}</dl><h3>{t('Personality')}</h3><dl className="meters">{(Object.keys(traits) as (keyof typeof traits)[]).map((k) => <div key={k}><dt>{t(k[0].toUpperCase() + k.slice(1))}</dt><dd><Bar v={traits[k]} max={2} label={t(k)} /></dd></div>)}</dl><p className="fine">{t('Likes: {x}', { x: '' })}{CATS[id].likes.map((l) => t(l)).join(', ')}</p></section><section><h3>{t('So far')}</h3><dl className="nums">{STATS.map(([k, l]) => <div key={k}><dd>{c.stats[k] ?? 0}</dd><dt>{t(l)}</dt></div>)}</dl></section></div></Sheet>;
}
export function Missions() {
  const p = world.progress, [, set] = useState(0); const row = (m: (typeof p.daily)[number]): React.ReactNode => { const d = MISSION_BY_ID[m.id]; return d && <li key={m.id} className={m.done ? 'done' : ''}><Icon name={m.done ? 'check' : 'scroll'} size={20} /><div><b>{t(d.title)}</b><div className="prog"><Bar v={m.done ? d.goal : m.progress} max={d.goal} label={t(d.title)} /><em>{m.done ? t('Done') : `${m.progress}/${d.goal}`}</em></div></div><span className="pay">{d.exp} EXP</span>{!m.done && <button onClick={() => { swapMission(p, m.id); set((n) => n + 1); audio.play('ui'); }}>{t('Swap')}</button>}</li>; };
  return <Sheet title={t('Mission board')} note={t('All optional. New ones arrive each in-game day and week, and there is no streak to keep.')}><h3>{t('Today')}</h3><ul className="board">{p.daily.map(row)}</ul><h3>{t('This week')}</h3><ul className="board">{p.weekly.map(row)}</ul></Sheet>;
}
export function Characters() {
  const started = useGame((s) => s.started), back = useGame((s) => s.back), go = useGame((s) => s.go), [tab, setTab] = useState<'cats' | 'people'>('cats'), [id, setId] = useState<CatId>(world.player), p = world.progress; useGame((s) => s.version);
  const choose = (c: CatId): void => { setId(c); if (started) changeCat(c); else { world.player = c; audio.meow(c); } };
  const people = (h: HumanId): LookId => p.looks[h] ?? HUMANS[h].look;
  return <section className="picker side" aria-label={t('Characters')}><h2>{t('Characters')}</h2><div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'cats'} onClick={() => setTab('cats')}>{t('Cats')}</button><button role="tab" aria-selected={tab === 'people'} onClick={() => setTab('people')}>{t('People')}</button></div>
    {tab === 'cats' ? <><div className="who">{CAT_IDS.map((c) => <button key={c} aria-pressed={c === id} onClick={() => choose(c)}><b>{CATS[c].name}</b><span>{t(CATS[c].tagline)}</span><em>{t(SKILLS[c].text)}</em></button>)}</div><h3>{t('{x}’s coat', { x: CATS[id].name })}</h3><div className="coats">{(Object.keys(COATS) as CoatId[]).map((k) => <button key={k} aria-pressed={coatOf(id) === k} title={t(COATS[k].name)} aria-label={t(COATS[k].name)} onClick={() => { p.coats[id] = k; audio.play('ui'); redraw(); }}><Portrait id={id} coat={k} size={46} /></button>)}</div></>
      : <><p className="fine">{t('Give each person the outfit that suits them.')}</p>{HUMAN_IDS.map((h) => <div key={h} className="person"><div><b>{HUMANS[h].name}</b><span>{t(HUMANS[h].tagline)}</span></div><select aria-label={t('{x}’s outfit', { x: HUMANS[h].name })} value={people(h)} onChange={(e) => { p.looks[h] = e.target.value as LookId; redraw(); }}>{(Object.keys(LOOKS) as LookId[]).map((l) => <option key={l} value={l}>{t(LOOKS[l].name)}</option>)}</select></div>)}<button onClick={() => { const a = people('fahim'); p.looks.fahim = people('juwan'); p.looks.juwan = a; audio.play('ui'); redraw(); }}>{t('Swap Fahim’s and Juwan’s outfits')}</button></>}
    <div className="row"><button className="primary" onClick={() => go(back, 'playing')}>{t('Done')}</button></div></section>;
}
