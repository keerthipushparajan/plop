import { useCallback, useEffect, useState } from 'react';
import type { ProjectSummary } from '../core/project';
import type { Settings } from '../core/settings';
import { OpeningAnimation } from '../features/opening';
import { setSoundsOn } from '../features/sound';
import { HomeScreen } from './home/HomeScreen';
import { ProjectScreen } from './project/ProjectScreen';
import { WelcomeScreen } from './welcome/WelcomeScreen';

// J1 First launch and J2 Start a project. The opening plays over whichever screen comes first.
export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [opening, setOpening] = useState(true);
  const [project, setProject] = useState<ProjectSummary | null>(null);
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

  let screen = null;
  if (settings && !settings.welcomeDone) screen = <WelcomeScreen initial={settings} onDone={finishWelcome} />;
  else if (settings && project) screen = <ProjectScreen project={project} onBack={() => setProject(null)} />;
  else if (settings) screen = <HomeScreen settings={settings} onOpenProject={setProject} />;

  return (
    <>
      {screen}
      {opening && <OpeningAnimation onDone={endOpening} />}
    </>
  );
}
