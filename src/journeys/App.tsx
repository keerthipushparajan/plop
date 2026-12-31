import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectSummary } from '../core/project';
import type { Settings } from '../core/settings';
import { matchesShortcut, SHORTCUTS } from '../core/shortcuts';
import { OpeningAnimation } from '../features/opening';
import { listenForButtonPresses, setSoundsOn } from '../features/sound';
import { Toast, type ToastMessage } from '../ui/components/Toast';
import { HomeScreen } from './home/HomeScreen';
import { LibraryScreen } from './library/LibraryScreen';
import { flushPendingSaves } from './pendingSaves';
import { ProjectScreen } from './project/ProjectScreen';
import { AddRoomWizard } from './room/AddRoomWizard';
import { RoomScreen, type KeptRoom } from './room/RoomScreen';
import { ROOM_TYPE_NAMES } from './room/strings';
import { SettingsScreen } from './settings/SettingsScreen';
import { WelcomeScreen } from './welcome/WelcomeScreen';

const SAVED = 'saved ✓';

// J1 First launch and J2 Start a project. The opening plays over whichever screen comes first.
export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [opening, setOpening] = useState(true);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  /** PROD-03: the library opens over Home or a project, and Back returns there. */
  const [showLibrary, setShowLibrary] = useState(false);
  /** Inside a project: a room's folder, 'new' while adding one, or null for the Project screen. */
  const [room, setRoom] = useState<string | 'new' | null>(null);
  const [roomCount, setRoomCount] = useState(0);
  /** APP-11.3: the room's undo history while the library or Settings is open over it. */
  const keptRoom = useRef<KeptRoom | null>(null);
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
  useEffect(() => listenForButtonPresses(window), []);
  useEffect(() => {
    if (settings) void window.plop.session.setOpenProject(project?.folder ?? null);
  }, [project?.folder, settings]);

  // APP-03.1: Ctrl+S (Cmd+S on Mac) saves on demand and says so.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!matchesShortcut(event, SHORTCUTS.save, window.plop.platform)) return;
      event.preventDefault();
      void flushPendingSaves().then(() => window.plop.saveNow()).then(() => setToast({ id: Date.now(), text: SAVED }));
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
  else if (settings && showLibrary) screen = <LibraryScreen settings={settings} onBack={() => setShowLibrary(false)} />;
  else if (settings && project && room === 'new') {
    screen = (
      <AddRoomWizard
        project={project}
        suggestedName={roomCount === 0 ? ROOM_TYPE_NAMES.living : `room ${roomCount + 1}`}
        onCancel={() => setRoom(null)}
        onCreated={(made) => { setProject({ ...project, rooms: project.rooms + 1 }); setRoom(made.folder); }}
      />
    );
  } else if (settings && project && room) {
    screen = <RoomScreen key={room} project={project} onProject={setProject} harmony={settings.harmonyHints ? settings.harmonyFrom : null} roomFolder={room} onBackToProject={() => setRoom(null)} onHome={() => { setRoom(null); setProject(null); }} onLibrary={() => setShowLibrary(true)} onSettings={() => setShowSettings(true)} kept={keptRoom} />;
  } else if (settings && project) {
    screen = (
      <ProjectScreen
        project={project}
        onChange={setProject}
        onHome={() => setProject(null)}
        onSettings={() => setShowSettings(true)}
        onLibrary={() => setShowLibrary(true)}
        onAddRoom={() => { setRoomCount(project.rooms); setRoom('new'); }}
        onOpenRoom={(r) => setRoom(r.folder)}
      />
    );
  }
  else if (settings) screen = <HomeScreen settings={settings} onOpenProject={setProject} onSettings={() => setShowSettings(true)} onReplayOpening={() => setOpening(true)} onLibrary={() => setShowLibrary(true)} />;

  return (
    <>
      {screen}
      {toast && <Toast message={toast} onDismiss={dismissToast} timeoutMs={1500} />}
      {opening && <OpeningAnimation onDone={endOpening} />}
    </>
  );
}
