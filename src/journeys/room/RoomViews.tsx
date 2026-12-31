import { useState, type MutableRefObject, type ReactNode } from 'react';
import { wallLetter, walls, type Point } from '../../core/room/geometry';
import { dragItemTo, dragOnWallTo, findItem, itemWall, reachFrom, type ItemRef } from '../../core/room/items';
import type { AreaEdges } from '../../core/room/finishArea';
import type { ShownProduct } from '../../core/room/products';
import type { RoomFile } from '../../core/room/schema';
import type { UnitSystem } from '../../core/settings';
import { formatLength } from '../../core/units';
import { PlanView, type DragPhase, type PlanContents, type PlanSelection } from '../../plan2d/PlanView';
import type { Room3D } from '../../view3d/buildRoom';
import { RoomView3D, type Drag3DTarget, type Drop3D } from '../../view3d/RoomView3D';
import type { TakePicture } from '../../view3d/roomPicture';
import type { RevealSource } from '../../view3d/reveal/revealFrom';
import { viewStrings as t } from './viewStrings';
import './views.css';

export type ViewMode = '2d' | '3d' | 'both';
type ViewRoom = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'sockets'> & Partial<Pick<Room3D, 'paint' | 'compare' | 'wallAFacesDeg' | 'finishLooks' | 'curtainLooks'>>;

/** The view switch and which wall the 3D view faces, kept by the screen that shows the views. */
export function useRoomViews(start: ViewMode = 'both') {
  // The add-a-room preview opens side by side (VIEW-01.1); the room screen opens in 3D only (VIEW-01.11).
  const [view, setView] = useState<ViewMode>(start);
  const [face, setFace] = useState({ index: 0, seq: 0 });
  // VIEW-01.9: starts shown, and stays as left while on this screen.
  const [ceilingShown, setCeilingShown] = useState(true);
  const ceiling = { shown: ceilingShown, onToggle: () => setCeilingShown((v) => !v) };
  const faceWall = (index: number) => setFace((f) => ({ index, seq: f.seq + 1 }));
  /** VIEW-02.2: selecting something turns the 3D view to face its wall. */
  const faceFor = (room: ViewRoom, s: PlanSelection) => {
    if (s?.kind === 'wall') faceWall(s.index);
    if (s?.kind === 'item') { const w = itemWall(room, s.ref); if (w !== null) faceWall(w); }
  };
  return { view, setView, face, faceWall, faceFor, ceiling };
}

/** ROOM-08.2 / 08.3: the room with an item dragged in 3D. */
export function dragIn3D<R extends ViewRoom>(room: R, ref: ItemRef, target: Drag3DTarget): R {
  return target.on === 'wall' ? dragOnWallTo(room, ref, target.alongMm, target.heightMm) : dragItemTo(room, ref, target.point as Point);
}

/** The numbers shown beside the 3D view while dragging (ROOM-08.2). */
export function dragReadout(room: ViewRoom, ref: ItemRef, units: UnitSystem): string | null {
  const item = findItem(room, ref);
  if (!item) return null;
  const f = (mm: number) => formatLength(mm, units);
  if ('place' in item) {
    return item.place.on === 'wall' ? t.readout(f(item.place.fromCornerMm), f(item.place.fromFloorMm)) : t.readoutCeiling(f(item.place.alongMm), f(item.place.outMm));
  }
  if ('outMm' in item && item.kind === 'beam') {
    // FIX-01.3: the space on each side, so the middle of the ceiling is easy to find.
    const w = walls(room.shape)[item.wall];
    return w ? t.readoutBeam(wallLetter(w.index), f(item.outMm), f(Math.max(0, Math.round(reachFrom(room.shape, w) - item.outMm - item.depthMm)))) : null;
  }
  if ('outMm' in item && item.kind === 'column') return t.readoutColumn(wallLetter(item.wall), f(item.fromCornerMm), f(item.outMm));
  if ('sillMm' in item) return item.kind === 'window' ? t.readout(f(item.fromCornerMm), f(item.sillMm)) : t.readoutAlong(f(item.fromCornerMm));
  return t.readout(f(item.fromCornerMm), f(item.fromFloorMm));
}

/** OPEN-06: the size shown beside the 3D view while a side is dragged. */
export function sizeReadout(room: ViewRoom, id: string, units: UnitSystem): string | null {
  const o = room.openings.find((x) => x.id === id);
  return o ? t.readoutSize(formatLength(o.widthMm, units), formatLength(o.heightMm, units)) : null;
}

