import { useCallback, useEffect, useState } from 'react';
import { findCurrency } from '../../core/currencies';
import type { ProjectDetails, ProjectSummary } from '../../core/project';
import type { RoomSummary } from '../../core/room/schema';
import { RoomCard, type RoomCardAction } from './RoomCard';
import { RoomBinDialog, RoomDetailsDialog, RoomNameDialog } from './RoomDialogs';
import { Button, PlusIcon } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { BackupsDialog } from './BackupsDialog';
import { ProjectCostSheet } from '../costs/ProjectCostSheet';
import { costStrings } from '../costs/strings';
import { usesAnything } from '../../core/product/productList';
import { ProductListDialog } from '../productlist/ProductListDialog';
import { productListStrings } from '../productlist/strings';
import { DetailsDialog } from './DetailsDialog';
import { projectStrings as t } from './strings';
import '../home/home.css';

interface ProjectScreenProps {
  project: ProjectSummary;
  onChange: (project: ProjectSummary) => void;
  /** APP-11.2: back to the projects on Home. */
  onHome: () => void;
  onSettings: () => void;
  /** PROD-03: opens the product library. */
  onLibrary: () => void;
  onAddRoom: () => void;
  onOpenRoom: (room: RoomSummary) => void;
}

// J2 step 2 and PROJ-06: the Project screen, with a card for each room and Add a room (ROOM-00).
export function ProjectScreen({ project, onChange, onHome, onSettings, onLibrary, onAddRoom, onOpenRoom }: ProjectScreenProps) {
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  useEffect(() => {
    let alive = true;
    window.plop.rooms.list(project.folder).then((list) => { if (alive) setRooms(list); }, () => { if (alive) setRooms([]); });
    return () => { alive = false; };
  }, [project.folder]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [roomDialog, setRoomDialog] = useState<{ kind: 'details' | 'rename' | 'bin'; room: RoomSummary } | null>(null);

  // PROJ-06.4 to 06.8: the room card's More menu. The room count in the heading follows the list.
  const reload = async () => {
    const list = await window.plop.rooms.list(project.folder);
    setRooms(list);
    if (list.length !== project.rooms) onChange({ ...project, rooms: list.length });
  };
  const attempt = async (work: () => Promise<void>) => {
    try { await work(); } catch { setToast({ id: Date.now(), text: t.failed }); await reload().catch(() => undefined); }
  };
  const onRoomAction = (action: RoomCardAction, room: RoomSummary) => {
    if (action === 'open') onOpenRoom(room);
    else if (action === 'duplicate') {
      void attempt(async () => {
        const copy = await window.plop.rooms.duplicate(project.folder, room.folder);
        await reload();
        setToast({ id: Date.now(), text: t.roomDuplicated(copy.name) });
      });
    } else setRoomDialog({ kind: action, room });
  };
  // APP-05.3: a change of currency can be undone, rates included.
  const saveDetails = async (details: ProjectDetails, canUndo: boolean) => {
    const before: ProjectDetails = { unitSystem: project.unitSystem, currency: project.currency, rates: project.rates };
    try {
      onChange(await window.plop.projects.updateDetails(project.folder, details));
      const undo = canUndo && details.currency !== before.currency;
      setToast({ id: Date.now(), text: undo ? t.currencyChanged(details.currency) : t.savedDetails, ...(undo ? { undoLabel: t.undo, onUndo: () => void saveDetails(before, false) } : {}) });
    } catch {
      setToast({ id: Date.now(), text: t.failed });
    }
  };
  const [editing, setEditing] = useState(false);
  const [showCosts, setShowCosts] = useState(false);
  const closeCosts = useCallback(() => setShowCosts(false), []);
  const [showBackups, setShowBackups] = useState(false);
  // PROD-06: every product in the project, with its link.
  const [listing, setListing] = useState(false);
  const stopListing = useCallback(() => setListing(false), []);
  const dismiss = useCallback(() => setToast(null), []);
  const currency = findCurrency(project.currency);

  return (
    <div className="home" data-testid="project-screen">
      <header className="home__bar">
        <Wordmark size="small" />
        <Button icon={<Icon name="home" />} onClick={onHome}>{t.home}</Button>
        <span style={{ marginLeft: 'auto' }} />
        <Button icon={<Icon name="library" />} onClick={onLibrary}>{t.library}</Button>
        <Button icon={<Icon name="settings" />} onClick={onSettings}>{t.settings}</Button>
      </header>
      <main className="home__main">
        <div className="home__head">
          <div>
            <h1>{project.name}</h1>
            <div className="home__count label-caps" data-testid="project-meta">
              {t.rooms(project.rooms)} · {project.unitSystem === 'metric' ? 'mm' : 'ft·in'} · {currency?.symbol} {project.currency}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button onClick={() => setShowCosts(true)}>{costStrings.open}</Button>
            {rooms?.some((r) => usesAnything(r.favourite ?? r)) && <Button icon={<Icon name="list" />} onClick={() => { setToast(null); setListing(true); }}>{productListStrings.open}</Button>}
            <Button onClick={() => setEditing(true)}>{t.details}</Button>
            <Button onClick={() => setShowBackups(true)}>{t.backups}</Button>
            <Button variant="main" big icon={<PlusIcon />} onClick={onAddRoom}>{t.addRoom}</Button>
          </div>
        </div>
        <SquiggleDivider />
        {rooms && rooms.length > 0 && (
          <div className="room-cards" data-testid="room-cards">
            {rooms.map((room) => <RoomCard key={room.folder} room={room} unitSystem={project.unitSystem} onAction={onRoomAction} />)}
          </div>
        )}
        {rooms && rooms.length === 0 && (
          <div className="home__empty">
            <EmptySquiggle />
            <p className="home__empty-title">{t.emptyTitle}</p>
            <p className="home__empty-hint">{t.emptyHint}</p>
          </div>
        )}
      </main>
      {editing && (
        <DetailsDialog
          project={project}
          onCancel={() => setEditing(false)}
          onSave={(details) => { setEditing(false); void saveDetails(details, true); }}
        />
      )}
      {showCosts && <ProjectCostSheet project={project} onProject={onChange} onToast={setToast} onClose={closeCosts} />}
      {listing && <ProductListDialog project={project.folder} onClose={stopListing} />}
      {showBackups && (
        <BackupsDialog
          project={project}
          onClose={() => setShowBackups(false)}
          onRestored={(restored) => { setShowBackups(false); onChange(restored); setToast({ id: Date.now(), text: t.restored }); }}
        />
      )}
      {roomDialog?.kind === 'details' && (
        <RoomDetailsDialog
          project={project.folder}
          room={roomDialog.room}
          unitSystem={project.unitSystem}
          onClose={() => setRoomDialog(null)}
          onEdit={() => { const room = roomDialog.room; setRoomDialog(null); onOpenRoom(room); }}
        />
      )}
      {roomDialog?.kind === 'rename' && (
        <RoomNameDialog
          name={roomDialog.room.name}
          onCancel={() => setRoomDialog(null)}
          onSubmit={(name) => {
            const room = roomDialog.room;
            setRoomDialog(null);
            void attempt(async () => {
              await window.plop.rooms.rename(project.folder, room.folder, name);
              await reload();
              setToast({ id: Date.now(), text: t.roomRenamed });
            });
          }}
        />
      )}
      {roomDialog?.kind === 'bin' && (
        <RoomBinDialog
          name={roomDialog.room.name}
          onCancel={() => setRoomDialog(null)}
          onConfirm={() => {
            const room = roomDialog.room;
            setRoomDialog(null);
            void attempt(async () => {
              await window.plop.rooms.moveToBin(project.folder, room.folder);
              await reload();
              setToast({
                id: Date.now(), text: t.roomBinned(room.name), undoLabel: t.undo,
                onUndo: () => void attempt(async () => { await window.plop.rooms.undoMoveToBin(project.folder, room.folder); await reload(); }),
              });
            });
          }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismiss} />}
    </div>
  );
}
