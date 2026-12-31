import { wallLetter, walls } from '../room/geometry';
import { hangOnWall } from '../room/mount';
import { wallGaps, type Footprint } from '../room/products';
import { paintNameShown } from '../room/readyColours';
import type { PlacedProduct, RoomDesign, RoomShape } from '../room/schema';
import { supportOf, type StackLook } from '../room/stack';
import type { Happened } from './story';
import { deckWords as t } from './words';

// DECK-01.4: the title and line plop. starts each step with.

export interface DeckRoom {
  name: string;
  shape: RoomShape;
  /** A library product as the steps need it: its name as typed, and its size. */
  look: (productId: string) => StackLook & Footprint & { name: string };
  length: (mm: number) => string;
}
export interface Words { title: string; line: string }

/** This close to a wall, it stands by that wall. */
const BY_WALL_MM = 300;

type Spot = { kind: 'wall' | 'by'; letter: string } | { kind: 'top'; name: string } | { kind: 'ceiling' } | { kind: 'room' };
function spotOf(room: DeckRoom, design: RoomDesign, p: PlacedProduct): Spot {
  const look = (x: PlacedProduct) => room.look(x.productId), f = look(p);
  if (p.mount === 'ceiling') return { kind: 'ceiling' };
  if (p.mount === 'wall') { const on = hangOnWall(room.shape, [p.xMm, p.yMm], f); return on ? { kind: 'wall', letter: wallLetter(on.wall) } : { kind: 'room' }; }
  const below = supportOf(p, design.products, look);
  if (below) return { kind: 'top', name: look(below).name };
  const near = wallGaps(room.shape, [p.xMm, p.yMm], p.turnDeg, f)[0];
  return near && near.mm <= BY_WALL_MM ? { kind: 'by', letter: near.wall } : { kind: 'room' };
}
const where = (s: Spot): string => (s.kind === 'wall' ? t.onWall(s.letter) : s.kind === 'by' ? t.byWall(s.letter) : s.kind === 'top' ? t.onTop(s.name) : s.kind === 'ceiling' ? t.fromCeiling : t.inRoom);
const place = (s: Spot): string => (s.kind === 'wall' || s.kind === 'by' ? t.spots.wall(s.letter) : s.kind === 'top' ? t.spots.top(s.name) : s.kind === 'ceiling' ? t.spots.ceiling : t.spots.room);

/** The biggest of the things that moved together: the table, rather than the vase on it. */
export const biggest = (room: DeckRoom, ids: readonly string[], design: RoomDesign): PlacedProduct | undefined => {
  const area = (p: PlacedProduct) => { const l = room.look(p.productId); return l.widthMm * l.depthMm * l.heightMm; };
  return design.products.filter((p) => ids.includes(p.id)).sort((a, b) => area(b) - area(a))[0];
};

function moveLine(room: DeckRoom, before: RoomDesign, after: RoomDesign, was: PlacedProduct, is: PlacedProduct): string {
  const a = place(spotOf(room, before, was)), b = place(spotOf(room, after, is));
  const far = Math.round(Math.hypot(was.xMm - is.xMm, was.yMm - is.yMm) / 10) * 10, up = Math.round((is.fromFloorMm - was.fromFloorMm) / 10) * 10;
  const parts = [a !== b ? t.fromTo(a, b) : far >= 50 ? t.along(room.length(far)) : ''];
  if (a === b && Math.abs(up) >= 50) parts.push(up > 0 ? t.higher(room.length(up)) : t.lower(room.length(-up)));
  const some = parts.filter(Boolean);
  return t.sentence(some.length ? some : [t.turned]);
}

function paintLine(room: DeckRoom, before: RoomDesign, after: RoomDesign): string | null {
  const by = new Map<string, string[]>(), count = walls(room.shape).length;
  const add = (key: 'floor' | 'ceiling' | number) => {
    const of = (d: RoomDesign) => (typeof key === 'number' ? d.paint.walls[key] : d.paint[key]), paint = of(after);
    if (!paint || JSON.stringify(of(before)) === JSON.stringify(paint)) return;
    const colour = `${paintNameShown(paint) || paint.hex} in ${paint.finish}`;
    by.set(colour, [...(by.get(colour) ?? []), typeof key === 'number' ? t.spots.wall(wallLetter(key)) : t[key]]);
  };
  for (let i = 0; i < count; i++) add(i);
  add('floor'); add('ceiling');
  const colours = [...by].map(([colour, on]) => {
    const onWalls = on.filter((s) => s !== t.floor && s !== t.ceiling);
    return t.painted(colour, t.names(onWalls.length === count ? [t.allWalls, ...on.slice(count)] : on));
  });
  return colours.length ? t.sentence(colours.length > 2 ? [...colours.slice(0, 2), t.andMore] : colours) : null;
}

