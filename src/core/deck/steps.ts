import type { PlacedProduct, RoomDesign } from '../room/schema';
import { carriedBy, carryAlong } from '../room/stack';
import { biggest, describe, isLittle, type DeckRoom, type Words } from './describe';
import { designAt, designOf, emptyDesign, happened, type DeckEdits, type EarlierSpot, type OptionStory } from './story';
import { deckWords as t } from './words';

// DECK-01.1: the steps of a room, worked out from its story every time. First what was already
// there when plop. began noting, in a starting order the person can put right (01.3), then the
// steps as they were noted.

export interface DeckStep extends Words {
  id: string;
  /** Noted while designing, rather than part of the starting order. */
  noted: boolean;
  /** Left out by the person: no slide, though what it did still shows in the later ones. */
  off: boolean;
  before: RoomDesign;
  after: RoomDesign;
  /** Placed things to point out on the plan. */
  fresh: string[];
  /** The thing that moved, if this is a move: its slide also shows where it was. */
  moved: string | null;
  /** Starting order only: whether it can go one place earlier or later. */
  canGoUp: boolean;
  canGoDown: boolean;
}

/** Little things that go in one after the other share a slide, at most this many. */
const TOGETHER = 4;

interface Piece { id: string; what: 'look' | 'curtains' | 'in' | 'move'; ids: string[] }

/** The parts of a design that was there before plop. began noting, in the person's order. */
export function pieces(base: RoomDesign, room: DeckRoom, edits: DeckEdits): Piece[] {
  const all: Piece[] = [], bare = emptyDesign(), here = new Set(base.products.map((p) => p.id));
  const moves = edits.earlier.filter((e) => here.has(e.placedId)), split = new Set(moves.map((m) => m.placedId));
  if (JSON.stringify([base.paint, base.finishes]) !== JSON.stringify([bare.paint, bare.finishes])) all.push({ id: 'look', what: 'look', ids: [] });
  if (Object.keys(base.curtains).length) all.push({ id: 'curtains', what: 'curtains', ids: [] });
  // A thing with an earlier spot gets a step of its own, so it can be seen moving.
  const little = base.products.filter((p) => isLittle(room, p) && !split.has(p.id));
  for (const p of base.products) if (!little.includes(p)) all.push({ id: `in:${p.id}`, what: 'in', ids: [p.id] });
  for (let i = 0; i < little.length; i += TOGETHER) { const some = little.slice(i, i + TOGETHER); all.push({ id: `in:${some[0]!.id}`, what: 'in', ids: some.map((p) => p.id) }); }
  for (const m of moves) all.push({ id: m.id, what: 'move', ids: [m.placedId] });
  const at = (p: Piece) => { const i = edits.order.indexOf(p.id); return i < 0 ? Infinity : i; };
  const ordered = all.map((p, i) => ({ p, i })).sort((a, b) => (at(a.p) === at(b.p) ? a.i - b.i : at(a.p) - at(b.p))).map(({ p }) => p);
  // A thing goes in before it moves, whatever the order says.
  const out: Piece[] = [], waiting: Piece[] = [];
  for (const p of ordered) {
    if (p.what === 'move' && !out.some((o) => o.what === 'in' && o.ids.includes(p.ids[0]!))) { waiting.push(p); continue; }
    out.push(p);
    if (p.what === 'in') out.push(...waiting.filter((w) => p.ids.includes(w.ids[0]!)));
  }
  return out;
}

/** The base as it stood once these pieces had happened. */
function baseAfter(base: RoomDesign, done: readonly Piece[], all: readonly Piece[], room: DeckRoom, edits: DeckEdits): RoomDesign {
  const has = (what: Piece['what']) => done.some((p) => p.what === what), inside = new Set(done.flatMap((p) => (p.what === 'in' ? p.ids : [])));
  const look = (p: PlacedProduct) => room.look(p.productId), bare = emptyDesign();
  // Each thing stands where its next move starts, or where it ended up.
  const spots = new Map<string, EarlierSpot>();
  for (const m of all) if (m.what === 'move' && !done.includes(m) && !spots.has(m.ids[0]!)) { const e = edits.earlier.find((x) => x.id === m.id); if (e) spots.set(m.ids[0]!, e); }
  let products: PlacedProduct[] = base.products;
  for (const [id, e] of spots) {
    const from = base.products.find((p) => p.id === id)!, to = { ...from, xMm: e.xMm, yMm: e.yMm, turnDeg: e.turnDeg, fromFloorMm: e.fromFloorMm };
    const along = new Set(carriedBy(base.products, id, look).filter((c) => !spots.has(c)));
    products = carryAlong(products, along, { from, to }).map((p) => (p.id === id ? to : p));
  }
  return {
    products: products.filter((p) => inside.has(p.id)),
    ...(has('look') ? { paint: base.paint, finishes: base.finishes } : { paint: bare.paint, finishes: bare.finishes }),
    curtains: has('curtains') ? base.curtains : {},
  };
}

