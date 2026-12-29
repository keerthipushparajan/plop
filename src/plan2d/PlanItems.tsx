import type { KeyboardEvent, PointerEvent } from 'react';
import { onWall, walls, type Point } from '../core/room/geometry';
import { ceilingPoint, openingProblem, type ItemRef } from '../core/room/items';
import type { FixedFeature, Opening, RoomFile, Socket } from '../core/room/schema';

// Doors, windows, archways, fixed features, sockets and lights on the plan (VIEW-01.2).
// Same conventions as PlanView: plan y is up, so points are drawn at (x, -y).

export type PlanRoom = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'sockets'>;

interface PlanItemsProps {
  room: PlanRoom;
  selected: ItemRef | null;
  onPointerDown?: (ref: ItemRef, e: PointerEvent<SVGElement>) => void;
  onKeySelect?: (ref: ItemRef) => void;
  itemName?: (ref: ItemRef) => string;
  /** FIX-01.3: beams out in the room are drawn under the products, so what stands below stays easy to pick up. */
  layer?: 'under' | 'over';
}

const isUnder = (f: FixedFeature) => f.kind === 'beam' && f.outMm > 0;

const pts = (list: Point[]) => list.map((p) => `${p[0]},${-p[1]}`).join(' ');
const at = (p: Point) => ({ x: p[0], y: -p[1] });

export function PlanItems({ room, selected, onPointerDown, onKeySelect, itemName, layer = 'over' }: PlanItemsProps) {
  const ws = walls(room.shape);
  const isSel = (kind: ItemRef['kind'], id: string) => selected?.kind === kind && selected.id === id;
  // Every item is a button for the keyboard too (CLAUDE.md 8.4).
  const down = (ref: ItemRef): Handlers => ({
    onPointerDown: onPointerDown ? (e: PointerEvent<SVGElement>) => onPointerDown(ref, e) : undefined,
    onKeyDown: onKeySelect ? (e: KeyboardEvent<SVGElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onKeySelect(ref); } } : undefined,
    tabIndex: onKeySelect ? 0 : undefined,
    role: onKeySelect ? 'button' : undefined,
    'aria-label': itemName?.(ref),
    'aria-pressed': onKeySelect ? isSel(ref.kind, ref.id) : undefined,
  });
  return (
    <g className="plan__items">
      {room.fixed.filter((f) => !f.hidden && isUnder(f) === (layer === 'under')).map((f) => <Fixed key={f.id} f={f} room={room} selected={isSel('fixed', f.id)} onPointerDown={down({ kind: 'fixed', id: f.id })} />)}
      {layer === 'over' && room.openings.filter((o) => !o.hidden && ws[o.wall]).map((o) => <OpeningMark key={o.id} o={o} room={room} selected={isSel('opening', o.id)} onPointerDown={down({ kind: 'opening', id: o.id })} />)}
      {layer === 'over' && room.sockets.filter((s) => !s.hidden).map((s) => <SocketMark key={s.id} s={s} room={room} selected={isSel('socket', s.id)} onPointerDown={down({ kind: 'socket', id: s.id })} />)}
    </g>
  );
}

type Handlers = {
  onPointerDown?: (e: PointerEvent<SVGElement>) => void;
  onKeyDown?: (e: KeyboardEvent<SVGElement>) => void;
  tabIndex?: number;
  role?: 'button';
  'aria-label'?: string;
  'aria-pressed'?: boolean;
};
type MarkProps<T> = { room: PlanRoom; selected: boolean; onPointerDown: Handlers } & T;

function Fixed({ f, room, selected, onPointerDown }: MarkProps<{ f: FixedFeature }>) {
  const w = walls(room.shape)[f.wall];
  if (!w) return null;
  const corners = [onWall(w, f.fromCornerMm, f.outMm), onWall(w, f.fromCornerMm + f.widthMm, f.outMm), onWall(w, f.fromCornerMm + f.widthMm, f.outMm + f.depthMm), onWall(w, f.fromCornerMm, f.outMm + f.depthMm)];
  // Overhead things (beams, and things high on the wall such as an AC unit) are dashed, as on drawings.
  const overhead = f.kind === 'beam' || (f.kind !== 'column' && f.kind !== 'chimney' && f.fromFloorMm >= 1500);
  return (
    <g className="plan__item" {...onPointerDown} data-testid={`fixed-${f.id}`}>
      <polygon points={pts(corners)} className={`plan__fixed${overhead ? ' is-overhead' : ''}${selected ? ' is-selected' : ''}`} />
    </g>
  );
}

