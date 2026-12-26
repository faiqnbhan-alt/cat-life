import { loadLang, t } from './i18n';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { opened } from './ui/boot';
import { useGame, world } from './game/store';
import * as sim from './game/sim';
import * as cats from './interactions/catActions';
import { fireEvent } from './game/randomEvents';
import { startHideSeek } from './ai/hideSeek';
import { audio } from './audio/audio';
import { cam } from './game/input';
import { QUALITY } from './config/quality';
import { makeActivity } from './ai/humanBrain';
import { assign } from './ai/humanRunner';

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error): { error: Error } { return { error }; }
  componentDidCatch(e: Error, i: ErrorInfo): void { opened(); console.error('The game stopped', e, i.componentStack); }
  render(): ReactNode { return this.state.error ? <div className="crash"><h1>{t('The game stopped')}</h1><p>{t(/webgl/i.test(this.state.error.message) ? 'This browser could not start 3D graphics. Turn on hardware acceleration in its settings, then reload.' : 'Your last autosave is safe. Reload to carry on from it.')}</p><button onClick={() => location.reload()}>{t('Reload')}</button></div> : this.props.children; }
}
export async function start(): Promise<void> { await loadLang(useGame.getState().settings.lang).catch(() => undefined); createRoot(document.getElementById('root') as HTMLElement).render(<Guard><App /></Guard>); }

/** Test hook. Only present in development, or with ?debug in the address. */
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as unknown as Record<string, unknown>).__cat = { world, useGame, sim, cats, fireEvent, startHideSeek, audio, cam, makeActivity, assign, QUALITY };
