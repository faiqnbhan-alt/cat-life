import { memo } from 'react';
import { CATS, COATS, type CoatId } from '../config/cats';
import type { CatId } from '../game/types';
/** A drawn face that matches the cat's current coat. */
export const Portrait = memo(function Portrait({ id, coat, size = 72, sleepy = false }: { id: CatId; coat: CoatId; size?: number; sleepy?: boolean }) {
  const c = COATS[coat], full = c.pattern === 'tabby', face = full ? c.dark : c.light;
  return (
    <svg className="portrait" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} viewBox="0 0 100 100" role="img" aria-label={`${CATS[id].name}, ${c.name}`}>
      <path d="M18 14l24 18H18zM82 14L58 32h24z" fill={c.pattern === 'calico' ? c.accent : c.dark} stroke={c.dark} strokeWidth="6" strokeLinejoin="round" /><path d="M23 21l12 11H24zM77 21L65 32h11z" fill={c.skin} />
      <ellipse cx="50" cy="55" rx="38" ry="33" fill={face} />
      {c.pattern === 'mask' && <path d="M12 58C10 36 26 22 50 22s40 14 38 36c-7 4-20 3-28-3-5-6-7-14-10-22-3 8-5 16-10 22-8 6-21 7-28 3z" fill={c.dark} />}
      {c.pattern === 'bicolour' && <path d="M13 56C12 36 27 22 50 22s38 14 37 34c-7 3-19 2-27-4-5-5-8-10-10-16-2 6-5 11-10 16-8 6-20 7-27 4zM50 22l-4 11h8z" fill={c.dark} />}
      {c.pattern === 'patches' && <><path d="M12 54C12 36 24 24 40 23c-1 10 1 18-5 26-6 6-16 8-23 5z" fill={c.dark} /><path d="M88 58C89 38 78 25 61 23c1 11-2 20 4 28 6 8 16 10 23 7z" fill={c.dark} /></>}
      {c.pattern === 'calico' && <><path d="M12 54C12 36 24 24 44 23c-1 12-1 20-8 26-7 6-17 8-24 5z" fill={c.accent} /><path d="M88 54C88 36 76 24 56 23c1 12 1 20 8 26 7 6 17 8 24 5z" fill={c.dark} /></>}
      {c.pattern === 'points' && <ellipse cx="50" cy="60" rx="23" ry="21" fill={c.dark} opacity=".75" />}
      {(full || c.pattern === 'bicolour') && <path d="M42 24v9M50 23v11M58 24v9M15 52l9 2M85 52l-9 2" stroke={c.accent} strokeWidth="3.600" strokeLinecap="round" />}
      <ellipse cx="41" cy="67" rx="11" ry="9" fill={c.light} /><ellipse cx="59" cy="67" rx="11" ry="9" fill={c.light} />
      {sleepy ? <path d="M25 52c4 5 11 5 15 0M60 52c4 5 11 5 15 0" stroke="#17171b" strokeWidth="3.200" fill="none" strokeLinecap="round" /> : [33, 67].map((x) => <g key={x}><circle cx={x} cy="51" r="9.400" fill="#0c0c0e" /><circle cx={x} cy="51" r="8" fill={c.eyes} /><ellipse cx={x} cy="51" rx="3" ry="6.600" fill="#0c0c0e" /><circle cx={x + 3} cy="47.500" r="1.900" fill="#fff" /></g>)}
      <path d="M45.500 60.500h9l-4.500 5z" fill={c.skin} stroke={c.skin} strokeWidth="2" strokeLinejoin="round" /><path d="M50 66v3M50 69c-3 4-8 3-9 0M50 69c3 4 8 3 9 0" stroke="#5b4445" strokeWidth="1.800" fill="none" strokeLinecap="round" />
      <path d="M30 66L8 62M30 69L9 72M70 66l22-4M70 69l21 3" stroke="#fff" strokeWidth="1.300" opacity=".9" />
    </svg>
  );
});
