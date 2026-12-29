import type { Tool } from './tools';

// VIEW-06, FIN-10, APP-11: words for the tool row, the room's bar, and Where / On wall A now.
export const toolStrings = {
  row: 'Tools',
  tools: { paint: 'Paint', wallpaper: 'Wallpaper', tiles: 'Tiles and wood', curtains: 'Curtains', lights: 'Lights', doors: 'Doors and sockets', photos: 'Photos' } satisfies Record<Tool, string>,
  addProduct: 'Add a product',
  where: 'Where?',
  allWalls: 'All walls',
  pickOne: 'Pick one here, or click it in the room.',
  onNow: (what: string) => `On ${what} now`,
  allTheWalls: 'all walls',
  nothing: 'Nothing yet',
  different: 'Different on each wall',
  coversPaint: 'covers the paint',
  partOfWall: 'part of the wall',
  paintNote: (finish: string) => `${finish} paint`,
  restOfWall: (finish: string) => `${finish} paint, on the rest of the wall`,
  takeOff: 'Take it off',
  takenOff: 'Taken off. Undo brings it back.',
  measurements: (what: string) => `${what} measurements`,
  // APP-11: the bar at the top of the room.
  bar: 'Where you are',
  allRooms: 'All rooms',
  home: 'Home',
  library: 'Library',
  settings: 'Settings',
  // VIEW-06.3: curtains.
  openingOn: (name: string, wall: string) => `${name} on wall ${wall}`,
  noCurtain: 'No curtain yet',
  noOpenings: 'Curtains hang on a window, door or archway. This room has none yet.',
  addOpening: 'Add a door or window',
  hangOne: 'Hang a curtain',
  itsCurtain: 'Change its curtain',
};
