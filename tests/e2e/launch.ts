import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

export interface Sandbox {
  appData: string;
  projects: string;
  bin: string;
  /** Photos the system "Add photos" dialog will hand back (ROOM-06.1). */
  photos?: string[];
  /** A pretend camera showing a moving test picture (ROOM-06.3). */
  camera?: boolean;
}

/** A throwaway computer: settings, projects folder and Recycle Bin stand-in. */
export function freshAppData(): string {
  return mkdtempSync(join(tmpdir(), 'plop-e2e-'));
}

export function freshSandbox(options: { welcomeDone?: boolean } = {}): Sandbox {
  const base = mkdtempSync(join(tmpdir(), 'plop-e2e-'));
  const sandbox = { appData: join(base, 'appdata'), projects: join(base, 'PLOP Projects'), bin: join(base, 'bin') };
  mkdirSync(sandbox.appData);
  if (options.welcomeDone) {
    writeFileSync(join(sandbox.appData, 'settings.json'), JSON.stringify({ schemaVersion: 2, welcomeDone: true, unitSystem: 'metric', currency: 'INR', sounds: false }));
  }
  return sandbox;
}

/** Software graphics, so the 3D view draws on Windows and Linux test machines without a graphics card. */
const SOFTWARE_GRAPHICS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/** Starts the built app (npm run build) on a throwaway settings folder. */
export async function launchPlop(appDataOrSandbox: string | Sandbox, region = 'IN'): Promise<{ app: ElectronApplication; page: Page }> {
  const sandbox = typeof appDataOrSandbox === 'string' ? { appData: appDataOrSandbox, projects: join(appDataOrSandbox, 'PLOP Projects'), bin: join(appDataOrSandbox, 'bin') } : appDataOrSandbox;
  const app = await electron.launch({
    // Macs (including GitHub's) draw with their own graphics, so they keep the normal setting.
    args: [...('camera' in sandbox && sandbox.camera ? ['--use-fake-device-for-media-stream'] : []), ...(process.platform === 'darwin' ? [] : SOFTWARE_GRAPHICS), resolve(__dirname, '../../out/main/index.js')],
    env: { ...process.env, PLOP_USER_DATA: sandbox.appData, PLOP_REGION: region, PLOP_PROJECTS_DIR: sandbox.projects, PLOP_TEST_TRASH: sandbox.bin, PLOP_LIBRARY_DIR: join(sandbox.projects, '..', 'PLOP Library'), PLOP_TEST_PHOTOS: ('photos' in sandbox && sandbox.photos?.join(delimiter)) || '' },
  });
  const page = await app.firstWindow();
  return { app, page };
}

/** Skips the opening animation (APP-08.2) and waits for Home. */
export async function skipToHome(page: Page): Promise<void> {
  await page.getByTestId('opening').waitFor();
  await page.keyboard.press('Escape');
  await page.getByTestId('home').waitFor();
}

/** VIEW-06.1: a button in the row of tools across the top of a room. */
export const tool = (page: Page, name: string) => page.getByRole('toolbar', { name: 'tools' }).getByRole('button', { name, exact: true });

/** VIEW-04.1: a row of the In this room list (the panel's Where? buttons share the walls' names). */
export const inList = (page: Page, name: string | RegExp) => page.getByRole('navigation', { name: 'in this room' }).getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

/** PROD-04.1: opens Add a product if it isn't open, and gives its search box. */
export async function openFind(page: Page) {
  const box = page.getByLabel('search your library', { exact: true });
  if (!(await box.isVisible())) await tool(page, 'add a product').click();
  await box.waitFor();
  return box;
}

/** ROOM-00.6: Create room now, pressed before every step was opened, asks first. */
export async function createNow(page: Page) {
  await page.getByRole('button', { name: 'create room now' }).click();
  await page.getByRole('dialog', { name: 'create it now... or keep adding?' }).getByRole('button', { name: 'create it now' }).click();
}

/** Moves the pointer along a line in the 3D view until it shows this resize arrow; returns where. */
export async function findEdge(page: Page, cursor: string, from: [number, number], to: [number, number]): Promise<{ x: number; y: number }> {
  const canvas = page.getByTestId('view3d-canvas');
  const b = (await canvas.boundingBox())!;
  const steps = Math.ceil(Math.max(Math.abs(to[0] - from[0]) * b.width, Math.abs(to[1] - from[1]) * b.height) / 5);
  for (let i = 0; i <= steps; i++) {
    const x = b.x + b.width * (from[0] + ((to[0] - from[0]) * i) / steps), y = b.y + b.height * (from[1] + ((to[1] - from[1]) * i) / steps);
    await page.mouse.move(x, y);
    if ((await canvas.evaluate((el) => (el as HTMLElement).style.cursor)) === cursor) return { x, y };
  }
  throw new Error(`no ${cursor} found`);
}
