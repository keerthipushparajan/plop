import { useEffect, useMemo, useState } from 'react';
import { CURRENCIES } from '../../core/currencies';
import { formatMoney, parseRate, type Money } from '../../core/money';
import type { ProjectDetails, ProjectSummary } from '../../core/project';
import { askRate, currenciesToConvert, priceIn, type Rates } from '../../core/rates';
import type { UnitSystem } from '../../core/settings';
import { Button } from '../../ui/components/Button';
import { Choice } from '../../ui/components/Choice';
import { Dialog } from '../../ui/components/Dialog';
import { projectStrings as t } from './strings';
import './details.css';

interface DetailsDialogProps {
  project: ProjectSummary;
  onCancel: () => void;
  onSave: (details: ProjectDetails) => void;
}

interface Priced { id: string; name: string; price: Money }

/** Every product with a price that this project's rooms use, once each, then its paints and budget. */
async function pricedInProject({ folder, budget, paintPrices }: ProjectSummary): Promise<Priced[]> {
  const [rooms, products] = await Promise.all([window.plop.rooms.list(folder), window.plop.library.list()]);
  const used = new Set(rooms.flatMap((r) => [...r.productIds, ...(r.finishIds ?? []), ...(r.curtainIds ?? [])]));
  return [
    ...products.flatMap((p) => (p.price && used.has(p.id) ? [{ id: p.id, name: p.name, price: p.price }] : [])),
    ...Object.entries(paintPrices).flatMap(([key, { price }]) => (price ? [{ id: `paint ${key}`, name: t.paintTin(key), price }] : [])),
    ...(budget ? [{ id: 'budget', name: t.budget, price: budget }] : []),
  ];
}

/** APP-05.1 and APP-05.3: a project's own unit and currency, and the rates its prices need. */
export function DetailsDialog({ project, onCancel, onSave }: DetailsDialogProps) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(project.unitSystem);
  const [currency, setCurrency] = useState(project.currency);
  const [priced, setPriced] = useState<Priced[] | null>(null);
  /** What is typed for each currency; saved rates show until something else is typed. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [pointOut, setPointOut] = useState(false);
  useEffect(() => {
    let alive = true;
    pricedInProject(project).then((list) => { if (alive) setPriced(list); }, () => { if (alive) setPriced([]); });
    return () => { alive = false; };
  }, [project]);

  const changed = currency !== project.currency;
  const rows = useMemo(() => currenciesToConvert((priced ?? []).map((p) => p.price), currency).map((from) => {
    // A saved rate only fits the currency it was typed for.
    const saved = changed ? undefined : project.rates[from];
    const { one, other } = saved ? { one: saved.one, other: saved.one === from ? currency : from } : askRate(from, currency);
    const text = typed[from] ?? saved?.equals ?? '';
    return { from, one, other, text, ok: parseRate(text).ok };
  }), [priced, currency, changed, project.rates, typed]);
  const rates: Rates = Object.fromEntries(rows.filter((r) => r.ok).map((r) => [r.from, { one: r.one, equals: r.text.trim() }]));
  const preview = (priced ?? []).filter((p) => p.price.currency !== currency).map((p) => ({ ...p, now: priceIn(p.price, currency, rates) }));

  const submit = () => {
    // Without a change of currency a rate can be left for later; a new currency needs them all.
    if (rows.some((r) => !r.ok && (changed || r.text.trim()))) { setPointOut(true); return; }
    onSave({ unitSystem, currency, rates: { ...(changed ? {} : project.rates), ...rates } });
  };

  return (
    <Dialog title={t.detailsTitle} onClose={onCancel}>
      <form style={{ display: 'contents' }} onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Choice label={t.unit} value={unitSystem} options={[{ value: 'metric', label: t.metric }, { value: 'imperial', label: t.imperial }]} onChange={setUnitSystem} />
        <div className="field">
          <label htmlFor="project-currency">{t.currency}</label>
          <select id="project-currency" className="field__input" value={currency} onChange={(e) => { setCurrency(e.target.value); setTyped({}); setPointOut(false); }}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{`${c.symbol}  ${c.name} (${c.code})`}</option>)}
          </select>
          {changed && priced && priced.length === 0 && <span className="field__hint">{t.currencyNoPrices}</span>}
        </div>
        {rows.map((r) => {
          const problem = !r.ok && (pointOut || r.text.trim() !== '');
          return (
            <div className="field" key={r.from}>
              <label htmlFor={`rate-${r.from}`}>{t.rateAsk(r.one, r.other)}</label>
              <span className="rate"><span>1 {r.one} =</span>
                <input id={`rate-${r.from}`} className="field__input rate__input" inputMode="decimal" autoComplete="off" value={r.text}
                  aria-invalid={problem} aria-describedby={`rate-${r.from}-note`} onChange={(e) => setTyped((now) => ({ ...now, [r.from]: e.target.value }))} />
                <span>{r.other}</span></span>
              {problem ? <span id={`rate-${r.from}-note`} className="field__problem" role="alert">{t.rateProblem}</span>
                : <span id={`rate-${r.from}-note`} className="field__hint">{t.rateHint}</span>}
            </div>
          );
        })}
        {preview.length > 0 && (
          <div className="field">
            <ul className="rate-preview" aria-label={t.ratePreview} data-testid="rate-preview" tabIndex={0}>
              {preview.map((p) => <li key={p.id}><span>{p.name}</span><span>{formatMoney(p.price)} → <b>{p.now ? formatMoney(p.now) : '...'}</b></span></li>)}
            </ul>
            <span className="field__hint">{t.rateKeeps}</span>
          </div>
        )}
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
          <Button type="submit" variant="main" disabled={!priced}>{t.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}
