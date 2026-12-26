import { useEffect, useRef, useState } from 'react';
import { GameCanvas } from './game/GameCanvas';
import { useGame, type Toast } from './game/store';
import { CAT_IDS, HUMAN_IDS } from './game/types';
import { bubbleEls } from './ui/bubbles';
import { Hud } from './ui/Hud';
import { Icon } from './ui/Icon';
import { Help } from './ui/Help';
import { Touch } from './ui/Touch';
import { Credits, HideSeekResult, MainMenu, NewGame, PauseMenu, Saves, SettingsScreen } from './ui/Menus';
import { Achievements, Characters, Collection, Inventory, Missions, Stats } from './ui/Panels';

function CatBubble({ id }: { id: string }) { const [icon, set] = useState('heart'), ref = useRef<HTMLDivElement>(null); useEffect(() => { const el = ref.current; bubbleEls[id] = el; const f = (e: Event): void => set((e as CustomEvent<string>).detail); el?.addEventListener('bubble', f); return () => { el?.removeEventListener('bubble', f); bubbleEls[id] = null; }; }, [id]); return <div ref={ref} className="emote"><Icon name={icon} size={20} /></div>; }
const Bubbles = () => <div className="bubbles" aria-hidden="true">{HUMAN_IDS.map((h) => <div key={h} className="say" ref={(e) => { bubbleEls[h] = e; }} />)}{CAT_IDS.map((c) => <CatBubble key={c} id={c} />)}</div>;
const Toasts = ({ list }: { list: Toast[] }) => <div className="toasts" role="status" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast ${t.kind}`}><Icon name={t.icon ?? 'paw'} size={22} /><div><b>{t.title}</b>{t.text && <span>{t.text}</span>}</div></div>)}</div>;
const Loading = () => <div className="loading" role="status"><div className="walker" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} style={{ animationDelay: `${i * 0.22}s` }}><Icon name="paw" size={30} /></span>)}</div><h1 className="logo">Cat Life</h1><p>Waking the cats and hiding the good vases</p></div>;

export function App() {
  const screen = useGame((s) => s.screen), started = useGame((s) => s.started), toasts = useGame((s) => s.toasts), k = useGame((s) => s.settings.textScale), calm = useGame((s) => s.settings.reducedMotion);
  useEffect(() => { document.documentElement.style.setProperty('--k', String(k)); }, [k]);
  // Keep the keyboard on the game, not the browser's focus ring.
  useEffect(() => { if (screen === 'playing') (document.activeElement as HTMLElement | null)?.blur(); }, [screen]);
  const panel = { menu: <MainMenu />, newgame: <NewGame />, help: <Help />, paused: <PauseMenu />, saves: <Saves />, settings: <SettingsScreen />, credits: <Credits />, achievements: <Achievements />, collection: <Collection />, inventory: <Inventory />, stats: <Stats />, missions: <Missions />, characters: <Characters /> } as Record<string, React.ReactNode>;
  return <div className={`app ${calm ? 'calm' : ''} on-${screen}`}><GameCanvas /><Bubbles />{started && screen === 'playing' && <><Hud /><Touch /><HideSeekResult /></>}{screen === 'loading' ? <Loading /> : panel[screen]}<Toasts list={toasts} /></div>;
}
