import type { PaintFinish } from '../../../core/room/schema';

// FIN-01 / FIN-02: words for painting walls, floor and ceiling.
export const paintStrings = {
  title: 'Paint',
  noPaint: 'No paint yet. Pick a colour to paint it.',
  colour: 'Colour',
  pick: 'Pick a colour',
  hex: 'HEX code',
  hexProblem: 'Type a HEX code like #F2E6D3',
  name: 'Colour name',
  namePlaceholder: 'Name it',
  favourites: 'Favourites (all projects)',
  useFavourite: (what: string) => `Use ${what}`,
  saveFavourite: 'Save this colour to favourites',
  forgetFavourite: (what: string) => `Forget ${what}`,
  finish: 'Finish',
  finishes: { chalk: 'Chalk', matte: 'Matte', eggshell: 'Eggshell', satin: 'Satin', gloss: 'Gloss' } as Record<PaintFinish, string>,
  coats: 'Coats',
  coverage: 'Covers (m² a litre)',
  allWalls: 'Use on all walls',
  compare: 'Compare a colour',
  stopCompare: 'Stop comparing',
  compareWith: 'Compare with',
  useOther: 'Use this one',
  thisOne: 'This',
  other: 'Other',
  remove: 'No paint',
  litres: (litres: string) => `${litres} L`,
  litresNote: (coats: number, m2: string, wall: boolean) =>
    ` of paint for ${coats} ${coats === 1 ? 'coat' : 'coats'} (${m2} m²${wall ? ', doors and windows left out' : ''}, 10% extra).`,
  // Undo labels
  painted: (what: string) => `paint ${what}`,
  paintedAll: 'paint all walls',
  unpainted: (what: string) => `take the paint off ${what}`,
};
