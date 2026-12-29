import { useCallback, useEffect, useState } from 'react';
import { filterProducts, isSample, MAX_CATEGORY_LENGTH, PRODUCT_CATEGORIES, SAMPLE_CATEGORY, type Product, type ProductCategory } from '../../core/product/schema';
import { AddSample } from '../room/finish/AddSample';
import type { Settings } from '../../core/settings';
import { Button, PlusIcon } from '../../ui/components/Button';
import { EmptySquiggle, SquiggleDivider } from '../../ui/components/Squiggle';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { Wordmark } from '../../ui/components/Wordmark';
import { AddProduct } from './AddProduct';
import { BulkAdd } from './BulkAdd';
import { ProductCard, type ProductAction } from './ProductCard';
import { bulkAddStrings, categoryName, curtainNoteStrings, libraryStrings as t } from './strings';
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
  // PROD-02.7: own categories, renamed or removed from the filter row.
  const [own, setOwn] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [wizard, setWizard] = useState<{ editing?: Product } | null>(null);
  // PROD-05: Add many products.
  const [bulk, setBulk] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const say = (text: string, onUndo?: () => void) => setToast({ id: ++toastId, text, onUndo, undoLabel: t.undo });
  const dismiss = useCallback(() => setToast(null), []);

  const refresh = useCallback(async () => {
    const list = await window.plop.library.list();
    setProducts(list);
    setOwn(await window.plop.library.categories().catch(() => []));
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

  if (bulk) {
    return (
      <BulkAdd unitSystem={settings.unitSystem} currency={settings.currency}
        onCancel={() => setBulk(false)}
        onAdded={(n) => { setBulk(false); say(bulkAddStrings.added(n)); void refresh(); }} />
    );
  }

  // FIN-03.5: a sample is edited in the short Add a sample form, over the library.
  if (wizard?.editing?.sample) {
    const editing = wizard.editing;
    return (
      <AddSample kind={editing.sample!.kind} unitSystem={settings.unitSystem} currency={settings.currency} editing={editing}
        onCancel={() => setWizard(null)}
        onSaved={(saved) => { setWizard(null); setFresh(saved.id); say(t.toastSaved); void refresh(); }} />
    );
  }
  if (wizard) {
    return (
      <AddProduct
        unitSystem={settings.unitSystem}
        currency={settings.currency}
        editing={wizard.editing}
        onCancel={() => setWizard(null)}
        onSaved={(saved) => { const wasNew = !wizard.editing; setWizard(null); setFresh(saved.id); say(saved.sample ? curtainNoteStrings.ready(saved.name) : wasNew ? t.toastAdded : t.toastSaved); void refresh(); }}
      />
    );
  }

  const live = products?.filter((p) => !p.deleted) ?? [];
  const isOwn = category !== 'All' && own.includes(category);
  const chooseCategory = (c: ProductCategory | 'All') => { setCategory(c); setRenaming(null); setRemoving(false); };
  const rename = () => {
    const to = (renaming ?? '').trim();
    if (!to || to === category) { setRenaming(null); return; }
    void attempt(async () => { await window.plop.library.renameCategory(category, to); setCategory(to); setRenaming(null); });
  };
  const remove = () => void attempt(async () => {
    const moved = live.filter((p) => p.category === category).length;
    await window.plop.library.removeCategory(category);
    say(t.toastCategoryRemoved(category, moved));
    chooseCategory('All');
  });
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
          <div className="library__adds">
            <Button big onClick={() => setBulk(true)}>{bulkAddStrings.open}</Button>
            <Button variant="main" big icon={<PlusIcon />} onClick={() => setWizard({})}>{t.addProduct}</Button>
          </div>
        </div>
        {live.length > 0 && (
          <div className="library__tools">
            <label className="home__search library__search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <input type="search" placeholder={t.search} aria-label={t.searchLabel} value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div className="add-room__chips" role="group" aria-label={t.categoryLabel}>
              {['All', ...PRODUCT_CATEGORIES, ...own, ...(live.some(isSample) && !own.includes(SAMPLE_CATEGORY) ? [SAMPLE_CATEGORY] : [])].map((c) => (
                <button key={c} type="button" className="add-room__chip" aria-pressed={c === category} onClick={() => chooseCategory(c)}>{c === 'All' ? t.all : categoryName(c)}</button>
              ))}
            </div>
            {isOwn && renaming === null && !removing && (
              <div className="library__category-tools">
                <Button variant="quiet" onClick={() => setRenaming(category)}>{t.renameCategory}</Button>
                <Button variant="quiet" onClick={() => setRemoving(true)}>{t.removeCategory}</Button>
              </div>
            )}
            {isOwn && renaming !== null && (
              <div className="library__category-tools">
                <input className="field__input" aria-label={t.renameCategoryLabel} value={renaming} autoFocus maxLength={MAX_CATEGORY_LENGTH}
                  onChange={(e) => setRenaming(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') rename(); if (e.key === 'Escape') setRenaming(null); }} />
                <Button onClick={rename}>{t.saveCategory}</Button>
                <Button variant="quiet" onClick={() => setRenaming(null)}>{t.cancel}</Button>
              </div>
            )}
            {isOwn && removing && (
              <div className="library__category-tools" role="alert">
                <span>{t.removeCategoryAsk(category, live.filter((p) => p.category === category).length)}</span>
                <Button onClick={remove}>{t.removeCategory}</Button>
                <Button variant="quiet" onClick={() => setRemoving(false)}>{t.keepCategory}</Button>
              </div>
            )}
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
