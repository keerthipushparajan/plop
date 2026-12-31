import { describe, expect, it } from 'vitest';
import { addOption, openOption } from '../room/options';
import { newRoomFile, placedProductSchema, type PlacedProduct, type RoomDesign, type RoomFile } from '../room/schema';
import type { DeckRoom } from './describe';
import { addEarlier, deckSteps, dropEarlier, moveStep, setOff, setWords } from './steps';
import { designAt, designOf, nextStory, openStory, roomStorySchema, SAME_MOVE_MS, type RoomStory } from './story';

const shape = { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 } as const;
const room = newRoomFile({ id: 'r', name: 'Den', type: 'living', shape, ceilingMm: 2600, wallThicknessMm: 100, createdAt: '' });
const SIZES: Record<string, [string, number, number, number]> = { sofa: ['Velvet Sofa', 1800, 800, 700], table: ['Oak Table', 1000, 500, 450], vase: ['Vase', 120, 120, 250], cup: ['Cup', 80, 80, 100], bowl: ['Bowl', 200, 200, 90], art: ['Big Art', 1000, 40, 800] };
const deckRoom: DeckRoom = {
  name: 'Den', shape, length: (mm) => `${mm / 10} cm`,
  look: (id) => { const [name, widthMm, depthMm, heightMm] = SIZES[id]!; return { name, widthMm, depthMm, heightMm, round: false, shape: id === 'table' ? 'table' : 'box' }; },
};
const put = (id: string, xMm: number, yMm: number, more: Partial<PlacedProduct> = {}): PlacedProduct => placedProductSchema.parse({ id, productId: id, xMm, yMm, ...more });
const FAR = SAME_MOVE_MS * 10;

/** A room being designed, with a clock and undo, as the room screen does it. */
function designing(start: RoomFile = room, saved: RoomStory | null = null) {
  let n = 0, at = 0, now = start, story = openStory(saved, start, 0, () => `n${++n}`);
  const past: [RoomFile, RoomStory][] = [];
  return {
    do: (change: (r: RoomFile) => RoomFile, after = FAR) => { at += after; past.push([now, story]); const next = change(now); story = nextStory(story, now, next, at, () => `n${++n}`); now = next; },
    undo: () => { [now, story] = past.pop()!; },
    get room() { return now; },
    get story() { return story; },
    get mine() { return story.options[now.options.openId]!; },
    steps: () => deckSteps(deckRoom, story.options[now.options.openId]!, now),
  };
}
const add = (p: PlacedProduct) => (r: RoomFile): RoomFile => ({ ...r, products: [...r.products, p] });
const move = (id: string, to: Partial<PlacedProduct>) => (r: RoomFile): RoomFile => ({ ...r, products: r.products.map((p) => (p.id === id ? { ...p, ...to } : p)) });
const paint = (hex: string) => (r: RoomFile): RoomFile => ({ ...r, paint: { walls: Object.fromEntries([0, 1, 2, 3].map((k) => [k, { hex, name: '', finish: 'satin' as const, coats: 2, coverageM2: 10 }])) } });
const titles = (d: ReturnType<typeof designing>) => d.steps().map((s) => s.title);
const places = (d: RoomDesign) => d.products.map((p) => [p.id, p.xMm]);

