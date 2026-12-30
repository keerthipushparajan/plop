import { useEffect, useState } from 'react';
import type { BackupInfo } from '../../core/bridge';
import type { ProjectSummary } from '../../core/project';
import { Button } from '../../ui/components/Button';
import { Dialog } from '../../ui/components/Dialog';
import { projectStrings as t } from './strings';

interface BackupsDialogProps {
  project: ProjectSummary;
  onClose: () => void;
  onRestored: (project: ProjectSummary) => void;
}

function when(savedAt: string): string {
  const d = new Date(savedAt);
  const today = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }).toLowerCase();
  if (d.toDateString() === today.toDateString()) return `today, ${time}`;
  return `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase()}, ${time}`;
}

/** APP-04.2: backups by date, each one restorable. */
export function BackupsDialog({ project, onClose, onRestored }: BackupsDialogProps) {
  const [backups, setBackups] = useState<BackupInfo[] | null>(null);
  const [confirming, setConfirming] = useState<BackupInfo | null>(null);
  useEffect(() => { void window.plop.projects.backups(project.folder).then(setBackups); }, [project.folder]);

  if (confirming) {
    return (
      <Dialog title={t.restoreTitle(when(confirming.savedAt))} onClose={() => setConfirming(null)}>
        <p>{t.restoreBody}</p>
        <div className="dialog__actions">
          <Button variant="quiet" onClick={() => setConfirming(null)}>{t.cancel}</Button>
          <Button variant="main" onClick={() => void window.plop.projects.restore(project.folder, confirming.file).then(onRestored)}>{t.restore}</Button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={t.backupsTitle} onClose={onClose}>
      <p className="field__hint">{t.backupsHint}</p>
      {backups?.length === 0 && <p>{t.noBackups}</p>}
      {backups && backups.length > 0 && (
        <ul className="backup-list" data-testid="backup-list">
          {backups.map((b) => (
            <li key={b.file}>
              <span>{when(b.savedAt)}</span>
              <Button onClick={() => setConfirming(b)}>{t.restoreThis}</Button>
            </li>
          ))}
        </ul>
      )}
      <div className="dialog__actions"><Button variant="quiet" onClick={onClose}>{t.close}</Button></div>
    </Dialog>
  );
}
