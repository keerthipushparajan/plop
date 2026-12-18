import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '../../core/money';
import type { Product } from '../../core/product/schema';
import type { UnitSystem } from '../../core/settings';
import { formatLength } from '../../core/units';
import { finishStrings } from '../room/finish/strings';
import { CropMarks } from '../../ui/components/CropMarks';
import { libraryStrings as t } from './strings';

export type ProductAction = 'edit' | 'duplicate' | 'delete';

interface ProductCardProps {
  product: Product;
  thumb: string | null;
  unitSystem: UnitSystem;
  fresh: boolean;
  /** "Flat › Living room", once products can be placed in rooms. */
  usedIn: string | null;
  onAction: (action: ProductAction, product: Product) => void;
}

// PROD-03.1: picture, name, dimensions, price, and where it is used.
export function ProductCard({ product, thumb, unitSystem, fresh, usedIn, onAction }: ProductCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    menu.current?.querySelector('button')?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && menu.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', close); };
  }, [menuOpen]);
  const act = (a: ProductAction) => { setMenuOpen(false); onAction(a, product); };
  const len = (mm: number) => formatLength(mm, unitSystem);

  return (
    <article className={`project-card product-card${fresh ? ' project-card--fresh' : ''}`} data-testid="product-card" data-name={product.name}>
      <CropMarks />
      <button type="button" className="project-card__open" onClick={() => act('edit')}>
        <span className="product-card__art">
          {thumb ? <img src={thumb} alt="" /> : <span className="product-card__shape" aria-hidden="true" />}
        </span>
        <span className="project-card__info">
          <span className="project-card__name">{product.name}</span>
          <span className="product-card__dims">{product.sample
            // FIN-03.2: a sample shows the size of one piece (a tile, a plank, a roll).
            ? finishStrings.size(product.sample.kind, len(product.sample.widthMm), len(product.sample.lengthMm), product.sample.repeatMm > 0 ? len(product.sample.repeatMm) : null)
            : `${len(product.widthMm)} × ${len(product.depthMm)} × ${len(product.heightMm)}`}</span>
          <span className="product-card__price">{product.price ? formatMoney(product.price) : t.noPrice}</span>
          <span className="product-card__used">{usedIn ?? t.notUsed}</span>
        </span>
      </button>
      <button type="button" className="project-card__more" aria-label={t.menu(product.name)} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </button>
      {menuOpen && (
        <div className="project-card__menu" role="menu" ref={menu}>
          <button type="button" role="menuitem" onClick={() => act('edit')}>{t.edit}</button>
          <button type="button" role="menuitem" onClick={() => act('duplicate')}>{t.duplicate}</button>
          <button type="button" role="menuitem" className="project-card__danger" onClick={() => act('delete')}>{t.delete}</button>
        </div>
      )}
    </article>
  );
}
