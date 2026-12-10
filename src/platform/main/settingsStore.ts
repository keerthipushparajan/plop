import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { parseSettings, settingsSchema, type Settings } from '../../core/settings';
import { writeFileAtomic } from './atomicWrite';

// APP-05.2: settings live in settings.json inside the app-data folder Electron gives us.
export class SettingsStore {
  private readonly file: string;

  constructor(appDataFolder: string, private readonly region: string) {
    this.file = join(appDataFolder, 'settings.json');
  }

  async load(): Promise<Settings> {
    try {
      return parseSettings(JSON.parse(await fs.readFile(this.file, 'utf8')), this.region);
    } catch {
      return parseSettings(undefined, this.region);
    }
  }

  async save(input: unknown): Promise<Settings> {
    const settings = settingsSchema.parse(input);
    await writeFileAtomic(this.file, `${JSON.stringify(settings, null, 2)}\n`);
    return settings;
  }
}
