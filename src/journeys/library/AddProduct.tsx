import { isCurtainName, kindFromWords } from '../../core/product/words';
import { useEffect, useMemo, useState } from 'react';
import { shapeFor } from '../../core/product/cartoon';
import { cornerDims, looksLikeCorner, USUAL_CORNER_SIZE, type Corner, type CornerReading } from '../../core/product/corner';
import { findCurrency } from '../../core/currencies';
import { formatMoney, parsePrice } from '../../core/money';
import { settingsFromNotes, updatePicks } from '../../core/product/notes';
import {
  MAX_CATEGORY_LENGTH, MAX_PRODUCT_MM, PHOTO_ANGLES, PRODUCT_CATEGORIES, PRODUCT_SHAPES, TIDY_ANGLES,
  type Cutouts, type PhotoAngle, type TidyAngle, type Product, type ProductCategory, type ProductSetting, type ProductShape,
} from '../../core/product/schema';
import type { UnitSystem } from '../../core/settings';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { LengthField } from '../../ui/components/LengthField';
import { PhotoSlots, type Slot } from './PhotoSlots';
import { ProductPreview } from './ProductPreview';
import { TidyCutout } from './TidyCutout';
import { CurtainNote } from './CurtainNote';
import { AddSample } from '../room/finish/AddSample';
import { cornerReadingOf } from '../../view3d/productLook';
import { CornerFields } from './CornerFields';
import { CartoonPreview, type PreviewProduct } from '../../view3d/CartoonPreview';
import {
  addProductStrings as t, tidyStrings, categoryName, FURNITURE_SETTINGS, LIGHT_SETTINGS, SETTING_NAMES, SHAPE_NAMES,
} from './strings';
import '../room/add-room.css';
import './library.css';

interface AddProductProps {
  unitSystem: UnitSystem;
  currency: string;
  /** Present when editing a product that is already in the library (PROD-03.5). */
  editing?: Product;
  onCancel: () => void;
  /** The saved product, or the curtain fabric made instead of it (it has a `sample`, FIN-09.14). */
  onSaved: (product: Product) => void;
}

const LAST_STEP = 3;
/** The size of a product until one is typed. */
const START_SIZE = { widthMm: 800, depthMm: 800, heightMm: 800 };
/** The select's value for "+ New category" (PROD-02.7); can't clash with a real name, which is trimmed. */
const NEW_CATEGORY = ' new';

/** Plain-number text for the price box, e.g. "32000" or "84.50". */
function priceText(product?: Product): string {
  if (!product?.price) return '';
  const digits = findCurrency(product.price.currency)?.minorUnits ?? 2;
  return (product.price.minor / 10 ** digits).toFixed(digits);
}

