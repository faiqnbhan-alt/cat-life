import type { ReactNode } from 'react';
/** A small drawing of each thing to wear: in colour once it is yours, an outline before. */
const band = (c: string, extra: ReactNode = null): ReactNode => <><path d="M4 14c4 6.500 20 6.500 24 0l1 3.600c-4.600 7-21.400 7-26 0z" fill={c} />{extra}</>;
const bell = <circle cx="16" cy="23.500" r="3.200" fill="#ffc83d" />;
const D: Record<string, ReactNode> = {
  collarRed: band('#d8364a', bell), collarTeal: band('#2fa58b', bell), collarPink: band('#ef7fa3', <path d="M16 27c-3.600-2.500-4.600-4-4.600-5.600a2.400 2.400 0 0 1 4.600-1 2.400 2.400 0 0 1 4.600 1c0 1.600-1 3.100-4.600 5.600z" fill="#ef4d6e" />),
  collarGold: band('#e2a51e', <path d="M11 23c1.600-2.600 5-3 7.400-.600L21 20v6l-2.600-2.200C16 26 12.600 25.600 11 23z" fill="#fff0b3" />), collarStar: band('#31408e', <path d="M16 19.500l1.300 2.800 3 .400-2.200 2.100.600 3L16 26.300l-2.700 1.500.600-3-2.200-2.100 3-.400z" fill="#ffe27a" />),
  bandana: <><path d="M4 9c7 3.600 17 3.600 24 0l-1.400 4.400L16 28 5.400 13.400z" fill="#c43d5a" /><path d="M12 15l4 3 4-3-4 7z" fill="#ffd489" /></>,
  locket: band('#c65b7c', <><path d="M16 30c-5-3.600-6.600-5.600-6.600-8a3.400 3.400 0 0 1 6.600-1.300 3.400 3.400 0 0 1 6.600 1.300c0 2.400-1.600 4.400-6.600 8z" fill="#ffc83d" /><circle cx="14" cy="22.500" r="1.200" fill="#fff3c9" /></>),
  beret: <><path d="M5 20c0-6 7-10 13-9 6 .8 9.500 4.200 9 7.600-.4 2.600-5 4.400-11 4.400S5 22.500 5 20z" fill="#b8324a" /><path d="M8.500 21.500c4 2 11 2 15 .2v2.600c-4 1.600-11 1.600-15-.2z" fill="#7c1f33" /><path d="M17.500 11.200l1-3.400" stroke="#7c1f33" strokeWidth="1.800" strokeLinecap="round" /></>,
  teamScarf: <><path d="M4 9c7 4 17 4 24 0v3c-7 4-17 4-24 0z" fill="#ef4d6e" /><path d="M4 12c7 4 17 4 24 0v3c-7 4-17 4-24 0z" fill="#ffb930" /><path d="M4 15c7 4 17 4 24 0v3c-7 4-17 4-24 0z" fill="#2fa58b" /><path d="M19 18h6v4h-6z" fill="#ef4d6e" /><path d="M19.500 22h6v4h-6z" fill="#ffb930" /><path d="M20 26h6v4h-6z" fill="#2fa58b" /></>,
  ninja: <><path d="M4 11c7 4 17 4 24 0v5c-7 4-17 4-24 0z" fill="#2c3140" /><path d="M23 16l6 9-4.600-1L21 28l-1.400-11z" fill="#434a60" /></>,
  bow: <><path d="M16 16L4 9v14zM16 16l12-7v14z" fill="#c22f4b" /><circle cx="16" cy="16" r="3" fill="#8f1b36" /></>,
  friendBow: <><path d="M16 15L4 8v14zM16 15l12-7v14z" fill="#7c5bd0" /><path d="M14.500 17L10 28l4-1.600L16 29l2-2.600L22 28l-4.500-11z" fill="#5d3fb2" /><circle cx="16" cy="15" r="3" fill="#ffb930" /></>,
  medal: <><path d="M9 3h5l2 6 2-6h5l-4.600 12h-4.800z" fill="#3b71c9" /><circle cx="16" cy="21" r="7.500" fill="#ffc83d" /><path d="M16 17l1.200 2.600 2.800.300-2.100 1.900.600 2.800-2.500-1.400-2.500 1.400.6-2.800-2.100-1.900 2.800-.300z" fill="#fff3c9" /></>,
  flower: <><g fill="#ef4d6e">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="16" cy="8.600" rx="5" ry="6.400" transform={`rotate(${a} 16 16)`} />)}</g><circle cx="16" cy="16" r="3.600" fill="#ffd34f" /></>,
  sprout: <><path d="M15 30V15h2v15z" fill="#5a8f35" /><path d="M16 16C8 16 5 11 5 5c7 0 11 4 11 11zM16 13c0-5 4-9 11-9 0 6-4 10-11 9z" fill="#77b84a" /></>,
  crown: <><path d="M4 9l6 6 6-10 6 10 6-6-2.500 16h-19z" fill="#ffc83d" /><circle cx="16" cy="19.500" r="2.200" fill="#ef4d6e" /></>,
  partyHat: <><path d="M16 5l9 23H7z" fill="#39a8d8" /><path d="M12.500 14l8 3 1.400 3.400-11-3.600zM9.600 21.400l13.800 3.600.6 2.400L8.600 24z" fill="#ffd34f" /><circle cx="16" cy="5" r="3" fill="#ef4d6e" /></>,
  chefHat: <><path d="M9 18C3 17 4 8 11 9c1-6 9-6 10 0 7-1 8 8 2 9v8H9z" fill="#fff" /><path d="M9 24h14v4H9z" fill="#dfe6ea" /></>,
  nightcap: <><path d="M5 22c0-11 9-17 17-14 4 1.600 5 6 5 10-3-3-5-4-8-4 4 2 6 5 6 8z" fill="#6f86d6" /><path d="M4 21h22v5H4z" fill="#eef1fb" /><circle cx="27" cy="19" r="3" fill="#fff" /></>,
  mopHat: <><path d="M6 14c0-12 20-12 20 0z" fill="#e8dcc2" /><path d="M5 13h3v13H5zM9.500 13h3v15h-3zM14.500 13h3v13h-3zM19.500 13h3v15h-3zM24 13h3v12h-3z" fill="#cbb994" /></>,
  boxHat: <><path d="M5 13h22v14H5z" fill="#c9985f" /><path d="M5 13l4-7h14l4 7z" fill="#a87a45" /><path d="M14 13h4v7h-4z" fill="#ecd3a4" /></>,
  cone: <><path d="M14 4h4l6 20H8z" fill="#f0772b" /><path d="M11.800 12h8.400l1.400 4.600H10.400z" fill="#fff" /><path d="M4 24h24v4H4z" fill="#d45f18" /></>,
  glassesRound: <g fill="none" stroke="#7a4a22" strokeWidth="2.400"><circle cx="9.500" cy="17" r="5.600" /><circle cx="22.500" cy="17" r="5.600" /><path d="M15 16c.600-1 1.400-1 2 0" /></g>,
  sunglasses: <path d="M3 11h26v3c0 6-9 8-11.400 1h-3.200C12 22 3 20 3 14z" fill="#23252c" />,
  starShades: <><path d="M9 9l2 4.200 4.600.600-3.400 3.200.900 4.600L9 19.300l-4.100 2.300.900-4.600-3.400-3.200 4.600-.600zM23 9l2 4.200 4.600.600-3.400 3.200.900 4.600-4.100-2.300-4.100 2.300.900-4.600-3.400-3.200 4.600-.600z" fill="#ef4d6e" /><path d="M14 14h4v2h-4z" fill="#a92a49" /></>,
  monocle: <><circle cx="14" cy="14" r="7.500" fill="#dff0f5" stroke="#c99a2a" strokeWidth="2.600" /><path d="M20 19c3 3 4 6 3 10" fill="none" stroke="#c99a2a" strokeWidth="2" /></>,
  cape: <><path d="M10 5h12l5 23c-7-3-15-3-22 0z" fill="#d8364a" /><path d="M10 5h12v4H10z" fill="#ffc83d" /></>,
  patchCape: <><path d="M10 5h12l5 23c-7-3-15-3-22 0z" fill="#5f9a8b" /><path d="M10 13h6v6h-6z" fill="#d9a25f" /><path d="M18 17h6v6h-6z" fill="#b9566b" /></>,
  wings: <><path d="M15 16C11 4 3 4 3 11s6 8 12 5zM17 16c4-12 12-12 12-5s-6 8-12 5z" fill="#f29a3e" /><path d="M15 17c-6 0-10 3-8 7s7 2 8-7zM17 17c6 0 10 3 8 7s-7 2-8-7z" fill="#d96b28" /></>,
};
export const WEAR_ICONS = Object.keys(D);
export const WearIcon = ({ id, locked, size = 44 }: { id: string; locked?: boolean; size?: number }) => <svg className={`wear ${locked ? 'locked' : ''}`} style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} viewBox="0 0 32 32" aria-hidden="true">{D[id]}</svg>;
