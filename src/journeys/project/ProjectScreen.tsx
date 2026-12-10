import { useCallback, useState } from 'react';
import type { ProjectSummary } from '../../core/project';
import { Button, PlusIcon } from '../../ui/components/Button';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { projectStrings as t } from './strings';
import '../home/home.css';

interface ProjectScreenProps {
  project: ProjectSummary;
  onBack: () => void;
}

// J2 step 2: the Project screen. Room cards and Add a room arrive in Phase 2 (ROOM-00, PROJ-06).
export function ProjectScreen({ project, onBack }: ProjectScreenProps) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismiss = useCallback(() => setToast(null), []);
  return (
    <div className="home" data-testid="project-screen">
      <header className="home__bar"><Wordmark size="small" /></header>
      <main className="home__main">
        <Button variant="quiet" onClick={onBack}>{t.back}</Button>
        <div className="home__head" style={{ marginTop: 'var(--space-2)' }}>
          <div>
            <h1>{project.name}</h1>
            <div className="home__count label-caps">{t.rooms(project.rooms)} · {project.folder}</div>
          </div>
          <Button variant="main" big icon={<PlusIcon />} onClick={() => setToast({ id: Date.now(), text: t.comingSoon })}>{t.addRoom}</Button>
        </div>
        <SquiggleDivider />
        <div className="home__empty">
          <EmptySquiggle />
          <p className="home__empty-title">{t.emptyTitle}</p>
          <p className="home__empty-hint">{t.emptyHint}</p>
        </div>
      </main>
      {toast && <Toast message={toast} onDismiss={dismiss} />}
    </div>
  );
}
