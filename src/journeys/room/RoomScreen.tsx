import { useCallback, useEffect, useRef, useState } from 'react';
import { canRedo, canUndo, redo, redoLabel, run, startHistory, undo, undoLabel, type Command, type History } from '../../core/history';
import type { ProjectSummary } from '../../core/project';
import { areaMm2, wallLetter, walls } from '../../core/room/geometry';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS, withWallLength } from '../../core/room/rules';
import type { RoomFile } from '../../core/room/schema';
import { matchesShortcut, SHORTCUTS } from '../../core/shortcuts';
import { formatLength, formatPlanLength } from '../../core/units';
import { PlanView, type PlanSelection } from '../../plan2d/PlanView';
import { Button } from '../../ui/components/Button';
import { LengthField } from '../../ui/components/LengthField';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { registerPendingSave } from '../pendingSaves';
import { addRoomStrings, roomStrings as t } from './strings';
import './room.css';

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
  const [selection, setSelection] = useState<PlanSelection>(null);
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
  const pick = (s: PlanSelection) => setSelection((cur) => (cur && s && JSON.stringify(cur) === JSON.stringify(s) ? null : s));
  const isSel = (s: NonNullable<PlanSelection>) => JSON.stringify(selection) === JSON.stringify(s);
  const setWall = (index: number, mm: number) => doCommand({
    label: t.setWall(wallLetter(index), formatPlanLength(mm, units)),
    apply: (r) => ({ ...r, shape: withWallLength(r.shape, index, mm) }),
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
        </nav>

        <section className="room-screen__view">
          <PlanView shape={room.shape} unitSystem={units} lengths="selected" selection={selection} onSelect={pick} label={t.planLabel(room.name)} />
        </section>

        <aside className="room-screen__details" aria-label="Details" data-testid="details">
          {selection === null && (<><h2>{room.name}</h2><p className="room-screen__note">{t.nothingSelected}</p></>)}
          {selection?.kind === 'wall' && ws[selection.index] && (
            <>
              <h2>{t.wall(wallLetter(selection.index))}</h2>
              <LengthField key={`w${selection.index}`} label={t.length} mm={ws[selection.index]!.lengthMm} unitSystem={units} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm}
                onChange={(mm) => setWall(selection.index, mm)} warn={(mm) => (unusualWall(mm) ? addRoomStrings.unusualWall : null)} />
              {room.shape.kind === 'rectangle' && <p className="room-screen__note">{t.lengthNote}</p>}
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
