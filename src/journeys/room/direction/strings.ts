// ROOM-09: every word about which way the room faces (CLAUDE.md 8.3).
export const directionStrings = {
  open: 'Which way it faces',
  title: 'Which way does it face?',
  how: 'Stand inside, look at a wall, and read the compass on your phone. One wall is enough.',
  inRoom: 'Click a wall to pick it.',
  whileAdding: 'Click a wall in the preview to pick it, or skip this and set it later.',
  wall: 'Wall',
  wallOption: (letter: string) => `Wall ${letter}`,
  faces: 'faces',
  facesLabel: (letter: string, point: string) => `Wall ${letter} faces ${point}`,
  notSet: 'Not set yet, so plop. takes wall A as facing north.',
  all: (list: string) => `${list}.`,
  one: (letter: string, point: string) => `Wall ${letter} faces ${point}`,
};