/** The samples newly on a surface, by name. */
function newFinishes(room: DeckRoom, before: RoomDesign, after: RoomDesign): Words | null {
  const on: [string, string][] = [];
  const add = (now: { productId: string } | undefined, was: unknown, place: string) => { if (now && JSON.stringify(now) !== JSON.stringify(was)) on.push([room.look(now.productId).name, place]); };
  for (const [k, f] of Object.entries(after.finishes.walls)) add(f, before.finishes.walls[k], t.spots.wall(wallLetter(Number(k))));
  add(after.finishes.floor, before.finishes.floor, t.floor);
  add(after.finishes.ceiling, before.finishes.ceiling, t.ceiling);
  for (const a of after.finishes.areas) add(a.finish, before.finishes.areas.find((b) => b.id === a.id)?.finish, t.spots.wall(wallLetter(a.wall)));
  if (!on.length) return null;
  const names = [...new Set(on.map(([n]) => n))];
  if (names.length === 1) return { title: t.finishTitle(names[0]!), line: t.sentence([`on ${t.names([...new Set(on.map(([, p]) => p))])}`]) };
  return { title: t.finishMany, line: t.sentence([t.names(names.slice(0, 4))]) };
}

export function describe(room: DeckRoom, before: RoomDesign, after: RoomDesign, h: Happened): Words {
  const nameOf = (d: RoomDesign, id: string) => { const p = d.products.find((x) => x.id === id); return p ? room.look(p.productId).name : '?'; };
  const names = (d: RoomDesign, ids: string[]) => t.names([...ids.slice(0, 4).map((id) => nameOf(d, id)), ...(ids.length > 4 ? [t.andMore] : [])]);
  if (h.in.length === 1) {
    const p = after.products.find((x) => x.id === h.in[0])!, l = room.look(p.productId);
    return { title: t.inTitle(l.name), line: t.sentence([t.size(room.length(l.widthMm), room.length(l.depthMm), room.length(l.heightMm)), where(spotOf(room, after, p))]) };
  }
  if (h.in.length) return { title: t.inMany(h.in.length, h.in.every((id) => isLittle(room, after.products.find((p) => p.id === id)!))), line: t.sentence([names(after, h.in)]) };
  if (h.moved.length) {
    const is = biggest(room, h.moved, after)!, was = before.products.find((p) => p.id === is.id)!;
    // What stands on it comes along without being named; other things that moved are counted.
    const alone = h.moved.every((id) => id === is.id || supportOf(after.products.find((p) => p.id === id)!, after.products, (x) => room.look(x.productId)));
    return alone ? { title: t.moveTitle(room.look(is.productId).name), line: moveLine(room, before, after, was, is) } : { title: t.moveMany(h.moved.length), line: t.sentence([names(after, h.moved)]) };
  }
  if (h.out.length) return h.out.length === 1 ? { title: t.outTitle(nameOf(before, h.out[0]!)), line: t.outLine } : { title: t.outMany(h.out.length), line: t.sentence([names(before, h.out)]) };
  if (h.paint) { const line = paintLine(room, before, after); if (line) return { title: t.paintTitle, line }; }
  if (h.finishes) { const got = newFinishes(room, before, after); if (got) return got; }
  if (h.curtains) {
    const had = Object.keys(before.curtains).length, has = Object.values(after.curtains);
    if (!has.length) return { title: t.curtainDown, line: '' };
    return { title: had ? t.curtainChange : t.curtainTitle, line: t.sentence([t.names([...new Set(has.map((c) => room.look(c.fabricId).name))])]) };
  }
  if (h.light.length) return { title: t.lightTitle, line: t.sentence(h.light.slice(0, 3).flatMap((id) => { const p = after.products.find((x) => x.id === id); return p ? [t.ofLight(nameOf(after, id), p.light?.on ?? true)] : []; })) };
  if (h.flowers.length) return { title: t.flowerTitle, line: t.sentence([t.inThe(nameOf(after, h.flowers[0]!))]) };
  return { title: t.bareTitle, line: '' };
}

const LITTLE_MM = 500;
export const isLittle = (room: DeckRoom, p: PlacedProduct): boolean => { const l = room.look(p.productId); return Math.max(l.widthMm, l.depthMm, l.heightMm) <= LITTLE_MM; };
