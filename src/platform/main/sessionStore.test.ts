import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionStore } from './sessionStore';

describe('APP-03.3 after a crash, plop. reopens where you left off', () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'plop-session-')); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  it('APP-03.3 first launch has nothing to reopen', async () => {
    expect(await new SessionStore(dir).reopen).toBeNull();
  });

  it('APP-03.3 a crash with a project open reopens that project', async () => {
    const before = new SessionStore(dir);
    await before.setOpenProject('/p/Our flat');
    // ...power cut: closedNormally() never runs.
    expect(await new SessionStore(dir).reopen).toBe('/p/Our flat');
  });

  it('APP-03.3 a normal close starts on Home next time', async () => {
    const before = new SessionStore(dir);
    await before.setOpenProject('/p/Our flat');
    await before.closedNormally();
    expect(await new SessionStore(dir).reopen).toBeNull();
  });

  it('APP-03.3 a crash on Home reopens Home', async () => {
    const before = new SessionStore(dir);
    await before.setOpenProject('/p/Our flat');
    await before.setOpenProject(null);
    expect(await new SessionStore(dir).reopen).toBeNull();
  });
});
