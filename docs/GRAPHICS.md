# The cozy film look

What changed in the graphics, what each quality level gets, and what it costs. Everything is made by code: there are no downloaded models, photos or sky pictures. Gameplay, controls, screens, translations, saves and physics are the same as before.

![Eight places in the game, before and after](graphics/before-after.jpg)

## What each quality level gets

The numbers live in `src/config/quality.ts`.

| Effect | Low | Medium | High | Ultra |
| --- | --- | --- | --- | --- |
| Soft dark patch under cats and people | Yes | Yes | Yes | Yes |
| Curtains that make room for cats | Yes | Yes | Yes | Yes |
| Golden hour sky, sun and room light | No | Yes | Yes | Yes |
| Woven cloth, wood gloss, sunk tile joints | No | Yes | Yes | Yes |
| Light through curtains, leaves, petals and ears | No | Yes | Yes | Yes |
| Leafy trees, flowers, living pond, hills and mist | No | Simple | Full | Full |
| Blades of grass | None | 3,600 | 11,000 | 20,000 |
| Glow from lamps, TV and windows at night | No | No | Yes | Yes |
| Sunbeams and dust | No | No | Simple | Better |
| Colour for each time of day, light vignette | No | No | Yes | Yes |
| Soft background in photo mode | No | No | Yes | Yes |
| Pond that mirrors the garden | No | No | No | Yes |

## Speed

AMD Ryzen 7 250 laptop, plugged in, Chrome, 1920 x 1080, vsync off. Old and new were measured in turn, twice each, and the better run counts. This laptop's speed drifts by about 10% between runs, so small differences mean nothing.

**High on the integrated Radeon 780M. Target: 60 frames per second.**

| View | FPS before | FPS after | Draw calls | Triangles |
| --- | --- | --- | --- | --- |
| Living room, 08:00 | 88 | 97 | 336 → 232 | 1,405k → 1,028k |
| Kitchen, noon | 86 | 107 | 289 → 184 | 1,374k → 966k |
| Garden, 18:30 | 96 | 101 | 255 → 176 | 1,365k → 1,098k |
| Bedroom, 21:00 | 74 | 84 | 354 → 270 | 1,428k → 1,087k |
| Cat close up | 76 | 96 | 291 → 194 | 1,377k → 973k |

In a visible, focused window the new version gave 98, 105, 95, 84 and 97.

| Other levels | FPS before | FPS after |
| --- | --- | --- |
| Low, Radeon 780M | 350 to 569 | 303 to 518 |
| Medium, Radeon 780M (three views) | 239 to 276 | 257 to 268 |
| High, GeForce RTX 5060 | 171 to 241 | 176 to 221 |
| Ultra, GeForce RTX 5060 | 64 to 122 | 71 to 85 |

- **Imitated slow phone on Low** (phone-sized screen, processor slowed 6 times). Target: 30. Eight alternating runs gave a middle value of 88 before and 84 after, with overlapping ranges. When the laptop itself was running slower, the same test gave 41 to 42 before and 41 to 51 after.
- **Ultra in the garden** went from 122 to 85, because the pond draws the garden a second time.
- **Loading on High** takes 3.4 s on a first visit, up from 2.3 s. Low with the processor slowed 4 times went from 6.8 to 7.1 s.

## What was reduced to reach the targets

- High redraws shadows every second frame, and small objects cast shadows only within 5.5 metres
- Cats far away get fewer layers of fur
- The screen effects use smaller colour buffers

## Things worth knowing before changing this

- **One bad pixel can turn the picture black.** The glow spreads it. Clamp anything that goes into `pow` or `sqrt`. `tests/browser/graphics.mjs` checks for this on every level.
- **Do not rewrite instance buffers every frame.** It made Low half as fast. Use shader values instead.
- **Anything that changes a material during play needs its shader prepared while loading.** See `compileFading` in `src/game/GameCanvas.tsx`.
- **Anything that can stand between the camera and the cat needs `seeThrough`.**
