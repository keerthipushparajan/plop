import type { ItemRef } from '../../../core/room/items';
import type { FixedFeature, Opening, RoomFile, Socket } from '../../../core/room/schema';

// Every word about doors and windows, fixed features, sockets and lights (CLAUDE.md 8.3).

export const OPENING_NAMES: Record<Opening['kind'], string> = { door: 'door', window: 'window', archway: 'archway' };
export const FIXED_NAMES: Record<FixedFeature['kind'], string> = {
  radiator: 'radiator', column: 'column', beam: 'beam', chimney: 'chimney breast', cupboard: 'built-in cupboard', other: 'something else',
};
export const SOCKET_NAMES: Record<Socket['kind'], string> = {
  power: 'power socket', light: 'light point', switch: 'switch', tv: 'tv point', network: 'network point', phone: 'phone point', other: 'other point',
};
export const SOCKET_ADD: Record<Socket['kind'], string> = {
  power: 'power socket', light: 'light point', switch: 'switch', tv: 'tv', network: 'network', phone: 'phone', other: 'other',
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

/** "sofa's locked", but "shelves is locked" rather than "shelves's". */
export const isLocked = (name: string) => (/s$/i.test(name) ? `${name} is locked` : `${name}'s locked`);

export const itemStrings = {
  doorsTitle: 'doors and windows',
  doorsLede: 'type the measurements, or drag a door or window in the preview to roughly the right spot. click a wall in the preview to put it on that wall. "from the corner" is from the left-hand corner when you stand inside the room facing that wall.',
  fixedTitle: 'fixed features',
  fixedLede: "things that can't move, so plop. can warn you if furniture bumps into them. type the sizes, or drag them in the preview. click a wall in the preview to pick it, and drag a beam anywhere on the ceiling or a column anywhere in the room.",
  socketsTitle: 'sockets and lights',
  socketsLede: 'power sockets, light points, switches and the rest, on any wall or on the ceiling. drag them in the preview to move them, or click a wall to pick it.',
  kitchenSockets: 'kitchen tip: worktop sockets usually sit about 1100 mm from the floor. new sockets start at that height.',
  add: (what: string) => `add ${what.toLowerCase()}`,
  remove: (what: string) => `remove ${what}`,
  none: 'nothing added yet. you can skip this step and add things later.',
  wall: 'wall',
  wallOption: (letter: string) => `wall ${letter}`,
  fromCorner: 'from the corner',
  width: 'width',
  height: 'height',
  depth: 'depth (out from the wall)',
  beamLength: 'length along the wall',
  beamWall: 'runs along',
  outFromWall: 'out from that wall',
  columnDepth: 'depth',
  centreIt: 'centre it',
  centred: 'right in the middle.',
  doorKind: 'kind of door',
  solidDoor: 'solid',
  glassDoor: 'glass or balcony',
  glassNote: 'lets daylight in, like a window.',
  nextWall: (letter: string) => `wall ${letter} is picked. the next thing you add goes there.`,
  beamDepth: 'drops down from the ceiling by',
  sill: 'height from the floor',
  fromFloor: 'height from the floor',
  floorToCeiling: 'goes from floor to ceiling.',
  aboveCeiling: 'it reaches above the ceiling.',
  hinge: 'hinge side',
  hingeLeft: 'left',
  hingeRight: 'right',
  swing: 'opens',
  swingIn: 'into the room',
  swingOut: 'out of the room',
  featureName: 'what is it?',
  featureNameHint: 'for example ac unit or fuse box.',
  yourFeature: 'your own feature',
  socketKind: 'kind',
  count: 'how many points',
  where: 'where',
  onWall: 'on a wall',
  onCeiling: 'on the ceiling',
  alongA: 'along wall a',
  outFromA: 'out from wall a',
  addTitle: 'add to the room',
  addOpening: 'a door or window',
  addFixed: 'a fixed feature',
  addSocket: 'a socket or light',
  hide: 'hide for now',
  show: 'show again',
  hideNote: 'hidden things stay in the room but are left out of the drawings.',
  lock: 'lock in place',
  unlock: 'unlock to move',
  lockedNote: "locked, so it can't be knocked by accident.",
  unlockedNote: 'lock it once it is in the right place.',
  lockedDrag: (name: string) => `${isLocked(name)}. it's not going anywhere. choose "unlock to move" in its details to move it.`,
  nowOnWall: (name: string, letter: string) => `${name} is now on wall ${letter}. undo puts it back.`,
  moved: (name: string) => `move ${name}`,
  changed: (name: string) => `change ${name}`,
  resized: (name: string) => `resize ${name}`,
  added: (name: string) => `add ${name}`,
  copied: (name: string, paste: string) => `${name} copied. press ${paste} to add another.`,
  pasted: (what: string, letter: string) => `plop. another ${what}! it's on wall ${letter}. undo takes it away.`,
  noSpace: (what: string) => `no wall has enough free space for another ${what.toLowerCase()}. move or remove something first.`,
  removed: (name: string) => `remove ${name}`,
  hidden: (name: string) => `hide ${name}`,
  shown: (name: string) => `show ${name}`,
  locked: (name: string) => `lock ${name}`,
  unlocked: (name: string) => `unlock ${name}`,
};
