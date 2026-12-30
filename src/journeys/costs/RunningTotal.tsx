import { formatMoney } from '../../core/money';
import { roomProductStrings as pt } from '../room/products/strings';
import { costStrings as t } from './strings';
import type { Costs } from './useCosts';
import './costs.css';

/** COST-05.1: what the room and the project cost, always in sight; pressing it opens the cost sheet. */
export function RunningTotal({ costs, currency, onOpen }: { costs: Costs; currency: string; onOpen: () => void }) {
  const money = (minor: number) => formatMoney({ minor, currency });
  const { open, projectMinor, noRate: other, budget } = costs;
  return (
    <button type="button" className="running-total" data-testid="running-total" data-short={(other > 0 && !!budget) || undefined} title={other ? pt.otherCurrency(other) : t.openLabel} aria-haspopup="dialog" onClick={onOpen}>
      <span className="visually-hidden">{t.openLabel}: </span>
      <span>{pt.room} <b>{money(open?.totalMinor ?? 0)}</b></span>
      <span className="running-total__project">{pt.project} <b>{money(projectMinor)}</b></span>
      {budget && <span className="running-total__budget" data-over={budget.over || undefined}>{budget.over && <span aria-hidden="true">! </span>}{t.used(budget.percent)}</span>}
      {other > 0 && <span className="running-total__other" aria-label={pt.notCounted(other)}><span className="running-total__words">{pt.notCounted(other)}</span><span className="running-total__short">+{other}</span></span>}
    </button>
  );
}
