import { categoryName, ANGLE_NAMES, bulkAddStrings as t } from './strings';
import type { Cutouts, PhotoAngle } from '../../core/product/schema';
import { isCurtainName } from '../../core/product/words';

// PROD-05.2 / 05.3: one product in Add many products: its photo, extra photos, name, category,
// size and price, in one row. The row holds what was typed; BulkAdd checks and saves.

export type Slot = { value: string; thumb: string | null };

export interface BulkItem {
  key: number;
  photos: Partial<Record<PhotoAngle, Slot>>;
  name: string;
  category: string;
  /** VIEW-05.13: until a category is picked by hand, the name's words choose it. */
  categoryPicked: boolean;
  width: string;
  depth: string;
  height: string;
  price: string;
  /** PROD-02.9.1: Tidy the cut-out choices for this row's front and side photos. */
  cutouts: Cutouts;
}

export type SizeKey = 'width' | 'depth' | 'height';
export interface RowProblems { name: boolean; sizes: Record<SizeKey, boolean>; price: boolean }

const EXTRA: PhotoAngle[] = ['side', 'back', 'top'];

interface BulkRowProps {
  item: BulkItem;
  index: number;
  categories: string[];
  problems: RowProblems;
  /** Problems show only after Add all was pressed once, or after the box was left. */
  showProblems: boolean;
  sizePlaceholder: string;
  /** PROD-05.6: what a typed size becomes when the box is left or Enter is pressed (it stays as typed if unreadable). */
  tidySize: (typed: string) => string;
  pricePlaceholder: string;
  onChange: (change: Partial<BulkItem>) => void;
  onName: (name: string) => void;
  /** PROD-05.8: the photo of this row the next pasted photo goes to. */
  picked: PhotoAngle | null;
  onPickPhoto: (angle: PhotoAngle) => void;
  onBrowsePhoto: (angle: PhotoAngle) => void;
  onRemovePhoto: (angle: PhotoAngle) => void;
  onRemove: () => void;
  /** PROD-05.7: the same product in another size. */
  onDuplicate: () => void;
  /** PROD-02.9.1: open Tidy the cut-out for this row. */
  onTidy: () => void;
}

