import type { RoomType } from '../../core/room/schema';

export const ROOM_TYPE_NAMES: Record<RoomType, string> = {
  living: 'Living room', bedroom: 'Bedroom', kitchen: 'Kitchen', bathroom: 'Bathroom',
  dining: 'Dining room', study: 'Study', kids: 'Kids room', other: 'Other',
};

/** ROOM-00.3: a room type suggests what to ask about, but never forces anything. */
export const ROOM_TYPE_HINTS: Partial<Record<RoomType, string>> = {
  living: 'Living rooms often have a TV point. You can add it with sockets and lights.',
  kitchen: 'Kitchens usually have sockets at counter height, about 1100 mm from the floor.',
  bathroom: 'Bathrooms usually skip carpet and keep sockets away from water. Just a suggestion.',
  bedroom: 'Bedrooms often have a built-in wardrobe. You can add it as a fixed feature.',
};

export const addRoomStrings = {
  title: 'Add a room',
  cancel: 'Cancel',
  back: 'Back',
  next: 'Next',
  create: 'Create room',
  steps: ['Name and type', 'Shape and size', 'Doors and windows', 'Fixed features', 'Sockets and lights', 'Photos'] as const,
  createNow: 'Create room now',
  nameTitle: "What's this room called?",
  name: 'Room name',
  nameNeeded: 'Give the room a name to carry on.',
  type: 'Room type',
  shapeTitle: 'Shape and size',
  shapeLede: 'Measure the inside of the walls, like you would with a tape measure.',
  shapes: {
    rectangle: ['Rectangle', 'Four straight walls'],
    'l-shape': ['L-shaped', 'Coming in the next build'],
    walls: ['Wall by wall', 'Coming in the next build'],
    drawn: ['Draw on the grid', 'Coming in the next build'],
  },
  length: 'Length (walls A and C)',
  width: 'Width (walls B and D)',
  ceiling: 'Ceiling height',
  unusualWall: 'Are you sure? That is an unusual length for a wall. You can keep it.',
  unusualCeiling: 'Are you sure? That is an unusual ceiling height. You can keep it.',
  preview: 'Live preview',
  previewDrag: 'Live preview. Drag things to move them.',
  previewLabel: (name: string) => `Floor plan of ${name}`,
  failed: 'Something went wrong and the room was not made. Please try again.',
};

export const roomStrings = {
  allProjects: 'Home',
  undo: 'Undo',
  redo: 'Redo',
  undoWhat: (what: string | null) => (what ? `Undo: ${what}` : 'Nothing to undo'),
  redoWhat: (what: string | null) => (what ? `Redo: ${what}` : 'Nothing to redo'),
  contentsTitle: "What's in the room",
  contentsIntro: "Click anything to see it.",
  theRoom: 'The room',
  walls: (n: number) => `Walls (${n})`,
  wall: (letter: string) => `Wall ${letter}`,
  floor: 'Floor',
  ceiling: 'Ceiling',
  photos: (n: number) => (n ? `Photos (${n})` : 'Photos'),
  hiddenTag: '(hidden)',
  nothingSelected: 'Click anything in the plan or the list to see and change its measurements.',
  length: 'Length',
  lengthNote: 'Opposite walls of a rectangle change together, so the corners stay square.',
  height: 'Height',
  area: 'Area',
  thickness: 'Wall thickness',
  thicknessNote: (t: string) => `${t}, outside only. Inside measurements never change.`,
  floorNote: 'Flooring is chosen later, with finishes.',
  ceilingNote: 'Light points and sockets can go on the ceiling too. Add them under Sockets and lights.',
  hints: 'Hints',
  setWall: (letter: string, to: string) => `Change wall ${letter} to ${to}`,
  setCeiling: (to: string) => `Change ceiling height to ${to}`,
  planLabel: (name: string) => `Floor plan of ${name}`,
  undone: (what: string) => `Undone: ${what}`,
  redone: (what: string) => `Redone: ${what}`,
  saveFailed: "Couldn't save the last change. plop. will keep trying.",
  loadFailed: "This room couldn't be opened.",
};
