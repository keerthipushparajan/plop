import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, parsePrice } from '../../core/money';
import { nameFromFile } from '../../core/product/fileNames';
import { MAX_PRODUCT_MM, MIN_PRODUCT_MM, PHOTO_ANGLES, PRODUCT_CATEGORIES, TIDY_ANGLES, type Cutouts, type PhotoAngle, type ProductInput, type TidyAngle } from '../../core/product/schema';
import { kindFromWords } from '../../core/product/words';
import type { UnitSystem } from '../../core/settings';
import { formatLength, parseLength } from '../../core/units';
import type { PickedPhoto } from '../../core/bridge';
import { Button } from '../../ui/components/Button';
import { Wordmark } from '../../ui/components/Wordmark';
import type { PreviewProduct } from '../../view3d/CartoonPreview';
import { BulkRow, type BulkItem, type RowProblems, type SizeKey } from './BulkRow';
import { addProductStrings, bulkAddStrings as t } from './strings';
import { TidyCutout } from './TidyCutout';
import './library.css';

// PROD-05: Add many products, as Keerthi described it (14 December 2026): pick 20 or more photos,
// each photo is its own product, all on one page one below the other, more photos per row, and
// one button that adds them all to the library.

interface BulkAddProps {
  unitSystem: UnitSystem;
  currency: string;
  onCancel: () => void;
  onAdded: (count: number) => void;
}

/** One photo of one row. */
interface PickedAngle { key: number; angle: PhotoAngle }

let nextKey = 1;
const SIZES: SizeKey[] = ['width', 'depth', 'height'];
/** PROD-02.9.1: the cartoon's size in Tidy the cut-out until the row's own size is typed. */
const STAND_IN_MM = 500;

/** A new row for one photo: its name from the file name, and a category from the name's words. */
function rowFor(photo: PickedPhoto): BulkItem {
  const name = nameFromFile(photo.name);
  return {
    key: nextKey++, photos: { front: { value: photo.path, thumb: photo.thumb } }, name,
    category: kindFromWords(name)?.category ?? 'Other', categoryPicked: false, width: '', depth: '', height: '', price: '', cutouts: {},
  };
}

/** A new or removed photo starts with plop.'s own guess again (PROD-02.9.1). */
function withoutCutout(cutouts: Cutouts, angle: PhotoAngle): Cutouts {
  if (!(angle in cutouts)) return cutouts;
  const next = { ...cutouts };
  delete next[angle as TidyAngle];
  return next;
}

