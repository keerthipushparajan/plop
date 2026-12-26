import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { PickedPhoto } from '../../../core/bridge';
import { formatMoney, parsePrice } from '../../../core/money';
import { nameFromFile } from '../../../core/product/fileNames';
import { SAMPLE_CATEGORY, SAMPLE_KINDS, type PriceUnit, type Product, type Sample, type SampleKind } from '../../../core/product/schema';
import type { UnitSystem } from '../../../core/settings';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { LengthField } from '../../../ui/components/LengthField';
import { findCurrency } from '../../../core/currencies';
import { finishStrings as t } from './strings';
import '../paint/paint.css';
import './finish.css';

// FIN-03.5: Add a sample, the short Add product form for tiles, wood and wallpaper. A sample
// photo (dropped, pasted or chosen), what it is, the size of one piece, a name and a price.

/** The kinds the form offers (FIN-03.5, FIN-09.1 to 09.3). */
export const FINISH_KINDS = SAMPLE_KINDS;
type FinishKind = SampleKind;

/**
 * Sizes a new sample starts with: a 60 cm tile, a 19 × 120 cm plank, a 53 cm × 10 m roll, a
 * 140 cm wide fabric, a rod up to 2.8 m. Fabric, rods and rod ends use only some of them.
 */
const STARTING: Record<FinishKind, { widthMm: number; lengthMm: number; priceFor: PriceUnit; perBox: number | null }> = {
  tile: { widthMm: 600, lengthMm: 600, priceFor: 'piece', perBox: 4 },
  wood: { widthMm: 190, lengthMm: 1200, priceFor: 'box', perBox: 8 },
  wallpaper: { widthMm: 530, lengthMm: 10050, priceFor: 'roll', perBox: null },
  fabric: { widthMm: 1400, lengthMm: 1000, priceFor: 'metre', perBox: null },
  rod: { widthMm: 2800, lengthMm: 30, priceFor: 'piece', perBox: null },
  rodEnds: { widthMm: 60, lengthMm: 60, priceFor: 'pair', perBox: null },
};

interface AddSampleProps {
  kind: SampleKind;
  unitSystem: UnitSystem;
  currency: string;
  /** Editing a sample from the library. */
  editing?: Product;
  /** FIN-09.15: a name and photo to start from (a curtain that was a product). The photo is a library file or a chosen one. */
  start?: { name: string; photo: { value: string; thumb: string | null } | null };
  onCancel: () => void;
  onSaved: (product: Product) => void;
}


