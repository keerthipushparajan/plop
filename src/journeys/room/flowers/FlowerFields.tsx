import { useEffect, useRef, useState } from 'react';
import { FLOWER_SWATCHES, withKind } from '../../../core/room/flowers';
import { FLOWER_KINDS, FLOWER_SIZES, type Flowers } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { flowerStrings as t } from './strings';
import './flowers.css';

interface FlowerFieldsProps {
  /** The vase's name, for undo labels. */
  name: string;
  flowers: Flowers | undefined;
  /** PLACE-11.4: a vase shows the section; other Decor starts with just a button that opens it. */
  isVase: boolean;
  onChange: (flowers: Flowers | undefined, label: string) => void;
}

// PLACE-11.2: a vase's flowers: which kind, how big and what colour, or none.
export function FlowerFields({ name, flowers, isVase, onChange }: FlowerFieldsProps) {
  const [opened, setOpened] = useState(false);
  // The picker sends its colour when it closes, not at every step, so one pick is one undo.
  const picker = useRef<HTMLInputElement>(null);
  const pickRef = useRef<(hex: string) => void>(() => undefined);
  pickRef.current = (hex) => { if (flowers && hex !== flowers.hex) onChange({ ...flowers, hex }, t.coloured(name)); };
  const hasFlowers = !!flowers;
  useEffect(() => {
    const el = picker.current;
    if (!el) return;
    const done = () => pickRef.current(el.value.toUpperCase());
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, [hasFlowers]);
  useEffect(() => { if (picker.current && flowers) picker.current.value = flowers.hex.toLowerCase(); }, [flowers]);

  if (!isVase && !flowers && !opened) return <div className="flower-fields"><Button onClick={() => setOpened(true)}>{t.add}</Button></div>;
  return (
    <section className="flower-fields" aria-label={t.title} data-testid="flower-fields">
      <h3 className="label-caps">{t.title}</h3>
      <div className="add-room__chips" role="group" aria-label={t.title}>
        <button type="button" className="add-room__chip" aria-pressed={!flowers} onClick={() => { if (flowers) onChange(undefined, t.took(name)); }}>{t.none}</button>
        {FLOWER_KINDS.map((k) => (
          <button key={k} type="button" className="add-room__chip" aria-pressed={flowers?.kind === k} onClick={() => { if (flowers?.kind !== k) onChange(withKind(flowers, k), t.put(t.kinds[k], name)); }}>{t.kinds[k]}</button>
        ))}
      </div>
      {flowers && (
        <>
          <fieldset className="field">
            <legend>{t.size}</legend>
            <div className="add-room__chips" role="group" aria-label={t.size}>
              {FLOWER_SIZES.map((s) => (
                <button key={s} type="button" className="add-room__chip" aria-pressed={flowers.size === s} onClick={() => { if (flowers.size !== s) onChange({ ...flowers, size: s }, t.sized(name, t.sizes[s])); }}>{t.sizes[s]}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>{t.colour}</legend>
            <div className="flower-fields__colours" role="group" aria-label={t.colour}>
              {FLOWER_SWATCHES.map((hex) => (
                <button key={hex} type="button" className="flower-fields__swatch" style={{ background: hex }} aria-label={t.swatches[hex]} title={t.swatches[hex]} aria-pressed={flowers.hex === hex} onClick={() => pickRef.current(hex)} />
              ))}
              <input ref={picker} type="color" className="flower-fields__picker" aria-label={t.pick} title={t.pick} defaultValue={flowers.hex.toLowerCase()} />
            </div>
          </fieldset>
        </>
      )}
    </section>
  );
}
