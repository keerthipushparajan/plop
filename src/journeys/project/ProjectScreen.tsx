import { useCallback, useEffect, useState } from 'react';
import { CURRENCIES, findCurrency } from '../../core/currencies';
import type { ProjectSummary } from '../../core/project';
import type { RoomSummary } from '../../core/room/schema';
import type { UnitSystem } from '../../core/settings';
import { RoomCard } from './RoomCard';
import { Button, PlusIcon } from '../../ui/components/Button';
import { Choice } from '../../ui/components/Choice';
import { Dialog } from '../../ui/components/Dialog';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { BackupsDialog } from './BackupsDialog';
import { projectStrings as t } from './strings';
import '../home/home.css';

interface ProjectScreenProps {
  project: ProjectSummary;
  onChange: (project: ProjectSummary) => void;
  onBack: () => void;
  onSettings: () => void;
  onAddRoom: () => void;
  onOpenRoom: (room: RoomSummary) => void;
}

// J2 step 2 and PROJ-06: the Project screen, with a card for each room and Add a room (ROOM-00).
export function ProjectScreen({ project, onChange, onBack, onSettings, onAddRoom, onOpenRoom }: ProjectScreenProps) {
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  useEffect(() => {
    let alive = true;
    window.plop.rooms.list(project.folder).then((list) => { if (alive) setRooms(list); }, () => { if (alive) setRooms([]); });
    return () => { alive = false; };
  }, [project.folder]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [editing, setEditing] = useState(false);
  const [showBackups, setShowBackups] = useState(false);
  const dismiss = useCallback(() => setToast(null), []);
  const currency = findCurrency(project.currency);

  return (
    <div className="home" data-testid="project-screen">
      <header className="home__bar">
        <Wordmark size="small" />
        <span style={{ marginLeft: 'auto' }} />
        <Button variant="quiet" onClick={onSettings}>{t.settings}</Button>
      </header>
      <main className="home__main">
        <Button variant="quiet" onClick={onBack}>{t.back}</Button>
        <div className="home__head" style={{ marginTop: 'var(--space-2)' }}>
          <div>
            <h1>{project.name}</h1>
            <div className="home__count label-caps" data-testid="project-meta">
              {t.rooms(project.rooms)} · {project.unitSystem === 'metric' ? 'mm' : 'ft·in'} · {currency?.symbol} {project.currency}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button onClick={() => setEditing(true)}>{t.details}</Button>
            <Button onClick={() => setShowBackups(true)}>{t.backups}</Button>
            <Button variant="main" big icon={<PlusIcon />} onClick={onAddRoom}>{t.addRoom}</Button>
          </div>
        </div>
        <SquiggleDivider />
        {rooms && rooms.length > 0 && (
          <div className="room-cards" data-testid="room-cards">
            {rooms.map((room) => <RoomCard key={room.folder} room={room} unitSystem={project.unitSystem} onOpen={() => onOpenRoom(room)} />)}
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
          onSave={async (details) => {
            setEditing(false);
            try {
              onChange(await window.plop.projects.updateDetails(project.folder, details));
              setToast({ id: Date.now(), text: t.savedDetails });
            } catch {
              setToast({ id: Date.now(), text: t.failed });
            }
          }}
        />
      )}
      {showBackups && (
        <BackupsDialog
          project={project}
          onClose={() => setShowBackups(false)}
          onRestored={(restored) => { setShowBackups(false); onChange(restored); setToast({ id: Date.now(), text: t.restored }); }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismiss} />}
    </div>
  );
}

interface DetailsDialogProps {
  project: ProjectSummary;
  onCancel: () => void;
  onSave: (details: { unitSystem: UnitSystem; currency: string }) => void;
}

/** APP-05.1 and APP-05.3: a project's own unit and currency. */
function DetailsDialog({ project, onCancel, onSave }: DetailsDialogProps) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(project.unitSystem);
  const [currency, setCurrency] = useState(project.currency);
  return (
    <Dialog title={t.detailsTitle} onClose={onCancel}>
      <form style={{ display: 'contents' }} onSubmit={(e) => { e.preventDefault(); onSave({ unitSystem, currency }); }}>
        <Choice label={t.unit} value={unitSystem} options={[{ value: 'metric', label: t.metric }, { value: 'imperial', label: t.imperial }]} onChange={setUnitSystem} />
        <div className="field">
          <label htmlFor="project-currency">{t.currency}</label>
          <select id="project-currency" className="field__input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{`${c.symbol}  ${c.name} (${c.code})`}</option>)}
          </select>
          {currency !== project.currency && <span className="field__hint">{t.currencyNoPrices}</span>}
        </div>
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
          <Button type="submit" variant="main">{t.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}
