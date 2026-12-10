import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export function freshAppData(): string {
  return mkdtempSync(join(tmpdir(), 'plop-e2e-'));
}

/** Starts the built app (npm run build) with its own throwaway settings folder. */
export async function launchPlop(appData: string, region = 'IN'): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [resolve(__dirname, '../../out/main/index.js')],
    env: { ...process.env, PLOP_USER_DATA: appData, PLOP_REGION: region },
  });
  const page = await app.firstWindow();
  return { app, page };
}
