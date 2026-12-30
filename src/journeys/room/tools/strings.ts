import type { Tool } from './tools';

// VIEW-06, FIN-10, APP-11: words for the tool row, the room's bar, and Where / On wall A now.
export const toolStrings = {
  row: 'tools',
  tools: { paint: 'paint', wallpaper: 'wallpaper', tiles: 'tiles and wood', curtains: 'curtains', lights: 'lights', doors: 'doors and sockets', photos: 'photos' } satisfies Record<Tool, string>,
  /** APP-12.3: a panel's heading ends like "plop." does. */
  heading: (what: string) => `${what}.`,
  addProduct: 'add a product',
  where: 'where?',
  allWalls: 'all walls',
  pickOne: 'pick one here, or click it in the room.',
  onNow: (what: string) => `on ${what} now`,
  allTheWalls: 'all walls',
  nothing: 'nothing yet',
  different: 'different on each wall',
  coversPaint: 'covers the paint',
  partOfWall: 'part of the wall',
  paintNote: (finish: string) => `${finish} paint`,
  restOfWall: (finish: string) => `${finish} paint, on the rest of the wall`,
  takeOff: 'take it off',
  takenOff: 'taken off. undo brings it back.',
  measurements: (what: string) => `${what} measurements`,
  // APP-11: the bar at the top of the room.
  bar: 'where you are',
  allRooms: 'all rooms',
  home: 'home',
  library: 'library',
  settings: 'settings',
  // VIEW-06.3: curtains.
  openingOn: (name: string, wall: string) => `${name} on wall ${wall}`,
  noCurtain: 'no curtain yet',
  noOpenings: 'curtains hang on a window, door or archway. this room has none yet.',
  addOpening: 'add a door or window',
  hangOne: 'hang a curtain',
  itsCurtain: 'change its curtain',
};
