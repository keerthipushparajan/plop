import { promises as fs } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { newProjectFile, PROJECT_FILE, PROJECT_SCHEMA_VERSION, PROJECT_SUBFOLDERS, projectFileSchema, type ProjectCosts, type ProjectDetails, type ProjectFile, type ProjectSummary } from '../../core/project';
import { isOlderProject, upgradeProject } from '../../core/projectMigrations';
import type { UnitSystem } from '../../core/settings';
import { writeFileAtomic } from './atomicWrite';
import { listBackups, restoreBackup, takeBackup, type BackupInfo } from './backupStore';

// Projects as folders (PROJ-01..05, APP-01). The list of known projects and when each was
// last opened lives in app data (projects.json), because a project can also live outside
// the default projects folder. Paths in that list are absolute: it never leaves this computer.

const CARD_COLOURS = 4;
export const UNDO_WINDOW_MS = 5000;

const registrySchema = z.object({
  schemaVersion: z.literal(1),
  projects: z.array(z.object({ folder: z.string(), lastOpenedAt: z.string() })),
});
type Registry = z.infer<typeof registrySchema>;
export type RegistryEntry = Registry['projects'][number];

export interface ProjectStoreOptions {
  /** Where new projects go; can change in Settings (APP-05). */
  projectsRoot: () => string;
  appData: string;
  /** Moves a folder to the Recycle Bin / Trash (PROJ-03.1). Never deletes permanently. */
  trash: (folder: string) => Promise<void>;
  defaults: () => { unitSystem: UnitSystem; currency: string };
  now?: () => Date;
  newId?: () => string;
}

/** True when `path` is not `folder` and not inside it. */
function isOutside(folder: string, path: string): boolean {
  const rel = relative(folder, path);
  return rel.startsWith('..') || isAbsolute(rel);
}

function sameJson(text: string, value: unknown): boolean {
  try {
    return isDeepStrictEqual(JSON.parse(text), JSON.parse(JSON.stringify(value)));
  } catch {
    return false;
  }
}

const samePath = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

export class ProjectStore {
  private readonly registryFile: string;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly pendingTrash = new Map<string, NodeJS.Timeout>();
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(private readonly options: ProjectStoreOptions) {
    this.registryFile = join(options.appData, 'projects.json');
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? (() => crypto.randomUUID());
  }

  /** Runs registry changes one at a time so two quick clicks can't lose an update. */
  serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async readRegistry(): Promise<Registry> {
    try {
      return registrySchema.parse(JSON.parse(await fs.readFile(this.registryFile, 'utf8')));
    } catch {
      return { schemaVersion: 1, projects: [] };
    }
  }

  private writeRegistry(registry: Registry): Promise<void> {
    return writeFileAtomic(this.registryFile, `${JSON.stringify(registry, null, 2)}\n`);
  }

  private async readProject(folder: string): Promise<ProjectFile | null> {
    try {
      return projectFileSchema.parse(upgradeProject(JSON.parse(await fs.readFile(join(folder, PROJECT_FILE), 'utf8'))));
    } catch {
      return null;
    }
  }

  /** Every save of an existing project keeps a backup of what was there (APP-04.1). */
  private async writeProject(folder: string, file: ProjectFile, backup = true): Promise<void> {
    const path = join(folder, PROJECT_FILE);
    const next = `${JSON.stringify(file, null, 2)}\n`;
    const current = await fs.readFile(path, 'utf8').catch(() => null);
    if (current !== null && sameJson(current, file)) return;
    // CLAUDE.md 7.4: a file from an older plop. is always backed up before it is upgraded.
    if (current !== null && (backup || isOlderProject(current, PROJECT_SCHEMA_VERSION))) await takeBackup(folder, this.now());
    await writeFileAtomic(path, next);
  }

  /** Resolves once every change asked for so far is on disk (Ctrl+S, APP-03.1). */
  idle(): Promise<void> {
    return this.serial(async () => undefined);
  }

  /** APP-04.2: a project's backups, newest first. */
  backups(folder: string): Promise<BackupInfo[]> {
    return listBackups(folder);
  }

  /** APP-04.2: restore one backup; what was there is backed up first. */
  restore(folder: string, backupFile: string): Promise<ProjectSummary> {
    return this.serial(async () => {
      const file = await this.readProject(folder);
      if (!file) throw new Error('Project not found');
      await restoreBackup(folder, backupFile, this.now(), file.name);
      const registry = await this.readRegistry();
      const entry = registry.projects.find((p) => p.folder === folder) ?? { folder, lastOpenedAt: this.now().toISOString() };
      return this.summarise(entry);
    });
  }

  private async siblingNames(parent: string): Promise<string[]> {
    try {
      return await fs.readdir(parent);
    } catch {
      return [];
    }
  }

