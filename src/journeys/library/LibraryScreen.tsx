import { useCallback, useEffect, useState } from 'react';
import { filterProducts, PRODUCT_CATEGORIES, type Product, type ProductCategory } from '../../core/product/schema';
import type { Settings } from '../../core/settings';
import { Button, PlusIcon } from '../../ui/components/Button';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { AddProduct } from './AddProduct';
import { ProductCard, type ProductAction } from './ProductCard';
import { CATEGORY_NAMES, libraryStrings as t } from './strings';
import '../home/home.css';
import '../home/project-card.css';
import './library.css';

interface LibraryScreenProps {
  settings: Settings;
  onBack: () => void;
}

let toastId = 0;

// PROD-03: the library shared by every project, with Add product (PROD-01).
export function LibraryScreen({ settings, onBack }: LibraryScreenProps) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  const [usage, setUsage] = useState<Record<string, string[]>>({});
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'All'>('All');
  const [wizard, setWizard] = useState<{ editing?: Product } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const say = (text: string, onUndo?: () => void) => setToast({ id: ++toastId, text, onUndo, undoLabel: t.undo });
  const dismiss = useCallback(() => setToast(null), []);

  const refresh = useCallback(async () => {
    const list = await window.plop.library.list();
    setProducts(list);
    const files = [...new Set(list.map((p) => p.photos.front).filter((f): f is string => !!f))];
    setThumbs(await window.plop.library.thumbs(files));
    setUsage(await window.plop.library.usage().catch(() => ({})));
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const attempt = async (work: () => Promise<void>) => {
    try { await work(); } catch { say(t.toastError); }
    await refresh();
  };

  const onAction = (action: ProductAction, product: Product) => {
    if (action === 'edit') setWizard({ editing: product });
    if (action === 'duplicate') void attempt(async () => { const copy = await window.plop.library.duplicate(product.id); setFresh(copy.id); say(t.toastDuplicated(copy.name)); });
    if (action === 'delete') {
      void attempt(async () => {
        await window.plop.library.setDeleted(product.id, true);
        say(t.toastDeleted(product.name), () => void attempt(() => window.plop.library.setDeleted(product.id, false)));
      });
    }
  };

  if (wizard) {
    return (
      <AddProduct
        unitSystem={settings.unitSystem}
        currency={settings.currency}
        editing={wizard.editing}
        onCancel={() => setWizard(null)}
        onSaved={(saved) => { const wasNew = !wizard.editing; setWizard(null); setFresh(saved.id); say(wasNew ? t.toastAdded : t.toastSaved); void refresh(); }}
      />
    );
  }

  const live = products?.filter((p) => !p.deleted) ?? [];
  const visible = products ? filterProducts(products, search, category) : [];

  return (
    <div className="home library" data-testid="library">
      <header className="home__bar">
        <Wordmark size="small" />
        <span className="library__spacer" />
        <Button variant="quiet" onClick={onBack}>{t.back}</Button>
      </header>
      <main className="home__main">
        <div className="home__head">
          <div>
            <h1>{t.title}</h1>
            {products !== null && <div className="home__count label-caps">{t.count(live.length)}</div>}
          </div>
          <Button variant="main" big icon={<PlusIcon />} onClick={() => setWizard({})}>{t.addProduct}</Button>
        </div>
        {live.length > 0 && (
          <div className="library__tools">
            <label className="home__search library__search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <input type="search" placeholder={t.search} aria-label={t.searchLabel} value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div className="add-room__chips" role="group" aria-label={t.categoryLabel}>
              {(['All', ...PRODUCT_CATEGORIES] as const).map((c) => (
                <button key={c} type="button" className="add-room__chip" aria-pressed={c === category} onClick={() => setCategory(c)}>{c === 'All' ? t.all : CATEGORY_NAMES[c]}</button>
              ))}
            </div>
          </div>
        )}
        <SquiggleDivider />
        {products !== null && live.length === 0 && (
          <div className="home__empty">
            <EmptySquiggle />
            <p className="home__empty-title">{t.emptyTitle}</p>
            <p className="home__empty-hint">{t.emptyHint}</p>
          </div>
        )}
        {live.length > 0 && visible.length === 0 && <p className="home__empty-hint library__nomatch">{t.noMatch}</p>}
        {visible.length > 0 && (
          <div className="project-grid library__grid">
            {visible.map((p) => (
              <ProductCard key={p.id} product={p} thumb={p.photos.front ? thumbs[p.photos.front] ?? null : null} unitSystem={settings.unitSystem} fresh={p.id === fresh} usedIn={usage[p.id]?.length ? t.usedIn(usage[p.id]!) : null} onAction={onAction} />
            ))}
          </div>
        )}
      </main>
      {toast && <Toast message={toast} onDismiss={dismiss} />}
    </div>
  );
}
