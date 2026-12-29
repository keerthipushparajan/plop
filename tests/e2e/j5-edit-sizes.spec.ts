import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

// PROD-02.11: a crash Keerthi's friend found (29 December 2026). The preview follows the typing, so
// typing 1200 passes through 1 mm. These type key by key, as a person does.

const at = '2026-12-12T09:00:00.000Z';
const libraryFile = (box: Sandbox) => join(box.projects, '..', 'PLOP Library', 'library.plop.json');

async function start() {
  const box = freshSandbox({ welcomeDone: true });
  mkdirSync(join(box.projects, '..', 'PLOP Library'), { recursive: true });
  const product = (id: string, name: string, category: string, shape: string, w: number, d: number, h: number) => ({
    id, name, category, shape, widthMm: w, depthMm: d, heightMm: h, price: null, from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
  });
  writeFileSync(libraryFile(box), JSON.stringify({ schemaVersion: 1, products: [product('chair', 'Velvet thing', 'Seating', 'box', 800, 820, 780), product('slim', 'Slim glow', 'Lighting', 'lamp', 120, 120, 400)] }));
  const { app, page } = await launchPlop(box);
  const crashes: string[] = [];
  page.on('pageerror', (e) => crashes.push(e.message));
  const type = async (label: string, text: string) => {
    const field = page.getByLabel(label, { exact: true });
    await field.click();
    await field.selectText();
    await field.pressSequentially(text, { delay: 40 });
    await field.press('Tab');
  };
  const saveSizes = async () => {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
  };

  await skipToHome(page);
  return { box, app, page, crashes, type, saveSizes };
}

test('PROD-02.11 new sizes typed in Edit product never crash, and are saved', async () => {
  const { app, page, crashes, type, saveSizes } = await start();
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'More for Velvet thing' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByRole('button', { name: /Shape and size/ }).click();
  await type('Width', '1200');
  await type('Depth', '95 cm');
  await type('Height', '1.1 m');
  expect(crashes).toEqual([]);
  await saveSizes();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Velvet thing' })).toContainText('1200 mm × 950 mm × 1100 mm');
  await app.close();
});

test('PROD-02.11 a lamp slimmer than 15 cm draws in its room, and its sizes can be typed from there', async () => {
  const { box, app, page, crashes, type, saveSizes } = await start();
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4200');
  await page.getByLabel('Width (walls B and D)').fill('3600');
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  const find = page.getByLabel('Add a product from your library', { exact: true }).first();
  await find.fill('slim');
  await page.getByRole('option', { name: /Slim glow/ }).click();
  await expect(page.getByTestId('product-details')).toBeVisible();
  await page.getByRole('button', { name: 'Edit product' }).click();
  await page.getByRole('button', { name: /Shape and size/ }).click();
  await type('Width', '140');
  await saveSizes();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(crashes).toEqual([]);
  expect(JSON.parse(readFileSync(libraryFile(box), 'utf8')).products.find((p: { id: string }) => p.id === 'slim').widthMm).toBe(140);
  await app.close();
});
