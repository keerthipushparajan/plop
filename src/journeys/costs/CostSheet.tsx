import { useCallback, useEffect, useState } from 'react';
import type { PaintPrice } from '../../core/costs/paintPrice';
import { costWords } from '../../core/costs/words';
import { formatMoney, type Money } from '../../core/money';
import type { ProjectSummary } from '../../core/project';
import { isFavouriteOpen, optionOf } from '../../core/room/options';
import type { RoomFile } from '../../core/room/schema';
import { Button } from '../../ui/components/Button';
import { Choice } from '../../ui/components/Choice';
import { Dialog } from '../../ui/components/Dialog';
import type { ToastMessage } from '../../ui/components/Toast';
import { flushLateSaves } from '../lateSaves';
import { flushPendingSaves } from '../pendingSaves';
import { CostRows } from './CostRows';
import { PriceField } from './PriceField';
import { costStrings as t } from './strings';
import { useProjectCosts, type Costs, type ProjectRoom } from './useCosts';
import './costs.css';

interface CostSheetProps {
  project: ProjectSummary;
  onProject: (project: ProjectSummary) => void;
  costs: Costs;
  /** The room on screen; null on the Project screen, which shows the whole project only. */
  here: ProjectRoom | null;
  thumbs: Record<string, string | null>;
  onPrice: (productId: string, price: Money | null) => void;
  onToast: (toast: ToastMessage) => void;
  /** Keep this one steady: the box takes the focus again when it changes. */
  onClose: () => void;
}

const optionName = (room: RoomFile, id: string) => (room.options.list.length > 1 ? optionOf(room, id)?.name ?? null : null);

// J10 / COST-01 to COST-03: everything a room or the project costs, against the budget.
export function CostSheet({ project, onProject, costs, here, thumbs, onPrice, onToast, onClose }: CostSheetProps) {
  const [scope, setScope] = useState<'room' | 'project'>(here ? 'room' : 'project');
  const [saving, setSaving] = useState(false);
  const say = useCallback((text: string) => onToast({ id: Date.now(), text }), [onToast]);
  const failed = useCallback(() => say(t.saveFailed), [say]);
  const setCosts = useProjectCosts(project, onProject, failed);
  useEffect(() => () => void flushLateSaves(), []);
  const { currency } = project;
  const money = (minor: number) => formatMoney({ minor, currency });
  const { budget } = costs;

  const mine = scope === 'room' && here && costs.open ? { ...here, costs: costs.open } : null;
  const groups = mine ? [mine] : costs.counted;
  const sum = mine ? mine.costs : { totalMinor: costs.projectMinor, noPrice: costs.noPrice, noRate: costs.noRate };
  const setPaint = (key: string, price: PaintPrice) => setCosts({ paintPrices: { ...project.paintPrices, [key]: price } });

  const saveExcel = async () => {
    setSaving(true);
    try {
      // The file is made from what is saved, so everything typed goes to disk first.
      await flushPendingSaves();
      const file = await window.plop.projects.saveExcel(project.folder, mine ? mine.folder : null);
      onToast({ id: Date.now(), text: t.saved(file), stayMs: 7000, undoLabel: t.show, onUndo: () => void window.plop.projects.showDeliverables(project.folder) });
    } catch { say(t.excelFailed); }
    setSaving(false);
  };

  return (
    <Dialog title={t.title} onClose={onClose} className="cost-sheet">
      {here && <Choice label={t.which} value={scope} options={[{ value: 'room', label: t.thisRoom }, { value: 'project', label: t.wholeProject }]} onChange={setScope} />}
      <div className="cost-sheet__budget" data-over={budget?.over || undefined}>
        <label htmlFor="budget">{t.budget}</label>
        <PriceField id="budget" value={budget ? { minor: budget.budgetMinor, currency } : null} currency={currency} placeholder={t.budgetNone} onChange={(typed) => setCosts({ budget: typed })} />
        <span className="cost-sheet__bar" aria-hidden="true"><i style={{ width: `${Math.min(100, budget?.percent ?? 0)}%` }} /></span>
        <span role="status" data-testid="budget-left">
          {!budget ? (project.budget ? t.budgetNoRate(project.budget.currency) : t.budgetHint)
            : budget.over ? <b className="cost-sheet__over"><span aria-hidden="true">! </span>{t.over(money(-budget.leftMinor))}</b> : <><b>{money(budget.leftMinor)}</b> {t.leftAfter}</>}
        </span>
      </div>
      {mine && !isFavouriteOpen(mine.room) && <p className="cost-sheet__note">{t.notFavourite(optionOf(mine.room, mine.room.options.openId)!.name, optionOf(mine.room, mine.room.options.favouriteId)!.name)}</p>}
      <div className="cost-sheet__scroll" tabIndex={0} role="group" aria-label={mine ? t.thisRoom : t.wholeProject}>
        <table>
          <thead><tr><th scope="col">{t.what}</th><th scope="col">{t.howMany}</th><th scope="col">{t.priceForOne}</th><th scope="col">{t.total}</th></tr></thead>
          {groups.map((g) => <CostRows key={g.folder} title={g.room.name} option={optionName(g.room, g.room.options.openId)} costs={g.costs} currency={currency} thumbs={thumbs} onPrice={onPrice} onPaint={setPaint} />)}
        </table>
        {groups.length === 0 && <p className="cost-sheet__note">{t.empty}</p>}
      </div>
      <div className="cost-sheet__foot">
        <p className="cost-sheet__sum" data-testid="cost-sum"><span>{mine ? t.sumRoom : t.sumProject}{t.without(sum.noPrice, sum.noRate)}</span> <b className="money">{money(sum.totalMinor)}</b></p>
        <p className="cost-sheet__note">{costWords.notIncluded}</p>
        <div className="dialog__actions">
          <Button onClick={onClose}>{t.close}</Button>
          <Button variant="main" disabled={saving || groups.every((g) => g.costs.lines.length === 0)} onClick={() => void saveExcel()}>{saving ? t.saving : t.excel}</Button>
        </div>
      </div>
    </Dialog>
  );
}