// J5 / PROD-01: Add product in four steps, with a live, to-scale preview (products mockup, approved 12 Dec 2026).
export function AddProduct({ unitSystem, currency, editing, onCancel, onSaved }: AddProductProps) {
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<Partial<Record<PhotoAngle, Slot>>>({});
  // Null until it is picked or typed, so plop.'s own guess can fill it in (VIEW-05.19d).
  const [pickedShape, setShape] = useState<ProductShape | null>(editing?.shape ?? null);
  const [typedSize, setTypedSize] = useState<Partial<typeof START_SIZE>>(editing ? { widthMm: editing.widthMm, depthMm: editing.depthMm, heightMm: editing.heightMm } : {});
  const [typedCorner, setTypedCorner] = useState<Partial<Corner>>(editing?.corner ?? {});
  const [name, setName] = useState(editing?.name ?? '');
  const [category, setCategory] = useState<ProductCategory>(editing?.category ?? 'Seating');
  // VIEW-05.13: until a category is picked by hand, the name's words choose it ("side table" is Tables).
  const [categoryPicked, setCategoryPicked] = useState(!!editing);
  const nameChanged = (value: string) => {
    setName(value);
    const kind = categoryPicked ? null : kindFromWords(value);
    if (kind) setCategory(kind.category);
  };
  // PROD-02.7: the user's own categories, and "+ New category" at the end of the list.
  const [ownCategories, setOwnCategories] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [categoryClash, setCategoryClash] = useState(false);
  useEffect(() => { void window.plop.library.categories().then(setOwnCategories).catch(() => undefined); }, []);
  const categories = [...PRODUCT_CATEGORIES, ...ownCategories];
  // A product in an own category that was since removed still shows its category.
  if (!categories.includes(category)) categories.push(category);
  const pickCategory = (value: string) => {
    if (value === NEW_CATEGORY) { setNewCategory(''); setCategoryClash(false); return; }
    setCategory(value); setCategoryPicked(true);
  };
  const addCategory = async () => {
    const typed = (newCategory ?? '').trim();
    if (!typed) return;
    const existing = categories.find((c) => c.toLowerCase() === typed.toLowerCase());
    if (existing) { setCategoryClash(true); return; }
    try {
      setOwnCategories(await window.plop.library.addCategory(typed));
      setCategory(typed); setCategoryPicked(true); setNewCategory(null);
    } catch { setCategoryClash(true); }
  };
  const priceCurrency = editing?.price?.currency ?? currency;
  const [price, setPrice] = useState(priceText(editing));
  const [from, setFrom] = useState(editing?.from ?? '');
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [settings, setSettings] = useState<ProductSetting[]>(editing?.settings ?? []);
  const [pickedBefore, setPickedBefore] = useState<ProductSetting[]>(() => settingsFromNotes(editing?.notes ?? ''));
  const [busy, setBusy] = useState(false);
  const [pasteProblem, setPasteProblem] = useState<string | null>(null);
  // PROD-01.10: the photo box clicked by hand; until one is, the first empty box is the picked one.
  const [clicked, setClicked] = useState<PhotoAngle | null>(null);
  const target = clicked ?? PHOTO_ANGLES.find((a) => !photos[a]) ?? null;
  const [failed, setFailed] = useState(false);
  // PROD-02.9: Tidy the cut-out choices, and the larger photos it (and the cartoon) are read from.
  const [cutouts, setCutouts] = useState<Cutouts>(editing?.cutouts ?? {});
  const [tidying, setTidying] = useState(false);
  const [large, setLarge] = useState<Partial<Record<TidyAngle, string>>>({});
  const frontFile = photos.front?.value, sideFile = photos.side?.value;
  useEffect(() => {
    let live = true;
    const files: Partial<Record<TidyAngle, string | undefined>> = { front: frontFile, side: sideFile };
    void Promise.all(TIDY_ANGLES.map(async (a) => [a, files[a] ? await window.plop.photos.large(files[a]!).catch(() => null) : null] as const))
      .then((got) => { if (live) setLarge(Object.fromEntries(got.filter(([, url]) => url)) as Partial<Record<TidyAngle, string>>); });
    return () => { live = false; };
  }, [frontFile, sideFile]);
  // A new or removed photo starts with plop.'s own guess again.
  const forgetCutout = (angle: PhotoAngle) => setCutouts((now) => {
    if (!(angle in now)) return now;
    const next = { ...now };
    delete next[angle as TidyAngle];
    return next;
  });

  // VIEW-05.19: what the front and side photos say about an L-shaped sofa.
  const [reading, setReading] = useState<CornerReading>({});
  useEffect(() => {
    let live = true;
    void cornerReadingOf({ pictures: { front: large.front, side: large.side }, cutouts }).then((r) => { if (live) setReading(r); });
    return () => { live = false; };
  }, [large, cutouts]);
  // VIEW-05.19d: until a shape is picked, two photos that both show an L choose it (never for something named otherwise).
  const words = kindFromWords(name, notes);
  const guessed = !pickedShape && category === 'Seating' && (!words || words.shape === 'sofa') && looksLikeCorner(reading);
  const shape: ProductShape = pickedShape ?? (guessed ? 'lsofa' : 'box');
  const isCorner = shapeFor({ shape, category, name, notes, widthMm: typedSize.widthMm ?? START_SIZE.widthMm, heightMm: typedSize.heightMm ?? START_SIZE.heightMm }) === 'lsofa';
  const { widthMm, depthMm, heightMm } = { ...(isCorner ? USUAL_CORNER_SIZE : START_SIZE), ...typedSize };
  const corner = useMemo(() => (isCorner ? cornerDims({ widthMm, depthMm, heightMm }, typedCorner, reading) : null), [isCorner, widthMm, depthMm, heightMm, typedCorner, reading]);

  // Editing: show the product's own photos.
  useEffect(() => {
    if (!editing) return;
    const files = PHOTO_ANGLES.map((a) => editing.photos[a]).filter((f): f is string => !!f);
    void window.plop.library.thumbs(files).then((thumbs) => {
      const slots: Partial<Record<PhotoAngle, Slot>> = {};
      for (const a of PHOTO_ANGLES) { const f = editing.photos[a]; if (f) slots[a] = { value: f, thumb: thumbs[f] ?? null }; }
      setPhotos(slots);
    });
  }, [editing]);

  // VIEW-05.15: what the cartoon preview draws, from the photos and sizes chosen so far.
  // PROD-02.9: the larger photos, as the room uses, so a tidied cut-out looks the same in both.
  const frontThumb = large.front ?? photos.front?.thumb ?? undefined, sideThumb = large.side ?? photos.side?.thumb ?? undefined, topThumb = photos.top?.thumb ?? undefined;
  const preview = useMemo<PreviewProduct>(() => ({
    name, notes, shape, category, widthMm, depthMm, heightMm, colours: editing?.colours, cutouts, corner: corner ?? undefined,
    pictures: { front: frontThumb, side: sideThumb, top: topThumb },
  }), [name, notes, shape, category, widthMm, depthMm, heightMm, editing?.colours, cutouts, corner, frontThumb, sideThumb, topThumb]);

  const parsedPrice = useMemo(() => parsePrice(price, priceCurrency), [price, priceCurrency]);
  const named = name.trim().length > 0;
  const priceOk = parsedPrice !== 'invalid';
  const isLight = category === 'Lighting';
  // FIN-09.14: curtains are made from fabric. An older curtain product can still be edited as it is.
  const [fabric, setFabric] = useState(false);
  const shapes = PRODUCT_SHAPES.filter((k) => k !== 'curtain' || editing?.shape === 'curtain');

  /** The first photo goes in `angle` (replacing what's there), the rest in the empty boxes, front first. */
  const place = (chosen: { path: string; thumb: string | null }[], angle: PhotoAngle | null) => {
    if (chosen.length === 0) return;
    setPhotos((now) => {
      const next = { ...now };
      const empty = PHOTO_ANGLES.filter((a) => a !== angle && !next[a]);
      const free = angle ? [angle, ...empty] : empty;
      chosen.slice(0, free.length).forEach((p, i) => { next[free[i]!] = { value: p.path, thumb: p.thumb }; forgetCutout(free[i]!); });
      return next;
    });
  };
  const pick = async (angle: PhotoAngle | null) => {
    const got = await window.plop.photos.pick('product');
    if (!got.length) return;
    place(got, angle);
    setClicked(null);
    setPasteProblem(null);
  };
  const removePhoto = (angle: PhotoAngle) => {
    setPhotos((now) => { const next = { ...now }; delete next[angle]; return next; });
    forgetCutout(angle);
  };

  // PROD-01.9: on the photos step, Ctrl+V (Cmd+V) pastes copied pictures, the first into the
  // picked box (PROD-01.10) and any more into the empty ones. Pasting text is left alone.
  useEffect(() => {
    if (step !== 0 || tidying) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name));
      if (!files.length) return;
      e.preventDefault();
      if (!target) { setPasteProblem(t.pasteFull); return; }
      // Let go of the box at once, so a quick second paste moves on instead of landing on the first.
      setClicked(null);
      void window.plop.photos.fromPaste(files).then((got) => {
        setPasteProblem(got.length ? null : t.pasteFailed);
        if (got.length) place(got, clicked);
        else setClicked(clicked);
      });
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [step, tidying, target, clicked]);

  const typeNotes = (text: string) => {
    setNotes(text);
    const now = settingsFromNotes(text);
    setSettings((current) => updatePicks(current, pickedBefore, now));
    setPickedBefore(now);
  };
  const toggle = (k: ProductSetting) => setSettings((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  const save = async () => {
    if (!named || !priceOk) { setStep(2); return; }
    setBusy(true);
    setFailed(false);
    const input = {
      name: name.trim(), category, shape, widthMm, depthMm, heightMm,
      price: parsedPrice, from: from.trim(), notes: notes.trim(), corner,
      // Light settings only make sense for lights; furniture settings for everything.
      settings: settings.filter((k) => isLight || !LIGHT_SETTINGS.includes(k)),
      photos: Object.fromEntries(PHOTO_ANGLES.filter((a) => photos[a]).map((a) => [a, photos[a]!.value])),
      cutouts: Object.fromEntries(TIDY_ANGLES.filter((a) => photos[a] && cutouts[a]?.length).map((a) => [a, cutouts[a]!])),
    };
    try {
      onSaved(editing ? await window.plop.library.update(editing.id, input) : await window.plop.library.add(input));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  const shown = settingsFromNotes(notes).filter((k) => isLight || !LIGHT_SETTINGS.includes(k));

  if (tidying) {
    return (
      <TidyCutout photos={large} cutouts={cutouts} product={preview}
        onUse={(chosen) => { setCutouts(chosen); setTidying(false); }} onBack={() => setTidying(false)} />
    );
  }

  return (
    <div className="add-room add-product" data-testid="add-product">
      <nav className="add-room__rail" aria-label={editing ? t.editTitle : t.title}>
        <h1>{editing ? t.editTitle : t.title}</h1>
        <ol>
          {t.steps.map((label, i) => (
            <li key={label}>
              <button type="button" aria-current={i === step ? 'step' : undefined} className={i < step ? 'is-done' : ''} onClick={() => setStep(i)}>
                <span className="add-room__num">{i < step ? '✓' : i + 1}</span>{label}
              </button>
            </li>
          ))}
        </ol>
        <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
      </nav>

      <form className="add-room__form" onSubmit={(e) => { e.preventDefault(); if (step < LAST_STEP) setStep(step + 1); else void save(); }}>
        {step === 0 && (
          <>
            <h2>{t.photosTitle}</h2>
            <p className="add-room__lede">{t.photosLede}</p>
            <p className="add-product__paste">{t.pasteHint(window.plop.platform === 'mac' ? '⌘v' : 'ctrl+v')}</p>
            {pasteProblem && <p className="field__problem" role="alert">{pasteProblem}</p>}
            <PhotoSlots photos={photos} picked={target}
              onPick={(a) => { setClicked(a); setPasteProblem(null); }} onBrowse={(a) => void pick(a)} onRemove={removePhoto} />
            <div><Button onClick={() => void pick(clicked)}>{t.choosePhotos}</Button></div>
            {/* PROD-02.9.1: tidy what the cartoon is cut out from. */}
            {(large.front || large.side) && (
              <div className="add-product__tidy">
                <Button onClick={() => setTidying(true)}>✂ {tidyStrings.open}</Button>
                <span className="field__hint">{tidyStrings.openHint}</span>
              </div>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <h2>{t.shapeTitle}</h2>
            <p className="add-room__lede">{t.shapeLede}</p>
            <fieldset className="field">
              <legend>{t.shape}</legend>
              <div className="add-room__chips">
                {shapes.map((k) => (
                  <button key={k} type="button" className="add-room__chip" aria-pressed={k === shape} onClick={() => setShape(k)}>{SHAPE_NAMES[k]}</button>
                ))}
              </div>
            </fieldset>
            <div className="add-product__dims">
              <LengthField label={t.width} mm={widthMm} unitSystem={unitSystem} min={1} max={MAX_PRODUCT_MM} onChange={(mm) => setTypedSize((s) => ({ ...s, widthMm: mm }))} live />
              <LengthField label={t.depth} mm={depthMm} unitSystem={unitSystem} min={1} max={MAX_PRODUCT_MM} onChange={(mm) => setTypedSize((s) => ({ ...s, depthMm: mm }))} live />
              <LengthField label={t.height} mm={heightMm} unitSystem={unitSystem} min={1} max={MAX_PRODUCT_MM} onChange={(mm) => setTypedSize((s) => ({ ...s, heightMm: mm }))} live />
            </div>
            {corner && <CornerFields corner={corner} size={{ widthMm, depthMm, heightMm }} unitSystem={unitSystem} onChange={(c) => setTypedCorner((now) => ({ ...now, ...c }))} />}
          </>
        )}
        {step === 2 && (
          <>
            <h2>{t.detailsTitle}</h2>
            <p className="add-room__lede">{t.detailsLede}</p>
            <div className="field">
              <label htmlFor="product-name">{t.name}</label>
              <input id="product-name" className="field__input" value={name} autoFocus maxLength={120} placeholder={t.namePlaceholder} onChange={(e) => nameChanged(e.target.value)} aria-invalid={!named} />
              {!named && <span className="field__problem" role="alert">{t.nameNeeded}</span>}
            </div>
            {(isCurtainName(name) || editing?.shape === 'curtain') && <CurtainNote old={!!editing} onFabric={() => setFabric(true)} />}
            <div className="add-room__row">
              <div className="field">
                <label htmlFor="product-category">{t.category}</label>
                {newCategory === null ? (
                  <select id="product-category" className="field__input" value={category} onChange={(e) => pickCategory(e.target.value)}>
                    {categories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
                    <option value={NEW_CATEGORY}>{t.newCategory}</option>
                  </select>
                ) : (
                  <div className="add-product__new-category">
                    <input id="product-category" className="field__input" value={newCategory} autoFocus maxLength={MAX_CATEGORY_LENGTH} placeholder={t.newCategoryPlaceholder} aria-invalid={categoryClash}
                      onChange={(e) => { setNewCategory(e.target.value); setCategoryClash(false); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addCategory(); } if (e.key === 'Escape') { e.stopPropagation(); setNewCategory(null); } }} />
                    <Button onClick={() => void addCategory()} disabled={!newCategory.trim()}>{t.addCategory}</Button>
                    <Button variant="quiet" onClick={() => setNewCategory(null)}>{t.cancelCategory}</Button>
                  </div>
                )}
                {categoryClash && <span className="field__problem" role="alert">{t.categoryExists}</span>}
              </div>
              <div className="field">
                <label htmlFor="product-price">{t.price}</label>
                <input id="product-price" className="field__input" inputMode="decimal" value={price} placeholder={formatMoney({ minor: 0, currency: priceCurrency }).replace(/[\d.,\s]+/, ' …')}
                  onChange={(e) => setPrice(e.target.value)} aria-invalid={!priceOk} />
                {!priceOk && <span className="field__problem" role="alert">{t.priceProblem}</span>}
              </div>
            </div>
            <div className="field">
              <label htmlFor="product-from">{t.from}</label>
              <input id="product-from" className="field__input" value={from} maxLength={500} placeholder={t.fromPlaceholder} onChange={(e) => setFrom(e.target.value)} />
              <span className="field__hint">{t.fromHint}</span>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <h2>{t.notesTitle}</h2>
            <p className="add-room__lede">{t.notesLede}</p>
            <div className="field">
              <label htmlFor="product-notes">{t.notes}</label>
              <textarea id="product-notes" className="field__input add-product__notes" value={notes} maxLength={2000}
                placeholder={isLight ? t.notesPlaceholderLight : t.notesPlaceholder} onChange={(e) => typeNotes(e.target.value)} />
              <span className="field__hint" role="status">{shown.length > 0 ? t.picked(shown.map((k) => SETTING_NAMES[k].replace(/^\w/, (c) => c.toLowerCase()))) : ''}</span>
            </div>
            <fieldset className="field">
              <legend>{t.settings}</legend>
              <div className="add-room__chips">
                {FURNITURE_SETTINGS.map((k) => <button key={k} type="button" className="add-room__chip" aria-pressed={settings.includes(k)} onClick={() => toggle(k)}>{SETTING_NAMES[k]}</button>)}
              </div>
            </fieldset>
            {isLight && (
              <fieldset className="field">
                <legend>{t.light}</legend>
                <div className="add-room__chips">
                  {LIGHT_SETTINGS.map((k) => <button key={k} type="button" className="add-room__chip" aria-pressed={settings.includes(k)} onClick={() => toggle(k)}>{SETTING_NAMES[k]}</button>)}
                </div>
              </fieldset>
            )}
          </>
        )}
        {failed && <p className="field__problem" role="alert">{t.failed}</p>}
        <div className="add-room__foot">
          {step > 0 && <Button onClick={() => setStep(step - 1)}>{t.back}</Button>}
          <span className="add-room__spacer" />
          <Button type="submit" variant="main" disabled={busy || (step === 2 && (!named || !priceOk))}>
            {step < LAST_STEP ? t.next : editing ? t.saveEdit : t.save}
          </Button>
        </div>
      </form>

      <section className="add-room__preview add-product__preview" aria-label={t.preview}>
        <div className="add-product__preview-bar label-caps">{t.preview}</div>
        <div className="add-product__preview-area">
          <CropMarks />
          <ProductPreview widthMm={widthMm} depthMm={depthMm} heightMm={heightMm} round={shape === 'round' || shape === 'lamp'} front={photos.front?.thumb ?? null} unitSystem={unitSystem} />
          <div className="add-product__cartoon">
            <span className="label-caps">{t.cartoonPreview}</span>
            <CartoonPreview product={preview} label={t.cartoonPreviewLabel} />
          </div>
        </div>
      </section>
      {fabric && (
        <AddSample kind="fabric" unitSystem={unitSystem} currency={currency} start={{ name: name.trim(), photo: photos.front ?? null }}
          onCancel={() => setFabric(false)} onSaved={onSaved} />
      )}
    </div>
  );
}
