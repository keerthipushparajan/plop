import { useEffect, useRef, useState } from 'react';
import { lastOpenedLabel } from '../../core/lastOpened';
import type { ProjectSummary } from '../../core/project';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { RoomArt } from '../../ui/components/RoomArt';
import { homeStrings as t } from './strings';

export type CardAction = 'open' | 'rename' | 'duplicate' | 'show' | 'bin' | 'find' | 'forget';

interface ProjectCardProps {
  project: ProjectSummary;
  now: Date;
  fresh: boolean;
  onAction: (action: CardAction, project: ProjectSummary) => void;
}

// PROJ-02.3: picture, name, number of rooms, last opened. APP-01.3: missing projects.
export function ProjectCard({ project, now, fresh, onAction }: ProjectCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    menu.current?.querySelector('button')?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && menu.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', close); };
  }, [menuOpen]);

  const act = (action: CardAction) => { setMenuOpen(false); onAction(action, project); };

  if (project.tooNew) {
    return (
      <article className="project-card project-card--missing" data-testid="project-card" data-name={project.name}>
        <div className="project-card__art project-card__art--missing">
          <span className="project-card__missing-label">{t.tooNew}</span>
        </div>
        <div className="project-card__info">
          <span className="project-card__name">{project.name}</span>
          <span className="label-caps">{t.tooNewDetail}</span>
        </div>
        <div className="project-card__fix">
          <Button onClick={() => act('show')}>{t.menuShow}</Button>
        </div>
      </article>
    );
  }

  if (project.missing) {
    return (
      <article className="project-card project-card--missing" data-testid="project-card" data-name={project.name}>
        <div className="project-card__art project-card__art--missing">
          <span className="project-card__missing-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></svg>
            {t.missing}
          </span>
        </div>
        <div className="project-card__info">
          <span className="project-card__name">{project.name}</span>
          <span className="label-caps">{t.missingDetail}</span>
        </div>
        <div className="project-card__fix">
          <Button onClick={() => act('find')}>{t.find}</Button>
          <Button variant="quiet" onClick={() => act('forget')}>{t.forget}</Button>
        </div>
      </article>
    );
  }

  return (
    <article className={`project-card${fresh ? ' project-card--fresh' : ''}`} data-testid="project-card" data-name={project.name}>
      <CropMarks />
      <button type="button" className="project-card__open" aria-label={t.open(project.name)} onClick={() => act('open')}>
        <span className="project-card__art"><RoomArt colourway={project.cardColour} /></span>
        <span className="project-card__info">
          <span className="project-card__name">{project.name}</span>
          <span className="label-caps">{t.rooms(project.rooms)} · {lastOpenedLabel(project.lastOpenedAt, now)}</span>
        </span>
      </button>
      <div className="project-card__buttons">
        <Button className="project-card__go" aria-label={t.openButtonLabel(project.name)} onClick={() => act('open')}>{t.openButton}</Button>
        <Button aria-label={t.more(project.name)} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>{t.moreButton}</Button>
      </div>
      {menuOpen && (
        <div className="project-card__menu" role="menu" ref={menu}>
          <button type="button" role="menuitem" onClick={() => act('open')}>{t.menuOpen}</button>
          <button type="button" role="menuitem" onClick={() => act('rename')}>{t.menuRename}</button>
          <button type="button" role="menuitem" onClick={() => act('duplicate')}>{t.menuDuplicate}</button>
          <button type="button" role="menuitem" onClick={() => act('show')}>{t.menuShow}</button>
          <button type="button" role="menuitem" className="project-card__danger" onClick={() => act('bin')}>{t.menuBin}</button>
        </div>
      )}
    </article>
  );
}
