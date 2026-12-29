import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney } from '../../core/money';
import type { Product } from '../../core/product/schema';
import { duplicatePlacement, fromCentre, newPlacement, snapPlacement, wallGaps, type Footprint } from '../../core/room/products';
import { hangOnWall, mountFor, startHeight, type Mount } from '../../core/room/mount';
import { copySpot, keepInside, settle } from '../../core/room/keepInside';
import { carriedBy, carryAlong, dropCarried, isStacked, surfaceAt, type StackLook } from '../../core/room/stack';
import { RemoveStackDialog } from './products/RemoveStackDialog';
import type { PlacedProduct, RoomShape } from '../../core/room/schema';
import { fitProblems, type FitProblem } from '../../core/room/fit';
import { AddProduct } from '../library/AddProduct';
import { CurtainNote } from '../library/CurtainNote';
import { curtainNoteStrings } from '../library/strings';
import { isCurtainName } from '../../core/product/words';
import { FindProduct } from './products/FindProduct';
import { BrowseProducts } from './products/BrowseProducts';
import { FitHints } from './products/FitHints';
import { ProductDetails } from './products/ProductDetails';
import { fitStrings, roomProductStrings as pt } from './products/strings';
import { markUsed, useLibrary } from './products/useLibrary';
import './products/products.css';
import { canRedo, canUndo, redo, redoLabel, run, startHistory, undo, undoLabel, type Command, type History } from '../../core/history';
import type { ProjectSummary } from '../../core/project';
import { areaMm2, wallLetter, walls, type Point } from '../../core/room/geometry';
import { dragItemTo, findItem, isLocked, moveToWall, withItem, type ItemKind, type ItemRef } from '../../core/room/items';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS, withWallLength } from '../../core/room/rules';
import type { RoomFile } from '../../core/room/schema';
import { matchesShortcut, SHORTCUTS } from '../../core/shortcuts';
import { formatLength, formatPlanLength } from '../../core/units';
import type { DragPhase, PlanSelection } from '../../plan2d/PlanView';
import type { Drag3DTarget, Drop3D } from '../../view3d/RoomView3D';
import { dragIn3D, dragReadout, RoomViews, useRoomViews } from './RoomViews';
import { Button } from '../../ui/components/Button';
import { LengthField } from '../../ui/components/LengthField';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { registerPendingSave } from '../pendingSaves';
import { AddItems, ItemDetails } from './items/ItemDetails';
import { itemName, itemStrings } from './items/strings';
import { RoomPhotos } from './photos/RoomPhotos';
import { ShapeProblemNote } from './ShapeFields';
import { shapeStrings } from './shapeStrings';
import { AngleField } from '../../ui/components/AngleField';
import { addRoomStrings, roomStrings as t } from './strings';
import './room.css';
import { onAllWalls, paintAreaMm2, paintOf, withPaint, type PaintSurface } from '../../core/room/paint';
import type { Paint } from '../../core/room/schema';
import { PaintPanel } from './paint/PaintPanel';
import { compassPoint, isLight, lightOf, OPENING_HOUR } from '../../core/room/light';
import { shapeFor } from '../../core/product/cartoon';
import type { PlacedLight } from '../../core/room/schema';
import { takesFlowers } from '../../core/room/flowers';
import { FlowerFields } from './flowers/FlowerFields';
import { LightFields } from './lights/LightFields';
import { LightsPanel, type RoomLight } from './lights/LightsPanel';
import { TimeOfDay } from './lights/TimeOfDay';
import { lightStrings as lt } from './lights/strings';
import { DirectionField } from './direction/DirectionField';
import { directionStrings } from './direction/strings';
import { paintStrings } from './paint/strings';
import { finishOf, finishOnAllWalls, withFinish, type Surface } from '../../core/room/finish';
import { areaOn, dragEdges, fitArea, type AreaEdges, intoArea, spreadArea, withArea } from '../../core/room/finishArea';
import { isSample, type SampleKind } from '../../core/product/schema';
import { FinishPanel, tabOf } from './finish/FinishPanel';
import { SurfacePanel } from './finish/SurfacePanel';
import { AddSample } from './finish/AddSample';
import { CurtainPanel } from './finish/CurtainPanel';
import { newCurtain } from '../../core/room/curtain';
import { finishStrings } from './finish/strings';

/** What the details panel shows: anything the plan can select, or the room's photos. */
type Selection = PlanSelection | { kind: 'photos' } | { kind: 'lights' } | { kind: 'direction' };

interface RoomScreenProps {
  project: ProjectSummary;
  roomFolder: string;
  onBackToProject: () => void;
  onHome: () => void;
  /** PROD-04: opens the product library (from the find box when the library is empty). */
  onLibrary: () => void;
}

/** Signed whole millimetres for the readout, e.g. "+450" or "−50" (shown in the project's units). */
const signed = (mm: number, f: (mm: number) => string) => (Math.round(mm) > 0 ? `+${f(Math.round(mm))}` : Math.round(mm) < 0 ? `−${f(-Math.round(mm))}` : f(0));
const newId = () => crypto.randomUUID();

/** APP-03.1: changes are on disk within 2 seconds after you stop editing. */
const AUTOSAVE_MS = 800;
const same = (a: RoomFile, b: RoomFile) => JSON.stringify(a) === JSON.stringify(b);