export function BulkAdd({ unitSystem, currency, onCancel, onAdded }: BulkAddProps) {
  const [items, setItems] = useState<BulkItem[]>([]);
  const [own, setOwn] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [tidying, setTidying] = useState<{ key: number; large: Partial<Record<TidyAngle, string>> } | null>(null);
  const isTidying = !!tidying;
  useEffect(() => { void window.plop.library.categories().then(setOwn).catch(() => undefined); }, []);
  const categories = [...PRODUCT_CATEGORIES, ...own];

  const addPhotos = (picked: PickedPhoto[]) => { if (picked.length) setItems((now) => [...now, ...picked.map(rowFor)]); };
  const change = (key: number, c: Partial<BulkItem>) => setItems((now) => now.map((it) => (it.key === key ? { ...it, ...c } : it)));
  const rename = (item: BulkItem, name: string) => {
    const kind = item.categoryPicked ? null : kindFromWords(name);
    change(item.key, { name, ...(kind ? { category: kind.category } : {}) });
  };
  // PROD-05.8: the row's photo clicked by hand, where the next pasted photo goes. With none, each photo is a new row.
  const [picked, setPicked] = useState<PickedAngle | null>(null);
  const [pasteFailed, setPasteFailed] = useState(false);
  const pickAngle = (key: number, angle: PhotoAngle) => {
    setPasteFailed(false);
    setPicked((now) => (now?.key === key && now.angle === angle ? null : { key, angle }));
  };
  /** The first photo goes in the picked place, any more in the row's empty ones; what's left over becomes new rows. */
  const placeInRow = ({ key, angle }: PickedAngle, got: PickedPhoto[]) => setItems((now) => {
    const row = now.find((it) => it.key === key);
    if (!row) return [...now, ...got.map(rowFor)];
    const places = [angle, ...PHOTO_ANGLES.filter((a) => a !== angle && !row.photos[a])];
    const photos = { ...row.photos };
    let cutouts = row.cutouts;
    got.slice(0, places.length).forEach((p, i) => { photos[places[i]!] = { value: p.path, thumb: p.thumb }; cutouts = withoutCutout(cutouts, places[i]!); });
    return [...now.map((it) => (it === row ? { ...row, photos, cutouts } : it)), ...got.slice(places.length).map(rowFor)];
  });
  const browseAngle = async (place: PickedAngle) => {
    const got = await window.plop.photos.pick('product');
    if (!got.length) return;
    placeInRow(place, got.slice(0, 1));
    setPicked(null);
    setPasteFailed(false);
  };
  const removeAngle = (item: BulkItem, angle: PhotoAngle) => {
    const photos = { ...item.photos };
    delete photos[angle];
    change(item.key, { photos, cutouts: withoutCutout(item.cutouts, angle) });
    setPicked(null);
  };

  // Pasted pictures become new rows too (PROD-05.1), unless a row's photo is picked (PROD-05.8). Typing in a box is left alone.
  useEffect(() => {
    if (isTidying) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name));
      if (!files.length) return;
      e.preventDefault();
      setPicked(null);
      void window.plop.photos.fromPaste(files).then((got) => {
        setPasteFailed(got.length === 0);
        if (!got.length) setPicked(picked);
        else if (picked) placeInRow(picked, got);
        else addPhotos(got);
      });
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [picked, isTidying]);

  const checked = useMemo(() => items.map((it) => {
    const sizes = Object.fromEntries(SIZES.map((k) => {
      const read = parseLength(it[k], unitSystem);
      return [k, read.ok && read.mm >= MIN_PRODUCT_MM && read.mm <= MAX_PRODUCT_MM ? read.mm : null];
    })) as Record<SizeKey, number | null>;
    const price = parsePrice(it.price, currency);
    const problems: RowProblems = { name: !it.name.trim(), sizes: { width: sizes.width === null, depth: sizes.depth === null, height: sizes.height === null }, price: price === 'invalid' };
    const ok = !problems.name && !problems.price && SIZES.every((k) => sizes[k] !== null);
    return { it, sizes, price, problems, ok };
  }), [items, unitSystem, currency]);
  const needing = checked.filter((c) => !c.ok).length;

  // PROD-02.9.1: Tidy the cut-out for one row, with the larger photos the room uses.
  const openTidy = async (item: BulkItem) => {
    const got = await Promise.all(TIDY_ANGLES.map(async (a) => [a, item.photos[a] ? await window.plop.photos.large(item.photos[a]!.value).catch(() => null) : null] as const));
    const large = Object.fromEntries(got.filter(([, url]) => url)) as Partial<Record<TidyAngle, string>>;
    if (!Object.keys(large).length) return;
    scrolled.current = document.querySelector('.bulk__main')?.scrollTop ?? 0;
    setTidying({ key: item.key, large });
  };
  // Back from tidying, the list is where it was.
  const scrolled = useRef(0);
  const closeTidy = () => {
    setTidying(null);
    requestAnimationFrame(() => { const main = document.querySelector('.bulk__main'); if (main) main.scrollTop = scrolled.current; });
  };
  const tidyingRow = useMemo(() => {
    const found = tidying && checked.find((c) => c.it.key === tidying.key);
    if (!found) return null;
    const { it, sizes } = found;
    const preview: PreviewProduct = {
      name: it.name, notes: '', shape: 'box', category: it.category, cutouts: it.cutouts,
      // Until a size is typed, a stand-in keeps the cartoon in proportion to the photo.
      widthMm: sizes.width ?? STAND_IN_MM, depthMm: sizes.depth ?? STAND_IN_MM, heightMm: sizes.height ?? STAND_IN_MM,
      pictures: { front: tidying.large.front, side: tidying.large.side },
    };
    return { item: it, large: tidying.large, preview };
  }, [tidying, checked]);

  const addAll = async () => {
    setTried(true);
    if (!items.length || needing) {
      // Show the first row that needs something.
      requestAnimationFrame(() => document.querySelector('.bulk-row.has-problem')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setBusy(true); setFailed(false);
    const inputs: ProductInput[] = checked.map(({ it, sizes, price }) => {
      const kind = kindFromWords(it.name);
      return {
        name: it.name.trim(), category: it.category, shape: 'box', widthMm: sizes.width!, depthMm: sizes.depth!, heightMm: sizes.height!,
        price: price === 'invalid' ? null : price, from: '', notes: '',
        // PROD-01.4: a light needs power; the words don't need to pick a shape, Box follows the name (VIEW-05.13).
        settings: kind?.category === 'Lighting' ? ['power'] : [],
        photos: Object.fromEntries(Object.entries(it.photos).map(([a, s]) => [a, s!.value])),
        cutouts: Object.fromEntries(TIDY_ANGLES.filter((a) => it.photos[a] && it.cutouts[a]?.length).map((a) => [a, it.cutouts[a]!])),
      };
    });
    try {
      const added = await window.plop.library.addMany(inputs);
      onAdded(added.length);
    } catch {
      setFailed(true); setBusy(false);
    }
  };

  const sizePlaceholder = unitSystem === 'metric' ? 'mm' : 'ft in';

  if (tidyingRow) {
    return (
      <TidyCutout photos={tidyingRow.large} cutouts={tidyingRow.item.cutouts} product={tidyingRow.preview}
        onUse={(chosen) => { change(tidyingRow.item.key, { cutouts: chosen }); closeTidy(); }} onBack={closeTidy} />
    );
  }
  const pricePlaceholder = formatMoney({ minor: 0, currency }).replace(/[\d.,\s]+/, ' …');

  return (
    <div className="home library bulk" data-testid="bulk-add"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void window.plop.photos.fromDrop([...e.dataTransfer.files]).then(addPhotos); }}>
      <header className="home__bar">
        <Wordmark size="small" />
        <span className="bulk__crumb">{t.crumb}</span>
        <span className="library__spacer" />
        {leaving ? (
          <span className="bulk__leave" role="alert">
            {t.leaveAsk(items.length)}
            <Button onClick={onCancel}>{t.leave}</Button>
            <Button variant="quiet" onClick={() => setLeaving(false)}>{t.stay}</Button>
          </span>
        ) : (
          <Button variant="quiet" onClick={() => (items.length ? setLeaving(true) : onCancel())}>{t.cancel}</Button>
        )}
      </header>
      <main className="home__main bulk__main">
        <h1>{t.title}</h1>
        <p className="add-room__lede">{t.lede}</p>
        <div className={`bulk__drop${items.length ? ' is-small' : ''}`}>
          <p><b>{t.drop}</b></p>
          <Button variant="main" onClick={async () => addPhotos(await window.plop.photos.pick('product'))}>{items.length ? t.pickMore : t.pick}</Button>
          {!items.length && <p className="bulk__hint">{t.pickHint}</p>}
        </div>
        {items.length > 0 && <div className="bulk__count label-caps">{t.count(items.length)}</div>}
        <div className="bulk__rows">
          {checked.map(({ it, problems }, i) => (
            <BulkRow key={it.key} item={it} index={i} categories={categories.includes(it.category) ? categories : [...categories, it.category]} problems={problems} showProblems={tried}
              sizePlaceholder={sizePlaceholder} tidySize={(typed) => { const read = parseLength(typed, unitSystem); return read.ok ? formatLength(read.mm, unitSystem) : typed; }} pricePlaceholder={pricePlaceholder}
              onChange={(c) => change(it.key, c)} onName={(name) => rename(it, name)}
              picked={picked?.key === it.key ? picked.angle : null} onPickPhoto={(a) => pickAngle(it.key, a)} onBrowsePhoto={(a) => void browseAngle({ key: it.key, angle: a })} onRemovePhoto={(a) => removeAngle(it, a)}
              onRemove={() => setItems((now) => now.filter((x) => x.key !== it.key))}
              onDuplicate={() => setItems((now) => now.flatMap((x) => (x.key === it.key ? [x, { ...x, key: nextKey++ }] : [x])))}
              onTidy={() => void openTidy(it)} />
          ))}
        </div>
      </main>
      <footer className="bulk__foot">
        <span className="bulk__sum">{items.length ? t.ready(items.length - needing) : t.none}</span>
        {needing > 0 && items.length > 0 && <span className="bulk__needs">{t.needs(needing)}</span>}
        {pasteFailed && <span className="bulk__needs" role="alert">{addProductStrings.pasteFailed}</span>}
        {failed && <span className="bulk__needs" role="alert">{t.failed}</span>}
        <span className="library__spacer" />
        <Button variant="main" big onClick={() => void addAll()} disabled={busy || !items.length}>{busy ? t.adding : t.addAll(items.length)}</Button>
      </footer>
    </div>
  );
}
