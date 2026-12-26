import { FINISHED, STEPS } from '../game/tutorial';
import { isTouch } from '../game/input';
import { useGame, world } from '../game/store';
import { t } from '../i18n';
import { Icon } from './Icon';
import { Key } from './Key';

const ACT: Partial<Record<string, string>> = { look: 'look', walk: 'move', jump: 'jump', hello: 'interact', knock: 'interact', eat: 'interact', hide: 'hide' };
/** One instruction at a time, with the key to press drawn beside it. */
export function TutorialCard() {
  useGame((s) => s.tick); const device = useGame((s) => s.device), tut = world.tutorial; if (!tut) return null;
  const s = STEPS[tut.step], touch = isTouch(), pad = device !== 'keys', all = STEPS.length - 1;
  if (s.id === 'done') return <div className="tut end" role="status"><Icon name="paw" size={30} /><div><b>{t(s.title)}</b><span>{t('Keep the bars up, make friends and cause a little trouble. The rest is up to you.')}</span></div></div>;
  return (
    <div className="tut" role="status" key={s.id}>
      <div className="tut-do">{pad ? ACT[s.id] && <span className="tut-keys"><Key id={ACT[s.id] as string} /></span> : touch ? s.touch && <em>{t(s.touch)}</em> : s.keys.length > 0 && <span className="tut-keys">{s.keys.map((k) => <kbd key={k}>{t(k)}</kbd>)}</span>}<b>{t(s.title)}</b></div>
      {tut.t > 6 && s.help && <span className="tut-help">{t(s.help)}</span>}
      <div className="tut-foot"><span className="tut-dots" aria-label={t('Step {n} of {all}', { n: tut.step + 1, all })}>{STEPS.slice(0, -1).map((q, i) => <i key={q.id} className={i < tut.step ? 'did' : i === tut.step ? 'now' : ''} />)}</span><button onClick={() => tut.skip()}>{t('Skip')}{!pad && <Key id="skip" />}</button></div>
    </div>
  );
}
/** Which parts of the screen the player has met so far. The rest waits its turn. */
export const met = (part: 'prompts' | 'needs' | 'chaos' | 'goals'): boolean => { const n = world.tutorial ? world.tutorial.step : FINISHED, id = (x: string): number => STEPS.findIndex((s) => s.id === x); return part === 'prompts' ? n >= id('hello') : part === 'chaos' ? n >= id('knock') : part === 'needs' ? n >= id('eat') : n >= STEPS.length - 1; };
