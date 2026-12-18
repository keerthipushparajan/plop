import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

// J8 Experiment with colour (FIN-01, FIN-02): paint a wall, all walls, the floor; finish,
// favourites, compare, litres; every change undoable and saved.

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const libraryFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));

async function emptyRoom(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4000');
  await page.getByLabel('Width (walls B and D)').fill('3000');
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await expect(page.getByLabel('Add a product from your library', { exact: true }).first()).toBeVisible();
}

test('J8 FIN-01 paint a wall by HEX with a name, all walls in one click, the floor; FIN-02 finish and litres; undo; saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const details = page.getByTestId('details');

  // FIN-01.0: a wall's details start with its Paint section, measurements below.
  await page.getByRole('button', { name: /Walls \(4\)/ }).click();
  await page.getByRole('button', { name: 'Wall A', exact: true }).click();
  const paint = details.getByTestId('paint-panel');
  await expect(paint.getByText('No paint yet. Pick a colour to paint it.')).toBeVisible();
  await expect(details.getByRole('heading', { name: 'Measurements' })).toBeVisible();

  // FIN-01.1: a typed HEX code (short or long, with or without #) and a name.
  await paint.getByLabel('HEX code').fill('zz');
  await paint.getByLabel('HEX code').press('Enter');
  await expect(paint.getByText('Type a HEX code like #F2E6D3')).toBeVisible();
  await paint.getByLabel('HEX code').fill('f2e6d3');
  await paint.getByLabel('HEX code').press('Enter');
  await expect(paint.getByLabel('HEX code')).toHaveValue('#F2E6D3');
  await paint.getByLabel('Colour name').fill('Oat milk');
  await paint.getByLabel('Colour name').press('Enter');

  // FIN-02.1 matte to start with; FIN-02.2 4 m × 2.4 m wall, 2 coats, 10 m²/L: 9.6 m² -> 2.2 L.
  await expect(paint.getByRole('button', { name: 'Matte' })).toHaveAttribute('aria-pressed', 'true');
  await expect(paint.getByTestId('paint-litres')).toContainText('2.2 L of paint for 2 coats (9.6 m², doors and windows left out, 10% extra).');
  await paint.getByRole('button', { name: 'Satin' }).click();
  await paint.getByLabel('Coats').selectOption('3');
  await expect(paint.getByTestId('paint-litres')).toContainText('3.2 L of paint for 3 coats');

  // FIN-01.2: saved to favourites, kept in the library (across projects).
  await paint.getByRole('button', { name: 'Save this colour to favourites' }).click();
  await expect(paint.getByRole('button', { name: 'Use Oat milk' })).toBeVisible();
  await expect.poll(() => libraryFile(box).paintFavourites).toEqual([{ hex: '#F2E6D3', name: 'Oat milk' }]);

  // FIN-01.3: compare another colour on the wall, then use it.
  await paint.getByRole('button', { name: 'Compare a colour' }).click();
  await expect(paint.getByTestId('paint-compare')).toContainText('Other #4F6815');
  await paint.getByRole('button', { name: 'Use this one' }).click();
  await expect(paint.getByLabel('HEX code')).toHaveValue('#4F6815');
  await expect(paint.getByTestId('paint-compare')).toHaveCount(0);
  // Undo goes back to Oat milk.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(paint.getByLabel('HEX code')).toHaveValue('#F2E6D3');
  await expect(paint.getByLabel('Colour name')).toHaveValue('Oat milk');

  // FIN-01.4: all walls in one click (one undo step).
  await paint.getByRole('button', { name: 'Use on all walls' }).click();
  await page.getByRole('button', { name: 'Wall C', exact: true }).click();
  await expect(paint.getByLabel('HEX code')).toHaveValue('#F2E6D3');
  await expect(paint.getByRole('button', { name: 'Satin' })).toHaveAttribute('aria-pressed', 'true');

  // The floor: no doors to leave out; a favourite paints it in one click.
  await page.getByRole('button', { name: 'Floor', exact: true }).click();
  await paint.getByRole('button', { name: 'Use Oat milk' }).click();
  await expect(paint.getByTestId('paint-litres')).toContainText('2.7 L of paint for 2 coats (12.0 m², 10% extra).');
  await paint.getByRole('button', { name: 'No paint' }).click();
  await expect(paint.getByText('No paint yet. Pick a colour to paint it.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(paint.getByLabel('HEX code')).toHaveValue('#F2E6D3');

  // Saved in the room file (room schema 6).
  await expect.poll(() => roomFile(box).paint?.floor?.hex).toBe('#F2E6D3');
  const saved = roomFile(box);
  expect(saved.schemaVersion).toBe(10);
  expect(Object.keys(saved.paint.walls).sort()).toEqual(['0', '1', '2', '3']);
  expect(saved.paint.walls['2']).toEqual({ hex: '#F2E6D3', name: 'Oat milk', finish: 'satin', coats: 3, coverageM2: 10 });
  await app.close();
});

test('FIN-01.1 the colour picker keeps working after the first pick (0.24.0 bug); FIN-01.4 all walls; FIN-01.5 No paint on a wall', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const paint = page.getByTestId('details').getByTestId('paint-panel');
  await page.getByRole('button', { name: /Walls \(4\)/ }).click();
  await page.getByRole('button', { name: 'Wall A', exact: true }).click();

  // Three picks in a row: each one must paint the wall (0.24.0 only took the first).
  for (const hex of ['#ff0000', '#0000ff', '#00aa00']) {
    await paint.getByLabel('Pick a colour').fill(hex);
    await expect(paint.getByLabel('HEX code')).toHaveValue(hex.toUpperCase());
  }
  await expect.poll(() => roomFile(box).paint?.walls?.['0']?.hex).toBe('#00AA00');

  await paint.getByRole('button', { name: 'Use on all walls' }).click();
  await expect.poll(() => Object.values(roomFile(box).paint.walls).map((p) => (p as { hex: string }).hex)).toEqual(['#00AA00', '#00AA00', '#00AA00', '#00AA00']);
  // The picker still works on another wall after that.
  await page.getByRole('button', { name: 'Wall B', exact: true }).click();
  await paint.getByLabel('Pick a colour').fill('#123456');
  await expect(paint.getByLabel('HEX code')).toHaveValue('#123456');

  await paint.getByRole('button', { name: 'No paint' }).click();
  await expect(paint.getByText('No paint yet. Pick a colour to paint it.')).toBeVisible();
  await expect.poll(() => roomFile(box).paint.walls['1']).toBeUndefined();
  await app.close();
});
