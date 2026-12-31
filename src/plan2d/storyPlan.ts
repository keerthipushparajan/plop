import { bounds, floorOutline, onWall, walls, type Point } from '../core/room/geometry';
import { footprintCorners, type Footprint } from '../core/room/products';
import type { Opening, PlacedProduct, RoomShape } from '../core/room/schema';

// DECK-01.5: the small floor plan on a slide, as one SVG picture that also goes into the file, so
// its colours are written into it. Plan y points up and SVG y down, so points are at (x, -y).

export interface PlanColours { floor: string; wall: string; line: string; faint: string; mark: string; paper: string }
export interface PlanThing { placed: PlacedProduct; footprint: Footprint; colour: string }
export interface StoryPlan {
  shape: RoomShape;
  openings: readonly Opening[];
  things: readonly PlanThing[];
  /** Things to point out. */
  fresh: readonly string[];
  /** Where the thing that moved was. */
  was: PlanThing | null;
}

const WALL_MM = 90, MARGIN_MM = 180;
const at = (p: Point) => `${Math.round(p[0])} ${Math.round(-p[1])}`;
const path = (points: readonly Point[]) => `M${points.map(at).join('L')}`;

export function storyPlanSvg(plan: StoryPlan, c: PlanColours): { svg: string; width: number; height: number } {
  const floor = floorOutline(plan.shape), ws = walls(plan.shape), box = bounds(floor);
  const w = Math.round(box.maxX - box.minX + MARGIN_MM * 2), h = Math.round(box.maxY - box.minY + MARGIN_MM * 2), thin = Math.max(w, h) / 260;
  const doors = plan.openings.filter((o) => !o.hidden).map((o) => {
    const wall = ws[o.wall];
    if (!wall) return '';
    const [a, b] = [o.fromCornerMm, o.fromCornerMm + o.widthMm], out = -WALL_MM / 2;
    const gap = `<path d="${path([onWall(wall, a, out), onWall(wall, b, out)])}" stroke="${c.paper}" stroke-width="${WALL_MM + 4}"/>`;
    if (o.kind === 'window') return `${gap}<path d="${path([onWall(wall, a, out), onWall(wall, b, out)])}" stroke="${c.faint}" stroke-width="${thin * 2}"/>`;
    if (o.kind !== 'door') return gap;
    const hinge = o.hinge === 'left' ? a : b, free = o.hinge === 'left' ? 1 : -1, into = o.swing === 'in' ? 1 : -1;
    const arc = Array.from({ length: 13 }, (_, i) => { const t = ((i / 12) * Math.PI) / 2; return onWall(wall, hinge + free * o.widthMm * Math.cos(t), into * o.widthMm * Math.sin(t)); });
    return `${gap}<path d="${path([...arc, onWall(wall, hinge)])}" fill="none" stroke="${c.faint}" stroke-width="${thin}"/>`;
  });
  const drawn = ({ placed: p, footprint: f, colour }: PlanThing, how: 'new' | 'was' | 'old') => {
    const see = how === 'was' || p.mount === 'ceiling', line = how === 'new' ? c.mark : how === 'was' ? c.faint : c.line;
    const look = `fill="${see ? 'none' : colour}" stroke="${line}" stroke-width="${how === 'new' ? thin * 2.6 : thin * 1.3}"${see ? ` stroke-dasharray="${thin * 5} ${thin * 4}"` : ''}`;
    if (f.round) return `<ellipse cx="0" cy="0" rx="${f.widthMm / 2}" ry="${f.depthMm / 2}" transform="translate(${at([p.xMm, p.yMm])}) rotate(${-p.turnDeg})" ${look}/>`;
    return `<path d="${path(footprintCorners([p.xMm, p.yMm], p.turnDeg, f))}Z" stroke-linejoin="round" ${look}/>`;
  };
  const isNew = (t: PlanThing) => plan.fresh.includes(t.placed.id);
  // Lower things first, so a vase shows on its table.
  const low = [...plan.things].sort((a, b) => a.placed.fromFloorMm - b.placed.fromFloorMm);
  const parts = [
    `<path d="${path(floor)}Z" fill="${c.floor}"/>`,
    ...ws.map((x) => `<path d="${path([onWall(x, -WALL_MM / 2, -WALL_MM / 2), onWall(x, x.lengthMm + WALL_MM / 2, -WALL_MM / 2)])}" stroke="${c.wall}" stroke-width="${WALL_MM}"/>`),
    ...doors,
    plan.was ? drawn(plan.was, 'was') : '',
    ...low.filter((t) => !isNew(t)).map((t) => drawn(t, 'old')), ...low.filter(isNew).map((t) => drawn(t, 'new')),
    arrow(plan, c.mark, thin),
  ];
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${Math.round(box.minX - MARGIN_MM)} ${Math.round(-box.maxY - MARGIN_MM)} ${w} ${h}">${parts.join('')}</svg>`, width: w, height: h };
}

/** From the middle of where it was to the middle of where it is. */
function arrow(plan: StoryPlan, colour: string, thin: number): string {
  const is = plan.was && plan.things.find((t) => t.placed.id === plan.was!.placed.id);
  if (!plan.was || !is) return '';
  const [ax, ay] = [plan.was.placed.xMm, plan.was.placed.yMm], dx = is.placed.xMm - ax, dy = is.placed.yMm - ay, far = Math.hypot(dx, dy), head = thin * 11;
  if (far < head * 1.5) return '';
  const u: Point = [dx / far, dy / far], tip: Point = [is.placed.xMm, is.placed.yMm], neck: Point = [tip[0] - u[0] * head, tip[1] - u[1] * head];
  const side = (k: number): Point => [neck[0] - u[1] * head * 0.55 * k, neck[1] + u[0] * head * 0.55 * k];
  return `<path data-arrow="" d="${path([[ax, ay], neck])}" stroke="${colour}" stroke-width="${thin * 3}" stroke-linecap="round"/><path d="${path([tip, side(1), side(-1)])}Z" fill="${colour}"/>`;
}
