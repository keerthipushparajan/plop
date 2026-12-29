import { useMemo, useState } from 'react';
import { formatMoney } from '../../../core/money';
import { filterProducts, type Product } from '../../../core/product/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { CartoonPreview, type PreviewProduct } from '../../../view3d/CartoonPreview';
import { categoryName } from '../../library/strings';
import { browseStrings as t } from './strings';
import './browse.css';

interface BrowseProductsProps {
  products: readonly Product[];
  thumbs: Record<string, string | null>;
  unitSystem: UnitSystem;
  /** The product as the room draws it, for the turning cartoon. */
  preview: (product: Product) => PreviewProduct;
  /** Asks for a product's larger photos (the cartoon is shaped from them). */
  onLook: (product: Product) => void;
  onAdd: (product: Product) => void;
  /** Must stay the same function between renders (Dialog puts the cursor back when it changes). */
  onClose: () => void;
}

// PROD-04.4: every product in the library with its photo, to look through before adding one.
// Picking a card shows it larger, with the cartoon as it will look in the room.
export function BrowseProducts({ products, thumbs, unitSystem, preview, onLook, onAdd, onClose }: BrowseProductsProps) {
  const [text, setText] = useState('');
  const [category, setCategory] = useState('All');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const len = (mm: number) => formatLength(mm, unitSystem);
  // FIN-03: samples go on walls, floors and windows, so they aren't browsed here.
  const all = useMemo(() => products.filter((p) => !p.deleted && !p.sample), [products]);
  const categories = useMemo(() => ['All', ...new Set(all.map((p) => p.category))], [all]);
  const found = useMemo(() => filterProducts(all, text, category), [all, text, category]);
  const picked = found.find((p) => p.id === pickedId) ?? null;
  const shown = useMemo(() => (picked ? preview(picked) : null), [picked, preview]);
  const look = (p: Product) => { setPickedId(p.id); onLook(p); };
  const photo = (p: Product) => (p.photos.front ? thumbs[p.photos.front] ?? null : null);
  const size = (p: Product) => `${len(p.widthMm)} × ${len(p.depthMm)} × ${len(p.heightMm)}`;

  return (
    <Dialog title={t.title} onClose={onClose}>
      <div className="browse" data-testid="browse-products">
        <div className="browse__tools">
          <input type="search" className="field__input browse__search" placeholder={t.search} aria-label={t.searchLabel} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="add-room__chips" role="group" aria-label={t.category}>
            {categories.map((c) => <button key={c} type="button" className="add-room__chip" aria-pressed={c === category} onClick={() => setCategory(c)}>{c === 'All' ? t.all : categoryName(c)}</button>)}
          </div>
        </div>
        <div className="browse__body">
          <div className="browse__grid" role="group" aria-label={t.products}>
            {found.length === 0 && <p className="room-screen__note">{t.noMatch}</p>}
            {found.map((p) => (
              <button key={p.id} type="button" className="browse__card" aria-pressed={p.id === pickedId} onClick={() => look(p)}>
                <span className="browse__photo">{photo(p) ? <img src={photo(p)!} alt="" loading="lazy" /> : <span className="browse__nophoto">{t.noPhoto}</span>}</span>
                <span className="browse__name">{p.name}</span>
                <span className="browse__facts">{size(p)}</span>
                <span className="browse__facts">{p.price ? formatMoney(p.price) : t.noPrice}</span>
              </button>
            ))}
          </div>
          <aside className="browse__look" aria-label={t.closer} data-testid="browse-look">
            {picked && shown ? (
              <>
                <div className="browse__big">{photo(picked) && <img src={photo(picked)!} alt={t.photoOf(picked.name)} />}</div>
                <span className="label-caps">{t.inYourRoom}</span>
                <CartoonPreview key={picked.id} product={shown} label={t.cartoonOf(picked.name)} />
                <h3>{picked.name}</h3>
                <p className="browse__facts">{size(picked)}<br />{picked.price ? formatMoney(picked.price) : t.noPrice}</p>
                {picked.notes && <p className="browse__notes">{picked.notes}</p>}
              </>
            ) : <p className="room-screen__note">{t.pickOne}</p>}
          </aside>
        </div>
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onClose}>{t.close}</Button>
          <Button variant="main" disabled={!picked} onClick={() => { if (picked) onAdd(picked); }}>{t.add}</Button>
        </div>
      </div>
    </Dialog>
  );
}
