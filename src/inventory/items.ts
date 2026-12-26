import type { Progress, Slot } from '../progression/progress';

/** Cosmetics, toys and abilities. `from` explains how to get each one. */
export interface Item { id: string; name: string; kind: 'wear' | 'toy' | 'perk'; slot?: Slot; level?: number; from: string; note: string }
export const ITEMS: Item[] = [
  { id: 'collarRed', name: 'Red collar', kind: 'wear', slot: 'neck', level: 2, from: 'Reach level 2', note: 'With a little gold bell' },
  { id: 'featherBall', name: 'Feather ball', kind: 'toy', level: 3, from: 'Reach level 3', note: 'Appears in the cat café' },
  { id: 'perkZoom', name: 'Zoomies', kind: 'perk', level: 4, from: 'Reach level 4', note: 'Run a bit faster' },
  { id: 'bandana', name: 'Batik bandana', kind: 'wear', slot: 'neck', level: 5, from: 'Reach level 5', note: 'For market days' },
  { id: 'perkLaser', name: 'Laser dot', kind: 'perk', level: 6, from: 'Reach level 6', note: 'Press L to call a dot to chase' },
  { id: 'bow', name: 'Bow tie', kind: 'wear', slot: 'neck', level: 7, from: 'Reach level 7', note: 'Formal mischief' },
  { id: 'perkSpring', name: 'Spring paws', kind: 'perk', level: 8, from: 'Reach level 8', note: 'Jump higher' },
  { id: 'bouncyStar', name: 'Bouncy star', kind: 'toy', level: 9, from: 'Reach level 9', note: 'Glows and never stops' },
  { id: 'flower', name: 'Hibiscus', kind: 'wear', slot: 'head', level: 10, from: 'Reach level 10', note: 'Fresh from the garden' },
  { id: 'cape', name: 'Hero cape', kind: 'wear', slot: 'back', level: 12, from: 'Reach level 12', note: 'Not all heroes use the litter box' },
  { id: 'goldFish', name: 'Golden fish', kind: 'toy', level: 14, from: 'Reach level 14', note: 'Solid, shiny, chewable' },
  { id: 'crown', name: 'Tiny crown', kind: 'wear', slot: 'head', level: 16, from: 'Reach level 16', note: 'It was always yours' },
  // Achievement rewards
  { id: 'mopHat', name: 'Mop-top hat', kind: 'wear', slot: 'head', from: 'The Never-Ending Job', note: 'Exclusive. Juwan wants it back' },
  { id: 'glassesRound', name: 'Round glasses', kind: 'wear', slot: 'face', from: 'Little Explorer', note: 'For reading maps' },
  { id: 'sunglasses', name: 'Sunglasses', kind: 'wear', slot: 'face', from: 'Professional Troublemaker', note: 'Deal with it' },
  { id: 'chefHat', name: 'Chef hat', kind: 'wear', slot: 'head', from: 'Food Hunter', note: 'Quality control' },
  { id: 'nightcap', name: 'Nightcap', kind: 'wear', slot: 'head', from: 'Sleep Expert', note: 'Off-duty wear' },
  { id: 'ninja', name: 'Ninja scarf', kind: 'wear', slot: 'neck', from: 'Master of Disguise', note: 'You did not see it' },
  { id: 'boxHat', name: 'Box hat', kind: 'wear', slot: 'head', from: 'Box Lover', note: 'If it fits' },
  { id: 'partyHat', name: 'Party hat', kind: 'wear', slot: 'head', from: 'Life of the Party', note: 'Every day is a birthday' },
  { id: 'collarGold', name: 'Golden collar', kind: 'wear', slot: 'neck', from: 'Fish Biscuit Finder', note: 'Twelve biscuits’ worth' },
  { id: 'collarStar', name: 'Starry collar', kind: 'wear', slot: 'neck', from: 'Midnight Explorer', note: 'Matches the sky' },
  { id: 'collarTeal', name: 'Teal collar', kind: 'wear', slot: 'neck', from: 'Table Terror', note: 'Gravity tested' },
  { id: 'collarPink', name: 'Pink collar', kind: 'wear', slot: 'neck', from: 'Human’s Favourite', note: 'Smells of cuddles' },
  { id: 'medal', name: 'Good cat medal', kind: 'wear', slot: 'neck', from: 'Good Kitty', note: 'Presented by Juwan' },
  { id: 'wings', name: 'Butterfly wings', kind: 'wear', slot: 'back', from: 'Toy Collector', note: 'Almost aerodynamic' },
  { id: 'cone', name: 'Traffic cone', kind: 'wear', slot: 'head', from: 'Chaos Creator', note: 'A warning to others' },
  { id: 'patchCape', name: 'Sofa-scrap cape', kind: 'wear', slot: 'back', from: 'Master Scratcher', note: 'Made from evidence' },
  { id: 'friendBow', name: 'Friendship bow', kind: 'wear', slot: 'neck', from: 'Social Cat', note: 'A gift from all three humans' },
  { id: 'monocle', name: 'Monocle', kind: 'wear', slot: 'face', from: 'Rare Sightings', note: 'For distinguished observers' },
  { id: 'starShades', name: 'Star shades', kind: 'wear', slot: 'face', from: 'Best of Friends', note: 'Squad approved' },
  { id: 'sprout', name: 'Sprout', kind: 'wear', slot: 'head', from: 'Garden Ranger', note: 'It just grew there' },
  { id: 'teamScarf', name: 'Team scarf', kind: 'wear', slot: 'neck', from: 'Three of a Kind', note: 'One stripe for each cat' },
  { id: 'locket', name: 'Family locket', kind: 'wear', slot: 'neck', from: 'Part of the Family', note: 'Everybody fits inside' },
  { id: 'beret', name: 'Beret', kind: 'wear', slot: 'head', from: 'Picture Perfect', note: 'For artistic reasons' },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, Item>;
export const owned = (p: Progress, id: string): boolean => p.unlocked.includes(id);
export const hasPerk = (p: Progress, k: 'zoom' | 'spring' | 'laser'): boolean => owned(p, k === 'zoom' ? 'perkZoom' : k === 'spring' ? 'perkSpring' : 'perkLaser');
