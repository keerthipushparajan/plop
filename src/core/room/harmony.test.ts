import { describe, expect, it } from 'vitest';
import { facingFromArrow, harmonyHints, harmonyRole, type HarmonyProduct, type HarmonyRoom, type Tradition } from './harmony';
import { northOnPlan } from './light';
import type { Opening, PlacedProduct } from './schema';

// A 4200 × 3600 bedroom: x 0..4200, y -3600..0. Wall A is the top (y = 0) and faces north;
// the door is in wall C (the bottom), 400 to 1200 mm from the left. At turn 0 a bed's head is up.
const things: Record<string, HarmonyProduct> = {
  bed: { name: 'Oak bed', widthMm: 1600, depthMm: 2000, heightMm: 1000, role: 'bed' },
  wardrobe: { name: 'Wardrobe', widthMm: 1200, depthMm: 600, heightMm: 2000, role: 'wardrobe' },
  mirror: { name: 'Mirror', widthMm: 600, depthMm: 40, heightMm: 1200, role: 'mirror' },
  desk: { name: 'Desk', widthMm: 1200, depthMm: 600, heightMm: 750, role: 'desk' },
  chair: { name: 'Dining chair', widthMm: 450, depthMm: 500, heightMm: 900, role: 'seat' },
  table: { name: 'Side table', widthMm: 500, depthMm: 500, heightMm: 500, role: 'other' },
  stove: { name: 'Stove', widthMm: 600, depthMm: 600, heightMm: 900, role: 'stove' },
  rug: { name: 'Rug', widthMm: 2000, depthMm: 1400, heightMm: 10, role: 'flat' },
};
const put = (id: string, x: number, y: number, turnDeg = 0, extra: Partial<PlacedProduct> = {}): PlacedProduct =>
  ({ id: `${id}${x}`, productId: id, xMm: x, yMm: y, fromFloorMm: 0, turnDeg, mount: 'floor', dismissed: [], hidden: false, locked: false, ...extra });
const opening = (kind: Opening['kind'], wall: number, fromCornerMm: number, widthMm: number, more: Partial<Opening> = {}): Opening =>
  ({ id: `${kind}${wall}`, kind, wall, fromCornerMm, widthMm, heightMm: 2000, sillMm: 0, hinge: 'left', swing: 'in', glass: false, hidden: false, locked: false, ...more });
// Wall C runs right to left, so "from the corner" is measured from the right-hand end.
const DOOR = opening('door', 2, 3000, 800);
const room = (products: PlacedProduct[], more: Partial<HarmonyRoom> = {}): HarmonyRoom =>
  ({ shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, openings: [DOOR], fixed: [], wallAFacesDeg: 0, products, ...more });
const hints = (r: HarmonyRoom, want: Tradition = 'both') => harmonyHints(r, (id) => things[id]!, want);
const rules = (r: HarmonyRoom, want: Tradition = 'both') => hints(r, want).map((h) => h.rule);
/** Head on wall B (east), able to see the door: right by both traditions. */
const GOOD_BED = put('bed', 3200, -1700, -90);

