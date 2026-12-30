// ROOM-09: every word about which way the room faces (CLAUDE.md 8.3).
export const directionStrings = {
  title: 'which way does it face?',
  how: 'stand inside, look at a wall, and read the compass on your phone. one wall is enough.',
  inRoom: 'click a wall to pick it.',
  whileAdding: 'click a wall in the preview to pick it, or skip this and set it later.',
  wall: 'wall',
  wallOption: (letter: string) => `wall ${letter}`,
  faces: 'faces',
  facesLabel: (letter: string, point: string) => `wall ${letter} faces ${point}`,
  notSet: 'not set yet, so plop. takes wall a as facing north.',
  all: (list: string) => `${list}.`,
  one: (letter: string, point: string) => `wall ${letter} faces ${point}`,
};
