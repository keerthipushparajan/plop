// DECK-01.5: where things go on a slide, in inches on a 13.33 by 7.5 slide. The PowerPoint file and
// the slide shown on the steps screen both use this, so they match.

export const SLIDE = { w: 13.333, h: 7.5 };
const { w: W, h: H } = SLIDE, EDGE = 0.6, TEXT_W = 5;

export interface Box { x: number; y: number; w: number; h: number }
export interface Shape { width: number; height: number }
/** Words: `most` is the biggest the letters get, in points. */
export interface WordsBox extends Box { most: number; least: number; low?: boolean }

/** The biggest this shape gets in the box, at its top left. */
export function fit(p: Shape, b: Box): Box {
  const k = Math.min(b.w / p.width, b.h / p.height);
  return { x: b.x, y: b.y, w: p.width * k, h: p.height * k };
}

/** The letter size that keeps these words on two lines. A letter is about 0.58 of its size wide. */
export const lettersFor = (text: string, b: WordsBox): number => Math.max(b.least, Math.min(b.most, Math.floor((b.w * 72 * 2) / (Math.max(1, text.length) * 0.65))));

/** Every picture of a deck is taken from the same spot, so one shape decides all its slides. */
export function deckLayout(picture: Shape, plan: Shape) {
  const right = fit(picture, { x: 0, y: 0, w: W - EDGE * 2 - TEXT_W, h: H });
  const pic: Box = { ...right, x: W - right.w, y: (H - right.h) / 2 }, coverW = pic.x - EDGE * 2;

  // A move also shows where it was: beside the big picture when there is room, or under the words.
  const free = Math.min(2.8, pic.x - (EDGE + TEXT_W) - 0.8), beside = free >= 2.2;
  const was = beside ? fit(picture, { x: pic.x - 0.4 - free, y: 2.05, w: free, h: 4.75 }) : fit(picture, { x: EDGE + 2.6, y: 3.9, w: 2.4, h: 2.9 });

  // Before and after side by side, or one above the other: whichever shows them bigger.
  const wordsW = 3.6, room = W - (EDGE + wordsW + 0.4), gap = 0.12;
  const across = fit(picture, { x: 0, y: 0, w: (room - gap) / 2, h: H }), up = fit(picture, { x: 0, y: 0, w: room, h: (H - gap) / 2 });
  const ends: [Box, Box] = across.w >= up.w
    ? [{ ...across, x: W - across.w * 2 - gap, y: (H - across.h) / 2 }, { ...across, x: W - across.w, y: (H - across.h) / 2 }]
    : [{ ...up, x: W - up.w, y: 0 }, { ...up, x: W - up.w, y: H - up.h }];

  const words = (title: WordsBox, line: WordsBox) => ({ title, line });
  return {
    picture: pic,
    wordmark: { x: EDGE, y: 0.55, w: 1.7, h: 0.7 } as Box,
    cover: words({ x: EDGE, y: 2.1, w: coverW, h: 1.9, most: 60, least: 28, low: true }, { x: EDGE, y: 4.15, w: coverW, h: 0.9, most: 24, least: 24 }),
    step: words({ x: EDGE, y: 0.55, w: TEXT_W, h: 1.5, most: 32, least: 20, low: true }, { x: EDGE, y: 2.2, w: TEXT_W, h: 0.95, most: 18, least: 18 }),
    end: words({ x: EDGE, y: 0.6, w: wordsW, h: 2, most: 38, least: 24, low: true }, { x: EDGE, y: 2.75, w: wordsW, h: 1.2, most: 18, least: 18 }),
    plan: fit(plan, { x: EDGE, y: 3.35, w: Math.min(6.5, pic.x - EDGE * 2), h: 3.45 }),
    was,
    wasWords: { x: was.x, y: was.y - 0.4, w: Math.max(was.w, 1.6), h: 0.32 } as Box,
    planBesideWas: fit(plan, beside ? { x: EDGE, y: 3.35, w: was.x - EDGE - 0.4, h: 3.45 } : { x: EDGE, y: 3.9, w: 2.4, h: 2.9 }),
    ends,
    number: { x: pic.x - 0.6, y: 6.98, w: 0.5, h: 0.3 } as Box,
  };
}
export type DeckLayout = ReturnType<typeof deckLayout>;
