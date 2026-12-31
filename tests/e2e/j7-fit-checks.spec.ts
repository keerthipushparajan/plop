import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, openFind, skipToHome, type Sandbox } from './launch';

// FIT checks: overlapping products get a plain-words warning in the side panel, a dot in the
// contents list and a warning outline; "I know, that's fine" dismisses it (saved, undoable).

const at = '2026-12-13T09:00:00.000Z';
const product = (id: string, name: string, w: number, d: number, h: number) => ({
  id, name, category: 'Seating', shape: 'box', widthMm: w, depthMm: d, heightMm: h, price: { minor: 100000, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    product('sofa', 'Linen sofa', 2000, 900, 820),
    product('chair', 'Velvet armchair', 800, 820, 780),
  ] }));
}

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));

test('FIT-06.2 summary; FIT-01.1 overlap warning; FIT-06.3 contents dot; FIT-06.1 Show me; FIT-06.4 dismiss is saved and undoable', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();

  // No products yet: no fit panel (calm by default).
  await expect(page.getByTestId('fit-hints')).toHaveCount(0);

  await openFind(page);
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  const hints = page.getByTestId('fit-hints');
  await expect(hints).toContainText('this layout works');

  // Both land in the middle of the room, so the armchair overlaps the sofa.
  await openFind(page);
  await page.getByRole('option', { name: /Velvet armchair/ }).click();
  await expect(hints).toContainText('1 thing to check');
  await expect(page.getByTestId('fit-hint')).toContainText('Velvet armchair overlaps the Linen sofa. drag one of them apart.');
  const contents = page.getByRole('group', { name: 'products' });
  await expect(contents.getByRole('button', { name: /Velvet armchair/ })).toContainText('something to check');
  await expect(contents.getByRole('button', { name: /Linen sofa/ })).not.toContainText('something to check');
  await expect(page.locator('.plan__product.is-warned')).toHaveCount(1);

  // Show me selects the product it is about.
  await contents.getByRole('button', { name: /Linen sofa/ }).click();
  await expect(page.getByTestId('product-details')).toContainText('Linen sofa');
  await hints.getByRole('button', { name: 'show me' }).click();
  await expect(page.getByTestId('product-details')).toContainText('Velvet armchair');

  // Dismiss: gone, saved in the room file, and Undo brings it back.
  await hints.getByRole('button', { name: 'i know, that’s fine' }).click();
  await expect(hints).toContainText('this layout works');
  await expect(page.locator('.plan__product.is-warned')).toHaveCount(0);
  await expect.poll(() => roomFile(box).products?.[1]?.dismissed?.length).toBe(1);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(hints).toContainText('1 thing to check');
  await app.close();
});

test('VIEW-05.19e the plan draws an L-shaped sofa as an L', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [product('corner', 'L-shaped sofa', 2560, 1520, 840)] }));
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await createNow(page);
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  await openFind(page);
  await page.getByRole('option', { name: /L-shaped sofa/ }).click();
  const outline = page.locator('.plan__product polygon.plan__product-shape');
  await expect(outline).toHaveCount(1);
  expect((await outline.getAttribute('points'))!.split(' ')).toHaveLength(6);
  await expect(page.getByTestId('fit-hints')).toContainText('this layout works');
  await app.close();
});
