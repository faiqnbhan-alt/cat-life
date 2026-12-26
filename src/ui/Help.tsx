import { useGame, world } from '../game/store';
import { lockPointer } from '../game/input';
import { Tutorial } from '../game/tutorial';
import { t } from '../i18n';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { NEED_ICON } from './Hud';
import { NEEDS } from '../config/balance';
import { NEED_IDS } from '../game/types';

export const KEYS: [string, string][] = [['W A S D', 'Move'], ['Mouse', 'Look around'], ['Space', 'Jump'], ['Shift', 'Run'], ['E', 'Interact'], ['Q', 'Next choice'], ['C', 'Hide or crouch'], ['R', 'Camera behind the cat'], ['F', 'Meow'], ['V', 'Show the way'], ['M', 'Show all missions'], ['Tab', 'Switch cats'], ['Z', 'Nap right here'], ['G', 'Groom'], ['T', 'Go right here'], ['H', 'Hide and seek'], ['L', 'Laser dot'], ['Wheel', 'Zoom'], ['Esc', 'Pause']];
export const KeyList = () => <dl className="keys">{KEYS.map(([k, v]) => <div key={k}><dt><kbd>{t(k)}</kbd></dt><dd>{t(v)}</dd></div>)}</dl>;

const TIPS: [string, string, string][] = [
  ['heart', 'Look after your cat', 'Seven bars show how your cat feels. Eat, drink, nap, groom, play and use the litter box to keep them up.'],
  ['claw', 'Cause a little trouble', 'Knock things over and scratch the sofa for points. Chaos rises, and Juwan comes to clean.'],
  ['eye', 'Hide', 'Boxes, beds and curtains all work. In hide and seek, hold your breath when somebody looks your way, or throw a bell to distract them.'],
  ['paw', 'Use each cat’s trick', 'Bella slips through gaps in the walls, Tom topples heavy things and Simba jumps onto high shelves.'],
  ['smile', 'Be part of the family', 'Fahim, Dhilah and Juwan have little stories for you. The card on the right says what to do next.'],
  ['trophy', 'Grow', 'Missions, achievements and hidden golden biscuits unlock hats, toys and new tricks.'],
];
export function Help() {
  const started = useGame((s) => s.started), go = useGame((s) => s.go);
  const again = (): void => { if (!started) { go('newgame', 'menu'); return; } world.tutorial?.skip(); world.tutorial = new Tutorial(world); go('playing'); lockPointer(); };
  return <Sheet title={t('How to play')}><ul className="tips">{TIPS.map(([i, a, b]) => <li key={a}><Icon name={i} size={30} /><div><b>{t(a)}</b><p>{t(b)}</p></div></li>)}</ul><button className="primary" onClick={again}>{t(started ? 'Play the tutorial again' : 'Start a new game with the tutorial')}</button><h3>{t('What your cat needs')}</h3><ul className="legend">{NEED_IDS.map((n) => <li key={n}><Icon name={NEED_ICON[n]} size={22} /><div><b>{t(NEEDS[n].label)}</b><span>{t(NEEDS[n].recovery)}</span></div></li>)}</ul><h3>{t('Keys')}</h3><KeyList /></Sheet>;
}
