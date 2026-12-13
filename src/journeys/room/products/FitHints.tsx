import type { FitProblem } from '../../../core/room/fit';
import { fitStrings as t } from './strings';

interface FitHintsProps {
  problems: readonly FitProblem[];
  onShow: (placedId: string) => void;
  onDismiss: (problem: FitProblem) => void;
}

// FIT-06: the hints panel at the side, never over the room view. The summary is always there
// while the room has products (FIT-06.2); each warning has Show me and a dismiss (FIT-06.1).
export function FitHints({ problems, onShow, onDismiss }: FitHintsProps) {
  return (
    <section className="fit-hints" aria-label={t.heading} data-testid="fit-hints">
      <p className={`fit-hints__summary${problems.length ? ' is-bad' : ''}`} role="status">
        <span className="fit-hints__light" aria-hidden="true" />{problems.length ? t.toCheck(problems.length) : t.allGood}
      </p>
      {problems.map((p) => (
        <div key={`${p.placedId}-${p.key}`} className="fit-hints__hint" data-testid="fit-hint">
          <p>{p.text} {p.fix}</p>
          <div className="fit-hints__actions">
            <button type="button" onClick={() => onShow(p.placedId)}>{t.showMe}</button>
            <button type="button" onClick={() => onDismiss(p)}>{t.dismiss}</button>
          </div>
        </div>
      ))}
    </section>
  );
}
