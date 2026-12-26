import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

// The second round from Keerthi's friend (26 December 2026): hanging lamps go anywhere on the
// ceiling, products stop at the walls, curtains are made from fabric, and Browse your products.

const FABRIC = join(__dirname, '..', 'fixtures', 'photos', 'Green tile.png');
const at = '2026-12-12T09:00:00.000Z';
const product = (id: string, name: string, w: number, d: number, h: number, more: object = {}) => ({
  id, name, category: 'Seating', shape: 'box', widthMm: w, depthMm: d, heightMm: h, price: { minor: 400000, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false, ...more,
});

function seed(box: Sandbox, products: object[]) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(join(lib, 'photos'), { recursive: true });
  copyFileSync(FABRIC, join(lib, 'photos', 'green.png'));
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products }));
}
const libraryFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const placed = (box: Sandbox, id: string) => roomFile(box).products.find((p: { productId: string }) => p.productId === id);

/** A 4200 × 3600 room (x 0 to 4200, y -3600 to 0), with a window if asked. */
async function newRoom(page: Page, window = false) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4200');
  await page.getByLabel('Width (walls B and D)').fill('3600');
  if (window) {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: 'Window' }).click();
  }
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await expect(find(page)).toBeVisible();
}
const find = (page: Page) => page.getByLabel('Add a product from your library', { exact: true }).first();
const view = (page: Page, name: string) => page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name }).click();
async function add(page: Page, name: string) {
  await find(page).fill(name);
  await page.getByRole('option', { name: new RegExp(name) }).click();
}

/** Where on screen a product can be grabbed in the 3D view, looking down the middle column. */
async function grabIn3D(page: Page, name: string) {
  const c = (await page.locator('canvas').first().boundingBox())!;
  const x = c.x + c.width / 2;
  for (let y = c.y + 4; y < c.y + c.height * 0.9; y += 8) {
    if (!(await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.tagName === 'CANVAS', [x, y]))) continue;
    await page.mouse.click(x, y);
    const details = page.getByTestId('product-details');
    if (await details.isVisible() && (await details.textContent())?.includes(name)) return { x, y: y + 4, c };
  }
  throw new Error(`${name} not found in the 3D view`);
}

test('PLACE-05.7 in 3D a pendant drags left, right, nearer and further on the ceiling, and stops at the walls', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box, [product('pendant', 'Rattan pendant', 450, 450, 600, { category: 'Lighting', shape: 'lamp' })]);
  const { app, page } = await launchPlop(box);
  await newRoom(page);
  await add(page, 'Rattan pendant');
  await expect.poll(() => placed(box, 'pendant')?.fromFloorMm).toBe(1800);
  const start = placed(box, 'pendant');
  expect(start).toMatchObject({ xMm: 2100, yMm: -1800 });
  await page.waitForTimeout(500);
  // Each drag starts from the same place (Undo in between), so it is looked for once.
  const g = await grabIn3D(page, 'Rattan pendant');
  const drag = async (dx: number, dy: number) => {
    await page.mouse.move(g.x, g.y);
    await page.mouse.down();
    await page.mouse.move(g.x + dx / 2, g.y + dy / 2, { steps: 5 });
    await page.mouse.move(g.x + dx, g.y + dy, { steps: 5 });
    await page.mouse.up();
  };
  // Down the screen on the ceiling is away from you, towards wall A; up is towards you.
  await drag(0, 14);
  await expect.poll(() => placed(box, 'pendant').yMm).toBeGreaterThan(-1700);
  expect(placed(box, 'pendant').xMm).toBe(2100);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => placed(box, 'pendant').yMm).toBe(-1800);
  await drag(0, -20);
  await expect.poll(() => placed(box, 'pendant').yMm).toBeLessThan(-1900);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => placed(box, 'pendant').yMm).toBe(-1800);
  // Far past the far wall and to the side: it stops in the corner, still hanging from the ceiling.
  await drag(400, 250);
  await expect.poll(() => placed(box, 'pendant')).toMatchObject({ xMm: 3975, yMm: -225, fromFloorMm: 1800, mount: 'ceiling' });
  await app.close();
});

test('PLACE-02.7 products stop at the walls: dragged on the plan and in 3D, nudged, typed, turned and copied', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box, [product('sofa', 'Linen sofa', 2000, 900, 820)]);
  const { app, page } = await launchPlop(box);
  await newRoom(page);
  await add(page, 'Linen sofa');
  await expect.poll(() => placed(box, 'sofa')?.xMm).toBe(2100);
  const details = page.getByTestId('product-details');

  await view(page, '2D plan');
  const b = (await page.getByTestId('plan-product').boundingBox())!;
  const pane = (await page.locator('.room-views__pane').first().boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  // Far past wall A, with Alt held (free placing): still flush inside.
  await page.keyboard.down('Alt');
  await page.mouse.move(b.x + b.width / 2, pane.y + 6, { steps: 8 });
  await expect(page.getByRole('status').filter({ hasText: "from the room's centre" })).toContainText('0 mm to wall A');
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await expect.poll(() => placed(box, 'sofa').yMm).toBe(-450);

  await page.keyboard.press('Shift+ArrowUp');
  await details.getByLabel('x from centre').fill('9000');
  await details.getByLabel('x from centre').press('Enter');
  await expect.poll(() => placed(box, 'sofa')).toMatchObject({ xMm: 3200, yMm: -450 });
  await expect(details.getByLabel('x from centre')).toHaveValue('1100 mm');
  // Turned a quarter, it would reach through wall A, so it moves in.
  await details.getByLabel('Turned').fill('90');
  await details.getByLabel('Turned').press('Enter');
  await expect.poll(() => placed(box, 'sofa')).toMatchObject({ turnDeg: 90, xMm: 3200, yMm: -1000 });
  await expect(page.getByText('This layout works')).toBeVisible();

  // In 3D: pushed far past the right-hand wall.
  await view(page, '3D');
  await details.getByLabel('Turned').fill('0');
  await details.getByLabel('Turned').press('Enter');
  await details.getByLabel('x from centre').fill('0');
  await details.getByLabel('x from centre').press('Enter');
  await page.waitForTimeout(500);
  const g = await grabIn3D(page, 'Linen sofa');
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  await page.mouse.move(g.x + 100, g.y, { steps: 5 });
  await page.mouse.move(g.c.x + g.c.width - 5, g.c.y + 30, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => placed(box, 'sofa')).toMatchObject({ xMm: 3200, yMm: -450 });
  await expect(page.getByText('This layout works')).toBeVisible();

  await details.getByRole('button', { name: 'Duplicate' }).click();
  await expect.poll(() => roomFile(box).products.length).toBe(2);
  const copy = roomFile(box).products[1];
  expect(copy.xMm).toBeLessThanOrEqual(3200);
  expect(copy.yMm).toBeLessThanOrEqual(-450);
  await app.close();
});