  /** Projects in the default folder that aren't in the list yet (for example copied in by hand). */
  private async discover(registry: Registry): Promise<boolean> {
    let changed = false;
    for (const name of await this.siblingNames(this.options.projectsRoot())) {
      const folder = join(this.options.projectsRoot(), name);
      if (registry.projects.some((p) => samePath(p.folder, folder))) continue;
      const file = await this.readProject(folder);
      if (!file && !(await this.isTooNew(folder))) continue;
      registry.projects.push({ folder, lastOpenedAt: file?.createdAt ?? this.now().toISOString() });
      changed = true;
    }
    return changed;
  }

  /** PROJ-05.3: a project file written by a newer plop. (its format version is higher). */
  private async isTooNew(folder: string): Promise<boolean> {
    try {
      const raw = JSON.parse(await fs.readFile(join(folder, PROJECT_FILE), 'utf8')) as { schemaVersion?: unknown };
      return typeof raw.schemaVersion === 'number' && raw.schemaVersion > PROJECT_SCHEMA_VERSION;
    } catch {
      return false;
    }
  }

  private async summarise(entry: RegistryEntry): Promise<ProjectSummary> {
    const file = await this.readProject(entry.folder);
    const base = { folder: entry.folder, lastOpenedAt: entry.lastOpenedAt };
    if (!file) {
      const tooNew = await this.isTooNew(entry.folder);
      return { ...base, name: basename(entry.folder), rooms: 0, cardColour: 0, missing: !tooNew, tooNew, unitSystem: 'metric', currency: 'USD', rates: {}, budget: null, paintPrices: {} };
    }
    return { ...base, name: file.name, rooms: file.rooms.length, cardColour: file.cardColour, missing: false, tooNew: false, unitSystem: file.unitSystem, currency: file.currency, rates: file.rates, budget: file.budget, paintPrices: file.paintPrices };
  }

  list(): Promise<ProjectSummary[]> {
    return this.serial(async () => {
      const registry = await this.readRegistry();
      if (await this.discover(registry)) await this.writeRegistry(registry);
      const visible = registry.projects.filter((p) => !this.pendingTrash.has(p.folder));
      return Promise.all(visible.map((p) => this.summarise(p)));
    });
  }

  /** PROJ-01: makes the folder, its standard subfolders and project.plop.json. */
  create(typedName: string): Promise<ProjectSummary> {
    return this.serial(async () => {
      const root = this.options.projectsRoot();
      await fs.mkdir(root, { recursive: true });
      const name = uniqueFolderName(cleanFolderName(typedName), await this.siblingNames(root));
      const folder = join(root, name);
      await fs.mkdir(folder);
      for (const sub of PROJECT_SUBFOLDERS) await fs.mkdir(join(folder, sub));
      const registry = await this.readRegistry();
      const file = newProjectFile({
        id: this.newId(), name, createdAt: this.now().toISOString(), ...this.options.defaults(),
        cardColour: registry.projects.length % CARD_COLOURS,
      });
      await this.writeProject(folder, file);
      const entry = { folder, lastOpenedAt: this.now().toISOString() };
      registry.projects.push(entry);
      await this.writeRegistry(registry);
      return this.summarise(entry);
    });
  }

  /** Opening a project moves it to the front of Home (APP-01.2). */
  open(folder: string): Promise<ProjectSummary> {
    return this.serial(async () => {
      const registry = await this.readRegistry();
      const entry = registry.projects.find((p) => p.folder === folder);
      if (!entry) throw new Error('Unknown project');
      if (await this.isTooNew(folder)) throw new Error('Made with a newer plop.');
      entry.lastOpenedAt = this.now().toISOString();
      await this.writeRegistry(registry);
      return this.summarise(entry);
    });
  }

  /** PROJ-02.1: the project's name and its folder's name change together. */
  rename(folder: string, typedName: string): Promise<ProjectSummary> {
    return this.serial(async () => {
      const file = await this.readProject(folder);
      if (!file) throw new Error('Project not found');
      const parent = dirname(folder);
      const others = (await this.siblingNames(parent)).filter((n) => !samePath(n, basename(folder)));
      const name = uniqueFolderName(cleanFolderName(typedName), others);
      let target = join(parent, name);
      if (target !== folder) {
        // A change of upper/lower case only needs a stop in between on Windows and Mac.
        if (samePath(target, folder)) {
          const temp = join(parent, `.${name}.renaming-${this.newId()}`);
          await fs.rename(folder, temp);
          await fs.rename(temp, target);
        } else {
          await fs.rename(folder, target);
        }
      } else {
        target = folder;
      }
      await this.writeProject(target, { ...file, name }, false);
      const registry = await this.readRegistry();
      const entry = registry.projects.find((p) => p.folder === folder) ?? { folder, lastOpenedAt: this.now().toISOString() };
      entry.folder = target;
      if (!registry.projects.includes(entry)) registry.projects.push(entry);
      await this.writeRegistry(registry);
      return this.summarise(entry);
    });
  }

