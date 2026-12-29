import { useCallback, useEffect, useMemo, useState } from 'react';
import { findCurrency } from '../../core/currencies';
import { sortAndFilterProjects, type ProjectSummary } from '../../core/project';
import type { Settings } from '../../core/settings';
import { Button, PlusIcon } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { ProjectCard, type CardAction } from './ProjectCard';
import { BinDialog, NameDialog } from './ProjectDialogs';
import { homeStrings as t } from './strings';
import './home.css';
import './project-card.css';

interface HomeScreenProps {
  settings: Settings;
  onOpenProject: (project: ProjectSummary) => void;
  onSettings: () => void;
  /** APP-08.5: clicking the wordmark plays the opening again. */
  onReplayOpening: () => void;
  /** PROD-03: opens the product library. */
  onLibrary: () => void;
}

type DialogState = { kind: 'new' } | { kind: 'rename'; project: ProjectSummary } | { kind: 'bin'; project: ProjectSummary } | null;

let toastId = 0;

// APP-01 Home, with projects as cards (PROJ-01 to PROJ-04, APP-07.3).
export function HomeScreen({ settings, onOpenProject, onSettings, onReplayOpening, onLibrary }: HomeScreenProps) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const currency = findCurrency(settings.currency);
  const now = useMemo(() => new Date(), [projects]); // eslint-disable-line react-hooks/exhaustive-deps

  const api = window.plop.projects;
  const refresh = useCallback(async () => setProjects(await api.list()), [api]);
  useEffect(() => { void refresh(); }, [refresh]);

  const say = (text: string, onUndo?: () => void) => setToast({ id: ++toastId, text, onUndo, undoLabel: t.undo });
  const dismissToast = useCallback(() => setToast(null), []);
  const attempt = async (work: () => Promise<void>) => {
    try { await work(); } catch { say(t.toastError); await refresh(); }
  };

  const onAction = (action: CardAction, project: ProjectSummary) => void attempt(async () => {
    switch (action) {
      case 'open':
        onOpenProject(await api.open(project.folder));
        return;
      case 'rename':
        setDialog({ kind: 'rename', project });
        return;
      case 'duplicate': {
        const copy = await api.duplicate(project.folder);
        setFresh(copy.folder);
        await refresh();
        say(t.toastDuplicated(copy.name));
        return;
      }
      case 'show':
        await api.showInFolder(project.folder);
        return;
      case 'bin':
        setDialog({ kind: 'bin', project });
        return;
      case 'find': {
        const found = await api.locate(project.folder);
        if (found === 'not-a-project') say(t.toastNotProject);
        else if (found) { await refresh(); say(t.toastFound(found.name)); }
        return;
      }
      case 'forget': {
        const entry = await api.forget(project.folder);
        await refresh();
        say(t.toastForgotten, entry ? () => void attempt(async () => { await api.remember(entry); await refresh(); }) : undefined);
        return;
      }
    }
  });

  const visible = projects ? sortAndFilterProjects(projects, search) : [];

  return (
    <div className="home" data-testid="home">
      <header className="home__bar">
        <button
          type="button"
          className="home__wordmark"
          aria-label={t.replayOpening}
          data-own-sound
          onClick={() => { onReplayOpening(); setSearch(''); void refresh(); }}
        >
          <Wordmark size="small" />
        </button>
        {projects !== null && projects.length > 0 && (
          <label className="home__search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input type="search" placeholder={t.search} aria-label={t.search} value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        )}
        <button type="button" className="home__chip" aria-label={t.unitsChipLabel} data-testid="units-chip" onClick={onSettings}>
          {t.unitsChip(settings.unitSystem, currency?.symbol ?? '', settings.currency)}
        </button>
        <Button icon={<Icon name="library" />} onClick={onLibrary}>{t.library}</Button>
        <Button icon={<Icon name="settings" />} onClick={onSettings}>{t.settings}</Button>
      </header>
      <main className="home__main">
        <div className="home__head">
          <div>
            <h1>{t.title}</h1>
            {projects !== null && projects.length > 0 && <div className="home__count label-caps">{t.count(projects.length)}</div>}
          </div>
          <Button variant="main" big icon={<PlusIcon />} onClick={() => setDialog({ kind: 'new' })}>{t.newProject}</Button>
        </div>
        <SquiggleDivider />
        {projects !== null && projects.length === 0 && (
          <div className="home__empty">
            <EmptySquiggle />
            <p className="home__empty-title">{t.emptyTitle}</p>
            <p className="home__empty-hint">{t.emptyHint}</p>
          </div>
        )}
        {projects !== null && projects.length > 0 && visible.length === 0 && (
          <div className="home__empty">
            <p className="home__empty-title">{t.noMatch(search)}</p>
            <Button onClick={() => setSearch('')}>{t.clearSearch}</Button>
          </div>
        )}
        {visible.length > 0 && (
          <div className="project-grid">
            {visible.map((p) => <ProjectCard key={p.folder} project={p} now={now} fresh={p.folder === fresh} onAction={onAction} />)}
          </div>
        )}
      </main>

      {dialog?.kind === 'new' && (
        <NameDialog
          mode="new"
          onCancel={() => setDialog(null)}
          onSubmit={(name) => void attempt(async () => {
            setDialog(null);
            const created = await api.create(name);
            onOpenProject(created);
          })}
        />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog
          mode="rename"
          initialName={dialog.project.name}
          onCancel={() => setDialog(null)}
          onSubmit={(name) => void attempt(async () => {
            const project = dialog.project;
            setDialog(null);
            await api.rename(project.folder, name);
            await refresh();
            say(t.toastRenamed);
          })}
        />
      )}
      {dialog?.kind === 'bin' && (
        <BinDialog
          name={dialog.project.name}
          onCancel={() => setDialog(null)}
          onConfirm={() => void attempt(async () => {
            const project = dialog.project;
            setDialog(null);
            await api.moveToBin(project.folder);
            await refresh();
            say(t.toastBinned(project.name), () => void attempt(async () => { await api.undoMoveToBin(project.folder); await refresh(); }));
          })}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}