test('PROD-04.4 Browse your products: every product with its picture, search and categories, a closer look, then Add to room', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box, [
    ...Array.from({ length: 10 }, (_, i) => product(`c${i}`, `Chair ${i + 1}`, 500, 500, 900)),
    product('table', 'Green table', 1200, 600, 750, { category: 'Tables', photos: { front: 'photos/green.png' }, notes: 'Zellige top' }),
  ]);
  const { app, page } = await launchPlop(box);
  await newRoom(page);
  await find(page).click();
  await page.getByRole('button', { name: 'Browse all 11 with pictures' }).click();
  const dialog = page.getByRole('dialog', { name: 'Browse your products' });
  const cards = dialog.getByRole('group', { name: 'Products' }).getByRole('button');
  await expect(cards).toHaveCount(11);
  await expect(dialog.getByRole('button', { name: 'Add to room' })).toBeDisabled();
  await dialog.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Tables' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first().locator('img')).toBeVisible();
  await cards.first().click();
  const look = page.getByTestId('browse-look');
  await expect(look).toContainText('Zellige top');
  await expect(look.getByTestId('cartoon-preview')).toBeVisible();
  // Looking doesn't change the room.
  expect(roomFile(box).products).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await find(page).click();
  await page.getByRole('button', { name: 'Browse all 11 with pictures' }).click();
  await page.getByLabel('Search your products').fill('chair 7');
  await cards.first().click();
  await dialog.getByRole('button', { name: 'Add to room' }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => roomFile(box).products.map((p: { productId: string }) => p.productId)).toEqual(['c6']);
  await app.close();
});

test('FIN-09.14 curtains are made from fabric: the find box offers the window, and Add product turns a curtain into a fabric', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box, [product('sofa', 'Linen sofa', 2000, 900, 820)]);
  const { app, page } = await launchPlop({ ...box, photos: [FABRIC] });
  await newRoom(page, true);
  await page.getByRole('button', { name: 'Add a new product to your library' }).first().click();
  await page.getByRole('button', { name: 'Choose photos from the computer' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('group', { name: 'Shape' }).getByRole('button', { name: 'Mirror' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Shape' }).getByRole('button', { name: 'Curtain' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Name').fill('Linen curtains');
  await page.getByTestId('curtain-note').getByRole('button', { name: 'Make a curtain fabric' }).click();
  const form = page.getByRole('dialog', { name: 'Add a sample' });
  await expect(form.getByLabel('Name')).toHaveValue('Linen curtains');
  await form.getByRole('button', { name: 'Add to library' }).click();
  await expect(page.getByText('Linen curtains is ready.')).toBeVisible();
  // It is a fabric, not a thing standing in the room.
  await expect.poll(() => libraryFile(box).products.find((p: { name: string }) => p.name === 'Linen curtains')?.sample?.kind).toBe('fabric');
  expect(roomFile(box).products).toHaveLength(0);

  await find(page).fill('curtain');
  await page.getByTestId('find-curtains').getByRole('button', { name: /Window/ }).click();
  await page.getByTestId('curtain-panel').getByRole('button', { name: /Linen curtains/ }).click();
  await expect.poll(() => Object.keys(roomFile(box).curtains).length).toBe(1);
  await app.close();
});

test('FIN-09.15 a curtain saved as a product before stays in its room as it was, and can become a fabric', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box, [product('old', 'Velvet curtain', 1400, 80, 2300, { category: 'Decor', shape: 'curtain', photos: { front: 'photos/green.png' } })]);
  const { app, page } = await launchPlop(box);
  await newRoom(page, true);
  await add(page, 'Velvet curtain');
  await expect.poll(() => placed(box, 'old')?.mount).toBe('wall');
  const before = placed(box, 'old');
  const note = page.getByTestId('product-details').getByTestId('curtain-note');
  await expect(note).toContainText('This one stays as it is.');
  await note.getByRole('button', { name: 'Make a curtain fabric' }).click();
  await page.getByRole('dialog', { name: 'Add a sample' }).getByRole('button', { name: 'Add to library' }).click();
  await expect.poll(() => libraryFile(box).products.length).toBe(2);
  const [fabric, old] = libraryFile(box).products;
  expect(fabric).toMatchObject({ name: 'Velvet curtain', photos: { front: 'photos/green.png' }, sample: { kind: 'fabric' } });
  expect(old).toMatchObject({ id: 'old', shape: 'curtain', deleted: false });
  expect(placed(box, 'old')).toEqual(before);
  await app.close();
});
