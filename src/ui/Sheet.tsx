import type { ReactNode } from 'react';
import { useGame } from '../game/store';
import { t } from '../i18n';

export function Sheet({ title, children, wide, note }: { title: string; children: ReactNode; wide?: boolean; note?: ReactNode }) {
  const back = useGame((s) => s.back), go = useGame((s) => s.go);
  return <section className={`sheet ${wide ? 'wide' : ''}`} aria-label={title}><div className="sheet-head"><h2>{title}</h2>{note && <p>{note}</p>}<button className="close" onClick={() => go(back, back === 'paused' ? 'playing' : 'menu')}>{t('Back')}</button></div><div className="sheet-body">{children}</div></section>;
}
