import { isTyping } from '../typing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PickedPhoto } from '../../core/bridge';
import type { Point } from '../../core/room/geometry';
import { dragItemTo, findItem, moveToWall, type ItemRef } from '../../core/room/items';
import type { ProjectSummary } from '../../core/project';
import { CEILING_LIMITS, unusualCeiling } from '../../core/room/rules';
import { asWallByWall, shapeProblem, startShape } from '../../core/room/shapes';
import type { AreaEdges } from '../../core/room/finishArea';
import { resizeOpening } from '../../core/room/resizeOpening';
import { moveWall } from '../../core/room/moveWall';
import { keepOnWalls } from '../../core/room/items';
import { walls } from '../../core/room/geometry';
import { ROOM_TYPES, type FixedFeature, type Opening, type RoomShape, type RoomSummary, type RoomType, type Socket } from '../../core/room/schema';
import type { DragPhase, PlanSelection } from '../../plan2d/PlanView';
import type { Drag3DTarget } from '../../view3d/RoomView3D';
import { dragIn3D, dragReadout, RoomViews, sizeReadout, useRoomViews } from './RoomViews';
import { Button } from '../../ui/components/Button';
import { Dialog } from '../../ui/components/Dialog';
import { CropMarks } from '../../ui/components/CropMarks';
import { LengthField } from '../../ui/components/LengthField';
import { DirectionField } from './direction/DirectionField';
import { ItemStep } from './items/ItemStep';
import { ShapeFields } from './ShapeFields';
import { itemName } from './items/strings';
import { PhotoDrop, PhotoThumbs, PhotoTips } from './photos/PhotoDrop';
import { photoStrings } from './photos/strings';
import { addRoomStrings as t, ROOM_TYPE_HINTS, ROOM_TYPE_NAMES } from './strings';
import './add-room.css';
import { matchesShortcut, SHORTCUTS } from '../../core/shortcuts';
import { useStepsHistory } from './useStepsHistory';

interface AddRoomWizardProps {
  project: ProjectSummary;
  suggestedName: string;
  onCancel: () => void;
  onCreated: (room: RoomSummary) => void;
}

const SHAPES = ['rectangle', 'l-shape', 'walls', 'drawn'] as const;

const LAST_STEP = 5;
const ITEM_STEPS = { 2: 'opening', 3: 'fixed', 4: 'socket' } as const;

