import { useEffect, useRef, useState } from 'react';
import { CURRENCIES } from '../../core/currencies';
import { TRADITIONS } from '../../core/room/harmony';
import { SETTINGS_LIMITS, type Settings } from '../../core/settings';
import { setSoundsOn } from '../../features/sound';
import { Button } from '../../ui/components/Button';
import { Choice, Switch } from '../../ui/components/Choice';
import { LengthField } from '../../ui/components/LengthField';
import { SquiggleDivider } from '../../ui/components/Squiggle';
import { Wordmark } from '../../ui/components/Wordmark';
import { StorageSection } from './StorageSection';
import { settingsStrings as t } from './strings';
import '../home/home.css';
import './settings.css';

interface SettingsScreenProps {
  settings: Settings;
  onChange: (settings: Settings) => Promise<void>;
  onBack: () => void;
}

// APP-05 Settings. Every change saves straight away (APP-05.2).
export function SettingsScreen({ settings, onChange, onBack }: SettingsScreenProps) {
  const [folder, setFolder] = useState('');
  const [savedAt, setSavedAt] = useState(0);
  useEffect(() => { void window.plop.projectsFolderShown().then(setFolder); }, [settings.projectsFolder]);

  // Quick changes in a row each build on the one before, never on an older copy.
  const latest = useRef(settings);
  useEffect(() => { latest.current = settings; }, [settings]);
  const update = async (patch: Partial<Settings>) => {
    if ('sounds' in patch) setSoundsOn(Boolean(patch.sounds));
    latest.current = { ...latest.current, ...patch };
    await onChange(latest.current);
    setSavedAt(Date.now());
  };
  const showSaved = savedAt > 0;

  return (
    <div className="home" data-testid="settings">
      <header className="home__bar"><Wordmark size="small" /></header>
      <main className="home__main settings">
        <Button variant="quiet" onClick={onBack}>{t.back}</Button>
        <div className="home__head">
          <h1>{t.title}</h1>
          <span className="settings__saved label-caps" role="status" aria-live="polite">{showSaved ? t.saved : ''}</span>
        </div>
        <SquiggleDivider />

        <section className="settings__group" aria-labelledby="s-measuring">
          <h2 id="s-measuring"><span className="settings__num">01</span>{t.measuring}</h2>
          <Choice
            label={t.unit}
            hint={t.unitHint}
            value={settings.unitSystem}
            options={[{ value: 'metric', label: t.metric }, { value: 'imperial', label: t.imperial }]}
            onChange={(unitSystem) => void update({ unitSystem })}
          />
        </section>

        <section className="settings__group" aria-labelledby="s-money">
          <h2 id="s-money"><span className="settings__num">02</span>{t.money}</h2>
          <div className="field">
            <label htmlFor="settings-currency">{t.currency}</label>
            <span className="field__hint">{t.currencyHint}</span>
            <select id="settings-currency" className="field__input" value={settings.currency} onChange={(e) => void update({ currency: e.target.value })}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{`${c.symbol}  ${c.name} (${c.code})`}</option>)}
            </select>
          </div>
        </section>

        <section className="settings__group" aria-labelledby="s-projects">
          <h2 id="s-projects"><span className="settings__num">03</span>{t.projects}</h2>
          <div className="field">
            <span className="settings__label">{t.projectsFolder}</span>
            <span className="settings__path" data-testid="projects-folder">{folder}</span>
            <span className="field__hint">{t.projectsFolderHint}</span>
            <div className="settings__row">
              <Button onClick={() => void window.plop.pickProjectsFolder().then((f) => { if (f) void update({ projectsFolder: f }); })}>{t.change}</Button>
              {settings.projectsFolder !== null && <Button variant="quiet" onClick={() => void update({ projectsFolder: null })}>{t.useDefault}</Button>}
            </div>
          </div>
        </section>

        <section className="settings__group" aria-labelledby="s-rooms">
          <h2 id="s-rooms"><span className="settings__num">04</span>{t.roomDefaults}</h2>
          <LengthField label={t.walkway} hint={t.walkwayHint} mm={settings.walkwayMm} unitSystem={settings.unitSystem}
            min={SETTINGS_LIMITS.walkwayMm[0]} max={SETTINGS_LIMITS.walkwayMm[1]} onChange={(walkwayMm) => void update({ walkwayMm })} />
          <LengthField label={t.wall} hint={t.wallHint} mm={settings.wallThicknessMm} unitSystem={settings.unitSystem}
            min={SETTINGS_LIMITS.wallThicknessMm[0]} max={SETTINGS_LIMITS.wallThicknessMm[1]} onChange={(wallThicknessMm) => void update({ wallThicknessMm })} />
        </section>

        <section className="settings__group" aria-labelledby="s-extras">
          <h2 id="s-extras"><span className="settings__num">05</span>{t.extras}</h2>
          <Switch label={t.sounds} hint={t.soundsHint} on={settings.sounds} onChange={(sounds) => void update({ sounds })} />
          <Choice
            label={t.render}
            hint={t.renderHint}
            value={settings.renderQuality}
            options={[{ value: 'draft', label: t.draft }, { value: 'good', label: t.good }, { value: 'best', label: t.best }]}
            onChange={(renderQuality) => void update({ renderQuality })}
          />
        </section>

        <section className="settings__group" aria-labelledby="s-harmony">
          <h2 id="s-harmony"><span className="settings__num">06</span>{t.harmony}</h2>
          <Switch label={t.harmonyHints} hint={t.harmonyHint} on={settings.harmonyHints} onChange={(harmonyHints) => void update({ harmonyHints })} />
          {settings.harmonyHints && (
            <Choice
              label={t.harmonyWhich}
              hint={t.harmonyWhichHint}
              value={settings.harmonyFrom}
              options={TRADITIONS.map((value) => ({ value, label: t.harmonyFrom[value] }))}
              onChange={(harmonyFrom) => void update({ harmonyFrom })}
            />
          )}
        </section>

        <StorageSection />
      </main>
    </div>
  );
}