/** Every step of the room, the empty room first. `now` is the design as it is. */
export function deckSteps(room: DeckRoom, story: OptionStory, now: RoomDesign): DeckStep[] {
  const { base, notes, deck } = story, steps: DeckStep[] = [];
  const add = (id: string, noted: boolean, before: RoomDesign, after: RoomDesign, more: Partial<DeckStep> = {}, words?: Words) => {
    const h = happened(before, after), said = words ?? describe(room, before, after, h), own = deck.words[id];
    steps.push({
      id, noted, before, after, off: deck.off.includes(id), title: own?.title ?? said.title, line: own?.line ?? said.line,
      fresh: [...h.in, ...h.moved, ...h.light, ...h.flowers], moved: h.moved.length && !h.in.length ? biggest(room, h.moved, after)?.id ?? null : null, canGoUp: false, canGoDown: false, ...more,
    });
  };
  add('empty', !base, emptyDesign(), emptyDesign(), {}, { title: t.emptyTitle(room.name), line: t.emptyLine });

  const all = base ? pieces(base, room, deck) : [];
  const apart = (a: Piece | undefined, b: Piece | undefined) => !!a && !!b && !a.ids.some((id) => b.ids.includes(id));
  let was = emptyDesign();
  all.forEach((p, i) => {
    const is = i === all.length - 1 ? designOf(base!) : baseAfter(base!, all.slice(0, i + 1), all, room, deck);
    add(p.id, false, was, is, { canGoUp: apart(all[i - 1], p), canGoDown: apart(p, all[i + 1]) });
    was = is;
  });

  // Little things noted one after the other share a slide.
  const oneLittle = (n: number) => { const h = happened(designAt(story, n), designAt(story, n + 1)); return h.in.length === 1 && isLittle(room, designAt(story, n + 1).products.find((p) => p.id === h.in[0])!); };
  for (let n = 0; n < notes.length;) {
    let to = n + 1;
    if (oneLittle(n)) while (to < notes.length && to - n < TOGETHER && oneLittle(to)) to++;
    add(notes[n]!.id, true, designAt(story, n), to === notes.length ? designOf(now) : designAt(story, to));
    n = to;
  }
  return steps;
}

/** DECK-01.3: the order with this step one place earlier (-1) or later (1). */
export function moveStep(story: OptionStory, room: DeckRoom, id: string, by: -1 | 1): DeckEdits {
  const order = story.base ? pieces(story.base, room, story.deck).map((p) => p.id) : [], i = order.indexOf(id), j = i + by;
  if (i < 0 || j < 0 || j >= order.length) return story.deck;
  [order[i], order[j]] = [order[j]!, order[i]!];
  return { ...story.deck, order };
}

/** DECK-01.3: a spot where something stood before, shown just before its next move or its last place. */
export function addEarlier(story: OptionStory, room: DeckRoom, spot: EarlierSpot): DeckEdits {
  if (!story.base) return story.deck;
  const had = pieces(story.base, room, story.deck), deck = { ...story.deck, earlier: [...story.deck.earlier, spot] };
  const last = had.map((p) => p.ids.includes(spot.placedId)).lastIndexOf(true);
  const order = had.flatMap((p, i) => {
    if (i !== last) return [p.id];
    // It may have shared a step with other little things: now it has its own, just after them.
    const others = p.ids.filter((id) => id !== spot.placedId);
    return others.length ? [`in:${others[0]}`, `in:${spot.placedId}`, spot.id] : [p.id, spot.id];
  });
  return { ...deck, order };
}

/** Takes an earlier spot away again. */
export const dropEarlier = (deck: DeckEdits, id: string): DeckEdits => ({ ...deck, earlier: deck.earlier.filter((e) => e.id !== id), order: deck.order.filter((o) => o !== id) });

export const setWords = (deck: DeckEdits, id: string, words: Partial<Words>): DeckEdits => ({ ...deck, words: { ...deck.words, [id]: { ...deck.words[id], ...words } } });
export const setOff = (deck: DeckEdits, id: string, off: boolean): DeckEdits => ({ ...deck, off: off ? [...new Set([...deck.off, id])] : deck.off.filter((o) => o !== id) });
