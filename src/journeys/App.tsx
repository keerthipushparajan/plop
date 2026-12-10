import { useCallback, useEffect, useState } from 'react';
import type { ProjectSummary } from '../core/project';
import type { Settings } from '../core/settings';
import { OpeningAnimation } from '../features/opening';
import { setSoundsOn } from '../features/sound';
import { HomeScreen } from './home/HomeScreen';
import { ProjectScreen } from './project/ProjectScreen';
import { SettingsScreen } from './settings/SettingsScreen';
import { WelcomeScreen } from './welcome/WelcomeScreen';

// J1 First launch and J2 Start a project. The opening plays over whichever screen comes first.
export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [opening, setOpening] = useState(true);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const endOpening = useCallback(() => setOpening(false), []);

  useEffect(() => {
    void window.plop.getSettings().then(setSettings);
  }, []);
  useEffect(() => {
    if (settings) setSoundsOn(settings.sounds);
  }, [settings]);

  const saveSettings = async (chosen: Settings) => {
    setSettings(await window.plop.saveSettings(chosen));
  };

  let screen = null;
  if (settings && !settings.welcomeDone) screen = <WelcomeScreen initial={settings} onDone={saveSettings} />;
  else if (settings && showSettings) screen = <SettingsScreen settings={settings} onChange={saveSettings} onBack={() => setShowSettings(false)} />;
  else if (settings && project) screen = <ProjectScreen project={project} onChange={setProject} onBack={() => setProject(null)} onSettings={() => setShowSettings(true)} />;
  else if (settings) screen = <HomeScreen settings={settings} onOpenProject={setProject} onSettings={() => setShowSettings(true)} />;

  return (
    <>
      {screen}
      {opening && <OpeningAnimation onDone={endOpening} />}
    </>
  );
}
