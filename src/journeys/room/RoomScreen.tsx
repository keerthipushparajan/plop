import { useCallback, useEffect, useRef, useState } from 'react';
import { canRedo, canUndo, redo, redoLabel, run, startHistory, undo, undoLabel, type Command, type History } from '../../core/history';
import type { ProjectSummary } from '../../core/project';
import { areaMm2, wallLetter, walls, type Point } from '../../core/room/geometry';
import { dragItemTo, isLocked, withItem, type ItemKind, type ItemRef } from '../../core/room/items';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS, withWallLength } from '../../core/room/rules';
import type { RoomFile } from '../../core/room/schema';
import { matchesShortcut, SHORTCUTS } from '../../core/shortcuts';
import { formatLength, formatPlanLength } from '../../core/units';
import type { DragPhase, PlanSelection } from '../../plan2d/PlanView';
import type { Drag3DTarget } from '../../view3d/RoomView3D';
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

/** What the details panel shows: anything the plan can select, or the room's photos. */
type Selection = PlanSelection | { kind: 'photos' };

interface RoomScreenProps {
  project: ProjectSummary;
  roomFolder: string;
  onBackToProject: () => void;
  onHome: () => void;
}

/** APP-03.1: changes are on disk within 2 seconds after you stop editing. */
const AUTOSAVE_MS = 800;
const same = (a: RoomFile, b: RoomFile) => JSON.stringify(a) === JSON.stringify(b);

// The room screen: what's in the room | 2D plan | details. Every edit is a command, so it
// can be undone (APP-02) and is saved automatically (APP-03). The 3D view joins in step 7.
export function RoomScreen({ project, roomFolder, onBackToProject, onHome }: RoomScreenProps) {
  const [history, setHistory] = useState<History<RoomFile> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [dragged, setDragged] = useState<RoomFile | null>(null);
  const [dragging, setDragging] = useState<ItemRef | null>(null);
  const views = useRoomViews();
  const dragBlocked = useRef(false);
  const [showWalls, setShowWalls] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const saved = useRef<RoomFile | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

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

  // APP-02 shortcuts: Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (Cmd on Mac). Typing in a box keeps its own undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const p = window.plop.platform;
      if (matchesShortcut(e, SHORTCUTS.undo, p)) { e.preventDefault(); doUndo(); }
      else if (matchesShortcut(e, SHORTCUTS.redo, p) || matchesShortcut(e, SHORTCUTS.redoAlt, p)) { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doUndo, doRedo]);

  if (loadFailed) return <div className="room-screen__failed"><p>{t.loadFailed}</p><Button onClick={onBackToProject}>{project.name}</Button></div>;
  if (!history || !room) return <div className="room-screen" aria-busy="true" />;

  const ws = walls(room.shape);
  const units = project.unitSystem;
  // While dragging, the plan and the typed numbers show where the item is going (ROOM-08.5).
  const shown = dragged ?? room;
  // Selecting something turns the 3D view to face it (VIEW-02.2); clicking it again lets go.
  const pick = (s: Selection) => {
    const again = !!selection && !!s && JSON.stringify(selection) === JSON.stringify(s);
    setSelection(again ? null : s);
    if (!again && s && s.kind !== 'photos') views.faceFor(room, s);
  };
  const pickFromView = (s: PlanSelection) => {
    if (s?.kind === 'item') { setSelection(s); views.faceFor(room, s); } else pick(s);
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
  const changeItem = (ref: ItemRef) => (item: { id: string }, label: string) => doCommand({ label, apply: (r) => withItem(r, ref, () => item) });
  const removeItem = (ref: ItemRef) => (label: string) => {
    setSelection(null);
    doCommand({ label, apply: (r) => ({ ...r, [listOf(ref.kind)]: (r[listOf(ref.kind)] as { id: string }[]).filter((i) => i.id !== ref.id) }) });
  };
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
            <ListItem key={w.index} selected={isSel({ kind: 'wall', index: w.index })} onClick={() => pick({ kind: 'wall', index: w.index })}>{t.wall(wallLetter(w.index))}</ListItem>
          ))}
          <ListItem selected={isSel({ kind: 'floor' })} onClick={() => pick({ kind: 'floor' })}>{t.floor}</ListItem>
          <ListItem selected={isSel({ kind: 'ceiling' })} onClick={() => pick({ kind: 'ceiling' })}>{t.ceiling}</ListItem>
          <ListItem selected={isSel({ kind: 'photos' })} onClick={() => pick({ kind: 'photos' })}>{t.photos(room.photos.length)}</ListItem>
          {groups.filter((g) => g.ids.length > 0).map((g) => (
            <div key={g.kind} role="group" aria-label={g.title}>
              <h2 className="label-caps">{g.title}</h2>
              {g.ids.map((i) => {
                const ref = { kind: g.kind, id: i.id };
                return (
                  <ListItem key={i.id} selected={isSel({ kind: 'item', ref })} onClick={() => pick({ kind: 'item', ref })}>
                    {nameOf(ref)}{i.hidden && <span className="room-screen__hidden"> {t.hiddenTag}</span>}
                  </ListItem>
                );
              })}
            </div>
          ))}
        </nav>

        <section className="room-screen__view">
          <RoomViews room={shown} views={views} unitSystem={units} lengths="selected" selection={selection?.kind === 'photos' ? null : selection} onSelect={pickFromView}
            label={t.planLabel(room.name)} itemName={nameOf} onDrag2D={dragItem} onDrag3D={dragItem3D} readout={dragging ? dragReadout(shown, dragging, units) : null} />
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
          {selection?.kind === 'item' && (
            <ItemDetails key={selection.ref.id} room={shown} item={selection.ref} unitSystem={units} onChange={changeItem(selection.ref)} onRemove={removeItem(selection.ref)} />
          )}
          {selection?.kind === 'photos' && (
            <RoomPhotos project={project.folder} roomFolder={roomFolder} photos={room.photos}
              onAdd={(added, label) => doCommand({ label, apply: (r) => ({ ...r, photos: [...r.photos, ...added.filter((a) => !r.photos.some((p) => p.file === a.file))] }) })}
              onRemove={(file, label) => doCommand({ label, apply: (r) => ({ ...r, photos: r.photos.filter((p) => p.file !== file) }) })} />
          )}
          {selection?.kind === 'wall' && ws[selection.index] && (
            <>
              <h2>{t.wall(wallLetter(selection.index))}</h2>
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
              <p className="room-screen__fact"><span>{t.area}</span> <b>{(areaMm2(room.shape) / 1e6).toFixed(2)} m²</b></p>
              <p className="room-screen__note">{t.floorNote}</p>
            </>
          )}
          {selection?.kind === 'ceiling' && (
            <>
              <h2>{t.ceiling}</h2>
              <LengthField label={t.height} mm={room.ceilingMm} unitSystem={units} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} onChange={setCeiling} warn={(mm) => (unusualCeiling(mm) ? addRoomStrings.unusualCeiling : null)} />
              <p className="room-screen__note">{t.ceilingNote}</p>
            </>
          )}
        </aside>
      </div>
      {toast && <Toast message={toast} onDismiss={dismiss} timeoutMs={1800} />}
    </div>
  );
}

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
