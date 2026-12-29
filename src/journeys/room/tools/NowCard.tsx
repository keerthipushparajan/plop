import type { CSSProperties } from 'react';
import { Button } from '../../../ui/components/Button';
import { Icon } from '../../../ui/components/Icon';
import { toolStrings as t } from './strings';
import './tools.css';

export interface NowLine {
  id: string;
  name: string;
  note?: string;
  /** The colour or sample picture of what's there; none when it differs from wall to wall. */
  swatch?: CSSProperties;
  onTakeOff?: () => void;
}

// FIN-10.2 / 10.3: what's there now, with Take it off beside it: the same for paint, wallpaper,
// tiles, wood and curtains.
export function NowCard({ what, lines }: { what: string; lines: NowLine[] }) {
  return (
    <div className="now-card" data-testid="now-card">
      <small className="now-card__title">{t.onNow(what)}</small>
      {lines.map((l) => (
        <div key={l.id} className="now-card__line">
          <span className={`now-card__swatch${l.swatch ? '' : ' is-mixed'}`} style={l.swatch} aria-hidden="true" />
          <div className="now-card__words"><b>{l.name}</b>{l.note && <small>{l.note}</small>}</div>
          {l.onTakeOff && <Button compact icon={<Icon name="cross" />} onClick={l.onTakeOff}>{t.takeOff}</Button>}
        </div>
      ))}
    </div>
  );
}
