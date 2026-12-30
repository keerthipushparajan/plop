import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, inList, launchPlop, skipToHome, tool, type Sandbox } from './launch';

// J8 Experiment with colour (FIN-01, FIN-02): paint a wall, all walls, the floor; finish,
// favourites, compare, litres; every change undoable and saved.

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const libraryFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));

async function emptyRoom(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4000');
  await page.getByLabel('width (walls b and d)').fill('3000');
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await expect(tool(page, 'add a product')).toBeVisible();
}

test('J8 FIN-01 paint a wall by HEX with a name, all walls in one click, the floor; FIN-02 finish and litres; undo; saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const details = page.getByTestId('details');

  // VIEW-06.2: clicking a wall opens Paint for it: what's on it now first, its measurements folded at the bottom.
  await inList(page, 'wall a').click();
  const paint = details.getByTestId('paint-panel');
  await expect(details.getByTestId('now-card')).toContainText('nothing yet');
  await expect(details.getByText('wall a measurements')).toBeVisible();

  // FIN-01.1: a typed colour code (short or long, with or without #) and a name.
  await paint.getByLabel('colour code').fill('zz');
  await paint.getByLabel('colour code').press('Enter');
  await expect(paint.getByText('type a code like #F2E6D3')).toBeVisible();
  await paint.getByLabel('colour code').fill('f2e6d3');
  await paint.getByLabel('colour code').press('Enter');
  await expect(paint.getByLabel('colour code')).toHaveValue('#F2E6D3');
  await paint.getByLabel('colour name').fill('Oatmeal');
  await paint.getByLabel('colour name').press('Enter');

  // FIN-02.1 matte to start with; FIN-02.2 4 m × 2.4 m wall, 2 coats, 10 m²/L: 9.6 m² -> 2.2 L.
  await expect(paint.getByRole('button', { name: 'matte' })).toHaveAttribute('aria-pressed', 'true');
  // The litres show on the fold itself; opened, how they were worked out.
  await expect(paint.getByText('2.2 L').first()).toBeVisible();
  await paint.getByText('how much to buy').click();
  await expect(paint.getByTestId('paint-litres')).toContainText('2.2 L of paint for 2 coats (9.6 m², doors and windows left out, 10% extra).');
  await paint.getByRole('button', { name: 'satin' }).click();
  await paint.getByLabel('coats').selectOption('3');
  await expect(paint.getByTestId('paint-litres')).toContainText('3.2 L of paint for 3 coats');

  // FIN-01.2: saved to favourites, kept in the library (across projects).
  await paint.getByRole('button', { name: 'save it' }).click();
  await expect(paint.getByRole('button', { name: 'use Oatmeal' })).toBeVisible();
  await expect.poll(() => libraryFile(box).paintFavourites).toEqual([{ hex: '#F2E6D3', name: 'Oatmeal' }]);

  // FIN-01.3: compare another colour on the wall, then use it.
  await paint.getByRole('button', { name: 'compare two colours' }).click();
  const compare = details.getByTestId('compare-panel');
  const left = compare.getByRole('group', { name: 'left half' }), right = compare.getByRole('group', { name: 'right half' });
  await expect(left).toContainText('Oatmeal');
  await expect(right.getByRole('button', { name: 'keep this one' })).toBeDisabled();
  // Keeping the left one changes nothing.
  await left.getByRole('button', { name: 'keep this one' }).click();
  await expect(compare).toHaveCount(0);
  await expect(paint.getByLabel('colour code')).toHaveValue('#F2E6D3');
  await paint.getByRole('button', { name: 'compare two colours' }).click();
  await compare.getByLabel('any other colour').fill('#4f6815');
  await expect(right).toContainText('#4F6815');
  await right.getByRole('button', { name: 'keep this one' }).click();
  await expect(paint.getByLabel('colour code')).toHaveValue('#4F6815');
  await expect(compare).toHaveCount(0);
  // Undo goes back to Oatmeal.
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(paint.getByLabel('colour code')).toHaveValue('#F2E6D3');
  await expect(paint.getByLabel('colour name')).toHaveValue('Oatmeal');

  // FIN-01.4: all walls in one click (one undo step).
  await paint.getByRole('button', { name: 'use on all walls' }).click();
  await inList(page, 'wall c').click();
  await expect(paint.getByLabel('colour code')).toHaveValue('#F2E6D3');
  await expect(paint.getByRole('button', { name: 'satin' })).toHaveAttribute('aria-pressed', 'true');

  // The floor: no doors to leave out; a favourite paints it in one click.
  await inList(page, 'floor').click();
  await paint.getByRole('button', { name: 'use Oatmeal' }).click();
  await expect(paint.getByTestId('paint-litres')).toContainText('2.7 L of paint for 2 coats (12.0 m², 10% extra).');
  await details.getByRole('button', { name: 'take it off' }).click();
  await expect(details.getByTestId('now-card')).toContainText('nothing yet');
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(paint.getByLabel('colour code')).toHaveValue('#F2E6D3');

  // Saved in the room file (room schema 6).
  await expect.poll(() => roomFile(box).paint?.floor?.hex).toBe('#F2E6D3');
  const saved = roomFile(box);
  expect(saved.schemaVersion).toBe(15);
  expect(Object.keys(saved.paint.walls).sort()).toEqual(['0', '1', '2', '3']);
  expect(saved.paint.walls['2']).toEqual({ hex: '#F2E6D3', name: 'Oatmeal', finish: 'satin', coats: 3, coverageM2: 10 });
  await app.close();
});

test('FIN-01.1 the colour picker keeps working after the first pick (0.24.0 bug); FIN-01.4 all walls; FIN-01.5 Take it off a wall', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const details = page.getByTestId('details');
  const paint = details.getByTestId('paint-panel');
  await inList(page, 'wall a').click();

  // Three picks in a row: each one must paint the wall (0.24.0 only took the first).
  for (const hex of ['#ff0000', '#0000ff', '#00aa00']) {
    await paint.getByLabel('any colour').fill(hex);
    await expect(paint.getByLabel('colour code')).toHaveValue(hex.toUpperCase());
  }
  await expect.poll(() => roomFile(box).paint?.walls?.['0']?.hex).toBe('#00AA00');

  await paint.getByRole('button', { name: 'use on all walls' }).click();
  await expect.poll(() => Object.values(roomFile(box).paint.walls).map((p) => (p as { hex: string }).hex)).toEqual(['#00AA00', '#00AA00', '#00AA00', '#00AA00']);
  // The picker still works on another wall after that.
  await inList(page, 'wall b').click();
  await paint.getByLabel('any colour').fill('#123456');
  await expect(paint.getByLabel('colour code')).toHaveValue('#123456');

  await details.getByRole('button', { name: 'take it off' }).click();
  await expect(details.getByTestId('now-card')).toContainText('nothing yet');
  await expect.poll(() => roomFile(box).paint.walls['1']).toBeUndefined();
  await app.close();
});
