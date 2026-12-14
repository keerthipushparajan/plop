import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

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
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();

  // No products yet: no fit panel (calm by default).
  await expect(page.getByTestId('fit-hints')).toHaveCount(0);

  const find = page.getByLabel('Add a product from your library', { exact: true }).first();
  await find.click();
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  const hints = page.getByTestId('fit-hints');
  await expect(hints).toContainText('This layout works');

  // Both land in the middle of the room, so the armchair overlaps the sofa.
  await find.click();
  await page.getByRole('option', { name: /Velvet armchair/ }).click();
  await expect(hints).toContainText('1 thing to check');
  await expect(page.getByTestId('fit-hint')).toContainText('Velvet armchair overlaps the linen sofa. Drag one of them apart.');
  const contents = page.getByRole('group', { name: 'Products' });
  await expect(contents.getByRole('button', { name: /Velvet armchair/ })).toContainText('something to check');
  await expect(contents.getByRole('button', { name: /Linen sofa/ })).not.toContainText('something to check');
  await expect(page.locator('.plan__product.is-warned')).toHaveCount(1);

  // Show me selects the product it is about.
  await contents.getByRole('button', { name: /Linen sofa/ }).click();
  await expect(page.getByTestId('product-details')).toContainText('Linen sofa');
  await hints.getByRole('button', { name: 'Show me' }).click();
  await expect(page.getByTestId('product-details')).toContainText('Velvet armchair');

  // Dismiss: gone, saved in the room file, and Undo brings it back.
  await hints.getByRole('button', { name: 'I know, that’s fine' }).click();
  await expect(hints).toContainText('This layout works');
  await expect(page.locator('.plan__product.is-warned')).toHaveCount(0);
  await expect.poll(() => roomFile(box).products?.[1]?.dismissed?.length).toBe(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(hints).toContainText('1 thing to check');
  await app.close();
});