describe('DECK-01.2 noting the steps', () => {
  it('DECK-01.2 notes products going in, moving, turning and leaving, and new paint', () => {
    const d = designing();
    d.do(paint('#BB7616'));
    d.do(add(put('sofa', 1000, -500)));
    d.do(add(put('table', 2000, -1500)));
    d.do(move('sofa', { xMm: 2000, yMm: -2600, turnDeg: 180 }));
    d.do((r) => ({ ...r, products: r.products.filter((p) => p.id !== 'table') }));
    expect(titles(d)).toEqual(['the empty Den.', 'new paint.', 'in goes the Velvet Sofa.', 'in goes the Oak Table.', 'the Velvet Sofa moves.', 'out goes the Oak Table.']);
    expect(d.steps().every((s) => s.noted)).toBe(true);
    expect(d.steps()[1]!.line).toBe('#BB7616 in satin on all the walls.');
    expect(d.steps()[4]).toMatchObject({ moved: 'sofa', line: 'from wall a to wall c.' });
    expect(designAt(d.mine)).toEqual(designOf(d.room));
  });

  it("DECK-01.2 something undone isn't a step, and redoing something else carries on from there", () => {
    const d = designing();
    d.do(add(put('sofa', 1000, -500)));
    d.do(add(put('table', 2000, -1500)));
    d.undo();
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.']);
    d.do(add(put('art', 2000, -20, { mount: 'wall', fromFloorMm: 1000 })));
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.', 'in goes the Big Art.']);
    expect(d.steps()[2]!.line).toBe('100 cm × 4 cm × 80 cm, on wall a.');
  });

  it('DECK-01.2 finding a place for something just put in, and small nudges, are not moves', () => {
    const d = designing();
    d.do(add(put('sofa', 2000, -1500)));
    d.do(move('sofa', { xMm: 1000, yMm: -500 }), 5000);
    d.do(move('sofa', { xMm: 1010 }));
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.']);
    expect(places(d.steps()[1]!.after)).toEqual([['sofa', 1010]]);
    d.do(move('sofa', { xMm: 2500 }));
    d.do(move('sofa', { xMm: 2600 }), 5000);
    d.do(move('sofa', { xMm: 2900 }), 5000);
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.', 'the Velvet Sofa moves.']);
    expect(places(d.steps()[2]!.before)).toEqual([['sofa', 1010]]);
    expect(places(d.steps()[2]!.after)).toEqual([['sofa', 2900]]);
  });

  it('DECK-01.2 trying a few colours is one step, and something tried and taken away at once is none', () => {
    const d = designing();
    d.do(paint('#111111'));
    d.do(paint('#222222'), 5000);
    d.do(add(put('sofa', 1000, -500)), 5000);
    d.do((r) => ({ ...r, products: [] }), 5000);
    expect(titles(d)).toEqual(['the empty Den.', 'new paint.']);
    expect(d.steps()[1]!.line).toContain('#222222');
    d.do((r) => ({ ...r, paint: { walls: {} } }), 5000);
    expect(titles(d)).toEqual(['the empty Den.']);
  });

  it('DECK-01.2 changing the walls or doors, hiding and locking are not steps', () => {
    const d = designing();
    d.do(add(put('sofa', 1000, -500)));
    d.do((r) => ({ ...r, ceilingMm: 2500 }));
    d.do(move('sofa', { locked: true }));
    expect(d.mine.notes).toHaveLength(1);
    expect(designAt(d.mine).products[0]!.locked).toBe(true);
  });

  it('DECK-01.2 a new option starts with the steps of the one it copies, then has its own', () => {
    const d = designing();
    d.do(add(put('sofa', 1000, -500)));
    d.do((r) => addOption(r, 'b', 'option b'));
    d.do(add(put('table', 2000, -1500)));
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.', 'in goes the Oak Table.']);
    d.do((r) => openOption(r, 'first'));
    expect(titles(d)).toEqual(['the empty Den.', 'in goes the Velvet Sofa.']);
  });

  it('DECK-01.2 the story survives being saved and opened again, and catches up with an older room', () => {
    const d = designing();
    d.do(add(put('sofa', 1000, -500)));
    d.do(add(put('table', 2000, -1500)));
    const saved = roomStorySchema.parse(JSON.parse(JSON.stringify(d.story)));
    expect(openStory(saved, d.room, 0, () => 'x')).toEqual(d.story);
    const older = { ...d.room, products: d.room.products.slice(0, 1) };
    expect(designAt(openStory(saved, older, 9e9, () => 'x').options.first!)).toEqual(designOf(older));
    // Only text, and small: no picture could be in it.
    expect(JSON.stringify(saved).length).toBeLessThan(2000);
  });
});

