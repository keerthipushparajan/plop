import { useCallback, useEffect, useState } from 'react';
import type { ProjectSummary } from '../core/project';
import type { Settings } from '../core/settings';
import { matchesShortcut, SHORTCUTS } from '../core/shortcuts';
import { OpeningAnimation } from '../features/opening';
import { setSoundsOn } from '../features/sound';
import { Toast, type ToastMessage } from '../ui/components/Toast';
import { HomeScreen } from './home/HomeScreen';
import { ProjectScreen } from './project/ProjectScreen';
import { SettingsScreen } from './settings/SettingsScreen';
import { WelcomeScreen } from './welcome/WelcomeScreen';

const SAVED = 'Saved ✓';

// J1 First launch and J2 Start a project. The opening plays over whichever screen comes first.
export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [opening, setOpening] = useState(true);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const endOpening = useCallback(() => setOpening(false), []);
  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    void (async () => {
      const loaded = await window.plop.getSettings();
      // APP-03.3: after a crash, go straight back to the project that was open.
      const reopen = loaded.welcomeDone ? await window.plop.session.reopenProject() : null;
      if (reopen) {
        const found = await window.plop.projects.open(reopen).catch(() => null);
        if (found && !found.missing) setProject(found);
      }
      setSettings(loaded);
    })();
  }, []);
  useEffect(() => {
    if (settings) setSoundsOn(settings.sounds);
  }, [settings]);
  useEffect(() => {
    if (settings) void window.plop.session.setOpenProject(project?.folder ?? null);
  }, [project?.folder, settings]);

  // APP-03.1: Ctrl+S (Cmd+S on Mac) saves on demand and says so.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!matchesShortcut(event, SHORTCUTS.save, window.plop.platform)) return;
      event.preventDefault();
      void window.plop.saveNow().then(() => setToast({ id: Date.now(), text: SAVED }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
      {toast && <Toast message={toast} onDismiss={dismissToast} timeoutMs={1500} />}
      {opening && <OpeningAnimation onDone={endOpening} />}
    </>
  );
}
