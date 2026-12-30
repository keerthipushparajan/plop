import { useEffect, useState } from 'react';
import { formatMoney } from '../../../core/money';
import type { Product } from '../../../core/product/schema';
import { fromCentre, tidyTurn, toPlan, TURN_STEP_DEG } from '../../../core/room/products';
import type { PlacedProduct, RoomShape } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { LengthField } from '../../../ui/components/LengthField';
import type { CartoonColours as Picked } from '../../../core/product/schema';
import type { ShownProduct } from '../../../core/room/products';
import { CartoonColours } from './CartoonColours';
import type { Mount } from '../../../core/room/mount';
import { roomProductStrings as t } from './strings';

interface ProductDetailsProps {
  placed: PlacedProduct;
  product: Product | undefined;
  /** APP-05.3: the price as it was typed, shown too when the project uses another currency. */
  typedPrice?: Product['price'];
  thumb: string | null;
  shape: RoomShape;
  ceilingMm: number;
  unitSystem: UnitSystem;
  onChange: (next: PlacedProduct, label: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  /** VIEW-05.12: the product as the 3D view draws it, and saving hand-picked colours. */
  shown?: ShownProduct;
  onColours?: (colours: Picked) => void;
  /** PROD-03.8: edit the product itself (photos, sizes, notes…) in the library. */
  onEdit?: () => void;
  /** PLACE-05.4: stands on the floor, hangs on a wall, or hangs from the ceiling. */
  onMount?: (mount: Mount) => void;
  /** LIGHT-01.2: a light's switch, brightness and warmth. */
  light?: React.ReactNode;
  /** PLACE-11.2: a vase's flowers. */
  flowers?: React.ReactNode;
  /** FIN-09.15: for a curtain saved as a product before curtains were made from fabric. */
  curtainNote?: React.ReactNode;
}

const MOUNTS: Mount[] = ['floor', 'wall', 'ceiling'];

const FAR_MM = 50000;

// PLACE-04.2: the side panel shows position (from the room's centre), height off the floor
// and the angle, all editable; PLACE-03.1 turn buttons step 15°.
export function ProductDetails({ placed, product, typedPrice, thumb, shape, ceilingMm, unitSystem, onChange, onDuplicate, onRemove, shown, onColours, onEdit, onMount, light, flowers, curtainNote }: ProductDetailsProps) {
  const name = product?.name ?? '?';
  const [x, y] = fromCentre(shape, [placed.xMm, placed.yMm]);
  const [turnText, setTurnText] = useState(`${placed.turnDeg}°`);
  useEffect(() => setTurnText(`${placed.turnDeg}°`), [placed.turnDeg]);
  const len = (mm: number) => formatLength(mm, unitSystem);
  const turnTo = (deg: number) => { const d = tidyTurn(deg); onChange({ ...placed, turnDeg: d }, t.turnLabel(name, `${d}°`)); };
  const moveTo = (cx: number, cy: number) => { const [px, py] = toPlan(shape, [cx, cy]); onChange({ ...placed, xMm: px, yMm: py }, t.moveLabel(name)); };
  const commitTurn = () => {
    const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*°?\s*$/.exec(turnText);
    if (m) turnTo(Number(m[1]!.replace(',', '.'))); else setTurnText(`${placed.turnDeg}°`);
  };

  return (
    <div className="product-details" data-testid="product-details">
      <h2>{name}</h2>
      {!product && <p className="room-screen__note">{t.missing}</p>}
      {product?.deleted && <p className="room-screen__note">{t.missing}</p>}
      <div className="product-details__picture">{thumb ? <img src={thumb} alt="" /> : null}</div>
      {product && (
        <p className="label-caps">
          {len(product.widthMm)} × {len(product.depthMm)} × {len(product.heightMm)} · {product.price ? formatMoney(product.price) : t.noPrice}
          {product.price && typedPrice && typedPrice.currency !== product.price.currency && ` (${formatMoney(typedPrice)})`}
        </p>
      )}
      {curtainNote}
      {light}
      {flowers}
      {/* PLACE-02.6: a locked product's position fields can't be changed until it is unlocked. */}
      <fieldset className="product-details__place" disabled={placed.locked}>
      {onMount && (
        <fieldset className="field">
          <legend>{t.sitsOn}</legend>
          <div className="add-room__chips" role="group" aria-label={t.sitsOn}>
            {MOUNTS.map((m) => <button key={m} type="button" className="add-room__chip" aria-pressed={placed.mount === m} onClick={() => onMount(m)}>{t.mounts[m]}</button>)}
          </div>
        </fieldset>
      )}
      <div className="product-details__row">
        <LengthField key={`x${placed.id}`} label={t.xFromCentre} mm={Math.round(x)} unitSystem={unitSystem} min={-FAR_MM} max={FAR_MM} signed onChange={(mm) => moveTo(mm, y)} />
        <LengthField key={`y${placed.id}`} label={t.yFromCentre} mm={Math.round(y)} unitSystem={unitSystem} min={-FAR_MM} max={FAR_MM} signed onChange={(mm) => moveTo(x, mm)} />
      </div>
      <p className="room-screen__note">{t.centreNote}</p>
      <div className="product-details__stack">
        <LengthField key={`h${placed.id}`} label={t.height} mm={placed.fromFloorMm} unitSystem={unitSystem} min={0} max={Math.max(ceilingMm, 1)}
          onChange={(mm) => onChange({ ...placed, fromFloorMm: mm }, t.raiseLabel(name, len(mm)))} />
        <div className="field">
          <label htmlFor={`turn-${placed.id}`}>{t.turned}</label>
          <div className="product-details__turn">
            <button type="button" aria-label={t.turnLeft} onClick={() => turnTo(placed.turnDeg + TURN_STEP_DEG)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8" /><path d="M3 3v5h5" /></svg>
            </button>
            <input id={`turn-${placed.id}`} className="field__input" value={turnText} onChange={(e) => setTurnText(e.target.value)} onBlur={commitTurn} onKeyDown={(e) => { if (e.key === 'Enter') commitTurn(); }} />
            <button type="button" aria-label={t.turnRight} onClick={() => turnTo(placed.turnDeg - TURN_STEP_DEG)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 11-9-9 9 9 0 016.4 2.6L21 8" /><path d="M21 3v5h-5" /></svg>
            </button>
          </div>
        </div>
      </div>
      </fieldset>
      <div className="product-details__lock">
        <Button onClick={() => onChange({ ...placed, locked: !placed.locked }, placed.locked ? t.unlockLabel(name) : t.lockLabel(name))}>{placed.locked ? t.unlock : t.lock}</Button>
        <p className="room-screen__note">{placed.locked ? t.lockedNote : t.unlockedNote}</p>
      </div>
      {product && !product.deleted && shown && onColours && <CartoonColours shown={shown} onChange={onColours} />}
      <div className="product-details__buttons">
        {product && !product.deleted && onEdit && <Button onClick={onEdit}>{t.editProduct}</Button>}
        <Button onClick={onDuplicate}>{t.duplicate}</Button>
        <Button onClick={onRemove}>{t.remove}</Button>
      </div>
    </div>
  );
}
