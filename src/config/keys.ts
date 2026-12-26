/** Every key in one place: the help screen, the prompts and the controller all read this. */
export interface KeyInfo { id: string; key: string; text: string; /** Not worth a controller button: it is in the menus. */ keysOnly?: boolean }
export const KEYS: KeyInfo[] = [
  { id: 'move', key: 'W A S D', text: 'Move' }, { id: 'look', key: 'Mouse', text: 'Look around' }, { id: 'jump', key: 'Space', text: 'Jump' }, { id: 'run', key: 'Shift', text: 'Run' },
  { id: 'interact', key: 'E', text: 'Interact' }, { id: 'cycle', key: 'Q', text: 'Next choice' }, { id: 'hide', key: 'C', text: 'Hide or crouch' }, { id: 'centre', key: 'R', text: 'Camera behind the cat' },
  { id: 'meow', key: 'F', text: 'Meow' }, { id: 'need', key: 'V', text: 'Show the way' }, { id: 'goals', key: 'M', text: 'Show all missions' }, { id: 'photo', key: 'O', text: 'Take a photo' }, { id: 'switchCat', key: 'Tab', text: 'Switch cats' },
  { id: 'nap', key: 'Z', text: 'Nap right here' }, { id: 'groom', key: 'G', text: 'Groom' }, { id: 'naughty', key: 'T', text: 'Go right here', keysOnly: true }, { id: 'seek', key: 'H', text: 'Hide and seek', keysOnly: true }, { id: 'laser', key: 'L', text: 'Laser dot', keysOnly: true },
  { id: 'skip', key: 'N', text: 'Skip the tutorial', keysOnly: true }, { id: 'zoom', key: 'Wheel', text: 'Zoom', keysOnly: true }, { id: 'pause', key: 'Esc', text: 'Pause' },
];
