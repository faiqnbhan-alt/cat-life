import { t } from '../i18n';
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { actions, isTouch, lookBy, stick } from '../game/input';
import { useGame, world } from '../game/store';
import { audio } from '../audio/audio';
import { Icon } from './Icon';

/** Defined outside the component so a tap is never lost to a re-render. */
function B({ n, icon, label, act, on, cls = '' }: { n: string; icon: string; label: string; act: () => void; on?: boolean; cls?: string }) {
  return <button className={`tb b-${n} ${cls} ${on ? 'on' : ''}`} aria-label={label} onPointerDown={(e) => { e.preventDefault(); audio.start(); act(); }}><Icon name={icon} size={24} /><span>{label}</span></button>;
}
/** On-screen joystick, camera drag area and action buttons. */
export function Touch() {
  useGame((s) => s.settings.touch); const has = useGame((s) => s.prompts.length > 0), knob = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null), id = useRef(-1), look = useRef<{ id: number; x: number; y: number } | null>(null), [run, setRun] = useState(false), [more, setMore] = useState(false);
  useEffect(() => () => { stick.x = stick.y = 0; stick.run = false; }, []);
  if (!isTouch()) return null;
  const move = (e: PE): void => { if (e.pointerId !== id.current || !base.current) return; const r = base.current.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.75), y = (e.clientY - r.top - R) / (R * 0.75); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; if (knob.current) knob.current.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`; };
  const end = (e: PE): void => { if (e.pointerId !== id.current) return; id.current = -1; stick.x = stick.y = 0; if (knob.current) knob.current.style.transform = ''; };
  return (
    <div className="touch">
      <div className="look" onPointerDown={(e) => { audio.start(); if (!look.current) { look.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } } }} onPointerMove={(e) => { const l = look.current; if (!l || l.id !== e.pointerId) return; lookBy(e.clientX - l.x, e.clientY - l.y, 1.9); l.x = e.clientX; l.y = e.clientY; }} onPointerUp={() => { look.current = null; }} onPointerCancel={() => { look.current = null; }} />
      <div className="stick" ref={base} onPointerDown={(e) => { audio.start(); id.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } move(e); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><div className="knob" ref={knob} /></div>
      <div className="pad"><B n="jump" icon="jump" label={t('Jump')} act={actions.jump} /><B n="act" icon="paw" label={t('Interact')} act={actions.interact} cls={has ? 'hot' : ''} /><B n="run" icon="run" label={t('Run')} on={run} act={() => { stick.run = !stick.run; setRun(stick.run); }} /><B n="meow" icon="meow" label={t('Meow')} act={actions.meow} /><B n="hide" icon="box" label={t('Hide')} on={world.input.crouch} act={actions.hide} /></div>
      <div className="top-pad"><B n="more" icon="sparkle" label={t('More')} on={more} act={() => setMore(!more)} /><B n="centre" icon="eye" label={t('Centre')} act={actions.centre} /><B n="swap" icon="swap" label={t('Switch')} act={actions.switchCat} /><B n="pause" icon="pause" label={t('Pause')} act={actions.pause} />{more && <div className="more-row"><B n="need" icon="paw" label={t('Needs')} act={actions.need} /><B n="nap" icon="zzz" label={t('Nap')} act={actions.nap} /><B n="groom" icon="comb" label={t('Groom')} act={actions.groom} /><B n="poo" icon="litter" label={t('Go here')} act={actions.naughty} /><B n="seek" icon="eye" label={t('Seek')} act={actions.seek} /><B n="photo" icon="camera" label={t('Photo')} act={actions.photo} /><B n="laser" icon="dot" label={t('Laser')} act={actions.laser} /></div>}</div>
    </div>
  );
}
