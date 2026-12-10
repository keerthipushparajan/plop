import type { Settings } from './settings';

// The small, named list of things the app window may ask of the computer (CLAUDE.md 11).
// The preload script provides it as window.plop; nothing else reaches the disk.
export interface PlopBridge {
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;
  platform: 'windows' | 'mac' | 'linux';
}

declare global {
  interface Window {
    plop: PlopBridge;
  }
}
