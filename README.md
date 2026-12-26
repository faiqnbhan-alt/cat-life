# Cat Life: The Little Troublemakers

A 3D cat life simulation for the browser. Play as Bella, Tom or Simba while Fahim, Dhilah and Juwan try to keep the house in one piece.

**Play it now:** https://faiqnbhan-alt.github.io/cat-life/ (computer, phone or tablet)

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install
npm run dev
```

Open http://127.0.0.1:5180. For the faster production version, run `npm run build`, then `npm run preview`, and open http://127.0.0.1:5181.

## Controls

A new game starts with a short tutorial that teaches these one at a time. You can skip it, and replay it from the New game screen. "How to play" in the menus lists every control.

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| W A S D | Move | F | Meow |
| Mouse | Look around | C | Hide, or crouch in the open |
| Space | Jump | Tab | Switch cats |
| Shift | Run | Z | Nap right here |
| E | Interact | G | Groom |
| Q | Next choice | T | Go right here (naughty) |
| R | Camera behind the cat | H | Start hide and seek |
| V | Show the way with paw prints | L | Laser dot (level 6) |
| M | Show all missions | O | Take a photo |
| Wheel | Zoom | Esc or P | Pause |

The camera follows the cat by itself. Switch that off in Settings if you prefer to steer it.

Phones and tablets get a joystick, action buttons and drag-to-look automatically. Xbox and PlayStation style controllers work too, and the prompts change to match.

The game speaks English and Bahasa Melayu. Change it on the main menu or in Settings.

## How to play

- Every need bar reads 100 when satisfied and 0 when urgent, including the toilet bar. Neglected needs have gentle effects, such as a slower hungry cat. A cat with every need looked after earns 25% more EXP.
- Each cat has a skill. Bella fits through mouse-hole gaps, Tom can push over heavy things, and Simba reaches the highest shelves.
- The family has seven short stories. Follow the paper note on the screen.
- While hiding you can hold your breath, throw a bell to distract the seeker, or creep away.
- Scratching, knocking things over and making messes raises the Chaos Meter. High chaos makes people quicker to investigate and unlocks stranger events.
- Juwan finds messes, fetches the mop, cleans up and goes looking for whoever did it. You can also bury messes yourself.
- Missions are optional and follow in-game days. There are no streaks and no real-world timers.
- The game saves itself every 30 seconds, and there are three manual slots. Saves stay in your browser.

## Match the characters to the photos

The cats are matched: Bella is the mostly white cat, Tom the mostly black one, Simba the orange one. The photos do not say which boy is Fahim or Juwan, so those two are starting points. Change them in the game under Characters, or edit:

- `src/config/cats.ts` for coats, body shape and personality
- `src/config/humans.ts` for outfits, schedules and lines
- `src/config/references.ts` for the photo list and whether each match is confirmed

Photos belong in `references/`. Git ignores that folder, and nothing in the game reads from it.

## Tests

```
npm test
npm run test:browser
```

`npm test` checks the house, simulation, camera, collisions, tutorial, stories, saving and translations. `SEED=2 npm test` repeats them with other random numbers. `npm run test:browser` plays the real game in your installed Chrome with a keyboard, touch and an imitated controller. It needs `npm run dev` running first. Set `GAME_URL` to test another address, such as the production build.

A test reads the source code and fails if any text on screen has no Malay translation. Add new ones to `src/i18n/ms.ts`.

## Graphics

Settings has four quality levels. [docs/GRAPHICS.md](docs/GRAPHICS.md) shows what each one adds and how fast it runs.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/config` | Balance numbers, characters, objects, graphics presets |
| `src/game` | World state, simulation step, events, camera, input, store |
| `src/ai` | Navigation, cat and human behaviour, Juwan's job, hide and seek |
| `src/interactions` | Everything a cat can do, shared by player and AI |
| `src/characters`, `src/cats`, `src/humans`, `src/animations` | Generated models, fur, faces and poses |
| `src/environment`, `src/physics` | House, furniture, garden, lighting, Rapier objects |
| `src/progression`, `src/achievements`, `src/missions`, `src/inventory` | EXP, rewards and unlocks |
| `src/audio`, `src/save`, `src/ui` | Synthesised sound, saves, interface, photo mode |
| `src/i18n` | Bahasa Melayu |

Systems talk through the event bus in `src/game/events.ts`. For example, the audio, chaos and achievement code all listen for `knocked`, and none of them know about each other.