describe('DECK-01.3 a room designed before the steps were noted', () => {
  const old: RoomFile = { ...paint('#BB7616')(room), products: [put('sofa', 1000, -500), put('vase', 2000, -1500, { fromFloorMm: 450 }), put('table', 2000, -1500), put('cup', 2100, -1500, { fromFloorMm: 450 }), put('bowl', 300, -2500)] };
  const deckOf = (d: ReturnType<typeof designing>, deck: RoomStory['options'][string]['deck']) => deckSteps(deckRoom, { ...d.mine, deck }, d.room);

  it('DECK-01.3 offers a starting order that is never called noted, and notes what comes after', () => {
    const d = designing(old);
    expect(titles(d)).toEqual(['the empty Den.', 'new paint.', 'in goes the Velvet Sofa.', 'in goes the Oak Table.', 'in go 3 little things.']);
    expect(d.steps().some((s) => s.noted)).toBe(false);
    expect(d.steps()[4]!.line).toBe('Vase, Cup and Bowl.');
    d.do(move('sofa', { xMm: 3000 }));
    expect(d.steps().map((s) => s.noted)).toEqual([false, false, false, false, false, true]);
  });

  it('DECK-01.3 the steps can be put in order, and the pictures follow', () => {
    const d = designing(old), deck = moveStep(d.mine, deckRoom, 'in:table', -1);
    const steps = deckOf(d, deck);
    expect(steps.map((s) => s.id)).toEqual(['empty', 'look', 'in:table', 'in:sofa', 'in:vase']);
    expect(steps[2]!.after.products.map((p) => p.id)).toEqual(['table']);
    expect(steps.at(-1)!.after).toEqual(designOf(old));
    expect(moveStep({ ...d.mine, deck }, deckRoom, 'look', -1)).toEqual(deck);
  });

  it('DECK-01.3 an earlier spot goes in there and then moves, with what stands on it; it never moves before it is in', () => {
    const d = designing(old);
    const deck = addEarlier(d.mine, deckRoom, { id: 'spot', placedId: 'table', xMm: 600, yMm: -300, turnDeg: 0, fromFloorMm: 0 });
    let steps = deckOf(d, deck);
    expect(steps.map((s) => s.id)).toEqual(['empty', 'look', 'in:sofa', 'in:table', 'spot', 'in:vase']);
    expect(steps[3]!.after.products.find((p) => p.id === 'table')).toMatchObject({ xMm: 600, yMm: -300 });
    expect(steps[4]).toMatchObject({ title: 'the Oak Table moves.', moved: 'table', canGoUp: false });
    // Little things put on it before it moved were on it there too.
    steps = deckOf(d, { ...deck, order: ['look', 'in:sofa', 'in:table', 'in:vase', 'spot'] });
    expect(steps[4]!.after.products.find((p) => p.id === 'cup')).toMatchObject({ xMm: 700, yMm: -300 });
    expect(steps[5]!.title).toBe('the Oak Table moves.');
    expect(deckOf(d, { ...deck, order: ['spot', 'in:table'] }).map((s) => s.id).slice(1, 3)).toEqual(['in:table', 'spot']);
    expect(deckOf(d, dropEarlier(deck, 'spot')).map((s) => s.id)).not.toContain('spot');
  });

  it('DECK-01.3 a little thing with an earlier spot gets a step of its own', () => {
    const d = designing(old), deck = addEarlier(d.mine, deckRoom, { id: 'spot', placedId: 'vase', xMm: 3500, yMm: -2500, turnDeg: 0, fromFloorMm: 0 });
    expect(deckOf(d, deck).map((s) => s.title).slice(3)).toEqual(['in goes the Oak Table.', 'in go 2 little things.', 'in goes the Vase.', 'the Vase moves.']);
  });
});

describe('DECK-01.4 leaving out and rewording', () => {
  it('DECK-01.4 a step left out still shows in the later ones, and words can be changed', () => {
    const d = designing();
    d.do(add(put('sofa', 1000, -500)));
    d.do(add(put('table', 2000, -1500)));
    const [, sofa] = d.steps();
    let deck = setWords(setOff(d.mine.deck, sofa!.id, true), sofa!.id, { title: 'My sofa!' });
    deck = setWords(deck, sofa!.id, { line: 'At last.' });
    const steps = deckSteps(deckRoom, { ...d.mine, deck }, d.room);
    expect(steps[1]).toMatchObject({ off: true, title: 'My sofa!', line: 'At last.' });
    expect(steps[2]!.before.products).toHaveLength(1);
    expect(setOff(deck, sofa!.id, false).off).toEqual([]);
  });
});
