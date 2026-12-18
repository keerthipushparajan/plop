import { useState, type ReactNode } from 'react';
import type { Surface } from '../../../core/room/finish';
import { finishStrings as t } from './strings';
import type { FinishTab } from './FinishPanel';
import './finish.css';

// FIN-03.3: a wall's, the floor's or the ceiling's details open with tabs: Paint, Wallpaper,
// and Tiles and wood (walls); Tiles and wood, and Paint (floor); Paint and Wallpaper (ceiling),
// as in the step 3 mockup.

export type SurfaceTab = 'paint' | FinishTab;

export const tabsFor = (s: Surface): SurfaceTab[] =>
  s.kind === 'wall' ? ['paint', 'wallpaper', 'tiles'] : s.kind === 'floor' ? ['tiles', 'paint'] : ['paint', 'wallpaper'];

interface SurfacePanelProps {
  surface: Surface;
  /** The tab to open on: the finish's, or Paint when painted, or the first. */
  start: SurfaceTab;
  paint: ReactNode;
  finish: (tab: FinishTab) => ReactNode;
}

export function SurfacePanel({ surface, start, paint, finish }: SurfacePanelProps) {
  const tabs = tabsFor(surface);
  const [tab, setTab] = useState<SurfaceTab>(tabs.includes(start) ? start : tabs[0]!);
  return (
    <div className="surface">
      <div className="surface__tabs" role="tablist" aria-label={t.tabsLabel}>
        {tabs.map((x) => (
          <button key={x} type="button" role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{t.tabs[x]}</button>
        ))}
      </div>
      {tab === 'paint' ? paint : finish(tab)}
    </div>
  );
}