function OpeningMark({ o, room, selected, onPointerDown }: MarkProps<{ o: Opening }>) {
  const w = walls(room.shape)[o.wall]!;
  const bad = openingProblem(room, o) !== null;
  const a = o.fromCornerMm;
  const b = o.fromCornerMm + o.widthMm;
  const cls = `plan__opening plan__opening--${o.kind}${selected ? ' is-selected' : ''}${bad ? ' has-problem' : ''}`;
  const gapA = onWall(w, a, -50);
  const gapB = onWall(w, b, -50);
  let detail = null;
  if (o.kind === 'window') {
    detail = [15, 50, 85].map((d) => { const p = at(onWall(w, a, -d)); const q = at(onWall(w, b, -d)); return <line key={d} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="plan__glass" />; });
  } else if (o.kind === 'door') {
    const hingeT = o.hinge === 'left' ? a : b;
    const freeT = o.hinge === 'left' ? b : a;
    const dir = o.swing === 'in' ? 1 : -1;
    const hinge = onWall(w, hingeT);
    const free = onWall(w, freeT);
    const leaf = onWall(w, hingeT, dir * o.widthMm);
    // Arc from the closed edge to the open leaf; the turn direction picks SVG's sweep flag.
    const cross = (free[0] - hinge[0]) * (leaf[1] - hinge[1]) - (free[1] - hinge[1]) * (leaf[0] - hinge[0]);
    const sweep = cross > 0 ? 0 : 1;
    detail = (
      <>
        <polygon points={pts([hinge, free, leaf])} className="plan__swing-area" />
        <line x1={at(hinge).x} y1={at(hinge).y} x2={at(leaf).x} y2={at(leaf).y} className="plan__leaf" />
        <path d={`M${at(free).x} ${at(free).y}A${o.widthMm} ${o.widthMm} 0 0 ${sweep} ${at(leaf).x} ${at(leaf).y}`} className="plan__swing" />
      </>
    );
  } else {
    detail = [0, -100].map((d) => { const p = at(onWall(w, a, d)); const q = at(onWall(w, b, d)); return <line key={d} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="plan__arch" />; });
  }
  const jambs = [a, b].map((t) => { const p = at(onWall(w, t)); const q = at(onWall(w, t, -100)); return <line key={t} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="plan__jamb" />; });
  return (
    <g className={`plan__item ${cls}`} {...onPointerDown} data-testid={`opening-${o.id}`}>
      <line x1={at(gapA).x} y1={at(gapA).y} x2={at(gapB).x} y2={at(gapB).y} className="plan__gap-cut" />
      {jambs}
      {detail}
      <polygon points={pts([onWall(w, a, -160), onWall(w, b, -160), onWall(w, b, 160), onWall(w, a, 160)])} className="plan__hit" />
    </g>
  );
}

function SocketMark({ s, room, selected, onPointerDown }: MarkProps<{ s: Socket }>) {
  let p: Point;
  if (s.place.on === 'ceiling') p = ceilingPoint(room.shape, s.place.alongMm, s.place.outMm);
  else {
    const w = walls(room.shape)[s.place.wall];
    if (!w) return null;
    p = onWall(w, s.place.fromCornerMm, 110);
  }
  const { x, y } = at(p);
  const label = s.kind === 'power' ? String(s.count) : s.kind === 'switch' ? 's' : s.kind === 'tv' ? 't' : s.kind === 'network' ? 'n' : s.kind === 'phone' ? 'p' : 'o';
  return (
    <g className={`plan__item plan__socket${s.kind === 'light' ? ' is-light' : ''}${selected ? ' is-selected' : ''}`} {...onPointerDown} data-testid={`socket-${s.id}`}>
      <circle cx={x} cy={y} r={220} className="plan__hit" />
      <circle cx={x} cy={y} r={120} className="plan__socket-ring" />
      {s.kind === 'light'
        ? <path d={`M${x - 85} ${y - 85}l170 170M${x + 85} ${y - 85}l-170 170`} className="plan__socket-cross" />
        : <text x={x} y={y} className="plan__socket-text">{label}</text>}
    </g>
  );
}