export function AddSample({ kind: startKind, unitSystem, currency, editing, start, onCancel, onSaved }: AddSampleProps) {
  const was = editing?.sample;
  const [kind, setKind] = useState<FinishKind>(was?.kind ?? startKind);
  const [photo, setPhoto] = useState<{ value: string; thumb: string | null } | null>(editing?.photos.front ? { value: editing.photos.front, thumb: null } : start?.photo ?? null);
  const [name, setName] = useState(editing?.name ?? start?.name ?? '');
  const [widthMm, setWidthMm] = useState(was?.widthMm ?? STARTING[kind].widthMm);
  const [lengthMm, setLengthMm] = useState(was?.lengthMm ?? STARTING[kind].lengthMm);
  const [repeatMm, setRepeatMm] = useState(was?.repeatMm ?? 0);
  const [priceFor, setPriceFor] = useState<PriceUnit>(was?.priceFor ?? STARTING[kind].priceFor);
  const [perBox, setPerBox] = useState(String(was?.perBox ?? STARTING[kind].perBox ?? ''));
  const priceCurrency = editing?.price?.currency ?? currency;
  const [price, setPrice] = useState(editing?.price ? (editing.price.minor / 10 ** (findCurrency(editing.price.currency)?.minorUnits ?? 2)).toString() : '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!editing?.photos.front) return;
    const file = editing.photos.front;
    void window.plop.library.thumbs([file]).then((got) => setPhoto((now) => (now?.value === file ? { value: file, thumb: got[file] ?? null } : now))).catch(() => undefined);
  }, [editing]);

  // A new kind starts from its usual sizes (an edited sample keeps its own).
  const chooseKind = (k: FinishKind) => {
    setKind(k);
    setWidthMm(STARTING[k].widthMm); setLengthMm(STARTING[k].lengthMm); setRepeatMm(0);
    setPriceFor(STARTING[k].priceFor); setPerBox(String(STARTING[k].perBox ?? ''));
  };

  const take = (got: PickedPhoto[]) => {
    const first = got[0];
    if (!first) return;
    setPhoto({ value: first.path, thumb: first.thumb });
    setName((now) => now || nameFromFile(first.name));
  };
  // Ctrl+V (Cmd+V) pastes a copied picture or file.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (!files.length) return;
      e.preventDefault();
      void window.plop.photos.fromPaste(files).then(take);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const parsedPrice = useMemo(() => parsePrice(price, priceCurrency), [price, priceCurrency]);
  const boxCount = Number(perBox);
  const boxOk = priceFor !== 'box' || (Number.isInteger(boxCount) && boxCount >= 1);
  const ok = !!photo && name.trim().length > 0 && parsedPrice !== 'invalid' && boxOk;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok || !photo) return;
    setBusy(true); setFailed(false);
    const sample: Sample = { kind, widthMm, lengthMm, repeatMm: kind === 'wallpaper' ? repeatMm : 0, priceFor, perBox: priceFor === 'box' ? boxCount : null };
    const input = {
      name: name.trim(), category: SAMPLE_CATEGORY, shape: 'box' as const, widthMm, depthMm: 10, heightMm: lengthMm,
      price: parsedPrice, from: editing?.from ?? '', notes: editing?.notes ?? '', settings: [], photos: { front: photo.value }, cutouts: {}, sample,
    };
    try {
      onSaved(editing ? await window.plop.library.update(editing.id, input) : await window.plop.library.add(input));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  // The sizes each kind asks for (fabric only its width, a rod its longest length, rod ends none).
  const sizes: Record<FinishKind, string[]> = { tile: [t.tileWidth, t.tileHeight], wood: [t.plankWidth, t.plankLength], wallpaper: [t.rollWidth, t.rollLength], fabric: [t.fabricWidth], rod: [t.rodLength], rodEnds: [] };
  const priceUnits: PriceUnit[] = kind === 'wallpaper' ? ['roll'] : kind === 'tile' || kind === 'wood' ? ['piece', 'box'] : [STARTING[kind].priceFor];
  const unitName = (u: PriceUnit) => (u === 'piece' ? t.priceForChoices.piece[kind as 'tile' | 'wood'] : u === 'box' ? t.priceForChoices.box : t.priceForChoices.roll);

  return (
    <Dialog title={editing ? t.editTitle : t.addTitle} onClose={onCancel}>
      <form className="add-sample" onSubmit={(e) => void save(e)} data-testid="add-sample">
        <p className="room-screen__note">{t.addLede}</p>
        <button type="button" className={`add-sample__photo${photo?.thumb ? ' has-photo' : ''}`} style={photo?.thumb ? { backgroundImage: `url("${photo.thumb}")` } : undefined}
          onClick={() => void window.plop.photos.pick('product').then(take)}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void window.plop.photos.fromDrop([...e.dataTransfer.files]).then(take); }}>
          <span>{photo ? t.changePhoto : t.photoPaste(window.plop.platform === 'mac' ? '⌘V' : 'Ctrl+V')}</span>
        </button>
        {tried && !photo && <span className="field__problem" role="alert">{t.photoMissing}</span>}

        <div className="paint__label">{t.whatIsIt}</div>
        <div className="paint__chips" role="group" aria-label={t.whatIsIt}>
          {FINISH_KINDS.map((k) => <button key={k} type="button" className="paint__chip" aria-pressed={kind === k} onClick={() => chooseKind(k)}>{t.kinds[k]}</button>)}
        </div>

        <div className="field">
        <label htmlFor="sample-name">{t.name}</label>
        <input id="sample-name" className="field__input" value={name} maxLength={120} placeholder={t.namePlaceholder[kind]} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !name.trim()} />
        {tried && !name.trim() && <span className="field__problem" role="alert">{t.nameMissing}</span>}
        </div>

        <div className="add-sample__row" key={kind}>
          {sizes[kind][0] && <LengthField label={sizes[kind][0]} mm={widthMm} unitSystem={unitSystem} min={10} max={kind === 'rod' ? 20000 : 5000} onChange={setWidthMm} />}
          {sizes[kind][1] && <LengthField label={sizes[kind][1]} mm={lengthMm} unitSystem={unitSystem} min={10} max={20000} onChange={setLengthMm} />}
          {kind === 'wallpaper' && <LengthField label={t.repeat} mm={repeatMm} unitSystem={unitSystem} min={0} max={5000} onChange={setRepeatMm} />}
        </div>

        <div className="add-sample__row">
          <div className="field">
            <label htmlFor="sample-price">{kind === 'fabric' ? t.pricePerMetre : kind === 'rodEnds' ? t.pricePerPair : t.price}</label>
            <input id="sample-price" className="field__input" inputMode="decimal" value={price} placeholder={formatMoney({ minor: 0, currency: priceCurrency }).replace(/[\d.,\s]+/, ' …')}
              onChange={(e) => setPrice(e.target.value)} aria-invalid={parsedPrice === 'invalid'} />
            {parsedPrice === 'invalid' && <span className="field__problem" role="alert">{t.priceProblem}</span>}
          </div>
          {priceUnits.length > 1 && (
            <div className="field">
              <span className="add-sample__legend">{t.priceFor}</span>
              <div className="paint__chips" role="group" aria-label={t.priceFor}>
                {priceUnits.map((u) => <button key={u} type="button" className="paint__chip" aria-pressed={priceFor === u} onClick={() => setPriceFor(u)}>{unitName(u)}</button>)}
              </div>
            </div>
          )}
          {priceFor === 'box' && (kind === 'tile' || kind === 'wood') && (
            <div className="field">
              <label htmlFor="sample-per-box">{t.perBox[kind as 'tile' | 'wood']}</label>
              <input id="sample-per-box" className="field__input add-sample__count" inputMode="numeric" value={perBox} onChange={(e) => setPerBox(e.target.value)} aria-invalid={!boxOk} />
              {!boxOk && <span className="field__problem" role="alert">{t.perBoxProblem}</span>}
            </div>
          )}
        </div>

        {failed && <p className="field__problem" role="alert">{t.saveFailed}</p>}
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
          <Button type="submit" variant="main" disabled={busy}>{editing ? t.saveEdit : t.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}
