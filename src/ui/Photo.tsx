import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { actions, cam, isTouch, lookBy } from '../game/input';
import { FILMS, SUBJECTS, caption, fileName, takePhoto } from '../game/photo';
import { world } from '../game/store';
import { audio } from '../audio/audio';
import { t } from '../i18n';
import { Icon } from './Icon';
import { develop, grab, keep } from './capture';

/** The house holds still while you walk round the cat with a camera. */
export function Photo() {
  const [film, setFilm] = useState(0), [frame, setFrame] = useState(true), [eyes, setEyes] = useState(cam.eyes), [shot, setShot] = useState<{ url: string; note: string; fresh: string[] } | null>(null), [busy, setBusy] = useState(false), touch = isTouch(), fingers = useRef(new Map<number, { x: number; y: number }>()), F = FILMS[film];
  useEffect(() => { const el = document.querySelector<HTMLElement>('.stage canvas'); if (el) el.style.filter = film ? 'url(#film)' : ''; return () => { if (el) el.style.filter = ''; }; }, [film]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const snap = async (): Promise<void> => {
    if (busy) return; setBusy(true); setShot(null); audio.play('shutter'); const c = await grab(); if (!c || !cam.lens) { setBusy(false); return; }
    const fresh = takePhoto(world, cam.lens).map((s) => SUBJECTS.find((q) => q.id === s)?.text ?? ''); develop(c, F.matrix, frame, caption(world)); const small = document.createElement('canvas'), k = 260 / Math.max(c.width, c.height); small.width = c.width * k; small.height = c.height * k; small.getContext('2d')?.drawImage(c, 0, 0, small.width, small.height);
    const r = await keep(c, fileName(world), touch), url = await new Promise<string>((ok) => { small.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/jpeg', 0.9); });
    setShot({ url, fresh, note: t(r === 'saved' ? 'Saved to your downloads' : r === 'shared' ? 'Shared' : r === 'cancelled' ? 'Not saved' : 'The picture could not be saved') }); setBusy(false);
  };
  const go = useRef(snap); go.current = snap; // Space is always the shutter, whatever was clicked last. Enter still presses the button in focus.
  useEffect(() => { const f = (e: KeyboardEvent): void => { if (e.code !== 'Space') return; e.preventDefault(); if (e.type === 'keydown' && !e.repeat) void go.current(); }; addEventListener('keydown', f, true); addEventListener('keyup', f, true); return () => { removeEventListener('keydown', f, true); removeEventListener('keyup', f, true); }; }, []);
  // One finger or the mouse goes round the cat. Two fingers zoom.
  const move = (e: PE): void => { const m = fingers.current, was = m.get(e.pointerId); if (!was) return; const others = [...m].filter(([id]) => id !== e.pointerId); if (others.length) { const o = others[0][1], a = Math.hypot(was.x - o.x, was.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 5) cam.dist = Math.max(0.45, Math.min(3.6, cam.dist * (a / b))); } else lookBy(e.clientX - was.x, e.clientY - was.y, touch ? 1.9 : 1.2); m.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const lift = (e: PE): void => { fingers.current.delete(e.pointerId); };
  return (
    <section className={`photo ${busy ? 'flash' : ''}`} aria-label={t('Photo mode')}>
      <svg width="0" height="0" aria-hidden="true"><filter id="film" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={F.matrix.join(' ')} /></filter></svg>
      <div className="photo-drag" onPointerDown={(e) => { fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } }} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onWheel={(e) => { cam.dist = Math.max(0.45, Math.min(3.6, cam.dist + Math.sign(e.deltaY) * 0.15)); }} />
      {frame ? <div className="photo-frame" aria-hidden="true"><span>{caption(world)}</span><b>Cat Life</b></div> : <div className="photo-marks" aria-hidden="true"><i /><i /><i /><i /></div>}
      <div className="photo-bar">
        <div className="films" role="radiogroup" aria-label={t('Film')}>{FILMS.map((f, i) => <button key={f.id} role="radio" aria-checked={i === film} onClick={() => setFilm(i)}>{t(f.name)}</button>)}</div>
        <div className="photo-opts"><button aria-pressed={frame} onClick={() => setFrame(!frame)}>{t('Frame')}</button><button aria-pressed={eyes} onClick={() => { cam.eyes = !eyes; setEyes(!eyes); if (eyes) world.cat.look = null; }}>{t('Look at me')}</button></div>
        <button className="shutter" onClick={() => void snap()} aria-label={t('Take the picture')} autoFocus><Icon name="camera" size={30} /></button>
        <div className="photo-opts"><button onClick={actions.endPhoto}>{t('Close')}</button></div>
        <p>{t(touch ? 'Drag to go round, pinch to zoom' : 'Drag to go round, scroll to zoom, W A S D to shift')}</p>
      </div>
      {shot && <figure className="print" role="status"><img src={shot.url} alt={t('The picture you took')} /><figcaption>{shot.note}{shot.fresh.map((f) => <b key={f}><Icon name="check" size={13} />{t(f)}</b>)}</figcaption></figure>}
    </section>
  );
}
