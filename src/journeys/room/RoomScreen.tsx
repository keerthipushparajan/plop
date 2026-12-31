import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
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
import type { HarmonyHint, Tradition } from '../../core/room/harmony';
import { HarmonyHints } from './harmony/HarmonyHints';
import { harmonyStrings } from './harmony/strings';
import { ProductDetails } from './products/ProductDetails';
import { fitStrings, roomProductStrings as pt } from './products/strings';
import { markUsed, useLibrary } from './products/useLibrary';
import './products/products.css';
import { canRedo, canUndo, redo, redoLabel, run, startHistory, undo, undoLabel, type Command, type History } from '../../core/history';
import type { ProjectSummary } from '../../core/project';
import { dragItemTo, findItem, isLocked, moveToWall, withItem, type ItemKind, type ItemRef } from '../../core/room/items';
import type { RoomFile } from '../../core/room/schema';
import { resizeOpening } from '../../core/room/resizeOpening';
import { copyOpening, pasteOpening, withPasted, type CopiedOpening } from '../../core/room/pasteOpening';
import { matchesShortcut, shortcutLabel, SHORTCUTS } from '../../core/shortcuts';
import { isTyping } from '../typing';
import { formatLength, formatPlanLength } from '../../core/units';
import type { DragPhase, PlanSelection } from '../../plan2d/PlanView';
import type { Drag3DTarget, Drop3D } from '../../view3d/RoomView3D';
import { dragIn3D, dragReadout, RoomViews, sizeReadout, useRoomViews } from './RoomViews';
import { Button } from '../../ui/components/Button';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { registerPendingSave } from '../pendingSaves';
import { AddItems, ItemDetails } from './items/ItemDetails';
import { itemName, itemStrings, OPENING_NAMES } from './items/strings';
import { RoomPhotos } from './photos/RoomPhotos';
import { roomStrings as t } from './strings';
import { ShapeProblemNote } from './ShapeFields';
import { RoomBar } from './RoomBar';
import { RoomContents } from './RoomContents';
import { CurtainOptions } from './tools/CurtainOptions';
import { bareColour } from './tools/look';
import { toolStrings } from './tools/strings';
import { SurfaceMeasurements } from './tools/SurfaceMeasurements';
import { SurfaceOptions } from './tools/SurfaceOptions';
import { ToolRow } from './tools/ToolRow';
import { isSurface, isSurfaceTool, takes, toolForSurface, toolForThing, type Tool } from './tools/tools';
import { Icon } from '../../ui/components/Icon';
import { isFoldOpen } from '../../ui/components/Fold';
import './room.css';
import { wallLetter, walls, type Point } from '../../core/room/geometry';
import { withWallLength } from '../../core/room/rules';
import { onSurface, onTarget, putFinish, repaint, type SurfaceTarget } from '../../core/room/onSurface';
import { paintOf } from '../../core/room/paint';
import { ComparePanel } from './paint/ComparePanel';
import { inColour } from './paint/PaintPanel';
import { areaOn, dragEdges, withArea, type AreaEdges } from '../../core/room/finishArea';
import type { Curtain } from '../../core/room/schema';
import { compassPoint, isLight, lightOf, OPENING_HOUR } from '../../core/room/light';
import { shapeFor } from '../../core/product/cartoon';
import type { PlacedLight } from '../../core/room/schema';
import { takesFlowers } from '../../core/room/flowers';
import { FlowerFields } from './flowers/FlowerFields';
import { LightFields } from './lights/LightFields';
import { LightsPanel, type RoomLight } from './lights/LightsPanel';
import { TimeOfDay } from './lights/TimeOfDay';
import type { RevealSource } from '../../view3d/reveal/revealFrom';
import { RevealPanel } from './reveal/RevealPanel';
import { RevealButton, RevealStage } from './reveal/RevealStage';
import { useReveal } from './reveal/useReveal';
import { BeforeAfter } from './beforeAfter/BeforeAfter';
import { beforeAfterStrings } from './beforeAfter/strings';
import { useBeforeAfter } from './beforeAfter/useBeforeAfter';
import { DeckEntry, DeckPill, DeckProgress } from './deck/DeckProgress';
import { DeckScreen } from './deck/DeckScreen';
import { useDeck } from './deck/useDeck';
import { useStory } from './deck/useStory';
import type { DeckRoom } from '../../core/deck/describe';
import { lightStrings as lt } from './lights/strings';
import { paintStrings } from './paint/strings';
import { isSample, type SampleKind } from '../../core/product/schema';
import { AddSample } from './finish/AddSample';
import { newCurtain } from '../../core/room/curtain';
import { usedProducts } from '../../core/room/usedProducts';
import { ProductListDialog } from '../productlist/ProductListDialog';
import { finishStrings } from './finish/strings';
import { favouriteRoom, openOption, optionOf } from '../../core/room/options';
import type { TakePicture } from '../../view3d/roomPicture';
import { CostSheet } from '../costs/CostSheet';
import { RunningTotal } from '../costs/RunningTotal';
import { loadRooms, useCosts, type ProjectRoom } from '../costs/useCosts';
import { CompareOptions } from './options/CompareOptions';
import { DesignOptions } from './options/DesignOptions';
import { optionStrings } from './options/strings';

