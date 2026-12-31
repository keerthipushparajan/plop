import { cornerLimits, type Corner } from '../../core/product/corner';
import type { UnitSystem } from '../../core/settings';
import { LengthField } from '../../ui/components/LengthField';
import { cornerStrings as t } from './strings';

interface CornerFieldsProps {
  corner: Corner;
  size: { widthMm: number; depthMm: number; heightMm: number };
  unitSystem: UnitSystem;
  onChange: (change: Partial<Corner>) => void;
}

// VIEW-05.19c: an L-shaped sofa's own measurements, filled in from its photos and changed here.
export function CornerFields({ corner, size, unitSystem, onChange }: CornerFieldsProps) {
  const limits = cornerLimits(size);
  return (
    <>
      <fieldset className="field">
        <legend>{t.side}</legend>
        <div className="add-room__chips">
          {(['left', 'right'] as const).map((s) => (
            <button key={s} type="button" className="add-room__chip" aria-pressed={corner.longSide === s} onClick={() => onChange({ longSide: s })}>{t.sides[s]}</button>
          ))}
        </div>
      </fieldset>
      <div className="add-product__dims">
        {(['longWidthMm', 'seatDepthMm', 'seatHeightMm'] as const).map((k) => (
          <LengthField key={k} label={t[k]} mm={corner[k]} unitSystem={unitSystem} min={limits[k][0]} max={limits[k][1]} onChange={(mm) => onChange({ [k]: mm })} live />
        ))}
      </div>
      <p className="field__hint">{t.hint}</p>
    </>
  );
}
