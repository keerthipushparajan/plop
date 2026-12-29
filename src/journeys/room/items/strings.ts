import type { ItemRef } from '../../../core/room/items';
import type { FixedFeature, Opening, RoomFile, Socket } from '../../../core/room/schema';

// Every word about doors and windows, fixed features, sockets and lights (CLAUDE.md 8.3).

export const OPENING_NAMES: Record<Opening['kind'], string> = { door: 'Door', window: 'Window', archway: 'Archway' };
export const FIXED_NAMES: Record<FixedFeature['kind'], string> = {
  radiator: 'Radiator', column: 'Column', beam: 'Beam', chimney: 'Chimney breast', cupboard: 'Built-in cupboard', other: 'Something else',
};
export const SOCKET_NAMES: Record<Socket['kind'], string> = {
  power: 'Power socket', light: 'Light point', switch: 'Switch', tv: 'TV point', network: 'Network point', phone: 'Phone point', other: 'Other point',
};
export const SOCKET_ADD: Record<Socket['kind'], string> = {
  power: 'Power socket', light: 'Light point', switch: 'Switch', tv: 'TV', network: 'Network', phone: 'Phone', other: 'Other',
};

type Named = Pick<RoomFile, 'openings' | 'fixed' | 'sockets'>;

/** "Door", or "Window 2" when there is more than one of a kind. */
export function itemName(room: Named, ref: ItemRef): string {
  const numbered = <T extends { id: string }>(list: T[], same: (a: T, b: T) => boolean, base: (i: T) => string) => {
    const item = list.find((i) => i.id === ref.id);
    if (!item) return '';
    const twins = list.filter((i) => same(i, item));
    return twins.length > 1 ? `${base(item)} ${twins.indexOf(item) + 1}` : base(item);
  };
  if (ref.kind === 'opening') return numbered(room.openings, (a, b) => a.kind === b.kind, (o) => OPENING_NAMES[o.kind]);
  if (ref.kind === 'fixed') {
    const label = (f: FixedFeature) => (f.kind === 'other' ? f.name.trim() || itemStrings.yourFeature : FIXED_NAMES[f.kind]);
    return numbered(room.fixed, (a, b) => label(a) === label(b), label);
  }
  const label = (s: Socket) => `${SOCKET_NAMES[s.kind]}${s.kind === 'power' && s.count > 1 ? ` ×${s.count}` : ''}${s.place.on === 'ceiling' && s.kind !== 'light' ? ' (ceiling)' : ''}`;
  return numbered(room.sockets, (a, b) => label(a) === label(b), label);
}

export const itemStrings = {
  doorsTitle: 'Doors and windows',
  doorsLede: 'Type the measurements, or drag a door or window in the preview to roughly the right spot. Click a wall in the preview to put it on that wall. "From the corner" is from the left-hand corner when you stand inside the room facing that wall.',
  fixedTitle: 'Fixed features',
  fixedLede: "Things that can't move, so plop. can warn you if furniture bumps into them. Type the sizes, or drag them in the preview. Click a wall in the preview to pick it, and drag a beam anywhere on the ceiling or a column anywhere in the room.",
  socketsTitle: 'Sockets and lights',
  socketsLede: 'Power sockets, light points, switches and the rest, on any wall or on the ceiling. Drag them in the preview to move them, or click a wall to pick it.',
  kitchenSockets: 'Kitchen tip: worktop sockets usually sit about 1100 mm from the floor. New sockets start at that height.',
  add: (what: string) => `Add ${what.toLowerCase()}`,
  remove: (what: string) => `Remove ${what}`,
  none: 'Nothing added yet. You can skip this step and add things later.',
  wall: 'Wall',
  wallOption: (letter: string) => `Wall ${letter}`,
  fromCorner: 'From the corner',
  width: 'Width',
  height: 'Height',
  depth: 'Depth (out from the wall)',
  beamLength: 'Length along the wall',
  beamWall: 'Runs along',
  outFromWall: 'Out from that wall',
  columnDepth: 'Depth',
  centreIt: 'Centre it',
  centred: 'In the middle.',
  doorKind: 'Kind of door',
  solidDoor: 'Solid',
  glassDoor: 'Glass or balcony',
  glassNote: 'Lets daylight in, like a window.',
  nextWall: (letter: string) => `Wall ${letter} is picked. The next thing you add goes there.`,
  beamDepth: 'Drops down from the ceiling by',
  sill: 'Height from the floor',
  fromFloor: 'Height from the floor',
  floorToCeiling: 'Goes from floor to ceiling.',
  aboveCeiling: 'It reaches above the ceiling.',
  hinge: 'Hinge side',
  hingeLeft: 'Left',
  hingeRight: 'Right',
  swing: 'Opens',
  swingIn: 'Into the room',
  swingOut: 'Out of the room',
  featureName: 'What is it?',
  featureNameHint: 'For example AC unit or fuse box.',
  yourFeature: 'Your own feature',
  socketKind: 'Kind',
  count: 'How many points',
  where: 'Where',
  onWall: 'On a wall',
  onCeiling: 'On the ceiling',
  alongA: 'Along wall A',
  outFromA: 'Out from wall A',
  addTitle: 'Add to the room',
  addOpening: 'A door or window',
  addFixed: 'A fixed feature',
  addSocket: 'A socket or light',
  hide: 'Hide for now',
  show: 'Show again',
  hideNote: 'Hidden things stay in the room but are left out of the drawings.',
  lock: 'Lock in place',
  unlock: 'Unlock to move',
  lockedNote: "Locked, so it can't be knocked by accident.",
  unlockedNote: 'Lock it once it is in the right place.',
  lockedDrag: (name: string) => `${name} is locked. Choose "Unlock to move" in its details to move it.`,
  nowOnWall: (name: string, letter: string) => `${name} is now on wall ${letter}. Undo puts it back.`,
  moved: (name: string) => `Move ${name}`,
  changed: (name: string) => `Change ${name}`,
  resized: (name: string) => `Resize ${name}`,
  added: (name: string) => `Add ${name}`,
  copied: (name: string, paste: string) => `${name} copied. Press ${paste} to add another.`,
  pasted: (name: string, letter: string) => `${name} added on wall ${letter}. Undo takes it away.`,
  noSpace: (what: string) => `No wall has enough free space for another ${what.toLowerCase()}. Move or remove something first.`,
  removed: (name: string) => `Remove ${name}`,
  hidden: (name: string) => `Hide ${name}`,
  shown: (name: string) => `Show ${name}`,
  locked: (name: string) => `Lock ${name}`,
  unlocked: (name: string) => `Unlock ${name}`,
};
