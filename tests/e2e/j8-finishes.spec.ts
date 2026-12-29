import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox, inList, openFind, tool } from './launch';

// J8 Experiment with finishes (FIN-03, FIN-04, FIN-03.5): add a tile sample from a photo, put it
// on a wall, lay it in a design, use it on all walls and the floor; amounts; undo; saved; drawn.

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const libraryFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
const TILE = join(__dirname, '..', 'fixtures', 'photos', 'Green tile.png');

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
  await expect(tool(page, 'Add a product')).toBeVisible();
}

/** The average colour of a small patch of the 3D view, at fractions of its size. */
async function colourAt(page: Page, u: number, v: number): Promise<[number, number, number]> {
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
    let r = 0, gr = 0, bl = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]!; gr += d[i + 1]!; bl += d[i + 2]!; }
    const n = d.length / 4;
    return [r / n, gr / n, bl / n] as [number, number, number];
  }, { shot: (await page.screenshot({ clip: { x: b.x + u * b.width - 8, y: b.y + v * b.height - 8, width: 16, height: 16 } })).toString('base64') });
}

test('J8 FIN-03.5 add a tile sample from a photo; FIN-04 on a wall, laid in a design, all walls, the floor; FIN-03.4 amounts; undo; saved; drawn in 3D', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop({ ...box, photos: [TILE] });
  await emptyRoom(page);
  const details = page.getByTestId('details');

  // VIEW-06.2: a wall opens Paint; the tools are in the row at the top, and keep the wall.
  await inList(page, 'Wall A').click();
  await expect(tool(page, 'Paint')).toHaveAttribute('aria-pressed', 'true');
  await expect(details.getByTestId('paint-panel')).toBeVisible();
  await tool(page, 'Tiles and wood').click();
  const finish = details.getByTestId('finish-panel');
  await expect(finish.getByText('Pick one to put it on wall A.', { exact: false })).toBeVisible();

  // FIN-03.5: + Add your own opens the short Add a sample form, set to Tile.
  await finish.getByRole('button', { name: /Add your own/ }).click();
  const form = page.getByTestId('add-sample');
  await expect(form.getByRole('button', { name: 'Tile', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Nothing is saved without a photo.
  await form.getByRole('button', { name: 'Add to library' }).click();
  await expect(form.getByText('Add a photo of the sample')).toBeVisible();
  await form.getByRole('button', { name: /Sample photo/ }).click();
  await expect(form.getByLabel('Name')).toHaveValue('Green tile');
  await form.getByLabel('Tile width').fill('10 cm');
  await form.getByLabel('Tile width').press('Tab');
  await form.getByLabel('Tile height').fill('100');
  await form.getByLabel('Tile height').press('Tab');
  await form.getByLabel('Price', { exact: true }).fill('180');
  await form.getByRole('button', { name: 'Add to library' }).click();
  await expect(form).toHaveCount(0);

  // It goes straight onto wall A: 4 m × 2.4 m = 9.6 m² of 10 cm tiles, +10% = 1056 tiles.
  await expect(finish.getByRole('button', { name: /Green tile/ })).toHaveAttribute('aria-pressed', 'true');
  const amount = finish.getByTestId('finish-amount');
  await finish.getByText('How much to buy').click();
  await expect(amount).toContainText('1056 tiles of Green tile for wall A (9.6 m²), with 10% extra for cuts.');
  await expect(amount).toContainText(/(1,90,080|190,080)/);
  const saved = libraryFile(box).products[0];
  expect(saved.sample).toEqual({ kind: 'tile', widthMm: 100, lengthMm: 100, repeatMm: 0, priceFor: 'piece', perBox: null });
  expect(saved.category).toBe('Finishes');

  // FIN-04.2: laid in herringbone, 15% extra; undo goes back to straight.
  await expect(finish.getByRole('button', { name: 'Straight' })).toHaveAttribute('aria-pressed', 'true');
  await finish.getByRole('button', { name: 'Herringbone' }).click();
  await expect(amount).toContainText('with 15% extra');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(finish.getByRole('button', { name: 'Straight' })).toHaveAttribute('aria-pressed', 'true');

  // FIN-04.1: all walls in one click, bought together.
  await details.getByRole('button', { name: 'All walls', exact: true }).click();
  await finish.getByRole('button', { name: /Green tile/ }).click();
  await expect(amount).toContainText('for walls A, B, C and D');
  await inList(page, 'Wall C').click();
  await expect(tool(page, 'Tiles and wood')).toHaveAttribute('aria-pressed', 'true');
  // Taken off the other three, it is only on wall C.
  for (const wall of ['Wall A', 'Wall B', 'Wall D']) {
    await details.getByRole('button', { name: wall, exact: true }).click();
    await details.getByRole('button', { name: 'Take it off' }).click();
    await expect(details.getByTestId('now-card')).toContainText('Nothing yet');
  }
  await details.getByRole('button', { name: 'Wall C', exact: true }).click();
  await expect(amount).toContainText('for wall C');

  // The floor lists it too; Paint is one click away in the row.
  await inList(page, 'Floor').click();
  await tool(page, 'Tiles and wood').click();
  await finish.getByRole('button', { name: /Green tile/ }).click();
  // Wall C and the floor use the same tile, so it is bought together.
  await expect(amount).toContainText('for wall C and the floor (21.6 m²)');
  await tool(page, 'Paint').click();
  await expect(details.getByTestId('paint-panel')).toBeVisible();

  // Saved in the room file (room schema 8).
  await expect.poll(() => roomFile(box).finishes?.floor?.productId).toBe(saved.id);
  const room = roomFile(box);
  expect(room.schemaVersion).toBe(12);
  expect(room.finishes.walls).toEqual({ '2': { productId: saved.id, design: 'straight', direction: 'horizontal', second: null } });

  // FIN-03.1: the floor wears the green tile in 3D (the floor shows low in the view).
  // GitHub's test machines have smaller screens, so the floor sits at a different height: look
  // down the middle of the view for it.
  const greenFloor = async () => {
    for (const v of [0.6, 0.66, 0.72, 0.78, 0.84, 0.9]) { const [r, g, b] = await colourAt(page, 0.5, v); if (g > r + 25 && g > b + 10) return true; }
    return false;
  };
  await expect.poll(greenFloor, { timeout: 10000 }).toBe(true);

  // Taking it off brings the room's own floor back.
  await tool(page, 'Tiles and wood').click();
  await details.getByRole('button', { name: 'Take it off' }).click();
  await expect.poll(() => roomFile(box).finishes.floor).toBeUndefined();

  // Samples aren't things to place in the room.
  await openFind(page);
  await (await openFind(page)).fill('Green');
  await expect(page.getByRole('option', { name: /Green tile/ })).toHaveCount(0);
  await app.close();
});