// J3 Add a room (ROOM-00). Step by step with a live plan beside it. Rectangles (ROOM-01),
// L-shapes (ROOM-02) and wall-by-wall rooms (ROOM-03); drawing on the grid comes later. Back and Next
// never lose what was typed (ROOM-00.2), because every answer lives here until the room is
// made. Only the name, shape and size are needed; every later step can be skipped (ROOM-00.1).
export function AddRoomWizard({ project, suggestedName, onCancel, onCreated }: AddRoomWizardProps) {
  const [step, goToStep] = useState(0);
  // ROOM-08.7: a wall clicked in the preview with nothing selected. Each step starts with none.
  const [pickedWall, setPickedWall] = useState<number | null>(null);
  // ROOM-00.6: the furthest step opened, so Create room now can say what hasn't been looked at.
  const [furthest, setFurthest] = useState(0);
  const [asking, setAsking] = useState(false);
  const keepAdding = useCallback(() => setAsking(false), []);
  const setStep = (n: number) => { setPickedWall(null); setFurthest((f) => Math.max(f, n)); goToStep(n); };
  const [name, setName] = useState(suggestedName);
  const [type, setType] = useState<RoomType>('living');
  // One shape per kind, so switching shapes and back never loses what was typed (ROOM-00.2).
  const [kind, setKind] = useState<RoomShape['kind']>('rectangle');
  const [shapes, setShapes] = useState<Partial<Record<RoomShape['kind'], RoomShape>>>({ rectangle: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 } });
  const [ceilingMm, setCeiling] = useState(2400);
  const [items, setItems] = useState<{ openings: Opening[]; fixed: FixedFeature[]; sockets: Socket[] }>({ openings: [], fixed: [], sockets: [] });
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  // ROOM-09: the compass bearing wall A faces; null until chosen.
  const [wallAFacesDeg, setFacing] = useState<number | null>(null);
  const [selected, setSelected] = useState<ItemRef | null>(null);
  const [dragging, setDragging] = useState<ItemRef | null>(null);
  // OPEN-06: the door or window whose side is being dragged.
  const [resizing, setResizing] = useState<string | null>(null);
  const views = useRoomViews();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // APP-02.5: undo and redo while adding a room (shape, size, ceiling, items, photos).
  const design = useMemo(() => ({ kind, shapes, ceilingMm, items, photos, wallAFacesDeg }), [kind, shapes, ceilingMm, items, photos, wallAFacesDeg]);
  const restore = useCallback((d: typeof design) => { setKind(d.kind); setShapes(d.shapes); setCeiling(d.ceilingMm); setItems(d.items); setPhotos(d.photos); setFacing(d.wallAFacesDeg); }, []);
  const history = useStepsHistory(design, restore);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Typing in a box keeps its own undo.
      if (asking || isTyping(e.target)) return;
      const p = window.plop.platform;
      if (matchesShortcut(e, SHORTCUTS.undo, p)) { e.preventDefault(); history.undo(); }
      else if (matchesShortcut(e, SHORTCUTS.redo, p) || matchesShortcut(e, SHORTCUTS.redoAlt, p)) { e.preventDefault(); history.redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history, asking]);
  const shape = shapes[kind]!;
  const problem = shapeProblem(shape);
  const setShape = (next: RoomShape) => setShapes((cur) => ({ ...cur, [next.kind]: next }));
  const pickShape = (k: RoomShape['kind']) => {
    if (!shapes[k]) {
      const rect = shapes.rectangle as Extract<RoomShape, { kind: 'rectangle' }>;
      setShape(k === 'walls' ? asWallByWall(shape) : startShape(k, rect.lengthMm, rect.widthMm));
    }
    setKind(k);
  };
  const room = { shape, ceilingMm, type, wallAFacesDeg, ...items };
  const named = name.trim() !== '';
  const hint = ROOM_TYPE_HINTS[type];
  const itemStep = (ITEM_STEPS as Record<number, 'opening' | 'fixed' | 'socket'>)[step];

  // ROOM-08.1: dragging in the preview moves the item and its typed numbers follow.
  const drag = (ref: ItemRef, p: Point) => {
    setItems((cur) => {
      const moved = dragItemTo({ shape, ...cur }, ref, p);
      return { openings: moved.openings, fixed: moved.fixed, sockets: moved.sockets };
    });
  };
  const drag3D = (ref: ItemRef, target: Drag3DTarget, phase: DragPhase) => {
    setItems((cur) => {
      const moved = dragIn3D({ shape, ceilingMm, ...cur }, ref, target);
      return { openings: moved.openings, fixed: moved.fixed, sockets: moved.sockets };
    });
    setDragging(phase === 'end' ? null : ref);
  };
  const resizeSide = (id: string, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => {
    setItems((cur) => {
      const { openings, fixed, sockets } = resizeOpening({ shape, ceilingMm, ...cur }, id, edges, alongMm, heightMm);
      return { openings, fixed, sockets };
    });
    setResizing(phase === 'end' ? null : id);
  };
  // ROOM-03.6: sliding a wall on the plan; the typed lengths follow. Each step starts from the
  // shape at the start of the drag, so a refused move (a wall too short) just stops there.
  const wallDragFrom = useRef<RoomShape | null>(null);
  const slideWall = (index: number, distanceMm: number, phase: DragPhase) => {
    if (phase === 'start') wallDragFrom.current = shape;
    const from = wallDragFrom.current ?? shape;
    const moved = moveWall(from, index, distanceMm);
    if (moved) setShape(moved);
    if (phase === 'end') wallDragFrom.current = null;
  };
  const canSlideWalls = step === 1 && shape.kind !== 'l-shape';
  const selectInPlan = (s: PlanSelection) => {
    // ROOM-08.7: clicking a wall picks it for the selected door, feature or socket; with nothing
    // selected, the next thing added starts there (or, in the shape step, it's the wall whose direction is asked).
    if (s?.kind === 'wall' && itemStep && selected?.kind === itemStep) {
      const moved = moveToWall(room, selected, s.index);
      // Things on the ceiling stay there, and a wall it's already on changes nothing.
      if (findItem(moved, selected) !== findItem(room, selected)) {
        setItems({ openings: moved.openings, fixed: moved.fixed, sockets: moved.sockets });
        views.faceFor(moved, { kind: 'item', ref: selected });
      }
      return;
    }
    setPickedWall(s?.kind === 'wall' && (itemStep || step === 1) ? s.index : null);
    setSelected(s?.kind === 'item' ? s.ref : null);
    if (s?.kind === 'item') views.faceFor(room, s);
  };
  const selectItem = (ref: ItemRef | null) => { setSelected(ref); setPickedWall(null); if (ref) views.faceFor(room, { kind: 'item', ref }); };
  const addPhotos = (picked: PickedPhoto[]) => setPhotos((cur) => [...cur, ...picked.filter((p) => !cur.some((c) => c.path === p.path))]);

  const create = async () => {
    setAsking(false);
    setBusy(true);
    setFailed(false);
    try {
      // OPEN-04.2: anything on a wall that no longer exists moves to the last wall.
      const n = walls(shape).length;
      const sockets = items.sockets.map((s) => (s.place.on === 'wall' && s.place.wall >= n ? { ...s, place: { ...s.place, wall: n - 1 } } : s));
      onCreated(await window.plop.rooms.create(project.folder, {
        name: name.trim(), type, shape, ceilingMm, openings: keepOnWalls(items.openings, n), fixed: keepOnWalls(items.fixed, n), sockets, photos: photos.map((p) => p.path), wallAFacesDeg,
      }));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="add-room" data-testid="add-room">
      <nav className="add-room__rail" aria-label={t.title}>
        <h1>{t.title}</h1>
        <ol>
          {t.steps.map((label, i) => (
            <li key={label}>
              <button type="button" aria-current={i === step ? 'step' : undefined} className={i < step ? 'is-done' : ''} disabled={(i > 0 && !named) || (i > 1 && problem !== null)} onClick={() => setStep(i)}>
                <span className="add-room__num">{i < step ? '✓' : i + 1}</span>{label}
              </button>
            </li>
          ))}
        </ol>
        <div className="add-room__history">
          <button type="button" className="room-screen__icon" aria-label={t.undo} title={t.undo} disabled={!history.canUndo} onClick={history.undo}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" /></svg>
          </button>
          <button type="button" className="room-screen__icon" aria-label={t.redo} title={t.redo} disabled={!history.canRedo} onClick={history.redo}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" /></svg>
          </button>
        </div>
        <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
      </nav>

      <form className="add-room__form" onSubmit={(e) => { e.preventDefault(); if (!named || (step >= 1 && problem)) return; if (step < LAST_STEP) setStep(step + 1); else void create(); }}>
        {step === 0 ? (
          <>
            <h2>{t.nameTitle}</h2>
            <div className="field">
              <label htmlFor="room-name">{t.name}</label>
              <input id="room-name" className="field__input" value={name} autoFocus maxLength={120} onChange={(e) => setName(e.target.value)} aria-invalid={!named} />
              {!named && <span className="field__problem" role="alert">{t.nameNeeded}</span>}
            </div>
            <fieldset className="field">
              <legend>{t.type}</legend>
              <div className="add-room__chips">
                {ROOM_TYPES.map((k) => (
                  <button key={k} type="button" className="add-room__chip" aria-pressed={k === type} onClick={() => setType(k)}>{ROOM_TYPE_NAMES[k]}</button>
                ))}
              </div>
            </fieldset>
            {hint && <p className="add-room__hint">{hint}</p>}
          </>
        ) : step === 1 ? (
          <>
            <h2>{t.shapeTitle}</h2>
            <p className="add-room__lede">{t.shapeLede}</p>
            <div className="add-room__shapes" role="group" aria-label={t.shapeTitle}>
              {SHAPES.map((k) => (
                <button key={k} type="button" className="add-room__shape" aria-pressed={k === kind} disabled={k === 'drawn'} onClick={() => k !== 'drawn' && pickShape(k)}>
                  {k === kind && <CropMarks />}
                  <strong>{t.shapes[k][0]}</strong>
                  <small>{t.shapes[k][1]}</small>
                </button>
              ))}
            </div>
            <ShapeFields key={kind} shape={shape} unitSystem={project.unitSystem} onChange={setShape} />
            <LengthField label={t.ceiling} mm={ceilingMm} unitSystem={project.unitSystem} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} live onChange={setCeiling} warn={(v) => (unusualCeiling(v) ? t.unusualCeiling : null)} />
            <DirectionField shape={shape} wallAFacesDeg={wallAFacesDeg} wall={pickedWall ?? 0} onWall={(w) => { setSelected(null); setPickedWall(w); }} onFacing={setFacing} />
          </>
        ) : itemStep ? (
          <ItemStep kind={itemStep} room={room} unitSystem={project.unitSystem} selected={selected} pickedWall={pickedWall} onSelect={selectItem}
            onRoomChange={(r) => setItems({ openings: r.openings, fixed: r.fixed, sockets: r.sockets })} />
        ) : (
          <>
            <h2>{photoStrings.title}</h2>
            <p className="add-room__lede">{photoStrings.lede}</p>
            <PhotoDrop onPicked={addPhotos} />
            <PhotoThumbs photos={photos.map((p) => ({ key: p.path, src: p.thumb, name: p.name }))} onRemove={(path) => setPhotos((cur) => cur.filter((p) => p.path !== path))} />
            <PhotoTips />
          </>
        )}
        {failed && <p className="field__problem" role="alert">{t.failed}</p>}
        <div className="add-room__foot">
          {step > 0 && <Button onClick={() => setStep(step - 1)}>{t.back}</Button>}
          <span className="add-room__spacer" />
          {step >= 1 && step < LAST_STEP && <Button variant="quiet" disabled={!named || busy || problem !== null} onClick={() => { if (furthest < LAST_STEP) setAsking(true); else void create(); }}>{t.createNow}</Button>}
          <Button type="submit" variant="main" big={step === LAST_STEP} disabled={!named || busy || (step >= 1 && problem !== null)}>{step < LAST_STEP ? t.next : t.create}</Button>
        </div>
      </form>

      <section className="add-room__preview" aria-label={t.preview}>
        <RoomViews room={room} views={views} unitSystem={project.unitSystem} lengths="all" label={t.previewLabel(name || t.title)}
          caption={step >= 2 && step <= 4 ? t.previewDrag : canSlideWalls ? t.previewWalls : t.preview}
          selection={selected ? { kind: 'item', ref: selected } : pickedWall !== null ? { kind: 'wall', index: pickedWall } : null} onSelect={selectInPlan} itemName={(ref) => itemName(room, ref)}
          onDrag2D={drag} onDrag3D={drag3D} onResizeOpening={resizeSide} readout={resizing ? sizeReadout(room, resizing, project.unitSystem) : dragging ? dragReadout(room, dragging, project.unitSystem) : null}
          onMoveWall={canSlideWalls ? slideWall : undefined} />
      </section>
      {asking && (
        <Dialog title={t.askTitle} onClose={keepAdding}>
          <p>{t.askBody(t.steps.slice(furthest + 1))}</p>
          <div className="dialog__actions">
            <Button onClick={() => void create()}>{t.askCreate}</Button>
            <Button variant="main" data-autofocus onClick={keepAdding}>{t.askKeep}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