describe('HARM-01 feng shui and vastu hints', () => {
  it('HARM-01.6 a room both traditions like has no hints', () => {
    expect(rules(room([GOOD_BED, put('wardrobe', 300, -1200, 90), put('rug', 2100, -1800)]))).toEqual([]);
  });

  it('HARM-01.8 a bed pointing north gets a vastu hint; south, east and west do not', () => {
    const facing = (deg: number) => rules(room([put('bed', 2600, -1000)], { wallAFacesDeg: deg }), 'vastu').includes('head');
    expect(facing(0)).toBe(true);
    expect([90, 180, 270].map(facing)).toEqual([false, false, false]);
  });

  it('HARM-01.7 without a direction there are no compass hints, and it never guesses; the rest still work', () => {
    const r = room([put('bed', 800, -1000), put('mirror', 20, -1000, 90, { mount: 'wall' })], { wallAFacesDeg: null });
    expect(rules(r)).toEqual(['feet', 'mirror']);
    expect(rules(r, 'vastu')).toEqual(['mirror']);
  });

  it('HARM-01.2 vastu alone and feng shui alone only give their own hints, and shared ones say both only when both are on', () => {
    const r = room([put('bed', 800, -1000), put('mirror', 20, -1000, 90, { mount: 'wall' })]);
    expect(hints(r).map((h) => `${h.rule}:${h.from}`)).toEqual(['head:vastu', 'feet:fengshui', 'mirror:both']);
    expect(hints(r, 'vastu').map((h) => `${h.rule}:${h.from}`)).toEqual(['head:vastu', 'mirror:vastu']);
    expect(hints(r, 'fengshui').map((h) => `${h.rule}:${h.from}`)).toEqual(['feet:fengshui', 'mirror:fengshui']);
  });

  it('HARM-01.9 feet out of the door: sliding the bed as far as it says fixes it', () => {
    const h = hints(room([put('bed', 800, -1000)]), 'fengshui')[0]!;
    expect(h).toMatchObject({ rule: 'feet', slide: { mm: 1200, wall: 'b' } });
    expect(rules(room([put('bed', 800 + h.slide!.mm, -1000)]), 'fengshui')).toEqual([]);
    // In a room barely wider than the bed there is nowhere to slide it.
    const narrow = { shape: { kind: 'rectangle', lengthMm: 1700, widthMm: 3600 } as const, openings: [opening('door', 2, 400, 800)] };
    expect(hints(room([put('bed', 850, -1000)], narrow), 'fengshui')[0]).toMatchObject({ rule: 'feet', slide: undefined });
  });

  it('HARM-01.9 the bed: seeing the door, a wall behind the head, and no window there', () => {
    expect(rules(room([put('bed', 3000, -2600, 180)]), 'fengshui')).toEqual(['see']);
    expect(rules(room([put('bed', 3000, -1500)]), 'fengshui')).toEqual(['noWall']);
    expect(rules(room([put('bed', 3000, -1000)], { openings: [DOOR, opening('window', 0, 2500, 1000)] }), 'fengshui')).toEqual(['window']);
    // A window further along the same wall is fine.
    expect(rules(room([put('bed', 3000, -1000)], { openings: [DOOR, opening('window', 0, 500, 1000)] }), 'fengshui')).toEqual([]);
  });

  it('HARM-01.9 in an L-shaped room, a door round the corner cannot be seen from the bed', () => {
    // Walls: A 2000, B 2000 (down), C 2000 (right), D 2000 (down), E 4000, F 4000. The door is in D.
    const shape = { kind: 'l-shape', wallsMm: [2000, 2000, 2000, 2000, 4000, 4000] } as const;
    const l = { shape: { ...shape, wallsMm: [...shape.wallsMm] }, openings: [opening('door', 3, 100, 800)] };
    expect(rules(room([put('bed', 1000, -1000)], l), 'fengshui')).toEqual(['see']);
  });

  it('HARM-01.9 a desk or chair with its back to the door; no door, no hint', () => {
    expect(rules(room([put('desk', 2100, -300)]), 'fengshui')).toEqual(['deskBack']);
    expect(rules(room([put('desk', 3000, -3300, 180)]), 'fengshui')).toEqual([]);
    expect(rules(room([put('chair', 1000, -2000, 180)]), 'fengshui')).toEqual(['seat']);
    expect(rules(room([put('chair', 1000, -2000)]), 'fengshui')).toEqual([]);
    expect(rules(room([put('chair', 1000, -2000, 180)], { openings: [] }), 'fengshui')).toEqual([]);
  });

  it('HARM-01.8 desks, wardrobes, the north-east corner, stoves and the middle of the room', () => {
    expect(rules(room([put('desk', 1000, -300)]), 'vastu')).toEqual([]);
    expect(hints(room([put('desk', 1000, -3300, 180)]), 'vastu')[0]).toMatchObject({ rule: 'deskFacing', point: 'S' });
    expect(rules(room([put('wardrobe', 3600, -300)]), 'vastu')).toEqual(['northEast']);
    expect(hints(room([put('wardrobe', 3900, -2500, -90)]), 'vastu')[0]).toMatchObject({ rule: 'wardrobe', point: 'E' });
    expect(rules(room([put('wardrobe', 300, -2500, 90)]), 'vastu')).toEqual([]);
    expect(rules(room([put('stove', 3900, -3300, 180)]), 'vastu')).toEqual([]);
    expect(rules(room([put('stove', 300, -300)]), 'vastu')).toEqual(['stove']);
    expect(rules(room([put('table', 2100, -1800)]), 'vastu')).toEqual(['middle']);
    expect(rules(room([put('rug', 2100, -1800)]), 'vastu')).toEqual([]);
  });

  it('HARM-01.8 the compass turns with the room: north-east is another corner when wall A faces east', () => {
    // Wall A faces east, so north is to the left of the plan and north-east is its top left.
    const at = (x: number, y: number) => rules(room([put('wardrobe', x, y, 180)], { wallAFacesDeg: 90 }), 'vastu');
    expect(at(700, -300)).toContain('northEast');
    expect(at(3500, -300)).not.toContain('northEast');
  });

  it('HARM-01.10 a mirror that looks past the bed or away from it is fine; a beam over the bed is not', () => {
    const mirror = (x: number, y: number, turn: number) => rules(room([GOOD_BED, put('mirror', x, y, turn, { mount: 'wall', fromFloorMm: 600 })]), 'fengshui');
    expect(mirror(20, -1700, 90)).toEqual(['mirror']);
    expect(mirror(20, -3100, 90)).toEqual([]);
    expect(mirror(1000, -20, 0)).toEqual([]);
    const beam = (fromCornerMm: number) => ({ id: 'b', kind: 'beam' as const, name: '', wall: 0, fromCornerMm, widthMm: 200, depthMm: 3600, heightMm: 200, fromFloorMm: 0, outMm: 0, hidden: false, locked: false });
    expect(rules(room([GOOD_BED], { fixed: [beam(3000)] }))).toEqual(['beam']);
    expect(rules(room([GOOD_BED], { fixed: [beam(500)] }))).toEqual([]);
  });

  it('HARM-01.4, 01.12 "not for me" keeps a hint away, hidden things are left out, and six chairs give one hint', () => {
    const bed = put('bed', 2600, -1000);
    const [h] = hints(room([bed]), 'vastu');
    expect(rules(room([{ ...bed, dismissed: [h!.key] }]), 'vastu')).toEqual([]);
    expect(rules(room([{ ...bed, hidden: true }]))).toEqual([]);
    const chairs = [800, 1300, 1800].map((x) => put('chair', x, -1500, 180));
    const found = hints(room(chairs), 'fengshui');
    expect(found).toHaveLength(1);
    expect(found[0]!.placedIds).toHaveLength(3);
  });

  it('HARM-01.12 what a product counts as comes from its shape, then its name', () => {
    const role = (name: string, drawn: Parameters<typeof harmonyRole>[1], category = 'Other') => harmonyRole({ name, category, heightMm: 800 }, drawn);
    expect(role('Desk lamp', 'lamp')).toBe('other');
    expect(role('Desk chair', 'chair')).toBe('seat');
    expect(role('Oak desk', 'table')).toBe('desk');
    expect(role('Bedside table', 'table')).toBe('other');
    expect(role('Teak almirah', 'box', 'Storage')).toBe('wardrobe');
    expect(role('Sideboard', 'box', 'Storage')).toBe('storage');
    expect(role('Gas stove', 'box')).toBe('stove');
  });

  it('HARM-01.1 turning the north arrow sets the way wall A faces, in steps of 45 degrees', () => {
    const shape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 } as const;
    expect(facingFromArrow(shape, 0)).toBe(0);
    expect(facingFromArrow(shape, 90)).toBe(270);
    expect(facingFromArrow(shape, -130)).toBe(135);
    for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) expect(facingFromArrow(shape, northOnPlan(shape, deg))).toBe(deg);
  });
});
