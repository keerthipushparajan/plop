import { useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { bounds, floorOutline, onWall, outline, wallLetter, walls, type Point, type Wall } from '../core/room/geometry';
import { northOnPlan } from '../core/room/light';
import { fixedCentre, type ItemRef } from '../core/room/items';
import type { RoomFile, RoomShape } from '../core/room/schema';
import { PlanItems } from './PlanItems';
import { PlanProducts } from './PlanProducts';
import type { ShownProduct } from '../core/room/products';
import type { UnitSystem } from '../core/settings';
import { formatPlanLength } from '../core/units';
import './plan.css';

// The 2D floor plan (VIEW-01). It only reads the room and reports clicks; it holds no state
// of its own (CLAUDE.md 5). Plan coordinates have y pointing up, SVG has y pointing down,
// so every point is drawn at (x, -y). Everything is in millimetres; the viewBox scales it.

export type PlanSelection = { kind: 'wall'; index: number } | { kind: 'walls' } | { kind: 'floor' } | { kind: 'ceiling' } | { kind: 'item'; ref: ItemRef } | { kind: 'product'; id: string } | null;
/** PROD-04.1: what a product dragged in from the find box carries. */
export const PRODUCT_DRAG_TYPE = 'application/x-plop-product';
export type DragPhase = 'start' | 'move' | 'end';
export type PlanContents = Pick<RoomFile, 'ceilingMm' | 'openings' | 'fixed' | 'sockets'>;

interface PlanViewProps {
  shape: RoomShape;
  unitSystem: UnitSystem;
  /** 'all' while adding a room; 'selected' on the room screen (calm by default). */
  lengths: 'all' | 'selected' | 'none';
  selection?: PlanSelection;
  onSelect?: (selection: PlanSelection) => void;
  /** A small drawing for room cards: no grid, labels or clicks. */
  thumbnail?: boolean;
  label: string;
  /** Doors, windows, fixed features, sockets and lights to draw on the plan. */
  contents?: PlanContents;
  /** Names for items, read out by screen readers. */
  itemName?: (ref: ItemRef) => string;
  /** ROOM-08.1: an item is being dragged to plan point `p` (millimetres, y up). */
  onDragItem?: (ref: ItemRef, p: Point, phase: DragPhase) => void;
  /** PLACE-01: products placed in the room. */
  products?: readonly ShownProduct[];
  /** PLACE-02: a product is being dragged; `p` is where the pointer is on the plan. Alt turns snapping off. */
  onDragProduct?: (id: string, p: Point, phase: DragPhase, alt: boolean) => void;
  /** PROD-04.1: a product from the find box was dropped at plan point `p`. */
  onDropProduct?: (productId: string, p: Point) => void;
  /** ROOM-03.6: a wall is being slid `distanceMm` into the room (negative: outwards), in 10 mm steps. */
  onMoveWall?: (index: number, distanceMm: number, phase: DragPhase) => void;
  /** ROOM-09.3: the bearing wall A faces, once set: a small north arrow shows in the plan's corner. */
  wallAFacesDeg?: number | null;
}

/** Pointer travel (in screen pixels) before a press on an item counts as a drag, not a click. */
const DRAG_START_PX = 4;

const svg = (p: Point) => `${p[0]},${-p[1]}`;
const WALL_DRAWN_MM = 200; // drawn twice as thick and half covered by the floor, so it sits outside

export function PlanView({ shape, unitSystem, lengths, selection = null, onSelect, thumbnail = false, label, contents, itemName, onDragItem, products, onDragProduct, onDropProduct, onMoveWall, wallAFacesDeg = null }: PlanViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ ref: ItemRef | { product: string }; x: number; y: number; started: boolean; pointer: number; grip?: Point } | null>(null);
  const [dropping, setDropping] = useState(false);
  // ROOM-03.6: a wall being slid. The screen-to-plan mapping is kept from the start of the drag,
  // because the plan re-fits itself as the room changes size.
  const wallDrag = useRef<{ index: number; inward: Point; from: Point; toPlan: DOMMatrix; pointer: number; started: boolean; x: number; y: number; last: number } | null>(null);
  const { corners, end, gapMm } = outline(shape);
  const ws = walls(shape);
  const box = bounds([...corners, end]);
  const margin = thumbnail ? 250 : 950;
  const width = box.maxX - box.minX + margin * 2;
  const height = box.maxY - box.minY + margin * 2;
  const font = Math.max(140, Math.min(220, (box.maxX - box.minX) / 22));
  const points = corners.map(svg).join(' ');
  const isWall = (i: number) => selection?.kind === 'walls' || (selection?.kind === 'wall' && selection.index === i);
  const select = (s: PlanSelection) => onSelect?.(selection && s && JSON.stringify(s) === JSON.stringify(selection) ? null : s);
  const keySelect = (s: PlanSelection) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(s); } };
  const selectedItem = selection?.kind === 'item' ? selection.ref : null;
  const labelsInside = crowdedLabels(ws, font, (i) => lengths === 'all' || (lengths === 'selected' && isWall(i)));

  // Screen pixels to plan millimetres: SVG units are millimetres with y down, so flip y.
  const toPlan = (e: { clientX: number; clientY: number }): Point | null => {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return [p.x, -p.y];
  };
  const itemDown = (ref: ItemRef, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect?.({ kind: 'item', ref });
    if (!onDragItem) return;
    drag.current = { ref, x: e.clientX, y: e.clientY, started: false, pointer: e.pointerId };
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };
  const productDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect?.({ kind: 'product', id });
    if (!onDragProduct) return;
    drag.current = { ref: { product: id }, x: e.clientX, y: e.clientY, started: false, pointer: e.pointerId };
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };
  const report = (d: NonNullable<typeof drag.current>, p: Point, phase: DragPhase, alt: boolean) => {
    if ('product' in d.ref) onDragProduct?.(d.ref.product, p, phase, alt);
    else onDragItem?.(d.ref, d.grip ? [p[0] + d.grip[0], p[1] + d.grip[1]] : p, phase);
  };
  const wallDown = (wall: Wall, e: PointerEvent<SVGElement>) => {
    const matrix = svgRef.current?.getScreenCTM();
    if (!onMoveWall || e.button !== 0 || !matrix) return;
    e.stopPropagation();
    const toPlanMatrix = matrix.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(toPlanMatrix);
    wallDrag.current = { index: wall.index, inward: wall.inward, from: [p.x, -p.y], toPlan: toPlanMatrix, pointer: e.pointerId, started: false, x: e.clientX, y: e.clientY, last: 0 };
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };
  const wallMove = (e: PointerEvent<SVGSVGElement>, phase: DragPhase) => {
    const w = wallDrag.current;
    if (!w || w.pointer !== e.pointerId) return false;
    if (phase === 'end') wallDrag.current = null;
    if (!w.started) {
      if (phase === 'end') {
        // Pressed and let go without sliding it: a plain click. (Holding the pointer for the
        // slide keeps the wall itself from hearing the click.)
        if (e.type === 'pointerup') select({ kind: 'wall', index: w.index });
        return true;
      }
      if (Math.hypot(e.clientX - w.x, e.clientY - w.y) < DRAG_START_PX) return true;
      w.started = true;
      onMoveWall?.(w.index, 0, 'start');
    }
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(w.toPlan);
    const distance = Math.round(((p.x - w.from[0]) * w.inward[0] + (-p.y - w.from[1]) * w.inward[1]) / 10) * 10;
    if (phase === 'end' || distance !== w.last) onMoveWall?.(w.index, distance, phase);
    w.last = distance;
    return true;
  };
  const pointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (wallMove(e, 'move')) return;
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (!d.started) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START_PX) return;
      d.started = true;
      // The drag starts from where the pointer went down, so the item keeps its grip point.
      const p0 = toPlan({ clientX: d.x, clientY: d.y });
      // FIX-01.3: a beam can be long, so it moves by the spot it was picked up at. So does a column (FIX-01.4).
      const held = 'kind' in d.ref && d.ref.kind === 'fixed' ? contents?.fixed.find((f) => f.id === (d.ref as ItemRef).id && (f.kind === 'beam' || f.kind === 'column')) : undefined;
      const middle = held && fixedCentre(shape, held);
      if (p0 && middle) d.grip = [middle[0] - p0[0], middle[1] - p0[1]];
      if (p0) report(d, p0, 'start', e.altKey);
    }
    const p = toPlan(e);
    if (p) report(d, p, 'move', e.altKey);
  };
  const pointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (wallMove(e, 'end')) return;
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    const p = toPlan(e);
    if (d.started && p) report(d, p, 'end', e.altKey);
  };
  const dragOver = (e: DragEvent<SVGSVGElement>) => {
    if (!onDropProduct || !e.dataTransfer.types.includes(PRODUCT_DRAG_TYPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDropping(true);
  };
  const drop = (e: DragEvent<SVGSVGElement>) => {
    setDropping(false);
    const id = e.dataTransfer.getData(PRODUCT_DRAG_TYPE);
    const p = toPlan(e);
    if (!id || !p || !onDropProduct) return;
    e.preventDefault();
    onDropProduct(id, p);
  };

  return (
    <svg
      className={`plan${thumbnail ? ' plan--thumb' : ''}${dropping ? ' plan--drop' : ''}`}
      viewBox={`${box.minX - margin} ${-box.maxY - margin} ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      role={thumbnail ? undefined : 'img'}
      aria-label={thumbnail ? undefined : label}
      aria-hidden={thumbnail || undefined}
      data-testid={thumbnail ? 'plan-thumb' : 'plan'}
      ref={svgRef}
      onPointerMove={thumbnail ? undefined : pointerMove}
      onPointerUp={thumbnail ? undefined : pointerUp}
      onPointerCancel={thumbnail ? undefined : pointerUp}
      onDragOver={thumbnail ? undefined : dragOver}
      onDragLeave={() => setDropping(false)}
      onDrop={thumbnail ? undefined : drop}
    >
      {!thumbnail && <Grid x={box.minX - margin} y={-box.maxY - margin} width={width} height={height} />}
      {gapMm > 0.5
        ? <polyline points={`${points} ${svg(end)}`} className="plan__walls" strokeWidth={WALL_DRAWN_MM} />
        : <polygon points={points} className="plan__walls" strokeWidth={WALL_DRAWN_MM} />}
      <polygon
        points={floorOutline(shape).map(svg).join(' ')}
        className={`plan__floor${selection?.kind === 'floor' ? ' is-selected' : ''}`}
        onClick={onSelect ? () => select({ kind: 'floor' }) : undefined}
      />
      {gapMm > 0.5 && <line x1={end[0]} y1={-end[1]} x2={corners[0]![0]} y2={-corners[0]![1]} className={`plan__gap${shape.kind === 'walls' && shape.openSide ? ' plan__gap--open' : ''}`} />}
      {!thumbnail && contents && (
        <PlanItems layer="under" room={{ shape, ...contents }} selected={selectedItem} itemName={itemName} onPointerDown={onSelect || onDragItem ? itemDown : undefined}
          onKeySelect={onSelect ? (ref) => onSelect({ kind: 'item', ref }) : undefined} />
      )}
      {!thumbnail && products && products.length > 0 && (
        <PlanProducts products={products} selected={selection?.kind === 'product' ? selection.id : null}
          onPointerDown={onSelect || onDragProduct ? productDown : undefined} onKeySelect={onSelect ? (id) => onSelect({ kind: 'product', id }) : undefined} />
      )}
      {!thumbnail && ws.map((w) => (
        <WallMarks
          key={w.index}
          wall={w}
          labelInside={labelsInside.has(w.index)}
          font={font}
          selected={isWall(w.index)}
          showLength={lengths === 'all' || (lengths === 'selected' && isWall(w.index))}
          unitSystem={unitSystem}
          onClick={onSelect ? () => select({ kind: 'wall', index: w.index }) : undefined}
          onKeyDown={onSelect ? keySelect({ kind: 'wall', index: w.index }) : undefined}
          onPointerDown={onMoveWall ? (e) => wallDown(w, e) : undefined}
        />
      ))}
      {!thumbnail && contents && (
        <PlanItems room={{ shape, ...contents }} selected={selectedItem} itemName={itemName} onPointerDown={onSelect || onDragItem ? itemDown : undefined}
          onKeySelect={onSelect ? (ref) => onSelect({ kind: 'item', ref }) : undefined} />
      )}
      {!thumbnail && wallAFacesDeg !== null && <NorthArrow x={box.maxX + margin * 0.6} y={-box.maxY - margin * 0.55} font={font} turnDeg={northOnPlan(shape, wallAFacesDeg)} />}
    </svg>
  );
}

/** ROOM-09.3: a small arrow pointing north, in the plan's top right corner. */
function NorthArrow({ x, y, font, turnDeg }: { x: number; y: number; font: number; turnDeg: number }) {
  const r = font * 1.1;
  const letter = (turnDeg * Math.PI) / 180;
  return (
    <g className="plan__north" data-testid="north-arrow" data-turn={Math.round(turnDeg)} aria-hidden="true">
      <path transform={`translate(${x} ${y}) rotate(${turnDeg})`} d={`M0 ${-r}L${r * 0.5} ${r * 0.7}L0 ${r * 0.35}L${-r * 0.5} ${r * 0.7}Z`} />
      <text x={x + Math.sin(letter) * r * 1.65} y={y - Math.cos(letter) * r * 1.65} fontSize={font * 0.85}>n</text>
    </g>
  );
}

function Grid({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const step = 500;
  const lines = [];
  for (let gx = Math.ceil(x / step) * step; gx < x + width; gx += step) lines.push(<line key={`x${gx}`} x1={gx} y1={y} x2={gx} y2={y + height} />);
  for (let gy = Math.ceil(y / step) * step; gy < y + height; gy += step) lines.push(<line key={`y${gy}`} x1={x} y1={gy} x2={x + width} y2={gy} />);
  return <g className="plan__grid" aria-hidden="true">{lines}</g>;
}

const LABEL_OUT_MM = 480;
const LABEL_IN_MM = 750;

/**
 * VIEW-01.2: labels never overlap unreadably. Walls round an inside corner (as in an L)
 * put their length labels next to each other; any label that would land on top of one
 * already placed moves inside the room instead.
 */
function crowdedLabels(ws: Wall[], font: number, shown: (index: number) => boolean): Set<number> {
  type Box = { x: number; y: number; hx: number; hy: number };
  const placed: Box[] = [];
  const inside = new Set<number>();
  // A label such as "1.44 m" is about 3.6 em long and 1.2 em tall, turned to run along its wall.
  const box = (p: Point, w: Wall): Box => {
    const ax = Math.abs(w.along[0]);
    const ay = Math.abs(w.along[1]);
    return { x: p[0], y: p[1], hx: font * (1.8 * ax + 0.6 * ay), hy: font * (1.8 * ay + 0.6 * ax) };
  };
  const clash = (n: Box) => placed.some((q) => Math.abs(q.x - n.x) < q.hx + n.hx && Math.abs(q.y - n.y) < q.hy + n.hy);
  for (const w of ws) {
    if (!shown(w.index)) continue;
    const out = box(onWall(w, w.lengthMm / 2, -LABEL_OUT_MM), w);
    if (clash(out)) { inside.add(w.index); placed.push(box(onWall(w, w.lengthMm / 2, LABEL_IN_MM), w)); } else placed.push(out);
  }
  return inside;
}

interface WallMarksProps {
  labelInside?: boolean;
  wall: Wall;
  font: number;
  selected: boolean;
  showLength: boolean;
  unitSystem: UnitSystem;
  onClick?: () => void;
  onKeyDown?: (e: KeyboardEvent) => void;
  /** ROOM-03.6: pressing on the wall starts sliding it. */
  onPointerDown?: (e: PointerEvent<SVGElement>) => void;
}

function WallMarks({ labelInside = false, wall, font, selected, showLength, unitSystem, onClick, onKeyDown, onPointerDown }: WallMarksProps) {
  const letter = wallLetter(wall.index);
  const mid = wall.lengthMm / 2;
  const tag = onWall(wall, mid, 360);
  const outside = (t: number, d: number) => onWall(wall, t, -d);
  const dimA = outside(0, 300);
  const dimB = outside(wall.lengthMm, 300);
  const text = labelInside ? onWall(wall, mid, LABEL_IN_MM) : outside(mid, LABEL_OUT_MM);
  const angle = (Math.atan2(-wall.along[1], wall.along[0]) * 180) / Math.PI;
  const upright = angle > 90 || angle < -90 ? angle + 180 : angle;
  return (
    <g className={`plan__wall${selected ? ' is-selected' : ''}`}>
      <polygon
        points={[onWall(wall, 0, -130), onWall(wall, wall.lengthMm, -130), onWall(wall, wall.lengthMm, 130), onWall(wall, 0, 130)].map(svg).join(' ')}
        className={`plan__wall-hit${onPointerDown ? ' is-movable' : ''}`}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        tabIndex={onClick ? 0 : undefined}
        role={onClick ? 'button' : undefined}
        aria-label={`wall ${letter}`}
        aria-pressed={onClick ? selected : undefined}
        data-testid={`wall-${letter}`}
      />
      {selected && <line x1={outside(0, 100)[0]} y1={-outside(0, 100)[1]} x2={outside(wall.lengthMm, 100)[0]} y2={-outside(wall.lengthMm, 100)[1]} className="plan__wall-selected" />}
      {showLength && (
        <g className="plan__dimension" aria-hidden="true">
          <line x1={dimA[0]} y1={-dimA[1]} x2={dimB[0]} y2={-dimB[1]} />
          <text x={text[0]} y={-text[1]} fontSize={font} transform={`rotate(${upright} ${text[0]} ${-text[1]})`} data-testid={`length-${letter}`}>
            {formatPlanLength(wall.lengthMm, unitSystem)}
          </text>
        </g>
      )}
      <g className="plan__tag" aria-hidden="true">
        <circle cx={tag[0]} cy={-tag[1]} r={font * 0.85} />
        <text x={tag[0]} y={-tag[1]} fontSize={font}>{letter}</text>
      </g>
    </g>
  );
}
