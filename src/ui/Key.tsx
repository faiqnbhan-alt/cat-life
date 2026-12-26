import { KEYS } from '../config/keys';
import { padName } from '../game/gamepad';
import { isTouch } from '../game/input';
import { useGame } from '../game/store';
import { t } from '../i18n';

const BY_ID = Object.fromEntries(KEYS.map((k) => [k.id, k.key]));
/** The key or controller button for an action. Nothing on a touch screen. */
export function Key({ id }: { id: string }) {
  const d = useGame((s) => s.device); if (d !== 'keys') { const n = padName(id, d); return n ? <kbd className="pad-key">{t(n)}</kbd> : null; }
  return isTouch() ? null : <kbd>{t(BY_ID[id])}</kbd>;
}
