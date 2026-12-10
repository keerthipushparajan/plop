import { useState } from 'react';
import { CURRENCIES } from '../../core/currencies';
import type { Settings, UnitSystem } from '../../core/settings';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { Wordmark } from '../../ui/components/Wordmark';
import { welcomeStrings as t } from './strings';
import './welcome.css';

interface WelcomeScreenProps {
  initial: Settings;
  onDone: (settings: Settings) => void;
}

// J1 step 1: choose unit and currency (APP-05). Both arrive pre-filled from the region (APP-05.4).
export function WelcomeScreen({ initial, onDone }: WelcomeScreenProps) {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(initial.unitSystem);
  const [currency, setCurrency] = useState(initial.currency);

  const units: { value: UnitSystem; name: string; detail: string; example: string }[] = [
    { value: 'metric', name: t.metric, detail: t.metricDetail, example: t.metricExample },
    { value: 'imperial', name: t.imperial, detail: t.imperialDetail, example: t.imperialExample },
  ];

  return (
    <div className="welcome" data-testid="welcome">
      <section className="welcome__side">
        <Wordmark size="medium" />
        <div className="welcome__stripes" aria-hidden="true" />
        <div className="welcome__hello">
          <h1>{t.hello}</h1>
          <p>{t.changeLater}</p>
        </div>
      </section>
      <form
        className="welcome__form"
        onSubmit={(event) => {
          event.preventDefault();
          onDone({ ...initial, unitSystem, currency, welcomeDone: true });
        }}
      >
        <fieldset className="welcome__step">
          <legend><span className="welcome__number">01</span>{t.unitStep}</legend>
          <div className="welcome__units">
            {units.map((unit) => (
              <label key={unit.value} className="unit-card" data-checked={unitSystem === unit.value}>
                <input
                  type="radio"
                  name="unitSystem"
                  value={unit.value}
                  checked={unitSystem === unit.value}
                  onChange={() => setUnitSystem(unit.value)}
                  className="visually-hidden"
                />
                {unitSystem === unit.value && <CropMarks />}
                <strong>{unit.name}</strong>
                <span>{unit.detail}</span>
                <span className="unit-card__example">{unit.example}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="welcome__step">
          <legend><span className="welcome__number">02</span>{t.currencyStep}</legend>
          <label className="label-caps welcome__select-label" htmlFor="currency">{t.currencyLabel}</label>
          <select id="currency" className="welcome__select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{`${c.symbol}  ${c.name} (${c.code})`}</option>
            ))}
          </select>
        </fieldset>
        <p className="welcome__note">{t.regionNote}</p>
        <div>
          <Button type="submit" variant="main" big>{t.go}</Button>
        </div>
      </form>
    </div>
  );
}
