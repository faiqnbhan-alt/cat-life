import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/lexend';
import './ui/styles.css';
import { App } from './App';
import { useGame, world } from './game/store';
import * as sim from './game/sim';
import * as cats from './interactions/catActions';
import { fireEvent } from './game/randomEvents';
import { startHideSeek } from './ai/hideSeek';
import { audio } from './audio/audio';
import { cam } from './game/input';
import { makeActivity } from './ai/humanBrain';
import { assign } from './ai/humanRunner';

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error): { error: Error } { return { error }; }
  componentDidCatch(e: Error, i: ErrorInfo): void { console.error('The game stopped', e, i.componentStack); }
  render(): ReactNode { return this.state.error ? <div className="crash"><h1>The game stopped</h1><p>{/webgl/i.test(this.state.error.message) ? 'This browser could not start 3D graphics. Turn on hardware acceleration in its settings, then reload.' : 'Your last autosave is safe. Reload to carry on from it.'}</p><button onClick={() => location.reload()}>Reload</button></div> : this.props.children; }
}
createRoot(document.getElementById('root') as HTMLElement).render(<Guard><App /></Guard>);

/** Test hook. Only present in development, or with ?debug in the address. */
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) (window as unknown as Record<string, unknown>).__cat = { world, useGame, sim, cats, fireEvent, startHideSeek, audio, cam, makeActivity, assign };
