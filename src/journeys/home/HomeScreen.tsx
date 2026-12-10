import { useState } from 'react';
import { findCurrency } from '../../core/currencies';
import type { Settings } from '../../core/settings';
import { Button, PlusIcon } from '../../ui/components/Button';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Wordmark } from '../../ui/components/Wordmark';
import { flags } from '../../features/flags';
import { homeStrings as t } from './strings';
import './home.css';

interface HomeScreenProps {
  settings: Settings;
}

// APP-01: Home. Project cards arrive with PROJ-01..06 (behind flags.projects).
export function HomeScreen({ settings }: HomeScreenProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const currency = findCurrency(settings.currency);

  return (
    <div className="home" data-testid="home">
      <header className="home__bar">
        <Wordmark size="small" />
        <span className="home__chip" aria-label={t.unitsChipLabel} data-testid="units-chip">
          {t.unitsChip(settings.unitSystem, currency?.symbol ?? '', settings.currency)}
        </span>
      </header>
      <main className="home__main">
        <div className="home__head">
          <h1>{t.title}</h1>
          <Button
            variant="main"
            big
            icon={<PlusIcon />}
            onClick={() => { if (!flags.projects) setNotice(t.comingSoon); }}
          >
            {t.newProject}
          </Button>
        </div>
        <SquiggleDivider />
        <div className="home__empty">
          <EmptySquiggle />
          <p className="home__empty-title">{t.emptyTitle}</p>
          <p className="home__empty-hint">{t.emptyHint}</p>
        </div>
      </main>
      {notice && (
        <div className="home__toast" role="status">{notice}</div>
      )}
    </div>
  );
}
