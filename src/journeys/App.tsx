import { useCallback, useEffect, useState } from 'react';
import type { Settings } from '../core/settings';
import { OpeningAnimation } from '../features/opening';
import { setSoundsOn } from '../features/sound';
import { HomeScreen } from './home/HomeScreen';
import { WelcomeScreen } from './welcome/WelcomeScreen';

// J1 First launch: opening animation over Welcome (first time) or Home (every other time).
export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [opening, setOpening] = useState(true);
  const endOpening = useCallback(() => setOpening(false), []);

  useEffect(() => {
    void window.plop.getSettings().then(setSettings);
  }, []);
  useEffect(() => {
    if (settings) setSoundsOn(settings.sounds);
  }, [settings]);

  const finishWelcome = async (chosen: Settings) => {
    setSettings(await window.plop.saveSettings(chosen));
  };

  return (
    <>
      {settings && (settings.welcomeDone ? <HomeScreen settings={settings} /> : <WelcomeScreen initial={settings} onDone={finishWelcome} />)}
      {opening && <OpeningAnimation onDone={endOpening} />}
    </>
  );
}
