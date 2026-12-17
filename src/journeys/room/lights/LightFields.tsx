import { useEffect, useState } from 'react';
import { tidyLumens, WARMTHS } from '../../../core/room/light';
import type { PlacedLight } from '../../../core/room/schema';
import { Switch } from '../../../ui/components/Choice';
import { lightStrings as t } from './strings';

interface LightFieldsProps {
  name: string;
  bulb: PlacedLight;
  onChange: (bulb: PlacedLight, label: string) => void;
}

// LIGHT-01.2 / LIGHT-01.4: a light's own switch, brightness and warmth, in its details.
export function LightFields({ name, bulb, onChange }: LightFieldsProps) {
  const [text, setText] = useState(String(bulb.lumens));
  useEffect(() => setText(String(bulb.lumens)), [bulb.lumens]);
  const commit = () => {
    const n = Number(text.replace(/[^\d.]/g, ''));
    if (!text.trim() || !Number.isFinite(n)) { setText(String(bulb.lumens)); return; }
    const lumens = tidyLumens(n);
    setText(String(lumens));
    if (lumens !== bulb.lumens) onChange({ ...bulb, lumens }, t.brightnessLabel(name, lumens));
  };
  return (
    <section className="light-fields" aria-label={t.bulb} data-testid="light-fields">
      <h3 className="label-caps">{t.bulb}</h3>
      <Switch label={t.lightSwitch} on={bulb.on} onChange={(on) => onChange({ ...bulb, on }, on ? t.switchedOn(name) : t.switchedOff(name))} />
      <div className="field">
        <label htmlFor="light-lumens">{t.brightness}</label>
        <input id="light-lumens" className="field__input" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
      </div>
      <fieldset className="field">
        <legend>{t.warmth}</legend>
        <div className="add-room__chips" role="group" aria-label={t.warmth}>
          {WARMTHS.map((k) => (
            <button key={k} type="button" className="add-room__chip" aria-pressed={bulb.kelvin === k} onClick={() => onChange({ ...bulb, kelvin: k }, t.warmthLabel(name, t.warmths[k]!))}>
              {t.warmths[k]} <span className="light-fields__k">{k} K</span>
            </button>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
