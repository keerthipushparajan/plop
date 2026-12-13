import { useEffect, useState } from 'react';
import { colourRolesOf } from '../../../core/product/cartoon';
import type { CartoonColourRole, CartoonColours as Picked } from '../../../core/product/schema';
import type { ShownProduct } from '../../../core/room/products';
import { Button } from '../../../ui/components/Button';
import { photoColoursFor, usesPhotoShape } from '../../../view3d/cartoonProduct';
import { lookKey, lookOnce } from '../../../view3d/productLook';
import { roomProductStrings as t } from './strings';

interface CartoonColoursProps {
  shown: ShownProduct;
  onChange: (colours: Picked) => void;
}

// VIEW-05.12: the cartoon's colours as round swatches (only the ones its shape uses). Clicking
// one opens the computer's colour picker; "Use photo colours" goes back to the photo's own.
export function CartoonColours({ shown, onChange }: CartoonColoursProps) {
  const [fromPhoto, setFromPhoto] = useState(() => photoColoursFor(shown, null));
  const [photoShaped, setPhotoShaped] = useState(false);
  // Re-read only when the pictures that decide the look change (the same reading as the 3D view).
  const key = `${lookKey(shown)}|${shown.category}`;
  useEffect(() => {
    let live = true;
    void lookOnce(shown).then((look) => { if (live) { setFromPhoto(photoColoursFor(shown, look)); setPhotoShaped(!!look?.shape); } });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = shown.colours ?? {};
  // VIEW-05.16: a product shaped from its photo wears the photo itself; only its main colour can be picked.
  const roles = photoShaped && usesPhotoShape(shown) ? (['main'] as const) : colourRolesOf(shown);
  const pick = (role: CartoonColourRole, hex: string) => onChange({ ...picked, [role]: hex.toUpperCase() });

  return (
    <div className="cartoon-colours" data-testid="cartoon-colours">
      <h3 className="cartoon-colours__title">{t.coloursTitle}</h3>
      <div className="cartoon-colours__swatches">
        {roles.map((role) => {
          const colour = picked[role] ?? fromPhoto[role];
          return (
            <label key={role} className="cartoon-colours__swatch" title={t.colourName[role]}>
              <span className="cartoon-colours__dot" style={{ background: colour }} data-picked={picked[role] ? 'yes' : undefined} />
              <input type="color" value={colour.toLowerCase()} aria-label={t.colourLabel(t.colourName[role])} onChange={(e) => pick(role, e.target.value)} />
              <span className="cartoon-colours__name">{t.colourName[role]}</span>
            </label>
          );
        })}
      </div>
      {Object.keys(picked).length > 0 && <Button onClick={() => onChange({})}>{t.usePhotoColours}</Button>}
    </div>
  );
}