interface RoomViewsProps {
  room: ViewRoom;
  views: ReturnType<typeof useRoomViews>;
  unitSystem: UnitSystem;
  lengths: 'all' | 'selected' | 'none';
  selection: PlanSelection;
  onSelect: (s: PlanSelection) => void;
  itemName: (ref: ItemRef) => string;
  onDrag2D: (ref: ItemRef, p: Point, phase: DragPhase) => void;
  onDrag3D: (ref: ItemRef, target: Drag3DTarget, phase: DragPhase) => void;
  /** FIN-05.7: an edge of the selected wall's area dragged in 3D. */
  onDragArea?: (wall: number, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => void;
  /** OPEN-06: a side of the selected door, window or archway dragged in 3D. */
  onResizeOpening?: (id: string, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => void;
  readout: string | null;
  label: string;
  /** Shown at the left of the switch bar, if any. */
  caption?: string;
  /** PLACE-01: products placed in the room, and dragging or dropping them. */
  products?: readonly ShownProduct[];
  onDragProduct?: (id: string, p: Point, phase: DragPhase, alt: boolean, heightMm?: number) => void;
  onDropProduct?: (productId: string, p: Point) => void;
  /** PLACE-01.2: dropped in 3D, onto the floor, a wall or the ceiling, whichever suits the product. */
  onDropProduct3D?: (productId: string, at: Drop3D) => void;
  /** PLACE-02.0: shown on the plan while a product is dragged. */
  planReadout?: string | null;
  /** ROOM-03.6: slide a wall on the plan (add a room, shape step). */
  onMoveWall?: (index: number, distanceMm: number, phase: DragPhase) => void;
  /** HARM-01.1: the north arrow on the plan, turned by hand or clicked. */
  onTurnNorth?: (wallAFacesDeg: number, phase: DragPhase) => void;
  onNorth?: () => void;
  /** LIGHT-02.1: the time of day for the 3D view, and the Time of day box for its corner. */
  hour?: number;
  timeBox?: ReactNode;
  /** COST-04.3: how Compare gets a picture of each design option from the 3D view. */
  takePicture?: MutableRefObject<TakePicture | null>;
  /** REND-04: the reveal! button (above a 3D view), what it lays over the views, and what it needs from the 3D view. */
  reveal?: { button: ReactNode; over: ReactNode; source: MutableRefObject<RevealSource | null> };
}

// VIEW-01.1: one click switches between the 2D plan, the 3D room and both side by side.
// Both views show the same room and the same selection.
export function RoomViews({ room, views, unitSystem, lengths, selection, onSelect, itemName, onDrag2D, onDrag3D, onDragArea, onResizeOpening, readout, label, caption, products, onDragProduct, onDropProduct, onDropProduct3D, planReadout, onMoveWall, onTurnNorth, onNorth, hour, timeBox, takePicture, reveal }: RoomViewsProps) {
  const contents: PlanContents = room;
  const { view, setView, face, faceWall } = views;
  return (
    <div className="room-views">
      <div className="room-views__bar">
        {caption && <span className="label-caps room-views__caption">{caption}</span>}
        <div className={`room-views__switch${reveal ? ' room-views__switch--first' : ''}`} role="group" aria-label={t.switchLabel}>
          {(['2d', '3d', 'both'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{t.modes[k]}</button>
          ))}
        </div>
        {view !== '2d' && reveal?.button}
      </div>
      <div className={`room-views__stage room-views__stage--${view}`}>
        {view !== '3d' && (
          <div className="room-views__pane">
            <span className="label-caps room-views__label">{t.plan}</span>
            <PlanView shape={room.shape} unitSystem={unitSystem} lengths={lengths} selection={selection} onSelect={onSelect} label={label} contents={contents} itemName={itemName} onDragItem={onDrag2D}
              products={products} onDragProduct={onDragProduct} onDropProduct={onDropProduct} onMoveWall={onMoveWall} wallAFacesDeg={room.wallAFacesDeg} onTurnNorth={onTurnNorth} onNorth={onNorth} />
            {planReadout && <div className="room-views__readout" role="status">{planReadout}</div>}
          </div>
        )}
        {view !== '2d' && (
          <div className="room-views__pane">
            <span className="label-caps room-views__label">{t.threeD}</span>
            <RoomView3D room={room} selection={selection} face={face} onFace={faceWall} onSelect={onSelect} onDragItem={onDrag3D} onDragArea={onDragArea} onResizeOpening={onResizeOpening} readout={readout} label={t.label3d(label)} ceiling={views.ceiling}
              products={products} onDragProduct={onDragProduct} onDropProduct={onDropProduct3D} hour={hour} corner={timeBox} takePicture={takePicture} reveal={reveal?.source} />
          </div>
        )}
        {reveal?.over}
      </div>
    </div>
  );
}
