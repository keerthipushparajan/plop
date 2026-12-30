import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, skipToHome, tool, type Sandbox } from './launch';

// J8 Curtains (FIN-09): add a fabric sample, hang a curtain on a window, change its length,
// layers and hang, take it down; amounts; undo; saved; drawn in 3D; goes with its window.

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const FABRIC = join(__dirname, '..', 'fixtures', 'photos', 'Green tile.png');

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

test('J8 FIN-09 hang a curtain on a window from a fabric sample: length, layers, tied back; amounts; undo; saved; removed with its window', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop({ ...box, photos: [FABRIC] });
  await roomWithWindow(page);
  const details = page.getByTestId('details');

  // VIEW-06.3: clicking a window opens Curtains for it, its measurements folded underneath.
  await page.getByRole('button', { name: 'window', exact: true }).click();
  const panel = details.getByTestId('curtain-panel');
  await expect(tool(page, 'curtains')).toHaveAttribute('aria-pressed', 'true');
  await expect(details.getByTestId('now-card')).toContainText('no curtain yet');
  await expect(panel.getByText('pick a fabric to hang it on this window.')).toBeVisible();

  // FIN-03.5: + Add your own adds a curtain fabric (photo, width, price a metre) and hangs it.
  await panel.getByRole('button', { name: /add your own/ }).click();
  const form = page.getByTestId('add-sample');
  await expect(form.getByRole('button', { name: 'curtain fabric' })).toHaveAttribute('aria-pressed', 'true');
  await form.getByRole('button', { name: /sample photo/ }).click();
  await form.getByLabel('name').fill('Oat linen');
  await expect(form.getByLabel('fabric width')).toHaveValue('1400 mm');
  await form.getByLabel('price per metre').fill('650');
  await form.getByRole('button', { name: 'add to library' }).click();
  await expect(form).toHaveCount(0);

  // A flowing pair to the floor on a rod 15 cm wider each side, 15 cm above the window (FIN-09.6).
  await expect(panel.getByRole('button', { name: 'a pair' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('button', { name: 'to the floor' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('button', { name: 'flowing' })).toHaveAttribute('aria-pressed', 'true');
  const amount = panel.getByTestId('curtain-amount');
  // FIN-09.7: 1.8 m rod × 2 = 3.6 m of 1.4 m fabric: 4 drops for a pair, each 2.24 m + 30 cm hems: 10.2 m.
  await expect(amount).toContainText('rod 1800 mm (the window plus 150 mm each side), hung 150 mm above it.');
  await expect(amount).toContainText('fabric: 10.2 m of Oat linen for a pair, gathered to twice the width, with hems.');
  await expect(page.getByRole('button', { name: /window\s+\(curtain\)/ })).toBeVisible();

  // FIN-09.5: quick lengths, or exactly typed.
  await panel.getByRole('button', { name: 'to the sill' }).click();
  await expect(panel.getByLabel('or type the exact length (from the rod)')).toHaveValue('1350 mm');
  await panel.getByLabel('or type the exact length (from the rod)').fill('1.6 m');
  await panel.getByLabel('or type the exact length (from the rod)').press('Enter');
  await expect(panel.getByRole('button', { name: 'to the sill' })).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => roomFile(box).curtains && Object.values(roomFile(box).curtains)[0]).toMatchObject({ length: 'typed', lengthMm: 1600 });

  // FIN-09.4 / 09.10: tied back; FIN-09.9 double layer counts both fabrics.
  await panel.getByRole('button', { name: 'tied back' }).click();
  await panel.getByRole('button', { name: 'double' }).click();
  await expect(amount).toContainText('back layer:');
  // Undo goes back to a single layer.
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(panel.getByRole('button', { name: 'single' })).toHaveAttribute('aria-pressed', 'true');

  // Saved in the room file (room schema 9).
  await expect.poll(() => (Object.values(roomFile(box).curtains)[0] as { tie: string }).tie).toBe('tied');
  expect(roomFile(box).schemaVersion).toBe(14);

  // Take it down, and undo; removing the window takes its curtain with it.
  await details.getByRole('button', { name: 'take it off' }).click();
  await expect(details.getByTestId('now-card')).toContainText('no curtain yet');
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(panel.getByRole('button', { name: 'tied back' })).toHaveAttribute('aria-pressed', 'true');
  await details.getByText('window measurements').click();
  await details.getByRole('button', { name: /remove/ }).last().click();
  await expect.poll(() => roomFile(box).curtains).toEqual({});
  await app.close();
});
