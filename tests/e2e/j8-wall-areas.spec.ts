import { expect, test, type Page } from '@playwright/test';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

// J8 Experiment with finishes: part of a wall (FIN-05.4 to 05.6) and two tiles in one design
// (FIN-04.3 to 04.5): a tiled half wall, its size typed, a checkerboard and a border, undo, saved.

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const at = '2026-12-18T09:00:00.000Z';
const tile = (id: string, name: string, photo: string, price: number, perBox: number | null) => ({
  id, name, category: 'Finishes', shape: 'box', widthMm: 100, depthMm: 10, heightMm: 100, price: { minor: price, currency: 'INR' }, from: '', notes: '', settings: [],
  photos: { front: `photos/${photo}` }, createdAt: at, updatedAt: at, deleted: false, colours: {}, cutouts: {},
  sample: { kind: 'tile', widthMm: 100, lengthMm: 100, repeatMm: 0, priceFor: perBox ? 'box' : 'piece', perBox },
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(join(lib, 'photos'), { recursive: true });
  for (const f of ['Green tile.png', 'Black tile.png']) copyFileSync(join(__dirname, '..', 'fixtures', 'photos', f), join(lib, 'photos', f));
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 6, categories: [], paintFavourites: [], products: [
    tile('zel', 'Green zellige', 'Green tile.png', 320000, 100), tile('blk', 'Black tile', 'Black tile.png', 4000, null),
  ] }));
}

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

test('J8 FIN-05.4 part of a wall as a half wall, size typed; FIN-04.4 checkerboard and border; FIN-04.5 / FIN-05.6 amounts; undo; This wall; saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const details = page.getByTestId('details');
  const finish = details.getByTestId('finish-panel');
  const where = finish.getByRole('group', { name: 'Where' });

  await page.getByRole('button', { name: /Walls \(4\)/ }).click();
  await page.getByRole('button', { name: 'Wall A', exact: true }).click();
  await details.getByRole('tab', { name: 'Tiles and wood' }).click();
  await finish.getByRole('button', { name: /Green zellige/ }).click();
  await expect(where.getByRole('button')).toHaveText(['This wall', 'All walls', 'Part of this wall']);
  await expect(where.getByRole('button', { name: 'This wall', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // FIN-05.4: Part of this wall: a half wall, the whole width, from the floor up to 1.2 m.
  await where.getByRole('button', { name: 'Part of this wall' }).click();
  await expect(where.getByRole('button', { name: 'Part of this wall' })).toHaveAttribute('aria-pressed', 'true');
  const area = finish.getByTestId('wall-area');
  await expect(area).toContainText('The rest of the wall keeps its paint.');
  await expect.poll(() => roomFile(box).finishes.areas).toHaveLength(1);
  let saved = roomFile(box);
  expect(saved.schemaVersion).toBe(10);
  expect(saved.finishes.walls['0']).toBeUndefined();
  expect(saved.finishes.areas[0]).toMatchObject({ wall: 0, fromCornerMm: 0, fromFloorMm: 0, widthMm: 4000, heightMm: 1200, finish: { productId: 'zel', design: 'straight', second: null } });
  await expect(page.getByRole('button', { name: 'Wall A (part)', exact: true })).toBeVisible();
  // FIN-05.6: counted on its own: 4 m × 1.2 m = 480 tiles plus 10%.
  await expect(finish.getByTestId('finish-amount').first()).toContainText('6 boxes (528 tiles of Green zellige)');
  await expect(finish.getByTestId('finish-amount').first()).toContainText('for part of wall A (4.8 m²)');

  // Sizes typed in any unit; the area never grows past the wall.
  await area.getByLabel('Height').fill('90 cm');
  await area.getByLabel('Height').press('Enter');
  await area.getByLabel('From the left corner').fill('1 m');
  await area.getByLabel('From the left corner').press('Enter');
  await expect.poll(() => roomFile(box).finishes.areas[0]).toMatchObject({ heightMm: 900, fromCornerMm: 0, widthMm: 4000 });
  await area.getByLabel('Width').fill('2 m');
  await area.getByLabel('Width').press('Enter');
  await area.getByLabel('From the left corner').fill('1 m');
  await area.getByLabel('From the left corner').press('Enter');
  await expect.poll(() => roomFile(box).finishes.areas[0]).toMatchObject({ heightMm: 900, fromCornerMm: 1000, widthMm: 2000 });

  // FIN-04.4: two tiles in one design.
  const two = finish.getByRole('group', { name: 'Two tiles in one design' });
  await expect(two.getByRole('button')).toHaveText(['Just this one', 'Checkerboard', 'Border']);
  await finish.getByRole('button', { name: 'Herringbone' }).click();
  await two.getByRole('button', { name: 'Checkerboard' }).click();
  await expect(finish.getByTestId('second-tile')).toContainText('Black tile');
  await expect(finish.getByTestId('second-tile')).toContainText('every other tile');
  await expect(finish.getByRole('button', { name: 'Herringbone' })).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => roomFile(box).finishes.areas[0].finish).toMatchObject({ design: 'straight', second: { productId: 'blk', pattern: 'checker' } });
  // FIN-04.5: 2 m × 0.9 m = 180 tiles, half each, plus 10%.
  await expect(finish.getByTestId('finish-amount')).toHaveCount(2);
  await expect(finish.getByTestId('finish-amount').nth(0)).toContainText('99 tiles of Green zellige');
  await expect(finish.getByTestId('finish-amount').nth(1)).toContainText('99 tiles of Black tile');
  await two.getByRole('button', { name: 'Border' }).click();
  await expect(finish.getByTestId('second-tile')).toContainText('one row round the edge');
  // 20 × 9 tiles: 54 on the edge, 126 inside.
  await expect(finish.getByTestId('finish-amount').nth(1)).toContainText('60 tiles of Black tile');
  await expect(finish.getByTestId('finish-amount').nth(0)).toContainText('139 tiles of Green zellige');

  // Undo goes back a step at a time.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(finish.getByTestId('second-tile')).toContainText('every other tile');

  // FIN-05.5: This wall spreads the area's finish over the whole wall again.
  await where.getByRole('button', { name: 'This wall', exact: true }).click();
  await expect(finish.getByTestId('wall-area')).toHaveCount(0);
  await expect.poll(() => roomFile(box).finishes.areas).toHaveLength(0);
  saved = roomFile(box);
  expect(saved.finishes.walls['0']).toMatchObject({ productId: 'zel', second: { productId: 'blk', pattern: 'checker' } });
  await expect(page.getByRole('button', { name: 'Wall A', exact: true })).toBeVisible();
  await app.close();
});