interface RoomScreenProps {
  project: ProjectSummary;
  /** COST-01.5 / COST-02.1: the project after its budget or a paint price changed. */
  onProject: (project: ProjectSummary) => void;
  roomFolder: string;
  /** HARM-01.2: feng shui and vastu hints, when they're switched on in Settings. */
  harmony: Tradition | null;
  onBackToProject: () => void;
  onHome: () => void;
  /** APP-11.3: Library and Settings open over the room, and Back returns to it. */
  onLibrary: () => void;
  onSettings: () => void;
  /** APP-11.3: the room's undo history, kept while the library or Settings is open. */
  kept: MutableRefObject<KeptRoom | null>;
}

export interface KeptRoom { folder: string; history: History<RoomFile> }

/** Signed whole millimetres for the readout, e.g. "+450" or "−50" (shown in the project's units). */
const signed = (mm: number, f: (mm: number) => string) => (Math.round(mm) > 0 ? `+${f(Math.round(mm))}` : Math.round(mm) < 0 ? `−${f(-Math.round(mm))}` : f(0));
const newId = () => crypto.randomUUID();

/** APP-03.1: changes are on disk within 2 seconds after you stop editing. */
const AUTOSAVE_MS = 800;
const same = (a: RoomFile, b: RoomFile) => JSON.stringify(a) === JSON.stringify(b);

