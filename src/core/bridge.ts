import type { ProjectSummary } from './project';
import type { Settings, UnitSystem } from './settings';

/** A "Remove from list" that can be undone (APP-07.3). */
export interface ForgottenProject {
  folder: string;
  lastOpenedAt: string;
}

// The small, named list of things the app window may ask of the computer (CLAUDE.md 11).
// The preload script provides it as window.plop; nothing else reaches the disk.
export interface PlopBridge {
  platform: 'windows' | 'mac' | 'linux';
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;
  /** Asks where new projects should go. null when cancelled. */
  pickProjectsFolder(): Promise<string | null>;
  /** Where new projects go right now, for people to read. */
  projectsFolderShown(): Promise<string>;
  projects: {
    list(): Promise<ProjectSummary[]>;
    /** Where a new project called `name` would be saved, for the New project dialog. */
    previewFolder(name: string): Promise<string>;
    create(name: string): Promise<ProjectSummary>;
    open(folder: string): Promise<ProjectSummary>;
    rename(folder: string, name: string): Promise<ProjectSummary>;
    duplicate(folder: string): Promise<ProjectSummary>;
    updateDetails(folder: string, details: { unitSystem: UnitSystem; currency: string }): Promise<ProjectSummary>;
    /** Card disappears now; the folder goes to the Recycle Bin when Undo times out. */
    moveToBin(folder: string): Promise<void>;
    undoMoveToBin(folder: string): Promise<boolean>;
    showInFolder(folder: string): Promise<void>;
    forget(folder: string): Promise<ForgottenProject | null>;
    remember(entry: ForgottenProject): Promise<void>;
    /** Asks where a missing project went. null when cancelled or not a plop. project. */
    locate(folder: string): Promise<ProjectSummary | null | 'not-a-project'>;
  };
}

declare global {
  interface Window {
    plop: PlopBridge;
  }
}