export function BulkRow({ item, index, categories, problems, showProblems, sizePlaceholder, tidySize, pricePlaceholder, onChange, onName, picked, onPickPhoto, onBrowsePhoto, onRemovePhoto, onRemove, onDuplicate, onTidy }: BulkRowProps) {
  const n = index + 1;
  const id = (what: string) => `bulk-${item.key}-${what}`;
  const bad = showProblems && (problems.name || Object.values(problems.sizes).some(Boolean) || problems.price);
  const front = item.photos.front;
  const pickWords = (a: PhotoAngle) => { const words = item.photos[a] ? t.replaceAngle(ANGLE_NAMES[a], n) : t.addAngle(ANGLE_NAMES[a], n); return { 'aria-label': words, title: words }; };
  const canTidy = !!(item.photos.front || item.photos.side);
  const tidied = Object.values(item.cutouts).some((steps) => steps?.length);
  return (
    <div className={`bulk-row${bad ? ' has-problem' : ''}`} role="group" aria-label={t.row(n)} data-testid="bulk-row">
      <div className="bulk-row__num" aria-hidden="true">{n}</div>
      <div className="bulk-row__pics">
        <button type="button" className={`bulk-row__photo${picked === 'front' ? ' is-picked' : ''}`} aria-pressed={picked === 'front'} {...pickWords('front')} onClick={() => onPickPhoto('front')}>
          {front?.thumb ? <img src={front.thumb} alt={t.photoOf(n)} /> : <span className="bulk-row__nophoto" />}
        </button>
        <div className="bulk-row__extra">
          {EXTRA.map((a) => {
            const slot = item.photos[a];
            return (
              <button key={a} type="button" className={`bulk-row__angle${slot ? ' is-full' : ''}${a === picked ? ' is-picked' : ''}`} aria-pressed={a === picked} {...pickWords(a)} onClick={() => onPickPhoto(a)}>
                {slot ? (slot.thumb ? <img src={slot.thumb} alt="" /> : '✓') : <>+<span>{ANGLE_NAMES[a].charAt(0)}</span></>}
              </button>
            );
          })}
          {canTidy && (
            <button type="button" className={`bulk-row__angle bulk-row__tidy${tidied ? ' is-tidied' : ''}`} aria-label={tidied ? t.tidiedRow(n) : t.tidyRow(n)} title={tidied ? t.tidiedRow(n) : t.tidyRow(n)} onClick={onTidy}>
              <span aria-hidden="true">✂</span>
            </button>
          )}
        </div>
        {picked && (
          <div className="bulk-row__bar">
            <span>{item.photos[picked] ? t.swapAngle(ANGLE_NAMES[picked]) : t.pasteAngle(ANGLE_NAMES[picked])}</span>
            <button type="button" aria-label={t.browseAngle(ANGLE_NAMES[picked], n)} onClick={() => onBrowsePhoto(picked)}>{t.browse}</button>
            {picked !== 'front' && item.photos[picked] && <button type="button" aria-label={t.removeAngle(ANGLE_NAMES[picked], n)} onClick={() => onRemovePhoto(picked)}>{t.remove}</button>}
          </div>
        )}
      </div>
      <div className="field bulk-row__name">
        <label htmlFor={id('name')}>{t.name}</label>
        <input id={id('name')} className="field__input" value={item.name} maxLength={120} placeholder={t.namePlaceholder} aria-invalid={showProblems && problems.name} onChange={(e) => onName(e.target.value)} />
        {showProblems && problems.name && <span className="field__problem">{t.nameNeeded}</span>}
        {/* FIN-09.14 */}
        {isCurtainName(item.name) && <span className="field__hint" role="note">{t.curtainRow}</span>}
      </div>
      <div className="field">
        <label htmlFor={id('category')}>{t.category}</label>
        <select id={id('category')} className="field__input" value={item.category} onChange={(e) => onChange({ category: e.target.value, categoryPicked: true })}>
          {categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
        </select>
      </div>
      {(['width', 'depth', 'height'] as const).map((k) => (
        <div className="field bulk-row__size" key={k}>
          <label htmlFor={id(k)}>{t[k]}</label>
          <input id={id(k)} className="field__input" inputMode="decimal" value={item[k]} placeholder={sizePlaceholder} aria-invalid={showProblems && problems.sizes[k]} onChange={(e) => onChange({ [k]: e.target.value })}
            onBlur={(e) => { const tidy = tidySize(e.target.value); if (tidy !== e.target.value) onChange({ [k]: tidy }); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const v = e.currentTarget.value; const tidy = tidySize(v); if (tidy !== v) onChange({ [k]: tidy }); } }} />
        </div>
      ))}
      <div className="field">
        <label htmlFor={id('price')}>{t.price}</label>
        <input id={id('price')} className="field__input" inputMode="decimal" value={item.price} placeholder={pricePlaceholder} aria-invalid={problems.price} onChange={(e) => onChange({ price: e.target.value })} />
        {problems.price && <span className="field__problem">{t.priceProblem}</span>}
      </div>
      <div className="bulk-row__actions">
        <button type="button" className="bulk-row__remove" aria-label={t.leaveOut(n)} title={t.leaveOut(n)} onClick={onRemove}>×</button>
        <button type="button" className="bulk-row__remove" aria-label={t.duplicateRow(n)} title={t.duplicateRow(n)} onClick={onDuplicate}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>
        </button>
      </div>
      {showProblems && Object.values(problems.sizes).some(Boolean) && <span className="field__problem bulk-row__size-problem">{t.sizeNeeded}</span>}
    </div>
  );
}
