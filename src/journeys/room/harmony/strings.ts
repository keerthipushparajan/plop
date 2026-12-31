import type { Tradition } from '../../../core/room/harmony';

const SMOOTH = 'feng shui calls the good spot the command position: you can see the door, but you aren\'t in line with it.';
const WALL_BEHIND = 'a solid wall behind your head is said to feel steady and safe.';
const CORNER = 'the north-east is where vastu lets the morning light in, so heavy things go opposite.';

/** HARM-01: words for the feng shui and vastu hints. Suggestions, never warnings (HARM-01.4). */
export const harmonyStrings = {
  title: { both: 'feng shui and vastu.', vastu: 'vastu.', fengshui: 'feng shui.' } satisfies Record<Tradition, string>,
  tags: { both: ['vastu', 'feng shui'], vastu: ['vastu'], fengshui: ['feng shui'] } satisfies Record<Tradition, string[]>,
  calm: 'all in harmony. lovely.',
  noDirection: 'which way does this room face? vastu needs to know before it can help.',
  setDirection: 'set the direction',
  showMe: 'show me',
  why: 'why?',
  dismiss: 'not for me',
  dismissed: 'okay, hidden. undo brings it back.',
  dismissLabel: (name: string) => `hide a hint about ${name}`,
  more: (n: number) => `${n} more`,
  fewer: 'show fewer',
  /** Several of the same product share one hint. */
  several: (name: string, n: number) => `${name} ×${n}`,
  hints: {
    head: (n: string) => `the head of the ${n} points north. vastu likes south best, then east.`,
    feet: (n: string, mm: string, w: string) => (mm ? `your feet point straight out of the door. slide the ${n} ${mm} towards wall ${w}.` : 'your feet point straight out of the door. try the head on another wall.'),
    see: (n: string) => `you can't see the door from the ${n}. try the head on another wall.`,
    noWall: (n: string) => `the ${n} has no wall behind its head. push it back against one.`,
    window: (n: string) => `the head of the ${n} is under the window. a solid wall is better.`,
    mirror: (n: string) => `the ${n} faces the bed. slide it along until it doesn't show you sleeping.`,
    beam: (n: string) => `the ${n} is under a beam. slide it out if you can.`,
    deskBack: (n: string) => `at the ${n} you'd sit with your back to the door. turn it so you can see who comes in.`,
    deskFacing: (n: string, p: string) => `at the ${n} you'd face ${p}. vastu likes north or east for working.`,
    northEast: (n: string) => `the ${n} is in the north-east. vastu keeps that corner light and open. try the south or west side.`,
    wardrobe: (n: string, p: string) => `the ${n} stands on the ${p} side. vastu likes heavy storage on the south or west.`,
    stove: (n: string) => `vastu puts fire in the south-east. try the ${n} there.`,
    seat: (n: string) => `the ${n} has its back to the door. turn it so you can see who comes in.`,
    middle: (n: string) => `the ${n} is in the middle of the room. vastu likes the middle left open.`,
  },
  whys: {
    head: 'in vastu, north is the one direction to keep your head away from when you sleep.',
    feet: SMOOTH,
    see: SMOOTH,
    noWall: WALL_BEHIND,
    window: WALL_BEHIND,
    mirror: 'a mirror facing the bed is said to make for restless sleep.',
    beam: 'a beam overhead is said to feel heavy while you sleep.',
    deskBack: 'sitting with your back to the door is said to keep you a little on edge.',
    deskFacing: 'north and east are said to help you focus.',
    northEast: CORNER,
    wardrobe: 'heavy things on the south and west are said to keep a room grounded.',
    stove: 'the south-east is the corner of fire in vastu.',
    seat: 'sitting with your back to the door is said to keep you a little on edge.',
    middle: "the middle of a room is called the brahmasthan, and it's meant to breathe.",
  },
};