// The room screen: what's in the room | 2D plan | details. Every edit is a command, so it
// can be undone (APP-02) and is saved automatically (APP-03). The 3D view joins in step 7.
export function RoomScreen({ project, onProject, roomFolder, harmony, onBackToProject, onHome, onLibrary, onSettings, kept }: RoomScreenProps) {
  const [history, setHistory] = useState<History<RoomFile> | null>(null);
  const [selection, setSelection] = useState<PlanSelection>(null);
  // VIEW-06: the tool in use, whose options show on the right.
  const [tool, setTool] = useState<Tool | null>(null);
  // LIGHT-02.1: opens at Midday; a way of looking, so not saved and not an undo step.
  const [hour, setHour] = useState(OPENING_HOUR);
  const [dragged, setDragged] = useState<RoomFile | null>(null);
  const [dragging, setDragging] = useState<ItemRef | null>(null);
  // VIEW-01.11 (Keerthi, 14 December 2026): the room opens showing only the 3D model.
  const views = useRoomViews('3d');
  const dragBlocked = useRef(false);
  // ROOM-09: the wall whose direction is being asked about.
  const [askedWall, setAskedWall] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const saved = useRef<RoomFile | null>(null);
  const dismiss = useCallback(() => setToast(null), []);
  const library = useLibrary(project.currency, project.rates);
  // PLACE-02: while a product is dragged, where it was grabbed and what to show.
  const grab = useRef<{ dx: number; dy: number; dz: number | null; carried: string[]; stacked: boolean } | null>(null);
  // PLACE-09.2: removing something with things on it asks first.
  const [removing, setRemoving] = useState<{ placed: PlacedProduct; carried: string[] } | null>(null);
  // FIN-05.7: the area's size while one of its edges is dragged.
  const [areaReadout, setAreaReadout] = useState<string | null>(null);
  const [productReadout, setProductReadout] = useState<string | null>(null);
  // COST-05: the project's rooms, for the project total.
  const [projectRooms, setProjectRooms] = useState<ProjectRoom[]>([]);
  useEffect(() => { void loadRooms(project.folder).then(setProjectRooms, () => setProjectRooms([])); }, [project.folder]);

  useEffect(() => {
    let alive = true;
    window.plop.rooms.load(project.folder, roomFolder).then(
      (room) => {
        if (!alive) return;
        saved.current = room;
        // APP-11.3: back from the library or Settings, the room carries on where it was, Undo included.
        const back = kept.current?.folder === roomFolder ? kept.current.history : null;
        kept.current = null;
        setHistory(back ?? startHistory(room));
      },
      () => { if (alive) setLoadFailed(true); },
    );
    return () => { alive = false; };
  }, [project.folder, roomFolder, kept]);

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
  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);
  // FIN-01.3: the wall split in two, and the right half's colour once one is picked.
  const [compare, setCompare] = useState<{ wall: number; hex: string | null } | null>(null);
  const samples = useMemo(() => library.products.filter((p) => !p.deleted && isSample(p)), [library.products]);
  // FIN-03.5: a sample being added, and what it goes on when it is saved.
  const [addingSample, setAddingSample] = useState<{ kind: SampleKind; target: SurfaceTarget; forSecond: boolean } | null>(null);
  const [addingCurtainPart, setAddingCurtainPart] = useState<{ kind: SampleKind; openingId: string } | null>(null);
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

  /** The cost sheet or compare, open over the room. */
  const [sheet, setSheet] = useState<'costs' | 'compare' | null>(null);
  // REND-04: the reveal. Choosing, changing or showing something else goes back to the room.
  const revealSource = useRef<RevealSource | null>(null);
  const playSlide = useRef<(() => void) | null>(null);
  const reveal = useReveal({ source: revealSource, project: project.folder, roomName: room?.name ?? '', hour, say, show3D: () => views.setView((v) => (v === '2d' ? '3d' : v)) });
  // PHOTO-01 / REND-03: the before and after of the room's photos, laid over the room.
  // DECK-01: the steps noted while designing, and the deck made from them.
  const [deckOpen, setDeckOpen] = useState(false);
  const beforeAfter = useBeforeAfter({
    deckOpen,
    source: revealSource, project: project.folder, roomFolder, room, hour, say, show3D: () => views.setView((v) => (v === '2d' ? '3d' : v)),
    onFinished: (n) => setToast({ id: Date.now(), text: beforeAfterStrings.finished(n), stayMs: 10000 }),
  });
  const { mine: story, setDeck } = useStory(project.folder, roomFolder, history);
  const { byId: productsById } = library, roomShape = room?.shape, roomName = room?.name;
  const deckRoom = useMemo<DeckRoom | null>(() => (roomShape && roomName !== undefined ? {
    name: roomName, shape: roomShape, length: (mm) => formatLength(mm, project.unitSystem),
    look: (id) => { const p = productsById.get(id); return { name: p?.name ?? '?', widthMm: p?.widthMm ?? 600, depthMm: p?.depthMm ?? 600, heightMm: p?.heightMm ?? 600, shape: p?.shape ?? 'box', round: p?.shape === 'round' || p?.shape === 'lamp' || p?.shape === 'plant' }; },
  } : null), [roomShape, roomName, productsById, project.unitSystem]);
  const deck = useDeck({ open: deckOpen, setOpen: setDeckOpen, project: project.folder, room, story, setDeck, library, source: revealSource, beforeAfter, hour, deckRoom, say, show3D: () => views.setView((v) => (v === '2d' ? '3d' : v)) });
  const { back: backFromReveal } = reveal;
  const revealed = !!reveal.shown;
  useEffect(() => { backFromReveal(); }, [selection, tool, room, backFromReveal]);
  useEffect(() => { if (views.view === '2d') backFromReveal(); }, [views.view, backFromReveal]);
  useEffect(() => {
    if (!revealed || sheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') backFromReveal(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, sheet, backFromReveal]);

  // PROD-04.3: Add product open over the room (the room's own shortcuts rest meanwhile).
  const [adding, setAdding] = useState(false);
  // PROD-04.4: Browse your products, over the room.
  const [browsing, setBrowsing] = useState(false);
  const stopBrowsing = useCallback(() => setBrowsing(false), []);
  // PROD-06: the room's products with their links, over the room.
  const [listing, setListing] = useState(false);
  const { refresh: refreshLibrary } = library;
  const stopListing = useCallback((linksChanged: boolean) => { setListing(false); if (linksChanged) void refreshLibrary(); }, [refreshLibrary]);
  // FIN-09.15: a curtain fabric being made from an older curtain product.
  const [fabricFrom, setFabricFrom] = useState<Product | null>(null);
  // PROD-03.8: Edit product from the room, over the room like Add product.
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // COST-01 / COST-04: the cost sheet or comparing options, over the room.
  const takePicture = useRef<TakePicture | null>(null);
  // Comparing draws its pictures with the 3D view, so a room showing only its plan shows 3D meanwhile.
  const planOnly = useRef(false);
  const { view, setView } = views;
  const openCosts = () => { setToast(null); setSheet('costs'); };
  const openCompare = () => { setToast(null); planOnly.current = view === '2d'; if (view === '2d') setView('3d'); setSheet('compare'); };
  const closeSheet = useCallback(() => { setSheet(null); if (planOnly.current) { planOnly.current = false; setView('2d'); } }, [setView]);
  // OPT-01: what was selected belongs to the option that was open.
  const openId = room?.options.openId;
  useEffect(() => { setSelection((s) => (s?.kind === 'product' ? null : s)); }, [openId]);

  // APP-02 shortcuts: Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (Cmd on Mac). Typing in a box keeps its own undo.
  useEffect(() => {
    if (adding || editingProduct || addingSample || addingCurtainPart || browsing || listing || fabricFrom || sheet || deckOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const p = window.plop.platform;
      if (matchesShortcut(e, SHORTCUTS.undo, p)) { e.preventDefault(); doUndo(); }
      else if (matchesShortcut(e, SHORTCUTS.redo, p) || matchesShortcut(e, SHORTCUTS.redoAlt, p)) { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doUndo, doRedo, adding, editingProduct, addingSample, addingCurtainPart, browsing, listing, fabricFrom, sheet, deckOpen]);

  // OPEN-05: Ctrl+C and Ctrl+V (Cmd on Mac) for doors, windows and archways.
  const copied = useRef<CopiedOpening | null>(null);
  const copyChosen = () => {
    const ref = selection?.kind === 'item' && selection.ref.kind === 'opening' ? selection.ref : null;
    const copy = ref && history && copyOpening(history.present, ref.id);
    if (!ref || !copy) return false;
    copied.current = copy;
    setToast({ id: Date.now(), text: itemStrings.copied(itemName(history.present, ref), shortcutLabel(SHORTCUTS.paste, window.plop.platform)), stayMs: 4000 });
    return true;
  };
  const pasteCopied = () => {
    const copy = copied.current;
    if (!copy || !history) return false;
    const now = history.present;
    // It goes on the wall that is chosen, or the wall of the door or window that is.
    const beside = selection?.kind === 'item' && selection.ref.kind === 'opening' ? now.openings.find((o) => o.id === selection.ref.id)?.wall : undefined;
    const placed = pasteOpening(now, copy, newId(), selection?.kind === 'wall' ? selection.index : beside);
    if (!placed) { setToast({ id: Date.now(), text: itemStrings.noSpace(OPENING_NAMES[copy.opening.kind]), stayMs: 4000 }); return true; }
    const ref: ItemRef = { kind: 'opening', id: placed.id };
    const next = withPasted(now, placed, copy.curtain);
    doCommand({ label: itemStrings.added(itemName(next, ref)), apply: (r) => withPasted(r, placed, copy.curtain) });
    setSelection({ kind: 'item', ref });
    setTool((was) => toolForThing(was, 'opening', placed.kind));
    views.faceFor(next, { kind: 'item', ref });
    setToast({ id: Date.now(), text: itemStrings.pasted(OPENING_NAMES[placed.kind], wallLetter(placed.wall)), stayMs: 4000 });
    return true;
  };
  useEffect(() => {
    if (adding || editingProduct || addingSample || addingCurtainPart || browsing || listing || fabricFrom || compare || removing || revealed || beforeAfter.open || deckOpen || sheet) return;
    const onKey = (e: KeyboardEvent) => {
      // Words someone has marked on the screen copy as words.
      if (isTyping(e.target) || e.repeat || !(window.getSelection()?.isCollapsed ?? true)) return;
      const p = window.plop.platform;
      if (matchesShortcut(e, SHORTCUTS.copy, p) ? copyChosen() : matchesShortcut(e, SHORTCUTS.paste, p) && pasteCopied()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // PLACE-02.3: arrow keys nudge the selected product 10 mm (Shift: 100 mm); Delete removes it.
  const selectedProduct = selection?.kind === 'product' ? selection.id : null;
  useEffect(() => {
    if (!selectedProduct || browsing || listing || fabricFrom || revealed || sheet || deckOpen) return;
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
  const here = useMemo(() => (room ? { folder: roomFolder, room } : null), [room, roomFolder]);
  const costs = useCosts(project, library.raw, projectRooms, here);

  // FIN-01.3: comparing only lasts while Paint is open on its wall.
  useEffect(() => { if (compare && !(tool === 'paint' && selection?.kind === 'wall' && selection.index === compare.wall)) setCompare(null); }, [tool, selection, compare]);
  const compareRoom = useMemo(() => {
    const base = dragged ?? room;
    return compare?.hex && base ? { ...base, compare: { wall: compare.wall, hex: compare.hex } } : null;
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
  // APP-11.3: the library and Settings open over the room; its undo history waits here.
  const leaveFor = (go: () => void) => { if (history) kept.current = { folder: roomFolder, history }; go(); };
  if (loadFailed) return <div className="room-screen__failed"><p>{t.loadFailed}</p><Button onClick={onBackToProject}>{project.name}</Button></div>;
  if (!history || !room) return <div className="room-screen" aria-busy="true" />;

  const ws = walls(room.shape);
  const units = project.unitSystem;
  const surface = isSurface(selection) ? selection : null;
  // While dragging, the plan and the typed numbers show where the item is going (ROOM-08.5).
  const shown = dragged ?? room;
  const viewRoom = dressedRoom ?? shown;
  // VIEW-06.2 to 06.4: what is clicked decides which tool's options show.
  const select = (s: PlanSelection) => {
    setSelection(s);
    if (!s) return;
    if (isSurface(s)) {
      const on = s.kind === 'walls' ? null : onSurface(room, s);
      setTool((now) => toolForSurface(now, s, library.byId.get((on?.part?.finish ?? on?.cover)?.productId ?? '')?.sample?.kind));
    } else if (s.kind === 'item') {
      const opening = room.openings.find((o) => o.id === s.ref.id);
      setTool((now) => toolForThing(now, s.ref.kind, opening?.kind));
    } else setTool((now) => toolForThing(now, 'product'));
  };
  // Selecting something turns the 3D view to face it (VIEW-02.2); clicking it again lets go.
  const pick = (s: PlanSelection) => {
    backFromReveal();
    const again = !!s && JSON.stringify(selection) === JSON.stringify(s);
    select(again ? null : s);
    if (!again && s) views.faceFor(room, s);
  };
  /**
   * ROOM-08.8: a wall clicked while a panel with a Wall list is open is picked in that list. A
   * thing's own wall, and things without a list (ceiling lights), open the wall as usual.
   */
  const pickInWallList = (wall: number): boolean => {
    if (tool === 'lights') { setAskedWall(wall); views.faceWall(wall); return true; }
    // In Curtains the Wall list is in the window's folded measurements: only while those are open.
    if (selection?.kind !== 'item' || (tool === 'curtains' && !isFoldOpen('measurements'))) return false;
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
    if (s?.kind === 'item') { select(s); views.faceFor(room, s); } else if (s?.kind === 'product') select(s); else pick(s);
  };
  // VIEW-06.1: a tool keeps what is chosen where it can work on it, and otherwise asks Where?
  const openTool = (next: Tool) => {
    backFromReveal();
    setTool(next);
    if (isSurfaceTool(next)) { if (!isSurface(selection) || !takes(next, selection)) setSelection(null); }
    else if (next === 'curtains') {
      const chosen = selection?.kind === 'item' && selection.ref.kind === 'opening';
      const only = room.openings.length === 1 ? room.openings[0] : undefined;
      if (!chosen) openCurtain(only?.id ?? null);
    } else setSelection(null);
  };
  const openCurtain = (openingId: string | null) => {
    setTool('curtains');
    const s: PlanSelection = openingId ? { kind: 'item', ref: { kind: 'opening', id: openingId } } : null;
    setSelection(s);
    if (s) views.faceFor(room, s);
  };
  const setCurtain = (openingId: string, value: Curtain | undefined, label: string) => doCommand({ label, apply: (r) => ({ ...r, curtains: value ? { ...r.curtains, [openingId]: value } : withoutKey(r.curtains, openingId) }) });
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
  // OPEN-06: a side of a door, window or archway, dragged; one undo step, like the area above.
  const resizeSide = (id: string, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => {
    const resized = (r: RoomFile) => resizeOpening(r, id, edges, alongMm, heightMm);
    if (phase === 'end') {
      setDragged(null);
      setAreaReadout(null);
      doCommand({ label: itemStrings.resized(nameOf({ kind: 'opening', id })), apply: resized });
      return;
    }
    const next = resized(room);
    setDragged(next);
    setAreaReadout(sizeReadout(next, id, units));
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
    select({ kind: 'product', id: placed.id });
    // PLACE-01.3: say so, and what it adds to the total.
    setToast({ id: Date.now(), text: product.price && product.price.currency !== project.currency ? pt.addedNotCounted(product.name) : pt.added(product.name, priceText(product)) });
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
    select({ kind: 'product', id: copy.id });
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
  // HARM-01.4: "not for me" is kept with the room, like a fit check that's fine.
  const dismissHarmony = (hint: HarmonyHint) => {
    const about = new Set(hint.placedIds);
    doCommand({
      label: harmonyStrings.dismissLabel(hint.name),
      apply: (r) => ({ ...r, products: r.products.map((p) => (about.has(p.id) ? { ...p, dismissed: [...p.dismissed, hint.key] } : p)) }),
    });
    say(harmonyStrings.dismissed);
  };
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

  // HARM-01.1: the north arrow turned by hand; one undo step however far it goes.
  const turnNorth = (deg: number, phase: DragPhase) => {
    if (phase === 'end') { setDragged(null); if (deg !== room.wallAFacesDeg) setFacing(deg); } else setDragged({ ...room, wallAFacesDeg: deg });
  };

  const looks = { byId: library.byId, thumbs: library.thumbs };
  const whatOf = (s: SurfaceTarget) => (s.kind === 'walls' ? toolStrings.allTheWalls : s.kind === 'wall' ? `wall ${wallLetter(s.index)}` : `the ${(s.kind === 'floor' ? t.floor : t.ceiling).toLowerCase()}`);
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
      <RoomBar projectName={project.name} roomName={room.name} total={<RunningTotal costs={costs} currency={project.currency} onOpen={openCosts} />} undoLabel={undoLabel(history)} redoLabel={redoLabel(history)}
        onUndo={doUndo} onRedo={doRedo} onHome={onHome} onProject={onBackToProject} onLibrary={() => leaveFor(onLibrary)} onSettings={() => leaveFor(onSettings)} />
      <ToolRow tool={tool} onTool={openTool} addProduct={
        <FindProduct products={library.products} thumbs={library.thumbs} recent={library.recent} onPick={(p) => placeProduct(p)} onOpenLibrary={() => leaveFor(onLibrary)} onNewProduct={() => { setSelection(null); setAdding(true); }}
          onBrowse={() => setBrowsing(true)} openings={room.openings.map((o) => ({ id: o.id, name: nameOf({ kind: 'opening', id: o.id }) }))} onCurtain={openCurtain} />} />

      <div className="room-screen__body">
        <RoomContents room={shown} selection={selection} onPick={pick} nameOf={nameOf} productName={productName} warned={warned} looks={looks} onList={() => { setToast(null); setListing(true); }} options={
          <DesignOptions room={room} costs={costs.options} currency={project.currency} doCommand={doCommand} say={(text) => setToast({ id: Date.now(), text, stayMs: 4000 })} onCompare={openCompare}
            onRemoved={(text, label) => setToast({ id: Date.now(), text, stayMs: 5000, undoLabel: optionStrings.undo, onUndo: () => setHistory((h) => (h && undoLabel(h) === label ? undo(h) : h)) })} />} />

        <section className="room-screen__view">
          <RoomViews room={viewRoom} views={views} unitSystem={units} lengths="selected" selection={selection} onSelect={pickFromView}
            label={t.planLabel(room.name)} itemName={nameOf} onDrag2D={dragItem} onDrag3D={dragItem3D} onDragArea={dragArea} onResizeOpening={resizeSide} readout={areaReadout ?? productReadout ?? (dragging ? dragReadout(shown, dragging, units) : null)}
            products={shownProducts} onDragProduct={dragProduct} onDropProduct={dropProduct} onDropProduct3D={dropProduct3D} planReadout={productReadout}
            onTurnNorth={turnNorth} onNorth={() => openTool('lights')} hour={hour} timeBox={<TimeOfDay hour={hour} onChange={setHour} />} takePicture={takePicture}
            reveal={{ button: <RevealButton reveal={reveal} />, over: <><RevealStage reveal={reveal} play={playSlide} /><DeckPill deck={deck} lower={!!reveal.making} /></>, source: revealSource }} />
        </section>

        <aside className="room-screen__details" aria-label="details" data-testid="details">
          {reveal.shown ? <RevealPanel reveal={reveal} shot={reveal.shown} play={playSlide} /> : (<>
          <ShapeProblemNote shape={room.shape} unitSystem={units} onChange={(shape) => doCommand({ label: t.closedGap, apply: (r) => ({ ...r, shape }) })} />
          {tool === null && selection === null && <><h2>{room.name}</h2><p className="room-screen__note">{t.nothingSelected}</p><DeckEntry onOpen={deck.show} /></>}
          {compare ? (
            <ComparePanel key={compare.wall} wall={t.wall(wallLetter(compare.wall))} paint={paintOf(room.paint, { kind: 'wall', index: compare.wall })} ownHex={bareColour('wall')} right={compare.hex}
              onRight={(hex) => setCompare({ ...compare, hex })} onKeepLeft={() => { setCompare(null); say(paintStrings.keptLeft); }}
              onKeepRight={(hex, name) => {
                const target: SurfaceTarget = { kind: 'wall', index: compare.wall };
                setCompare(null);
                doCommand({ label: paintStrings.painted(whatOf(target)), apply: (r) => repaint(r, target, (now) => inColour(now, hex, name)) });
                say(paintStrings.keptRight);
              }} />
          ) : isSurfaceTool(tool) && (
            <SurfaceOptions tool={tool} room={shown} target={surface} what={surface ? whatOf(surface) : ''} {...looks} samples={samples} unitSystem={units} doCommand={doCommand} say={say}
              onTarget={(target) => { setSelection(target); views.faceFor(room, target); }}
              onCompare={() => { if (surface?.kind === 'wall') { setCompare({ wall: surface.index, hex: null }); views.faceFor(room, surface); } }}
              onAddSample={(kind, forSecond) => { if (surface) setAddingSample({ kind, target: surface, forSecond }); }}
              measurements={surface && <SurfaceMeasurements room={room} target={surface} unitSystem={units} onWall={setWall} onCorner={setCorner} onCeiling={setCeiling} />} />
          )}
          {tool === 'curtains' && (
            <CurtainOptions room={shown} openingId={selection?.kind === 'item' ? selection.ref.id : null} onOpening={openCurtain} nameOf={(id) => nameOf({ kind: 'opening', id })} {...looks} samples={samples} unitSystem={units}
              onChange={setCurtain} onTakenOff={() => say(toolStrings.takenOff)} onAddSample={(kind, openingId) => setAddingCurtainPart({ kind, openingId })} onAddOpening={() => openTool('doors')}
              measurements={selection?.kind === 'item' && <ItemDetails key={selection.ref.id} untitled room={shown} item={selection.ref} unitSystem={units} onChange={changeItem(selection.ref)} onRemove={removeItem(selection.ref)} />} />
          )}
          {tool === 'doors' && selection === null && (
            <AddItems room={room} onAdd={(ref, next, label) => { doCommand({ label, apply: (r) => ({ ...r, openings: next.openings, fixed: next.fixed, sockets: next.sockets }) }); setSelection({ kind: 'item', ref }); }} />
          )}
          {selection?.kind === 'product' && selectedPlaced && (
            <ProductDetails key={selectedPlaced.id} placed={selectedPlaced} product={library.byId.get(selectedPlaced.productId)} typedPrice={library.raw.get(selectedPlaced.productId)?.price}
              thumb={(() => { const f = library.byId.get(selectedPlaced.productId)?.photos.front; return f ? library.thumbs[f] ?? null : null; })()}
              shape={room.shape} ceilingMm={room.ceilingMm} unitSystem={units} onChange={changeProduct}
              onDuplicate={() => duplicateProduct(selectedPlaced)} onRemove={() => removeProduct(selectedPlaced)}
              shown={shownProducts.find((p) => p.id === selectedPlaced.id)} onColours={(c) => library.setColours(selectedPlaced.productId, c)}
              onEdit={() => { const p = library.raw.get(selectedPlaced.productId); if (p && !p.deleted) setEditingProduct(p); }}
              onMount={(m) => changeMount(selectedPlaced, m)}
              light={(() => { const bulb = bulbOf(selectedPlaced); return bulb && <LightFields name={productName(selectedPlaced.id)} bulb={bulb} onChange={(b, label) => setBulb(selectedPlaced.id, b, label)} />; })()}
              curtainNote={(() => { const p = library.byId.get(selectedPlaced.productId); return p && (p.shape === 'curtain' || (p.shape === 'box' && isCurtainName(p.name))) ? <CurtainNote old onFabric={() => setFabricFrom(p)} /> : null; })()}
              flowers={flowersPanel(selectedPlaced)} />
          )}
          {tool === 'lights' && (
            <LightsPanel room={room} lights={roomLights} windowName={(id) => nameOf({ kind: 'opening', id })}
              onSwitch={(id, on) => { const l = roomLights.find((x) => x.id === id); if (l) setBulb(id, { ...l.bulb, on }, on ? lt.switchedOn(l.name) : lt.switchedOff(l.name)); }}
              onAll={switchAll} onFacing={setFacing} askedWall={askedWall} onAskedWall={setAskedWall} />
          )}
          {selection?.kind === 'item' && tool !== 'curtains' && (
            <ItemDetails key={selection.ref.id} room={shown} item={selection.ref} unitSystem={units} onChange={changeItem(selection.ref)} onRemove={removeItem(selection.ref)}
              extra={selection.ref.kind === 'opening' ? <Button icon={<Icon name="curtains" />} onClick={() => openCurtain(selection.ref.id)}>{room.curtains[selection.ref.id] ? toolStrings.itsCurtain : toolStrings.hangOne}</Button> : undefined} />
          )}
          {tool === 'photos' && (
            <RoomPhotos project={project.folder} roomFolder={roomFolder} photos={room.photos} onBeforeAfter={() => { setSelection(null); beforeAfter.show(); }}
              onAdd={(added, label) => doCommand({ label, apply: (r) => ({ ...r, photos: [...r.photos, ...added.filter((a) => !r.photos.some((p) => p.file === a.file))] }) })}
              onRemove={(file, label) => doCommand({ label, apply: (r) => ({ ...r, photos: r.photos.filter((p) => p.file !== file) }) })} />
          )}
          {room.products.length > 0 && <FitHints problems={problems} onShow={(id) => select({ kind: 'product', id })} onDismiss={dismissProblem} />}
          {harmony && room.products.length > 0 && <HarmonyHints room={shown} byId={library.byId} from={harmony} unitSystem={units} onShow={(id) => select({ kind: 'product', id })} onDismiss={dismissHarmony} onDirection={() => openTool('lights')} />}
          </>)}
        </aside>
      </div>
      {addingSample && (
        <AddSample kind={addingSample.kind} unitSystem={units} currency={project.currency} onCancel={() => setAddingSample(null)}
          onSaved={(saved) => {
            // FIN-03.5: a new sample goes straight onto the surface it was added from.
            const { target, forSecond } = addingSample;
            setAddingSample(null);
            void library.refresh();
            doCommand({ label: finishStrings.put(saved.name, whatOf(target)), apply: (r) => {
              // FIN-05: on a wall with an area, it goes on the area. FIN-04.4: added as the second tile, it becomes that.
              const on = onTarget(r, target);
              const current = on?.part?.finish ?? on?.cover;
              return putFinish(r, target, forSecond && current ? { ...current, design: 'straight', second: { productId: saved.id, pattern: current.second?.pattern ?? 'checker' } }
                : { productId: saved.id, design: 'straight', direction: 'horizontal', second: null });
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
      {listing && <ProductListDialog project={project.folder} here={{ folder: roomFolder, name: room.name, ...usedProducts(room), favourite: usedProducts(favouriteRoom(room)) }} onClose={stopListing} />}
      {fabricFrom && (
        <AddSample kind="fabric" unitSystem={units} currency={project.currency} onCancel={() => setFabricFrom(null)}
          start={{ name: fabricFrom.name, photo: fabricFrom.photos.front ? { value: fabricFrom.photos.front, thumb: library.thumbs[fabricFrom.photos.front] ?? null } : null }}
          onSaved={(saved) => { setFabricFrom(null); void library.refresh(); fabricReady(saved); }} />
      )}
      {beforeAfter.open && (
        <BeforeAfter state={beforeAfter} room={room} openingName={(id) => nameOf({ kind: 'opening', id })} length={units2} say={say}
          onMatch={(file, match, label) => doCommand({ label, apply: (r) => ({ ...r, photos: r.photos.map((p) => (p.file === file ? { file, ...(match && { match }) } : p)) }) })}
          onCeiling={(mm, label) => doCommand({ label, apply: (r) => ({ ...r, ceilingMm: mm }) })}
          onOpeningHeight={(id, mm, label) => doCommand({ label, apply: (r) => ({ ...r, openings: r.openings.map((o) => (o.id === id ? { ...o, heightMm: mm } : o)) }) })} />
      )}
      {deckOpen && story && deckRoom && <DeckScreen deck={deck} room={room} story={story} deckRoom={deckRoom} unitSystem={units} library={library} />}
      <DeckProgress deck={deck} />
      {sheet === 'costs' && here && <CostSheet project={project} onProject={onProject} costs={costs} here={here} thumbs={library.thumbs} onPrice={library.setPrice} onToast={setToast} onClose={closeSheet} />}
      {sheet === 'compare' && (
        <CompareOptions room={room} costs={costs.options} currency={project.currency} library={library} take={takePicture} onClose={closeSheet}
          onUse={(id) => {
            const name = optionOf(room, id)?.name ?? '';
            closeSheet();
            doCommand({ label: optionStrings.openLabel(name), apply: (now) => openOption(now, id) });
            say(optionStrings.itIs(name));
          }} />
      )}
      {removing && <RemoveStackDialog name={productName(removing.placed.id)} count={removing.carried.length} onCancel={() => setRemoving(null)} onChoose={finishRemove} />}
      {toast && <Toast message={toast} onDismiss={dismiss} timeoutMs={1800} />}
    </div>
  );
}

const withoutKey = <T,>(record: Record<string, T>, key: string): Record<string, T> => { const next = { ...record }; delete next[key]; return next; };

const listOf = (kind: ItemKind) => (kind === 'opening' ? 'openings' : kind === 'fixed' ? 'fixed' : 'sockets') as 'openings' | 'fixed' | 'sockets';