  /**
   * APP-05.1 / APP-05.3: a project's own unit and currency, with the exchange rates typed for
   * prices in other currencies; or (COST-01.5, COST-02.1) its budget and paint prices. The prices themselves stay as they are in the library.
   */
  updateDetails(folder: string, details: ProjectDetails | ProjectCosts): Promise<ProjectSummary> {
    return this.serial(async () => {
      const file = await this.readProject(folder);
      if (!file) throw new Error('Project not found');
      await this.writeProject(folder, projectFileSchema.parse({ ...file, ...details }));
      const registry = await this.readRegistry();
      const entry = registry.projects.find((p) => p.folder === folder) ?? { folder, lastOpenedAt: this.now().toISOString() };
      return this.summarise(entry);
    });
  }

  /** PROJ-02.2: copies everything except backups. */
  duplicate(folder: string): Promise<ProjectSummary> {
    return this.serial(async () => {
      const file = await this.readProject(folder);
      if (!file) throw new Error('Project not found');
      const parent = dirname(folder);
      const name = uniqueFolderName(file.name, await this.siblingNames(parent));
      const target = join(parent, name);
      const backups = join(folder, 'backups');
      await fs.cp(folder, target, { recursive: true, errorOnExist: true, force: false, filter: (src) => isOutside(backups, src) });
      await fs.mkdir(join(target, 'backups'), { recursive: true });
      const registry = await this.readRegistry();
      await this.writeProject(target, { ...file, id: this.newId(), name, createdAt: this.now().toISOString(), cardColour: (file.cardColour + 1) % CARD_COLOURS }, false);
      const entry = { folder: target, lastOpenedAt: this.now().toISOString() };
      registry.projects.push(entry);
      await this.writeRegistry(registry);
      return this.summarise(entry);
    });
  }

  /**
   * PROJ-03.1 and APP-07.3: the card disappears at once, and the folder goes to the
   * Recycle Bin when the Undo window closes. Undo before then leaves it exactly as it was.
   */
  scheduleTrash(folder: string, delayMs = UNDO_WINDOW_MS): void {
    this.cancelTrash(folder);
    this.pendingTrash.set(folder, setTimeout(() => void this.trashNow(folder), delayMs));
  }

  cancelTrash(folder: string): boolean {
    const timer = this.pendingTrash.get(folder);
    if (timer) clearTimeout(timer);
    return this.pendingTrash.delete(folder);
  }

  private trashNow(folder: string): Promise<void> {
    this.cancelTrash(folder);
    return this.serial(async () => {
      await this.options.trash(folder);
      const registry = await this.readRegistry();
      registry.projects = registry.projects.filter((p) => p.folder !== folder);
      await this.writeRegistry(registry);
    });
  }

  /** Called when plop. closes, so a pending Recycle Bin move still happens. */
  async flushTrash(): Promise<void> {
    await Promise.all([...this.pendingTrash.keys()].map((folder) => this.trashNow(folder)));
  }

  /** APP-01.3: "Remove from list" forgets a missing project; nothing is deleted. */
  forget(folder: string): Promise<RegistryEntry | null> {
    return this.serial(async () => {
      const registry = await this.readRegistry();
      const entry = registry.projects.find((p) => p.folder === folder) ?? null;
      registry.projects = registry.projects.filter((p) => p.folder !== folder);
      await this.writeRegistry(registry);
      return entry;
    });
  }

  /** APP-07.3: Undo for "Remove from list". */
  remember(entry: RegistryEntry): Promise<void> {
    return this.serial(async () => {
      const registry = await this.readRegistry();
      if (!registry.projects.some((p) => p.folder === entry.folder)) registry.projects.push(entry);
      await this.writeRegistry(registry);
    });
  }

  /** APP-01.3: "Find it..." points a missing project at the folder where it now lives. */
  locate(oldFolder: string, newFolder: string): Promise<ProjectSummary | null> {
    return this.serial(async () => {
      if (!(await this.readProject(newFolder))) return null;
      const registry = await this.readRegistry();
      registry.projects = registry.projects.filter((p) => p.folder !== oldFolder && !samePath(p.folder, newFolder));
      const entry = { folder: newFolder, lastOpenedAt: this.now().toISOString() };
      registry.projects.push(entry);
      await this.writeRegistry(registry);
      return this.summarise(entry);
    });
  }
}
