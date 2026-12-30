import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, inList, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// J8 step 5 (LIGHT-01, LIGHT-02): switch each light on or off, change its bulb, say which way
// the room faces, and drag the time of day from morning to night.

const at = '2026-12-17T09:00:00.000Z';
const product = (id: string, name: string, category: string, shape: string, w: number, d: number, h: number) => ({
  id, name, category, shape, widthMm: w, depthMm: d, heightMm: h, price: { minor: 500000, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    product('lamp', 'Brass floor lamp', 'Lighting', 'lamp', 400, 400, 1600),
    product('pendant', 'Rattan pendant', 'Lighting', 'lamp', 500, 500, 400),
    product('sofa', 'Linen sofa', 'Seating', 'sofa', 2000, 900, 820),
  ] }));
}

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));

async function roomWithWindow(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByRole('group', { name: 'doors and windows' }).getByRole('button', { name: 'window' }).click();
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await expect(tool(page, 'add a product')).toBeVisible();
}

async function place(page: Page, name: string) {
  await openFind(page);
  await (await openFind(page)).fill(name.split(' ')[1]!);
  await page.getByRole('option', { name: new RegExp(name) }).click();
}

/** Average brightness (0-255) of a small patch of the 3D view, at fractions of its size. */
async function brightness(page: Page, u: number, v: number): Promise<number> {
  const canvas = page.getByTestId('view3d-canvas');
  const b = (await canvas.boundingBox())!;
  return page.evaluate(async ({ shot }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${shot}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (d[i]! + d[i + 1]! + d[i + 2]!) / 3;
    return sum / (d.length / 4);
  }, { shot: (await page.screenshot({ clip: { x: b.x + u * b.width - 6, y: b.y + v * b.height - 6, width: 12, height: 12 } })).toString('base64') });
}

test('J8 LIGHT-01 lights with their own switch, brightness and warmth; LIGHT-02 time of day and which way the room faces; saved, undoable', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await roomWithWindow(page);
  await place(page, 'Brass floor lamp');
  await place(page, 'Rattan pendant');
  await place(page, 'Linen sofa');

  // LIGHT-01.2: the Lights panel, from its button in the tool row.
  await tool(page, 'lights').click();
  const panel = page.getByTestId('lights-panel');
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  // LIGHT-01.0: the bulbs they start with.
  await expect(panel.getByRole('listitem').filter({ hasText: 'Brass floor lamp' })).toContainText('450 lm · 2700 K');
  await expect(panel.getByRole('listitem').filter({ hasText: 'Rattan pendant' })).toContainText('800 lm · 2700 K');
  await panel.getByRole('switch', { name: 'Rattan pendant' }).click();
  await expect(panel.getByRole('switch', { name: 'Rattan pendant' })).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => roomFile(box).products.find((p: { productId: string }) => p.productId === 'pendant')?.light?.on).toBe(false);
  await panel.getByRole('button', { name: 'all lights off' }).click();
  await expect(panel.getByRole('switch', { name: 'Brass floor lamp' })).toHaveAttribute('aria-checked', 'false');
  await panel.getByRole('button', { name: 'all lights on' }).click();
  await expect(panel.getByRole('switch', { name: 'Brass floor lamp' })).toHaveAttribute('aria-checked', 'true');
  await expect(panel.getByRole('switch', { name: 'Rattan pendant' })).toHaveAttribute('aria-checked', 'true');
  // The sofa isn't a light, so it has no bulb.
  expect(roomFile(box).products.find((p: { productId: string }) => p.productId === 'sofa')?.light).toBeUndefined();

  // LIGHT-02.3: which way wall A faces; until set, north is assumed and the panel says so.
  await expect(panel.getByTestId('direction')).toContainText('not set yet, so plop. takes wall a as facing north.');
  await expect(panel.getByTestId('facing-note')).toContainText('window on wall a faces north.');
  await panel.getByRole('button', { name: 'wall a faces east' }).click();
  await expect(panel.getByTestId('facing-note')).toContainText('window on wall a faces east.');
  await expect(panel.getByTestId('direction')).not.toContainText('not set yet');
  await expect.poll(() => roomFile(box).wallAFacesDeg).toBe(90);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(panel.getByTestId('facing-note')).toContainText('window on wall a faces north.');
  await page.getByRole('button', { name: 'redo' }).click();

  // LIGHT-01.4: a light's own details: switch, brightness, warmth.
  await inList(page, /Brass floor lamp/).click();
  const fields = page.getByTestId('light-fields');
  await expect(fields.getByRole('switch', { name: 'light on' })).toHaveAttribute('aria-checked', 'true');
  await fields.getByLabel('brightness (lumens)').fill('600');
  await fields.getByLabel('brightness (lumens)').press('Enter');
  await fields.getByRole('button', { name: /daylight/ }).click();
  await expect.poll(() => roomFile(box).products.find((p: { productId: string }) => p.productId === 'lamp')?.light).toEqual({ on: true, lumens: 600, kelvin: 6500 });
  await fields.getByLabel('brightness (lumens)').fill('99999');
  await fields.getByLabel('brightness (lumens)').press('Enter');
  await expect(fields.getByLabel('brightness (lumens)')).toHaveValue('10000');
  await fields.getByLabel('brightness (lumens)').fill('600');
  await fields.getByLabel('brightness (lumens)').press('Enter');
  await fields.getByRole('button', { name: /warm/ }).click();

  // LIGHT-02.1: the Time of day box opens at Midday; Night darkens the room (LIGHT-02.2).
  const time = page.getByTestId('time-of-day');
  await expect(time.getByTestId('time-name')).toHaveText('midday');
  await page.keyboard.press('Escape');
  await page.mouse.move(0, 0);
  const midday = await brightness(page, 0.22, 0.57);
  await time.getByRole('button', { name: 'night' }).click();
  await expect(time.getByTestId('time-name')).toHaveText('night');
  const night = await brightness(page, 0.22, 0.57);
  await time.getByRole('button', { name: 'morning' }).click();
  await time.getByRole('button', { name: 'evening' }).click();
  expect(night).toBeLessThan(midday - 40);
  // Side by side, the Time of day box moves to the top so it never covers the controls (VIEW-01.10).
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  const turnBox = (await page.getByTestId('view3d').getByRole('button', { name: 'turn left' }).boundingBox())!;
  const timeBox = (await time.boundingBox())!;
  expect(timeBox.y + timeBox.height <= turnBox.y || timeBox.x + timeBox.width <= turnBox.x).toBe(true);
  // Not an undo step, and not saved.
  expect(roomFile(box)).not.toHaveProperty('hour');
  await app.close();
});
