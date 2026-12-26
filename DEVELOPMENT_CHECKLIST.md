# Development checklist

Last updated 26 December 2026. "Tested" means a test or a real browser run showed it working.

## Phases

| Phase | Status | How it was checked |
| --- | --- | --- |
| Part 24 milestone | Done, all 22 items | Browser test with real key presses |
| 1. Setup and architecture | Done | Typecheck and production build |
| 2. House, camera, lighting | Done, 11 rooms | House tests, screenshots of every room, day and night |
| 3. Cat models, movement, switching | Done | Browser test, pose screenshots |
| 4. Cat AI and needs | Done | Simulated days, no player |
| 5. Food, water, sleep, toilet | Done | Browser test |
| 6. Physics, scratching, breaking | Done | Browser test with Rapier |
| 7. Fahim, Dhilah, Juwan | Done | Screenshots, simulated days |
| 8. Reactions, navigation, cleaning | Done | Browser test of the full mop job |
| 9. Hide and seek | Done | Browser test of a win and a loss, plus 90 simulated games |
| 10. EXP, achievements, missions | Done, 20 achievements | Unit tests earn all 20 |
| 11. Interface, audio, saving | Done | Browser test, reload test, damaged-save test |
| 12. Testing and speed | Done | See below |

Phases 1 to 11 were built as one connected system and committed in larger steps, not one commit per phase.

## Improvements after the player audit

| Area | What changed | How it was checked |
| --- | --- | --- |
| Camera | Follows the cat, stays out of walls, shows the cat through whatever is left in the way | Measured walk through all 11 rooms |
| Cat bodies | Collide from nose to tail, and cats keep apart | Unit tests, ten objects measured |
| Tutorial | Eight short steps, can be skipped and replayed | Played start to finish by a browser test |
| Rooms | Furniture moved, and 11 pieces taken out, for more open floor. Hiding places went from 33 to 29 | Floor area measured, screenshots |
| Textures, night | Finer fabric, rattan and grass, softer moonlight | Screenshots |
| Needs | Neglect has gentle effects, good care earns 25% more EXP, paw prints lead to what is needed | Unit and browser tests |
| Cat skills | Gaps for Bella, heavy things for Tom, high shelves for Simba | Unit and browser tests |
| Hide and seek | Hold your breath, throw a bell, creep, close calls | Unit and browser tests |
| Family stories | Seven stories of three steps | Every story played through in unit tests |
| Photo mode | Five films, twelve subjects | Browser test |
| Controller | Xbox and PlayStation layouts, menus included | Browser test with an imitated controller |
| Bahasa Melayu | Every screen | A test that fails on any untranslated text |
| Loading | About half the time | Measured, see below |
| Small screens | Nothing covers anything on phones and in small windows | Browser test at five phone and tablet sizes |

## Graphics upgrade: the cozy film look

- [x] Light: golden hour, soft shadows, night glow, sunbeams with dust
- [x] Materials: woven cloth with seams, wood gloss, sunk tile joints, folded curtains, light through thin things, softer fur
- [x] Garden: curved grass that parts for cats, leafy trees and bushes, flowers, a pond with ripples, layered hills, morning mist
- [x] Polish: colour for each time of day, soft background in photo mode, curtains that hang round a cat

Pictures, settings and measurements are in [docs/GRAPHICS.md](docs/GRAPHICS.md). The frame rates further down are from the version before this one.

After the upgrade: `npm test` 218 of 218, keyboard 41 of 41, touch 31 of 31, graphics 36 of 36. Tutorial, new features, photo mode, controller and Bahasa Melayu all passed.

## Test results

- `npm test`: 214 of 214
- Browser checks on the production build: keyboard 41 of 41, touch 31 of 31. Tutorial, new features, photo mode, controller and Bahasa Melayu all passed
- Ten minutes of random keys and mouse, 2,123 key presses: no errors, no cats inside each other, memory steady at about 103 MB, never below 85 frames per second
- Edge 159: starts, plays and pauses with no errors
- A save made by the first public version loads with nothing broken or floating

| Measured | First version | Now |
| --- | --- | --- |
| Cat completely hidden while walking through the house | 10.4% of the time | 0.0% |
| Camera pointing at the cat's face while walking | 28.5% | 2.6% |
| Nose inside furniture, ten objects | up to 24 cm | 0 cm |
| Loading, first visit | 7.6 to 7.7 s | 3.5 to 3.6 s |
| Loading, repeat visit | 4.1 to 4.2 s | 2.2 s |

## Frame rates

Measured on an AMD Ryzen 7 250 laptop with a GeForce RTX 5060, plugged in, Chrome, 1920 x 1080, vsync off. Both versions were measured minutes apart. Speeds on this laptop drift between runs, so only compare numbers within a row.

| Preset | First version | Now |
| --- | --- | --- |
| Low | 532 | 586 |
| Medium | 420 | 372 |
| High | 230 | 195 |

On the integrated Radeon 780M: Low 304 before and 309 now, Medium 226 and 170, High 84 and 68. The richer rooms cost some speed on Medium and High.

A slow phone was imitated with a phone-sized screen, integrated graphics and the processor slowed 6 times, on Low: 25 frames per second before, 24 now. That is a harsher test than the 4 times used for the first version, so do not compare it with older figures.

## Bugs found and fixed

- Menus could not be clicked while the mouse was captured
- Cats could get an invalid position when directly above their target
- Cats could be squeezed through the balcony railing and stranded
- The phone Pause button covered the buttons beside it, and taps could be lost
- The top of the cat tree could not be reached
- A toy's play timer restarted whenever the toy rolled away
- Cats could go hungry overnight if every bowl was empty
- Seekers spotted the cat, then wandered off
- Fallen things never broke on slow devices, because the landing speed was read after the bounce
- On phones the family story card was covered by other panels and by the buttons
- The picture froze for up to half a second the first time a person came close to the camera
- Graphics memory was not released after changing quality
- Some unit tests failed now and then by bad luck. They now always use the same random numbers
- Saves from the first version would have dropped 27 objects and left claw marks in the air, because furniture has moved

## UNTESTED

- [ ] A real phone or tablet, including heat, battery, real touch feel and sharing a photo
- [ ] A real controller. The tests imitate one
- [ ] How the sound really sounds. Tests only confirm that sounds are triggered and audio is running
- [ ] How fun it is, and whether the difficulty and pacing feel right to a person
- [ ] The Bahasa Melayu wording, which has not been read by a native speaker
- [ ] Firefox and Safari
- [ ] Screen readers

## Differences from the spec

- **Models are generated by code, not GLB files.** No model files were supplied. Each character is one smooth skinned mesh with its own skeleton and animations.
- **Character matching needs you.** The cats are confirmed. The photos do not say who is Fahim and who is Juwan. Pairings can be swapped in the game.
- **Weekly mission:** "Discover every hiding location" became "Hide in ten different places", because finding all 29 in one week is a chore. The collection screen still tracks every one.
- **Balcony:** the house has one floor, so the balcony sits at floor level over a hillside.
- **Doors** open by themselves when someone comes near.

## Ideas for later

- [ ] Weather and seasonal decorations
- [ ] Longer friendship stories for each family member
- [ ] More rare animations
