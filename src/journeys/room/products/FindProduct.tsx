import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney } from '../../../core/money';
import { filterProducts, type Product } from '../../../core/product/schema';
import { PRODUCT_DRAG_TYPE } from '../../../plan2d/PlanView';
import { isCurtainName } from '../../../core/product/words';
import { browseStrings, roomProductStrings as t } from './strings';
import './products.css';
import './browse.css';

interface FindProductProps {
  products: readonly Product[];
  thumbs: Record<string, string | null>;
  /** Product ids used most recently first (PROD-04.2). */
  recent: readonly string[];
  onPick: (product: Product) => void;
  onOpenLibrary: () => void;
  /** PROD-04.3: opens Add product without leaving the room. */
  onNewProduct?: () => void;
  /** PROD-04.4: opens every product with its picture. */
  onBrowse: () => void;
  /** FIN-09.14: the room's windows, doors and archways, offered when looking for curtains. */
  openings: readonly { id: string; name: string }[];
  onCurtain: (openingId: string) => void;
}

const MAX_RESULTS = 8;

// PROD-04.1: always visible, or press "/". Results can be clicked (the product lands in the
// middle of the room) or dragged onto the plan or the 3D floor.
export function FindProduct({ products, thumbs, recent, onPick, onOpenLibrary, onNewProduct, onBrowse, openings, onCurtain }: FindProductProps) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      if (e.key === '/' && !typing) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown); };
  }, []);

  const results = useMemo(() => {
    // FIN-03: samples go on walls, floors and ceilings, not into the room as things.
    const found = filterProducts(products, text, 'All').filter((p) => !p.sample);
    const rank = (p: Product) => { const i = recent.indexOf(p.id); return i === -1 ? Number.MAX_SAFE_INTEGER : i; };
    return [...found].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_RESULTS);
  }, [products, text, recent]);
  const live = products.filter((p) => !p.deleted);
  const things = live.filter((p) => !p.sample);
  const curtains = isCurtainName(text);

  return (
    <div className="find-product" ref={box}>
      <div className="find-product__row">
      <label className="find-product__box">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input ref={input} type="search" placeholder={t.find} aria-label={t.findLabel} value={text} autoComplete="off"
          onChange={(e) => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && results[0]) { onPick(results[0]); setOpen(false); } }} />
        <kbd aria-hidden="true">/</kbd>
      </label>
      {onNewProduct && (
        <button type="button" className="find-product__new" aria-label={t.newProductLabel} title={t.newProduct} onClick={() => { setOpen(false); onNewProduct(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      )}
      </div>
      {open && (
        <div className="find-product__results" role="listbox" aria-label={t.findLabel}>
          {things.length > 0 && (
            <button type="button" className="find-product__browse" onClick={() => { setOpen(false); onBrowse(); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></svg>
              {browseStrings.open(things.length)}
            </button>
          )}
          {curtains && (
            <div className="find-product__curtains" data-testid="find-curtains">
              <p>{openings.length ? browseStrings.curtains : browseStrings.curtainsNoOpening}</p>
              {openings.map((o) => <button key={o.id} type="button" className="find-product__spot" onClick={() => { setOpen(false); setText(''); onCurtain(o.id); }}>{o.name}</button>)}
            </div>
          )}
          {live.length === 0 ? (
            <div className="find-product__empty"><p>{t.emptyLibrary}</p>{!onNewProduct && <button type="button" className="find-product__link" onClick={onOpenLibrary}>{t.openLibrary}</button>}</div>
          ) : results.length === 0 ? (curtains ? null :
            <p className="find-product__empty">{t.noMatch}</p>
          ) : (
            <>
              <p className="find-product__hint">{t.findHint}</p>
              {results.map((p) => {
                const thumb = p.photos.front ? thumbs[p.photos.front] : null;
                return (
                  <button key={p.id} type="button" role="option" aria-selected={false} className="find-product__result" draggable
                    onDragStart={(e) => { e.dataTransfer.setData(PRODUCT_DRAG_TYPE, p.id); e.dataTransfer.effectAllowed = 'copy'; }}
                    onDragEnd={() => setOpen(false)}
                    onClick={() => { onPick(p); setOpen(false); }}>
                    <span className="find-product__thumb">{thumb ? <img src={thumb} alt="" /> : null}</span>
                    <span className="find-product__name">{p.name}</span>
                    <span className="find-product__price">{p.price ? formatMoney(p.price) : ''}</span>
                  </button>
                );
              })}
            </>
          )}
          {onNewProduct && (
            <button type="button" className="find-product__add" onClick={() => { setOpen(false); onNewProduct(); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              {live.length > 0 && results.length === 0 ? t.addNewNoMatch : t.addNew}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
