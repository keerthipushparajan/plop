import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { writeFileAtomic } from './atomicWrite';

// APP-03.3: remembers which project was open and whether plop. closed normally, so after a
// crash it reopens where you left off.

const sessionSchema = z.object({ openProject: z.string().nullable(), cleanExit: z.boolean() });
type Session = z.infer<typeof sessionSchema>;

export class SessionStore {
  private readonly file: string;
  private state: Session = { openProject: null, cleanExit: true };
  /** The project to reopen because the last session didn't close normally. */
  readonly reopen: Promise<string | null>;

  constructor(appData: string) {
    this.file = join(appData, 'session.json');
    this.reopen = this.start();
  }

  private async start(): Promise<string | null> {
    let previous: Session = { openProject: null, cleanExit: true };
    try {
      previous = sessionSchema.parse(JSON.parse(await fs.readFile(this.file, 'utf8')));
    } catch {
      // First run, or an unreadable file: nothing to reopen.
    }
    this.state = { openProject: null, cleanExit: false };
    await this.write();
    return previous.cleanExit ? null : previous.openProject;
  }

  private write(): Promise<void> {
    return writeFileAtomic(this.file, JSON.stringify(this.state));
  }

  async setOpenProject(folder: string | null): Promise<void> {
    await this.reopen;
    this.state = { ...this.state, openProject: folder };
    await this.write();
  }

  async closedNormally(): Promise<void> {
    await this.reopen;
    this.state = { ...this.state, cleanExit: true };
    await this.write();
  }
}
