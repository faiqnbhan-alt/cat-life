/** Photo-to-character mapping.
 *
 *  The photos live in /references, which is git-ignored and never bundled into the game.
 *  `confirmed: false` means the photos do not say who is who, so the current pairing is
 *  only a starting point. Swap looks in the game (Characters screen) or edit cats.ts and
 *  humans.ts, then set `confirmed: true`. */
export const REFERENCES: Record<string, { file: string | null; where: string; confirmed: boolean }> = {
  bella: { file: 'cat-black-white-closeup.jpg', where: 'Black cat with white blaze and ruff (also front left in cats-group.jpg)', confirmed: false },
  tom: { file: 'cats-group.jpg', where: 'White cat with black patches, right', confirmed: false },
  simba: { file: 'cats-group.jpg', where: 'Orange and white cat, back', confirmed: false },
  dhilah: { file: 'dhilah.jpg', where: 'Whole photo; outfit from the middle of humans-group.jpg', confirmed: true },
  fahim: { file: 'humans-group.jpg', where: 'Left, pale olive shirt with black panels', confirmed: false },
  juwan: { file: 'humans-group.jpg', where: 'Right, white jersey with black and red panels', confirmed: false },
};