// The room screen: what's in the room | 2D plan | details. Every edit is a command, so it
// can be undone (APP-02) and is saved automatically (APP-03). The 3D view joins in step 7.
export function RoomScreen({ project, roomFolder, onBackToProject, onHome, onLibrary }: RoomScreenProps) {
  const [history, setHistory] = useState<History<RoomFile> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  // LIGHT-02.1: opens at Midday; a way of looking, so not saved and not an undo step.
  const [hour, setHour] = useState(OPENING_HOUR);
  const [dragged, setDragged] = useState<RoomFile | null>(null);
  const [dragging, setDragging] = useState<ItemRef | null>(null);
  // VIEW-01.11 (Keerthi, 14 December 2026): the room opens showing only the 3D model.
  const views = useRoomViews('3d');
  const dragBlocked = useRef(false);
  // ROOM-09: the wall whose direction is being asked about.
  const [askedWall, setAskedWall] = useState(0);
  const [showWalls, setShowWalls] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const saved = useRef<RoomFile | null>(null);
  const dismiss = useCallback(() => setToast(null), []);
  const library = useLibrary();
  // PLACE-02: while a product is dragged, where it was grabbed and what to show.
  const grab = useRef<{ dx: number; dy: number; dz: number | null; carried: string[]; stacked: boolean } | null>(null);
  // PLACE-09.2: removing something with things on it asks first.
  const [removing, setRemoving] = useState<{ placed: PlacedProduct; carried: string[] } | null>(null);
  // FIN-05.7: the area's size while one of its edges is dragged.
  const [areaReadout, setAreaReadout] = useState<string | null>(null);
  const [productReadout, setProductReadout] = useState<string | null>(null);
  // COST-05: products placed in the project's other rooms, for the project total.
  const [otherRooms, setOtherRooms] = useState<string[]>([]);
  useEffect(() => {
    void window.plop.rooms.list(project.folder).then(
      (rooms) => setOtherRooms(rooms.filter((r) => r.folder !== roomFolder).flatMap((r) => r.productIds)),
      () => setOtherRooms([]),
    );
  }, [project.folder, roomFolder]);

  useEffect(() => {
    let alive = true;
    window.plop.rooms.load(project.folder, roomFolder).then(
      (room) => { if (alive) { saved.current = room; setHistory(startHistory(room)); } },
      () => { if (alive) setLoadFailed(true); },
    );
    return () => { alive = false; };
  }, [project.folder, roomFolder]);

  // Autosave shortly after the last change (APP-03.1). Ctrl+S waits for it via saveNow.
  const room = history?.present ?? null;
  const { wantPictures } = library;
  // FIN-03.1: finish samples' photos are wanted too, for the 3D view.
  useEffect(() => { if (room) wantPictures([...room.products, ...[...Object.values(room.finishes.walls), room.finishes.floor, room.finishes.ceiling, ...room.finishes.areas.map((a) => a.finish)]
    .flatMap((f) => (f ? [{ productId: f.productId }, ...(f.second ? [{ productId: f.second.productId }] : [])] : [])),
    ...Object.values(room.curtains).flatMap((c) => [c.fabricId, c.backFabricId, c.rodId, c.endsId].flatMap((productId) => (productId ? [{ productId }] : [])))]); }, [room, wantPictures]);
  const unsaved = useRef<RoomFile | null>(null);
  const saveLatest = useCallback(async () => {
    const latest = unsaved.current;
    if (!latest) return;
    unsaved.current = null;
    try {
      saved.current = await window.plop.rooms.save(project.folder, roomFolder, latest);
    } catch {
      unsaved.current ??= latest;
      setToast({ id: Date.now(), text: t.saveFailed });
    }
  }, [project.folder, roomFolder]);
  useEffect(() => {
    if (!room) return;
    if (saved.current && same(saved.current, room)) { unsaved.current = null; return; }
    unsaved.current = room;
    const timer = setTimeout(() => void saveLatest(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [room, saveLatest]);
  // Ctrl+S writes it at once; leaving the room never drops a change.
  useEffect(() => {
    const unregister = registerPendingSave(saveLatest);
    return () => { unregister(); void saveLatest(); };
  }, [saveLatest]);

  const doCommand = useCallback((command: Command<RoomFile>) => setHistory((h) => (h ? run(h, command, same) : h)), []);
  // FIN-01: paint on a wall, the floor or the ceiling, one undoable step each.
  const [compare, setCompare] = useState<{ wall: number; hex: string } | null>(null);
  const paintPanel = (surface: PaintSurface, what: string, ownToken: string) => room && (
    <PaintPanel key={JSON.stringify(surface)} paint={paintOf(room.paint, surface)} ownHex={ownColour(ownToken)} areaMm2={paintAreaMm2(room, surface)} isWall={surface.kind === 'wall'}
      onChange={(value: Paint | undefined) => doCommand({ label: value ? paintStrings.painted(what) : paintStrings.unpainted(what), apply: (r) => ({ ...r, paint: withPaint(r.paint, surface, value) }) })}
      onAllWalls={surface.kind === 'wall' ? (value) => doCommand({ label: paintStrings.paintedAll, apply: (r) => ({ ...r, paint: onAllWalls(r.paint, r, value) }) }) : undefined}
      compare={surface.kind === 'wall' && compare?.wall === surface.index ? compare.hex : null}
      onCompare={surface.kind === 'wall' ? (hex) => setCompare(hex ? { wall: surface.index, hex } : null) : undefined} />
  );
  // FIN-03 / FIN-04: Paint, Wallpaper, and Tiles and wood tabs on each surface.
  const [addingSample, setAddingSample] = useState<{ kind: SampleKind; surface: Surface; what: string; forSecond: boolean } | null>(null);
  const samples = useMemo(() => library.products.filter((p) => !p.deleted && isSample(p)), [library.products]);
  const inSentence = (what: string) => (what.toLowerCase().startsWith('wall') ? what : `the ${what}`);
  const surfacePanel = (surface: Surface, what: string, ownToken: string) => room && (
    <SurfacePanel key={JSON.stringify(surface)} surface={surface}
      start={tabOf(library.byId.get((surface.kind === 'wall' ? areaOn(room.finishes, surface.index)?.finish : undefined)?.productId ?? finishOf(room.finishes, surface)?.productId ?? '')?.sample?.kind) ?? 'paint'}
      paint={paintPanel(surface, what, ownToken)}
      finish={(tab) => (
        <FinishPanel room={dragged ?? room} surface={surface} what={inSentence(what)} tab={tab} byId={library.byId} samples={samples} thumbs={library.thumbs} unitSystem={units}
          onChange={(value, label) => doCommand({ label, apply: (r) => ({ ...r, finishes: withFinish(r.finishes, surface, value) }) })}
          onAllWalls={surface.kind === 'wall' ? (value, label) => doCommand({ label, apply: (r) => ({ ...r, finishes: finishOnAllWalls(withArea(r.finishes, surface.index, undefined), r, value) }) }) : undefined}
          onOnlyThisWall={surface.kind === 'wall' ? (value, label) => doCommand({ label, apply: (r) => ({ ...r, finishes: { ...r.finishes, walls: { [String(surface.index)]: value } } }) }) : undefined}
          onPart={surface.kind === 'wall' ? (value, label) => { const id = newId(); doCommand({ label, apply: (r) => ({ ...r, finishes: intoArea(r.finishes, r, surface.index, value, id) }) }); } : undefined}
          onArea={surface.kind === 'wall' ? (value, label) => doCommand({ label, apply: (r) => {
            const wall = walls(r.shape).find((w) => w.index === surface.index);
            return { ...r, finishes: withArea(r.finishes, surface.index, value && wall ? fitArea(value, wall.lengthMm, r.ceilingMm) : undefined) };
          } }) : undefined}
          onSpread={surface.kind === 'wall' ? (label) => doCommand({ label, apply: (r) => ({ ...r, finishes: spreadArea(r.finishes, surface.index) }) }) : undefined}
          onAddSample={(kind, forSecond) => setAddingSample({ kind, surface, what, forSecond: !!forSecond })} />
      )} />
  );
  // FIN-09: a curtain on a window, door or archway.
  const [addingCurtainPart, setAddingCurtainPart] = useState<{ kind: SampleKind; openingId: string } | null>(null);
  const curtainPanel = (openingId: string) => {
    const opening = room?.openings.find((o) => o.id === openingId);
    if (!room || !opening) return null;
    const what = `the ${itemName(room, { kind: 'opening', id: openingId }).toLowerCase()}`;
    return (
      <CurtainPanel opening={opening} ceilingMm={room.ceilingMm} curtain={room.curtains[openingId]} what={what} byId={library.byId} samples={samples} thumbs={library.thumbs} unitSystem={units}
        onChange={(value, label) => doCommand({ label, apply: (r) => ({ ...r, curtains: value ? { ...r.curtains, [openingId]: value } : withoutKey(r.curtains, openingId) }) })}
        onAddSample={(kind) => setAddingCurtainPart({ kind, openingId })} />
    );
  };
  const doUndo = useCallback(() => {
    if (!history || !canUndo(history)) return;
    setToast({ id: Date.now(), text: t.undone(undoLabel(history)!) });
    setHistory(undo(history));
  }, [history]);
  const doRedo = useCallback(() => {
    if (!history || !canRedo(history)) return;
    setToast({ id: Date.now(), text: t.redone(redoLabel(history)!) });
    setHistory(redo(history));
  }, [history]);

  // PROD-04.3: Add product open over the room (the room's own shortcuts rest meanwhile).
  const [adding, setAdding] = useState(false);
  // PROD-04.4: Browse your products, over the room.
  const [browsing, setBrowsing] = useState(false);
  const stopBrowsing = useCallback(() => setBrowsing(false), []);
  // FIN-09.15: a curtain fabric being made from an older curtain product.
  const [fabricFrom, setFabricFrom] = useState<Product | null>(null);
  // PROD-03.8: Edit product from the room, over the room like Add product.
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // APP-02 shortcuts: Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (Cmd on Mac). Typing in a box keeps its own undo.
  useEffect(() => {
    if (adding || editingProduct || addingSample || addingCurtainPart || browsing || fabricFrom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const p = window.plop.platform;
      if (matchesShortcut(e, SHORTCUTS.undo, p)) { e.preventDefault(); doUndo(); }
      else if (matchesShortcut(e, SHORTCUTS.redo, p) || matchesShortcut(e, SHORTCUTS.redoAlt, p)) { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doUndo, doRedo, adding, editingProduct, addingSample, addingCurtainPart, browsing, fabricFrom]);

  // PLACE-02.3: arrow keys nudge the selected product 10 mm (Shift: 100 mm); Delete removes it.
  const selectedProduct = selection?.kind === 'product' ? selection.id : null;
  useEffect(() => {
    if (!selectedProduct || browsing || fabricFrom) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      const step = e.shiftKey ? 100 : 10;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const move = moves[e.key];
      if (move) {
        e.preventDefault();
        const locked = history?.present.products.find((p) => p.id === selectedProduct)?.locked;
        if (locked) { setToast({ id: Date.now(), text: pt.lockedMove(productName(selectedProduct)) }); return; }
        // PLACE-05.1 / PLACE-02.7: a wall thing slides along its wall; the rest stop at the walls.
        const nudged = (p: PlacedProduct, shape: RoomShape) => settle(shape, { ...p, xMm: p.xMm + move[0], yMm: p.yMm + move[1] }, footprint(p));
        doCommand({ label: pt.moveLabel(productName(selectedProduct)), apply: (r) => { const p = r.products.find((x) => x.id === selectedProduct); return p ? withCarried(r, p, nudged(p, r.shape)) : r; } });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const pl = history?.present.products.find((p) => p.id === selectedProduct);
        if (pl) removeProduct(pl);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // PLACE-09: what stacking needs to know about a placed product.
  const stackLook = (pl: PlacedProduct): StackLook => {
    const p = library.byId.get(pl.productId);
    return { widthMm: p?.widthMm ?? 600, depthMm: p?.depthMm ?? 600, round: p?.shape === 'round' || p?.shape === 'lamp' || p?.shape === 'plant', heightMm: p?.heightMm ?? 600, shape: p?.shape ?? 'box' };
  };
  /** PLACE-09.2: one product moves from `before` to `after`, and what stands on it comes along. */
  const withCarried = (r: RoomFile, before: PlacedProduct, after: PlacedProduct, carried?: string[]): RoomFile => {
    const ids = new Set(carried ?? carriedBy(r.products, before.id, stackLook));
    const moved = before.xMm !== after.xMm || before.yMm !== after.yMm || before.turnDeg !== after.turnDeg;
    // PLACE-02.7: what stands on it stops at the walls too.
    return { ...r, products: carryAlong(r.products, ids, { from: before, to: after }).map((x) => (x.id === after.id ? after : moved && ids.has(x.id) ? settle(r.shape, x, footprint(x)) : x)) };
  };
  const productName = (placedId: string) => {
    const pl = history?.present.products.find((p) => p.id === placedId);
    return (pl && library.byId.get(pl.productId)?.name) ?? '?';
  };

  // COST-05: the running total for this room and the whole project, in the project's currency.
  const totals = useMemo(() => {
    const ids = history?.present.products.map((p) => p.productId) ?? [];
    let other = 0;
    const sum = (list: string[]) => list.reduce((n, id) => {
      const price = library.byId.get(id)?.price;
      if (!price) return n;
      if (price.currency !== project.currency) { other += 1; return n; }
      return n + price.minor;
    }, 0);
    const roomMinor = sum(ids);
    const projectMinor = roomMinor + sum(otherRooms);
    return { room: roomMinor, project: projectMinor, other };
  }, [history, library.byId, otherRooms, project.currency]);

  // FIN-01.3: comparing a colour only lasts while its wall is selected.
  useEffect(() => { if (compare && !(selection?.kind === 'wall' && selection.index === compare.wall)) setCompare(null); }, [selection, compare]);
  const compareRoom = useMemo(() => {
    const base = dragged ?? room;
    return compare && base ? { ...base, compare } : null;
  }, [dragged, room, compare]);
  // FIN-03.1: wallpaper, tiles and wood drawn with their sample photos.
  const { finishes3D, curtains3D } = library;
  const finishLooks = useMemo(() => (room ? finishes3D((dragged ?? room).finishes) : undefined), [(dragged ?? room)?.finishes, finishes3D]); // eslint-disable-line react-hooks/exhaustive-deps
  // FIN-09: curtains drawn with their fabric photos.
  const curtainLooks = useMemo(() => (room ? curtains3D(room.curtains) : undefined), [room?.curtains, curtains3D]); // eslint-disable-line react-hooks/exhaustive-deps
  const dressedRoom = useMemo(() => {
    const base = compareRoom ?? dragged ?? room;
    return base && finishLooks ? { ...base, finishLooks, curtainLooks } : base;
  }, [compareRoom, dragged, room, finishLooks, curtainLooks]);
  if (loadFailed) return <div className="room-screen__failed"><p>{t.loadFailed}</p><Button onClick={onBackToProject}>{project.name}</Button></div>;
  if (!history || !room) return <div className="room-screen" aria-busy="true" />;

  const ws = walls(room.shape);
  const units = project.unitSystem;
  // While dragging, the plan and the typed numbers show where the item is going (ROOM-08.5).
  const shown = dragged ?? room;
  const viewRoom = dressedRoom ?? shown;
  // Selecting something turns the 3D view to face it (VIEW-02.2); clicking it again lets go.
  const pick = (s: Selection) => {
    const again = !!selection && !!s && JSON.stringify(selection) === JSON.stringify(s);
    setSelection(again ? null : s);
    if (!again && s && s.kind !== 'photos' && s.kind !== 'lights' && s.kind !== 'direction') views.faceFor(room, s);
  };
  /**
   * ROOM-08.8: a wall clicked while a panel with a Wall list is open is picked in that list. A
   * thing's own wall, and things without a list (ceiling lights), open the wall as usual.
   */
  const pickInWallList = (wall: number): boolean => {
    if (selection?.kind === 'direction') { setAskedWall(wall); views.faceWall(wall); return true; }
    if (selection?.kind !== 'item') return false;
    const { ref } = selection;
    const moved = moveToWall(room, ref, wall);
    if (findItem(moved, ref) === findItem(room, ref)) return false;
    const name = itemName(room, ref);
    if (isLocked(room, ref)) { setToast({ id: Date.now(), text: itemStrings.lockedDrag(name), stayMs: 4000 }); return true; }
    doCommand({ label: itemStrings.moved(name), apply: (r) => moveToWall(r, ref, wall) });
    views.faceWall(wall);
    setToast({ id: Date.now(), text: itemStrings.nowOnWall(name, wallLetter(wall)), stayMs: 4000 });
    return true;
  };
  const pickFromView = (s: PlanSelection) => {
    if (s?.kind === 'wall' && pickInWallList(s.index)) return;
    if (s?.kind === 'item') { setSelection(s); views.faceFor(room, s); } else if (s?.kind === 'product') setSelection(s); else pick(s);
  };
  const isSel = (s: NonNullable<Selection>) => JSON.stringify(selection) === JSON.stringify(s);
  const nameOf = (ref: ItemRef) => itemName(room, ref);

  // ROOM-08: a drag is one undo step; FIX-01.2: a locked item says so and stays put.
  const dragWith = (ref: ItemRef, phase: DragPhase, move: (r: RoomFile) => RoomFile) => {
    if (phase === 'start') {
      dragBlocked.current = isLocked(room, ref);
      if (dragBlocked.current) setToast({ id: Date.now(), text: itemStrings.lockedDrag(nameOf(ref)) });
    }
    if (dragBlocked.current) return;
    if (phase === 'end') {
      setDragged(null);
      setDragging(null);
      doCommand({ label: itemStrings.moved(nameOf(ref)), apply: move });
    } else { setDragged(move(room)); setDragging(ref); }
  };
  const dragItem = (ref: ItemRef, p: Point, phase: DragPhase) => dragWith(ref, phase, (r) => dragItemTo(r, ref, p));
  const dragItem3D = (ref: ItemRef, target: Drag3DTarget, phase: DragPhase) => dragWith(ref, phase, (r) => dragIn3D(r, ref, target));
  // FIN-05.7: an edge or corner of a wall's area, dragged; one undo step, the typed sizes follow along.
  const dragArea = (wall: number, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => {
    const w = ws[wall];
    const area = areaOn(room.finishes, wall);
    if (!w || !area) return;
    const next = dragEdges(area, edges, alongMm, heightMm, w.lengthMm, room.ceilingMm);
    if (phase === 'end') {
      setDragged(null);
      setAreaReadout(null);
      doCommand({ label: finishStrings.areaResized(t.wall(wallLetter(wall))), apply: (r) => ({ ...r, finishes: withArea(r.finishes, wall, next) }) });
      return;
    }
    const f = (mm: number) => formatLength(mm, units);
    setDragged({ ...room, finishes: withArea(room.finishes, wall, next) });
    setAreaReadout(finishStrings.areaReadout(f(next.widthMm), f(next.heightMm)));
  };
  const changeItem = (ref: ItemRef) => (item: { id: string }, label: string) => doCommand({ label, apply: (r) => withItem(r, ref, () => item) });
  const removeItem = (ref: ItemRef) => (label: string) => {
    setSelection(null);
    // FIN-09: a removed window or door takes its curtain with it.
    doCommand({ label, apply: (r) => ({ ...r, [listOf(ref.kind)]: (r[listOf(ref.kind)] as { id: string }[]).filter((i) => i.id !== ref.id), curtains: withoutKey(r.curtains, ref.id) }) });
  };
  // PLACE-01 to PLACE-04: products in the room.
  const footprint = (pl: PlacedProduct): Footprint => {
    const p = library.byId.get(pl.productId);
    return { widthMm: p?.widthMm ?? 600, depthMm: p?.depthMm ?? 600, round: p?.shape === 'round' || p?.shape === 'lamp' || p?.shape === 'plant' };
  };
  const units2 = (mm: number) => formatLength(mm, units);
  const readoutFor = (pl: PlacedProduct, snappedTo: string[], onTopOf?: string, raisedMm?: number) => {
    const [cx, cy] = fromCentre(room.shape, [pl.xMm, pl.yMm]);
    const gaps = wallGaps(room.shape, [pl.xMm, pl.yMm], pl.turnDeg, footprint(pl)).slice(0, 2)
      .map((g) => (g.mm < -0.5 ? pt.through(units2(Math.round(-g.mm)), g.wall) : pt.gap(units2(Math.max(0, Math.round(g.mm))), g.wall)));
    const lines = [pt.readout(productName(pl.id), signed(cx, units2), signed(cy, units2)), pt.gaps(gaps)];
    if (raisedMm !== undefined) lines.push(pt.offFloor(units2(raisedMm)));
    if (onTopOf) lines.push(pt.onTop(onTopOf));
    else if (snappedTo.length) lines.push(pt.snappedTo(snappedTo.join(' and ')));
    return lines.join('\n');
  };
  const priceText = (p: Product) => (p.price ? formatMoney(p.price) : null);
  const placeProduct = (product: Product, at?: Point) => {
    const base = newPlacement(newId(), product.id, room.shape, room.products, at);
    const f = { widthMm: product.widthMm, depthMm: product.depthMm, round: product.shape === 'round' || product.shape === 'lamp' || product.shape === 'plant' };
    const onFloor = at ? { ...base, ...(([x, y]) => ({ xMm: x, yMm: y }))(snapPlacement(room.shape, at, 0, f).at) } : base;
    // PLACE-05.2: wall things hang flush on the nearest wall, ceiling things hang from the ceiling.
    const mount = mountFor(product);
    const hung = mount === 'wall' ? hangOnWall(room.shape, at ?? [onFloor.xMm, onFloor.yMm], f) : null;
    // PLACE-09.1: dropped onto a table (or anything with a top), it stands on that top.
    const surface = mount === 'floor' && at ? surfaceAt(room.products, at, stackLook, new Set()) : null;
    const landed = surface
      ? { ...base, xMm: Math.round(at![0] / 10) * 10, yMm: Math.round(at![1] / 10) * 10, mount, fromFloorMm: surface.topMm }
      : { ...onFloor, mount, fromFloorMm: startHeight(mount, product, room.ceilingMm), ...(hung ? { xMm: hung.at[0], yMm: hung.at[1], turnDeg: hung.turnDeg } : {}) };
    const placed = settle(room.shape, landed, f);
    markUsed(product.id);
    doCommand({ label: pt.addLabel(product.name), apply: (r) => ({ ...r, products: [...r.products, placed] }) });
    setSelection({ kind: 'product', id: placed.id });
    // PLACE-01.3: say so, and what it adds to the total.
    setToast({ id: Date.now(), text: pt.added(product.name, priceText(product)) });
  };
  // FIN-09.14: a curtain fabric isn't put in the room as a thing; it says where to hang it.
  const fabricReady = (fabric: Product) => setToast({ id: Date.now(), text: curtainNoteStrings.ready(fabric.name), stayMs: 6000 });
  const dropProduct = (productId: string, p: Point) => { const product = library.byId.get(productId); if (product) placeProduct(product, p); };
  // PLACE-01.2: dropped in 3D, a pendant goes where the pointer meets the ceiling, a mirror where it meets a wall.
  const dropProduct3D = (productId: string, at: Drop3D) => {
    const product = library.byId.get(productId);
    if (!product) return;
    const mount = mountFor(product);
    const p = (mount === 'ceiling' ? at.ceiling : mount === 'wall' ? at.wall : null) ?? at.floor;
    if (p) placeProduct(product, p);
  };
  const dragProduct = (id: string, p: Point, phase: DragPhase, alt: boolean, heightMm?: number) => {
    const pl = room.products.find((x) => x.id === id);
    if (!pl) return;
    if (phase === 'start') {
      dragBlocked.current = pl.locked;
      // PLACE-02.6: a locked product says so instead of moving.
      if (pl.locked) setToast({ id: Date.now(), text: pt.lockedMove(productName(pl.id)) });
      grab.current = { dx: pl.xMm - p[0], dy: pl.yMm - p[1], dz: heightMm === undefined ? null : pl.fromFloorMm - heightMm, carried: carriedBy(room.products, pl.id, stackLook), stacked: isStacked(pl, room.products, stackLook) };
      return;
    }
    if (dragBlocked.current || !grab.current) return;
    const aimed: Point = [p[0] + grab.current.dx, p[1] + grab.current.dy];
    // PLACE-02.7: walls are solid, with or without Alt.
    const inside = (at: Point): Point => (pl.mount === 'wall' ? at : keepInside(room.shape, at, pl.turnDeg, footprint(pl)));
    const wanted = inside(aimed);
    // PLACE-05.1: a wall thing slides along the walls, always flush and facing into the room.
    const hung = pl.mount === 'wall' ? hangOnWall(room.shape, wanted, footprint(pl)) : null;
    // PLACE-09.1: over a table's top it goes onto the table; dragged off something, back to the floor.
    const { carried, stacked } = grab.current;
    const surface = pl.mount === 'floor' ? surfaceAt(room.products, wanted, stackLook, new Set([id, ...carried])) : null;
    const free: Point = [Math.round(wanted[0] / 10) * 10, Math.round(wanted[1] / 10) * 10];
    const result = hung ? { at: hung.at, snapped: [`wall ${wallLetter(hung.wall)}`] }
      : surface || alt ? { at: inside(free), snapped: [] } : (({ at, snapped }) => ({ at: inside(at), snapped }))(snapPlacement(room.shape, wanted, pl.turnDeg, footprint(pl)));
    const turnDeg = hung ? hung.turnDeg : pl.turnDeg;
    // PLACE-05.6: in 3D a wall thing also goes up and down with the pointer, kept between floor and ceiling.
    const tall = library.byId.get(pl.productId)?.heightMm ?? 0;
    const raised = hung && heightMm !== undefined && grab.current.dz !== null
      ? Math.min(Math.max(0, room.ceilingMm - tall), Math.max(0, Math.round((heightMm + grab.current.dz) / 10) * 10)) : null;
    const fromFloorMm = raised ?? (surface ? surface.topMm : stacked ? 0 : pl.fromFloorMm);
    const moved = { ...pl, xMm: result.at[0], yMm: result.at[1], turnDeg, fromFloorMm };
    const next = (r: RoomFile) => withCarried(r, pl, moved, carried);
    if (phase === 'end') {
      grab.current = null;
      setDragged(null);
      setProductReadout(null);
      doCommand({ label: pt.moveLabel(productName(id)), apply: next });
    } else {
      setDragged(next(room));
      setProductReadout(readoutFor(moved, result.snapped, surface ? productName(surface.below.id) : undefined, raised ?? undefined));
    }
  };
  // PLACE-05.4: Sits on Floor / Wall / Ceiling, from the product's details.
  const changeMount = (pl: PlacedProduct, mount: Mount) => {
    const product = library.byId.get(pl.productId);
    if (!product || mount === pl.mount) return;
    const hung = mount === 'wall' ? hangOnWall(room.shape, [pl.xMm, pl.yMm], footprint(pl)) : null;
    const next = { ...pl, mount, fromFloorMm: startHeight(mount, product, room.ceilingMm), ...(hung ? { xMm: hung.at[0], yMm: hung.at[1], turnDeg: hung.turnDeg } : {}) };
    changeProduct(settle(room.shape, next, footprint(pl)), pt.mountLabel(product.name, pt.mounts[mount]));
  };
  const changeProduct = (wanted: PlacedProduct, label: string) => {
    // PLACE-05.1: a wall thing given a new position by typing goes flush on the wall nearest to it.
    const before = room.products.find((x) => x.id === wanted.id);
    const moved = before && (before.xMm !== wanted.xMm || before.yMm !== wanted.yMm);
    // PLACE-02.7: a typed position, or a turn, never puts it through a wall.
    const turned = before && wanted.mount !== 'wall' && before.turnDeg !== wanted.turnDeg;
    const next = moved || turned ? settle(room.shape, wanted, footprint(wanted)) : wanted;
    doCommand({ label, apply: (r) => { const was = r.products.find((x) => x.id === next.id); return was ? withCarried(r, was, next) : r; } });
  };
  // PLACE-11: the flowers in a vase (or, once asked for, in any other Decor product).
  const flowersPanel = (pl: PlacedProduct) => {
    const product = library.byId.get(pl.productId);
    const takes = product ? takesFlowers(product) : null;
    if (!takes && !pl.flowers) return null;
    return <FlowerFields name={productName(pl.id)} flowers={pl.flowers} isVase={takes === 'vase'} onChange={(flowers, label) => changeProduct({ ...pl, flowers }, label)} />;
  };
  const duplicateProduct = (pl: PlacedProduct) => {
    // PLACE-09.2: what stands on it is copied too.
    // A copy with things on it goes right beside the original, so the two stacks never tangle.
    const carried = room.products.filter((x) => carriedBy(room.products, pl.id, stackLook).includes(x.id));
    const copyOf = (x: PlacedProduct, dx: number, dy: number): PlacedProduct => ({ ...duplicatePlacement(newId(), x), xMm: x.xMm + dx, yMm: x.yMm + dy });
    // PLACE-02.7: on whichever side the walls leave more room.
    const stepBeside = () => {
      const a = pl.turnDeg * Math.PI / 180;
      const far = footprint(pl).widthMm + 100;
      const tries = [1, -1].map((way) => settle(room.shape, { ...pl, xMm: pl.xMm + way * far * Math.cos(a), yMm: pl.yMm + way * far * Math.sin(a) }, footprint(pl)));
      const gone = (x: PlacedProduct) => Math.hypot(x.xMm - pl.xMm, x.yMm - pl.yMm);
      return gone(tries[0]!) >= gone(tries[1]!) - 1 ? tries[0]! : tries[1]!;
    };
    const spot = carried.length ? stepBeside() : copySpot(room.shape, pl, footprint(pl));
    const [dx, dy] = [spot.xMm - pl.xMm, spot.yMm - pl.yMm];
    const copy = { ...copyOf(pl, dx, dy), turnDeg: spot.turnDeg };
    const copies = [copy, ...carried.map((x) => copyOf(x, dx, dy))];
    doCommand({ label: pt.duplicateLabel(productName(pl.id)), apply: (r) => ({ ...r, products: [...r.products, ...copies] }) });
    setSelection({ kind: 'product', id: copy.id });
  };
  const removeProduct = (pl: PlacedProduct) => {
    const carried = carriedBy(room.products, pl.id, stackLook);
    if (carried.length) { setRemoving({ placed: pl, carried }); return; }
    setSelection(null);
    doCommand({ label: pt.removeLabel(productName(pl.id)), apply: (r) => ({ ...r, products: r.products.filter((x) => x.id !== pl.id) }) });
  };
  // PLACE-09.2: "Remove them too" takes everything on it; "Keep them" lowers them by its height.
  const finishRemove = (all: boolean) => {
    if (!removing) return;
    const { placed, carried } = removing;
    const gone = new Set(all ? [placed.id, ...carried] : [placed.id]);
    const heightMm = library.byId.get(placed.productId)?.heightMm ?? 0;
    setRemoving(null);
    setSelection(null);
    doCommand({ label: pt.removeLabel(productName(placed.id)), apply: (r) => (all ? { ...r, products: r.products.filter((x) => !gone.has(x.id)) } : { ...r, products: dropCarried(r.products, placed, new Set(carried), heightMm) }) });
  };
  // FIT: warnings for the room as it is (or as it will be, while dragging).
  const len0 = (mm: number) => formatLength(mm, units);
  const fw = fitStrings.words;
  const problems = fitProblems(shown, (id) => {
    const p = library.byId.get(id);
    return { name: p?.name ?? '?', widthMm: p?.widthMm ?? 600, depthMm: p?.depthMm ?? 600, heightMm: p?.heightMm ?? 600,
      round: p?.shape === 'round' || p?.shape === 'lamp' || p?.shape === 'plant', flat: p?.shape === 'rug' || (p?.heightMm ?? 600) <= 30, needsFront: !!p?.settings.includes('clear'), curtain: p?.shape === 'curtain' };
  }, {
    ...fw, wallFix: (mm) => fw.wallFix(len0(mm)), ceilingFix: (mm) => fw.ceilingFix(len0(mm)), doorFix: (mm, w) => fw.doorFix(len0(mm), w), windowFix: (mm) => fw.windowFix(len0(mm)),
  }, (id) => nameOf({ kind: 'fixed', id }));
  const warned = new Set(problems.map((p) => p.placedId));
  const shownProducts = library.shown(shown.products).map((p) => (warned.has(p.id) ? { ...p, warned: true } : p));
  const dismissProblem = (problem: FitProblem) => doCommand({
    label: fitStrings.dismissLabel(productName(problem.placedId)),
    apply: (r) => ({ ...r, products: r.products.map((p) => (p.id === problem.placedId ? { ...p, dismissed: [...p.dismissed, problem.key] } : p)) }),
  });
  const selectedPlaced = selection?.kind === 'product' ? shown.products.find((p) => p.id === selection.id) : undefined;

  // LIGHT-01: the room's lights and their bulbs.
  const bulbOf = (pl: PlacedProduct): PlacedLight | null => {
    const p = library.byId.get(pl.productId);
    return p && isLight(p, shapeFor(p)) ? lightOf(pl, p.heightMm) : null;
  };
  const roomLights: RoomLight[] = room.products.flatMap((pl) => { const bulb = bulbOf(pl); return bulb ? [{ id: pl.id, name: productName(pl.id), bulb }] : []; });
  const setBulb = (id: string, bulb: PlacedLight, label: string) => doCommand({ label, apply: (r) => ({ ...r, products: r.products.map((p) => (p.id === id ? { ...p, light: bulb } : p)) }) });
  const switchAll = (on: boolean) => doCommand({
    label: on ? lt.allOnLabel : lt.allOffLabel,
    apply: (r) => ({ ...r, products: r.products.map((p) => { const bulb = bulbOf(p); return bulb ? { ...p, light: { ...bulb, on } } : p; }) }),
  });
  const setFacing = (deg: number) => doCommand({ label: lt.facingLabel(lt.compass[compassPoint(deg)]), apply: (r) => ({ ...r, wallAFacesDeg: deg }) });

  const groups: { title: string; kind: ItemKind; ids: { id: string; hidden: boolean }[] }[] = [
    { title: itemStrings.doorsTitle, kind: 'opening', ids: room.openings },
    { title: itemStrings.fixedTitle, kind: 'fixed', ids: room.fixed },
    { title: itemStrings.socketsTitle, kind: 'socket', ids: room.sockets },
  ];
  const setWall = (index: number, mm: number) => doCommand({
    label: t.setWall(wallLetter(index), formatPlanLength(mm, units)),
    apply: (r) => ({ ...r, shape: withWallLength(r.shape, index, mm) }),
  });
  const setCorner = (index: number, deg: number) => doCommand({
    label: t.setCorner(wallLetter(index), wallLetter((index + 1) % ws.length), `${deg}°`),
    apply: (r) => (r.shape.kind === 'walls' ? { ...r, shape: { ...r.shape, walls: r.shape.walls.map((w, i) => (i === index ? { ...w, cornerDeg: deg } : w)) } } : r),
  });
  const setCeiling = (mm: number) => doCommand({ label: t.setCeiling(formatPlanLength(mm, units)), apply: (r) => ({ ...r, ceilingMm: mm }) });

  if (editingProduct) {
    return (
      <AddProduct unitSystem={units} currency={project.currency} editing={editingProduct} onCancel={() => setEditingProduct(null)}
        onSaved={(saved) => { setEditingProduct(null); void library.refresh(); if (saved.sample) fabricReady(saved); }} />
    );
  }
  if (adding) {
    return (
      <AddProduct unitSystem={units} currency={project.currency} onCancel={() => setAdding(false)}
        onSaved={(saved) => { setAdding(false); void library.refresh(); if (saved.sample) fabricReady(saved); else placeProduct(saved); }} />
    );
  }

  return (
    <div className="room-screen" data-testid="room-screen">
      <header className="room-screen__bar">
        <Wordmark size="small" />
        <nav className="room-screen__crumbs" aria-label="Where you are">
          <button type="button" onClick={onHome}>{t.allProjects}</button><span aria-hidden="true">›</span>
          <button type="button" onClick={onBackToProject}>{project.name}</button><span aria-hidden="true">›</span>
          <b>{room.name}</b>
        </nav>
        <span className="room-screen__spacer" />
        <div className="running-total" aria-label={pt.total} data-testid="running-total" title={totals.other ? pt.otherCurrency(totals.other) : undefined}>
          <span>{pt.room} <b>{formatMoney({ minor: totals.room, currency: project.currency })}</b></span>
          <span>{pt.project} <b>{formatMoney({ minor: totals.project, currency: project.currency })}</b></span>
        </div>
        <IconButton label={t.undo} title={t.undoWhat(undoLabel(history))} disabled={!canUndo(history)} onClick={doUndo} path="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />
        <IconButton label={t.redo} title={t.redoWhat(redoLabel(history))} disabled={!canRedo(history)} onClick={doRedo} path="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" />
      </header>

      <div className="room-screen__body">
        <nav className="room-screen__contents" aria-label={t.contentsTitle}>
          <p className="room-screen__intro">{t.contentsIntro}</p>
          <h2 className="label-caps">{t.theRoom}</h2>
          <button type="button" className="room-screen__group" aria-expanded={showWalls} onClick={() => setShowWalls(!showWalls)}>
            <span>{t.walls(ws.length)}</span><span aria-hidden="true">{showWalls ? '▾' : '▸'}</span>
          </button>
          {showWalls && ws.map((w) => (
            <ListItem key={w.index} selected={isSel({ kind: 'wall', index: w.index })} onClick={() => pick({ kind: 'wall', index: w.index })}>{t.wall(wallLetter(w.index))}{areaOn(room.finishes, w.index) && <span className="room-screen__hidden"> {finishStrings.partTag}</span>}</ListItem>
          ))}
          <ListItem selected={isSel({ kind: 'floor' })} onClick={() => pick({ kind: 'floor' })}>{t.floor}</ListItem>
          <ListItem selected={isSel({ kind: 'ceiling' })} onClick={() => pick({ kind: 'ceiling' })}>{t.ceiling}</ListItem>
          <ListItem selected={isSel({ kind: 'direction' })} onClick={() => pick({ kind: 'direction' })}>{directionStrings.open}</ListItem>
          <ListItem selected={isSel({ kind: 'photos' })} onClick={() => pick({ kind: 'photos' })}>{t.photos(room.photos.length)}</ListItem>
          <h2 className="label-caps">{lt.section}</h2>
          <ListItem selected={isSel({ kind: 'lights' })} onClick={() => pick({ kind: 'lights' })}>{lt.open}</ListItem>
          {groups.filter((g) => g.ids.length > 0).map((g) => (
            <div key={g.kind} role="group" aria-label={g.title}>
              <h2 className="label-caps">{g.title}</h2>
              {g.ids.map((i) => {
                const ref = { kind: g.kind, id: i.id };
                return (
                  <ListItem key={i.id} selected={isSel({ kind: 'item', ref })} onClick={() => pick({ kind: 'item', ref })}>
                    {nameOf(ref)}{g.kind === 'opening' && room.curtains[i.id] && <span className="room-screen__hidden"> {finishStrings.curtainTag}</span>}{i.hidden && <span className="room-screen__hidden"> {t.hiddenTag}</span>}
                  </ListItem>
                );
              })}
            </div>
          ))}
          {room.products.length > 0 && (
            <div role="group" aria-label={pt.productsTitle}>
              <h2 className="label-caps">{pt.productsTitle}</h2>
              {room.products.map((p) => (
                <ListItem key={p.id} selected={isSel({ kind: 'product', id: p.id })} onClick={() => pick({ kind: 'product', id: p.id })}>
                  {productName(p.id)}{p.hidden && <span className="room-screen__hidden"> {t.hiddenTag}</span>}
                  {warned.has(p.id) && <span className="room-screen__warn"><span className="visually-hidden">{fitStrings.dotLabel}</span></span>}
                </ListItem>
              ))}
            </div>
          )}
        </nav>

        <section className="room-screen__view">
          <RoomViews room={viewRoom} views={views} unitSystem={units} lengths="selected" selection={selection?.kind === 'photos' || selection?.kind === 'lights' || selection?.kind === 'direction' ? null : selection} onSelect={pickFromView}
            label={t.planLabel(room.name)} itemName={nameOf} onDrag2D={dragItem} onDrag3D={dragItem3D} onDragArea={dragArea} readout={areaReadout ?? productReadout ?? (dragging ? dragReadout(shown, dragging, units) : null)}
            products={shownProducts} onDragProduct={dragProduct} onDropProduct={dropProduct} onDropProduct3D={dropProduct3D} planReadout={productReadout}
            hour={hour} timeBox={<TimeOfDay hour={hour} onChange={setHour} />}
            toolbar={<FindProduct products={library.products} thumbs={library.thumbs} recent={library.recent} onPick={(p) => placeProduct(p)} onOpenLibrary={onLibrary} onNewProduct={() => { setSelection(null); setAdding(true); }}
              onBrowse={() => setBrowsing(true)} openings={room.openings.map((o) => ({ id: o.id, name: nameOf({ kind: 'opening', id: o.id }) }))}
              onCurtain={(id) => { const s: PlanSelection = { kind: 'item', ref: { kind: 'opening', id } }; setSelection(s); views.faceFor(room, s); }} />} />
        </section>

        <aside className="room-screen__details" aria-label="Details" data-testid="details">
          <ShapeProblemNote shape={room.shape} unitSystem={units} onChange={(shape) => doCommand({ label: t.closedGap, apply: (r) => ({ ...r, shape }) })} />
          {selection === null && (
            <>
              <h2>{room.name}</h2>
              <p className="room-screen__note">{t.nothingSelected}</p>
              <AddItems room={room} onAdd={(ref, next, label) => { doCommand({ label, apply: (r) => ({ ...r, openings: next.openings, fixed: next.fixed, sockets: next.sockets }) }); setSelection({ kind: 'item', ref }); }} />
            </>
          )}
          {selection?.kind === 'product' && selectedPlaced && (
            <ProductDetails key={selectedPlaced.id} placed={selectedPlaced} product={library.byId.get(selectedPlaced.productId)}
              thumb={(() => { const f = library.byId.get(selectedPlaced.productId)?.photos.front; return f ? library.thumbs[f] ?? null : null; })()}
              shape={room.shape} ceilingMm={room.ceilingMm} unitSystem={units} onChange={changeProduct}
              onDuplicate={() => duplicateProduct(selectedPlaced)} onRemove={() => removeProduct(selectedPlaced)}
              shown={shownProducts.find((p) => p.id === selectedPlaced.id)} onColours={(c) => library.setColours(selectedPlaced.productId, c)}
              onEdit={() => { const p = library.byId.get(selectedPlaced.productId); if (p && !p.deleted) setEditingProduct(p); }}
              onMount={(m) => changeMount(selectedPlaced, m)}
              light={(() => { const bulb = bulbOf(selectedPlaced); return bulb && <LightFields name={productName(selectedPlaced.id)} bulb={bulb} onChange={(b, label) => setBulb(selectedPlaced.id, b, label)} />; })()}
              curtainNote={(() => { const p = library.byId.get(selectedPlaced.productId); return p && (p.shape === 'curtain' || (p.shape === 'box' && isCurtainName(p.name))) ? <CurtainNote old onFabric={() => setFabricFrom(p)} /> : null; })()}
              flowers={flowersPanel(selectedPlaced)} />
          )}
          {selection?.kind === 'lights' && (
            <LightsPanel room={room} lights={roomLights} windowName={(id) => nameOf({ kind: 'opening', id })}
              onSwitch={(id, on) => { const l = roomLights.find((x) => x.id === id); if (l) setBulb(id, { ...l.bulb, on }, on ? lt.switchedOn(l.name) : lt.switchedOff(l.name)); }}
              onAll={switchAll} onFacing={setFacing} />
          )}
          {selection?.kind === 'direction' && (
            <>
              <h2>{directionStrings.open}</h2>
              <DirectionField shape={room.shape} wallAFacesDeg={room.wallAFacesDeg} wall={askedWall} onWall={setAskedWall} onFacing={setFacing} hideTitle />
            </>
          )}
          {selection?.kind === 'item' && (
            <ItemDetails key={selection.ref.id} room={shown} item={selection.ref} unitSystem={units} onChange={changeItem(selection.ref)} onRemove={removeItem(selection.ref)}
              extra={selection.ref.kind === 'opening' ? curtainPanel(selection.ref.id) : undefined} />
          )}
          {selection?.kind === 'photos' && (
            <RoomPhotos project={project.folder} roomFolder={roomFolder} photos={room.photos}
              onAdd={(added, label) => doCommand({ label, apply: (r) => ({ ...r, photos: [...r.photos, ...added.filter((a) => !r.photos.some((p) => p.file === a.file))] }) })}
              onRemove={(file, label) => doCommand({ label, apply: (r) => ({ ...r, photos: r.photos.filter((p) => p.file !== file) }) })} />
          )}
          {selection?.kind === 'wall' && ws[selection.index] && (
            <>
              <h2>{t.wall(wallLetter(selection.index))}</h2>
              {surfacePanel({ kind: 'wall', index: selection.index }, t.wall(wallLetter(selection.index)), '--room-wall')}
              <h3 className="label-caps">{t.measurements}</h3>
              <LengthField key={`w${selection.index}`} label={t.length} mm={ws[selection.index]!.lengthMm} unitSystem={units} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm}
                onChange={(mm) => setWall(selection.index, mm)} warn={(mm) => (unusualWall(mm) ? addRoomStrings.unusualWall : null)} />
              {room.shape.kind === 'rectangle' && <p className="room-screen__note">{t.lengthNote}</p>}
              {room.shape.kind === 'l-shape' && <p className="room-screen__note">{shapeStrings.lNote}</p>}
              {room.shape.kind === 'walls' && (
                <>
                  <AngleField key={`c${selection.index}`} label={shapeStrings.corner(wallLetter((selection.index + 1) % ws.length))} degrees={room.shape.walls[selection.index]!.cornerDeg} onChange={(deg) => setCorner(selection.index, deg)} />
                  <p className="room-screen__note">{shapeStrings.wallsNote}</p>
                </>
              )}
              <LengthField label={t.height} mm={room.ceilingMm} unitSystem={units} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} onChange={setCeiling} warn={(mm) => (unusualCeiling(mm) ? addRoomStrings.unusualCeiling : null)} />
              <p className="room-screen__note">{t.thickness}: {t.thicknessNote(formatLength(room.wallThicknessMm, units))}</p>
            </>
          )}
          {selection?.kind === 'floor' && (
            <>
              <h2>{t.floor}</h2>
              {surfacePanel({ kind: 'floor' }, t.floor.toLowerCase(), '--room-floor')}
              <h3 className="label-caps">{t.measurements}</h3>
              <p className="room-screen__fact"><span>{t.area}</span> <b>{(areaMm2(room.shape) / 1e6).toFixed(2)} m²</b></p>
            </>
          )}
          {selection?.kind === 'ceiling' && (
            <>
              <h2>{t.ceiling}</h2>
              {surfacePanel({ kind: 'ceiling' }, t.ceiling.toLowerCase(), '--room-ceiling')}
              <h3 className="label-caps">{t.measurements}</h3>
              <LengthField label={t.height} mm={room.ceilingMm} unitSystem={units} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} onChange={setCeiling} warn={(mm) => (unusualCeiling(mm) ? addRoomStrings.unusualCeiling : null)} />
              <p className="room-screen__note">{t.ceilingNote}</p>
            </>
          )}
          {room.products.length > 0 && <FitHints problems={problems} onShow={(id) => setSelection({ kind: 'product', id })} onDismiss={dismissProblem} />}
        </aside>
      </div>
      {addingSample && (
        <AddSample kind={addingSample.kind} unitSystem={units} currency={project.currency} onCancel={() => setAddingSample(null)}
          onSaved={(saved) => {
            // FIN-03.5: a new sample goes straight onto the surface it was added from.
            const { surface, what, forSecond } = addingSample;
            setAddingSample(null);
            void library.refresh();
            doCommand({ label: finishStrings.put(saved.name, inSentence(what)), apply: (r) => {
              // FIN-05: on a wall with an area, it goes on the area. FIN-04.4: added as the second tile, it becomes that.
              const area = surface.kind === 'wall' ? areaOn(r.finishes, surface.index) : undefined;
              const current = area?.finish ?? finishOf(r.finishes, surface);
              const value = forSecond && current ? { ...current, design: 'straight' as const, second: { productId: saved.id, pattern: current.second?.pattern ?? 'checker' as const } }
                : { productId: saved.id, design: 'straight' as const, direction: 'horizontal' as const, second: null };
              if (area && surface.kind === 'wall') return { ...r, finishes: withArea(r.finishes, surface.index, { ...area, finish: value }) };
              return { ...r, finishes: withFinish(r.finishes, surface, value) };
            } });
          }} />
      )}
      {addingCurtainPart && (
        <AddSample kind={addingCurtainPart.kind} unitSystem={units} currency={project.currency} onCancel={() => setAddingCurtainPart(null)}
          onSaved={(saved) => {
            // FIN-03.5 / FIN-09: a new fabric, rod or rod ends goes straight onto the curtain it was added for.
            const { openingId } = addingCurtainPart;
            setAddingCurtainPart(null);
            void library.refresh();
            const kind = saved.sample?.kind;
            doCommand({
              label: finishStrings.hung(saved.name, 'the curtain'),
              apply: (r) => {
                const now = r.curtains[openingId];
                const next = kind === 'fabric' ? (now ? { ...now, fabricId: saved.id } : newCurtain(saved.id)) : now && kind === 'rod' ? { ...now, rodId: saved.id } : now && kind === 'rodEnds' ? { ...now, endsId: saved.id } : now;
                return next ? { ...r, curtains: { ...r.curtains, [openingId]: next } } : r;
              },
            });
          }} />
      )}
      {browsing && (
        <BrowseProducts products={library.products} thumbs={library.thumbs} unitSystem={units} preview={library.preview} onLook={(p) => library.wantPictures([{ productId: p.id }])}
          onAdd={(p) => { setBrowsing(false); placeProduct(p); }} onClose={stopBrowsing} />
      )}
      {fabricFrom && (
        <AddSample kind="fabric" unitSystem={units} currency={project.currency} onCancel={() => setFabricFrom(null)}
          start={{ name: fabricFrom.name, photo: fabricFrom.photos.front ? { value: fabricFrom.photos.front, thumb: library.thumbs[fabricFrom.photos.front] ?? null } : null }}
          onSaved={(saved) => { setFabricFrom(null); void library.refresh(); fabricReady(saved); }} />
      )}
      {removing && <RemoveStackDialog name={productName(removing.placed.id)} count={removing.carried.length} onCancel={() => setRemoving(null)} onChoose={finishRemove} />}
      {toast && <Toast message={toast} onDismiss={dismiss} timeoutMs={1800} />}
    </div>
  );
}

/** The colour a surface shows with no paint, from the design tokens. */
const ownColour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim().toUpperCase() || '#FFFFFF';

const withoutKey = <T,>(record: Record<string, T>, key: string): Record<string, T> => { const next = { ...record }; delete next[key]; return next; };

const listOf = (kind: ItemKind) => (kind === 'opening' ? 'openings' : kind === 'fixed' ? 'fixed' : 'sockets') as 'openings' | 'fixed' | 'sockets';

function ListItem({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className={`room-screen__item${selected ? ' is-selected' : ''}`} aria-pressed={selected} onClick={onClick}>{children}</button>;
}

function IconButton({ label, title, disabled, onClick, path }: { label: string; title: string; disabled: boolean; onClick: () => void; path: string }) {
  return (
    <button type="button" className="room-screen__icon" aria-label={label} title={title} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
    </button>
  );
}
