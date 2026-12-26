import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, type Sandbox } from './launch';

// J6 Place products precisely: find a product, put it in the room, drag it, turn it, type
// exact numbers, duplicate and remove it, and see the running total.

const at = '2026-12-12T09:00:00.000Z';
const product = (id: string, name: string, w: number, d: number, h: number, rupees: number) => ({
  id, name, category: 'Seating', shape: 'box', widthMm: w, depthMm: d, heightMm: h, price: { minor: rupees * 100, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    product('sofa', 'Linen sofa', 2000, 900, 820, 84000),
    product('chair', 'Velvet armchair', 800, 820, 780, 32000),
  ] }));
}

type Box = { x: number; y: number; width: number; height: number };

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));

async function emptyRoom(page: Page) {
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
  // The room loads just after the screen appears; "/" only works once the find box is there.
  await expect(page.getByLabel('Add a product from your library', { exact: true }).first()).toBeVisible();
}

test('J6 PROD-04.1 find and place; PLACE-01.3 says so; COST-05 running total; PLACE-04.2 exact position; PLACE-03.1 turn; PLACE-06.1 duplicate; remove', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const total = page.getByTestId('running-total');
  await expect(total).toContainText('Room ₹0.00');

  // "/" jumps to the find box (PROD-04.1).
  await page.keyboard.press('/');
  await expect(page.getByLabel('Add a product from your library', { exact: true }).first()).toBeFocused();
  await page.keyboard.type('sofa');
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  await expect(page.getByText('Linen sofa added. ₹84,000.00 joins the total.')).toBeVisible();
  await expect(total).toContainText('Room ₹84,000.00');
  await expect(total).toContainText('Project ₹84,000.00');
  await expect(page.getByTestId('plan-product')).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Products' }).getByRole('button', { name: 'Linen sofa' })).toBeVisible();

  // It lands in the middle of the room, selected, with its details (PLACE-04.2).
  const details = page.getByTestId('product-details');
  await expect(details.getByLabel('x from centre')).toHaveValue('0 mm');
  await details.getByLabel('y from centre').fill('1350');
  await details.getByLabel('y from centre').press('Enter');
  await details.getByRole('button', { name: 'Turn 15° left' }).click();
  await expect(details.getByLabel('Turned')).toHaveValue('15°');
  await details.getByLabel('Turned').fill('0');
  await details.getByLabel('Turned').press('Enter');

  // PLACE-02.7: flush against wall A, turning 15° pushed it into the room so its corner didn't go through the wall.
  await expect.poll(() => roomFile(box).products?.[0]).toMatchObject({ productId: 'sofa', xMm: 2100, yMm: -693.5, turnDeg: 0 });
  await details.getByLabel('y from centre').fill('1350');
  await details.getByLabel('y from centre').press('Enter');
  await expect.poll(() => roomFile(box).products?.[0]).toMatchObject({ productId: 'sofa', xMm: 2100, yMm: -450, turnDeg: 0 });

  // PLACE-02.3: arrow keys nudge it.
  await page.getByTestId('plan-product').click();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(details.getByLabel('x from centre')).toHaveValue('−110 mm');

  // PLACE-06.1 duplicate, then remove.
  await details.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByTestId('plan-product')).toHaveCount(2);
  await expect(total).toContainText(/Room ₹1,?68,000.00/);
  await page.getByTestId('product-details').getByRole('button', { name: 'Remove from room' }).click();
  await expect(page.getByTestId('plan-product')).toHaveCount(1);
  await expect(total).toContainText('Room ₹84,000.00');

  // PROD-03.1: the library card says where the product is used.
  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Linen sofa' })).toContainText('Flat › Living room');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Velvet armchair' })).toContainText('Not used yet');
  await app.close();
});

test('PLACE-02.0 dragging shows the position from the room centre and the gaps to the walls; PLACE-02.1 it snaps flush to a wall; one undo step', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '2D plan' }).click();
  await page.getByLabel('Add a product from your library', { exact: true }).first().click();
  await page.getByRole('option', { name: /Velvet armchair/ }).click();

  const chair = page.getByTestId('plan-product');
  const b = (await chair.boundingBox())!;
  const wallA = (await page.getByTestId('wall-A').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 20, { steps: 3 });
  // Drag up until the chair's back is close to wall A (within the snap distance).
  const target = wallA.y + wallA.height / 2 + b.height / 2 + 4;
  await page.mouse.move(b.x + b.width / 2, target, { steps: 6 });
  await expect(page.getByRole('status').filter({ hasText: "from the room's centre" })).toContainText('to wall A');
  await expect(page.getByRole('status').filter({ hasText: "from the room's centre" })).toContainText('Snapped to wall A');
  await page.mouse.up();

  await expect.poll(() => roomFile(box).products?.[0]?.yMm).toBe(-410);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => roomFile(box).products?.[0]?.yMm).toBe(-1800);
  await app.close();
});

test('VIEW-01.10 the turn arrows, Ceiling switch and Add a product box sit together in the bottom right of the 3D view; with only the plan they keep that corner', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const view = page.getByTestId('view3d');
  const v = (await view.boundingBox())!;
  const find = page.getByLabel('Add a product from your library', { exact: true }).first();
  await expect(find).toHaveAttribute('placeholder', 'Add a product');
  const parts = [find, view.getByRole('button', { name: 'Turn left' }), view.getByRole('button', { name: 'Show ceiling' })];
  // All three in one row along the bottom of the 3D view, ending at its right edge.
  const [findBox, turnBox, ceilingBox] = await Promise.all(parts.map(async (part) => (await part.boundingBox())!)) as [Box, Box, Box];
  const boxes = [findBox, turnBox, ceilingBox];
  for (const b of boxes) {
    expect(b.y + b.height).toBeGreaterThan(v.y + v.height * 0.85);
    expect(b.y + b.height).toBeLessThanOrEqual(v.y + v.height);
  }
  expect(findBox.x).toBeLessThan(turnBox.x);
  expect(turnBox.x).toBeLessThan(ceilingBox.x);
  expect(Math.abs(findBox.y + findBox.height / 2 - (ceilingBox.y + ceilingBox.height / 2))).toBeLessThan(8);
  await expect(view.getByLabel('Add a product from your library', { exact: true })).toBeVisible();
  expect(v.x + v.width - (ceilingBox.x + ceilingBox.width)).toBeLessThan(40);
  await expect(page.getByTestId('facing')).toHaveText('Facing wall A');

  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '2D plan' }).click();
  const plan = (await page.locator('.room-views__pane').first().boundingBox())!;
  const b = (await find.boundingBox())!;
  expect(plan.x + plan.width - (b.x + b.width)).toBeLessThan(90); // the box ends at the plan's right edge (the + sits after the input)
  expect(b.y + b.height).toBeGreaterThan(plan.y + plan.height * 0.8);
  // The results open upwards, so they stay on screen.
  await find.click();
  const r = (await page.getByRole('listbox').boundingBox())!;
  expect(r.y + r.height).toBeLessThanOrEqual(b.y);
  await app.close();
});

test('PROD-04.3 the + beside Add a product opens Add product from the room; the saved product lands in the room and the library', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await page.getByRole('button', { name: 'Add a new product to your library' }).first().click();
  await expect(page.getByTestId('add-product')).toBeVisible();
  // Cancel goes back to the room as it was.
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();
  await expect(page.getByTestId('plan-product')).toHaveCount(0);

  // The list under the box ends with "Add a new product" too.
  await page.getByLabel('Add a product from your library', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Add a new product', exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Width').fill('1100');
  await page.getByLabel('Depth').fill('600');
  await page.getByLabel('Height').fill('420');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Name').fill('Oak coffee table');
  await page.getByLabel('Category').selectOption('Tables');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();

  await expect(page.getByTestId('room-screen')).toBeVisible();

  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.

  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();
  await expect(page.getByTestId('plan-product')).toHaveCount(1);
  await expect(page.getByTestId('product-details')).toContainText('Oak coffee table');
  const lib = JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
  expect(lib.products.map((p: { name: string }) => p.name)).toContain('Oak coffee table');
  await expect.poll(() => roomFile(box).products?.length).toBe(1);
  await app.close();
});

test('VIEW-05.12 a product\'s cartoon colours show as swatches; a picked colour is saved with the product; Use photo colours goes back', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const libraryFile = () => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));

  await page.keyboard.press('/');
  await page.keyboard.type('sofa');
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  const colours = page.getByTestId('cartoon-colours');
  await expect(colours).toBeVisible();
  // A sofa uses a main colour, a second colour (cushion) and a trim (legs).
  for (const name of ['main', 'second', 'trim']) await expect(colours.getByLabel(`Change the ${name} colour`)).toBeVisible();
  await expect(colours.getByRole('button', { name: 'Use photo colours' })).toHaveCount(0);

  await colours.getByLabel('Change the main colour').fill('#2e6b4f');
  await expect.poll(() => libraryFile().products.find((p: { id: string }) => p.id === 'sofa')?.colours).toEqual({ main: '#2E6B4F' });
  // The old (version 1) library was upgraded when it was saved.
  expect(libraryFile().schemaVersion).toBe(6);

  await colours.getByRole('button', { name: 'Use photo colours' }).click();
  await expect.poll(() => libraryFile().products.find((p: { id: string }) => p.id === 'sofa')?.colours).toEqual({});
  await expect(colours.getByRole('button', { name: 'Use photo colours' })).toHaveCount(0);
  await app.close();
});

test('PROD-03.8 Edit product from the room: change it, save, and the room shows the change', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const libraryFile = () => JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
  await page.keyboard.press('/');
  await page.keyboard.type('sofa');
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  await page.getByTestId('product-details').getByRole('button', { name: 'Edit product' }).click();
  await expect(page.getByRole('heading', { name: 'Edit product' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Width').fill('2200');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();
  await expect.poll(() => libraryFile().products.find((p: { id: string }) => p.id === 'sofa')?.widthMm).toBe(2200);
  // Still selected, and its details show the new size.
  await expect(page.getByTestId('product-details')).toContainText('2200');
  await app.close();
});

test('PLACE-05 a mirror hangs flush on a wall at gallery height and slides along walls; a pendant hangs from the ceiling; Sits on switches', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    { ...product('mirror', 'Arched mirror', 600, 40, 900, 9000), category: 'Decor', shape: 'mirror' },
    { ...product('pendant', 'Rattan pendant', 450, 450, 600, 4000), category: 'Lighting', shape: 'lamp' },
  ] }));
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const placed = (id: string) => roomFile(box).products.find((p: { productId: string }) => p.productId === id);

  await page.keyboard.press('/');
  await page.keyboard.type('mirror');
  await page.getByRole('option', { name: /Arched mirror/ }).click();
  const details = page.getByTestId('product-details');
  const sitsOn = details.getByRole('group', { name: 'Sits on' });
  await expect(sitsOn.getByRole('button', { name: 'Wall' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => placed('mirror')?.mount).toBe('wall');
  const m = placed('mirror');
  // The room is 4200 × 3600 (x 0..4200, y -3600..0): flush on a wall, facing in, middle at 1450 mm.
  expect(m.fromFloorMm).toBe(1000);
  const flush = [Math.abs(m.yMm + 20) < 0.5, Math.abs(m.xMm - 4180) < 0.5, Math.abs(m.yMm + 3580) < 0.5, Math.abs(m.xMm - 20) < 0.5];
  expect(flush.some(Boolean)).toBe(true);

  // PLACE-05.1: moving it slides it along its wall; it stays flush.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowUp');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(() => { const p = placed('mirror'); return [Math.abs(p.yMm + 20) < 0.5, Math.abs(p.xMm - 4180) < 0.5, Math.abs(p.yMm + 3580) < 0.5, Math.abs(p.xMm - 20) < 0.5].some(Boolean); }).toBe(true);
  await expect.poll(() => placed('mirror')?.fromFloorMm).toBe(1000);

  // Sits on Floor puts it down; Wall hangs it again.
  await sitsOn.getByRole('button', { name: 'Floor' }).click();
  await expect.poll(() => placed('mirror')?.fromFloorMm).toBe(0);
  await sitsOn.getByRole('button', { name: 'Wall' }).click();
  await expect.poll(() => placed('mirror')?.fromFloorMm).toBe(1000);

  await page.getByLabel('Add a product from your library', { exact: true }).first().fill('pendant');
  await page.getByRole('option', { name: /Rattan pendant/ }).click();
  await expect(page.getByTestId('product-details').getByRole('group', { name: 'Sits on' }).getByRole('button', { name: 'Ceiling' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => placed('pendant')?.fromFloorMm).toBe(1800);
  await app.close();
});

test('PLACE-09 a vase dragged onto a table stands on it, moves and copies with it, and stays when the table goes (Keep them)', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    { ...product('table', 'Oak table', 1200, 600, 750, 20000), category: 'Tables', shape: 'table' },
    { ...product('vase', 'Blue vase', 200, 200, 300, 1500), category: 'Decor', shape: 'round' },
  ] }));
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '2D plan' }).click();
  const find = page.getByLabel('Add a product from your library', { exact: true }).first();
  await find.fill('table');
  await page.getByRole('option', { name: /Oak table/ }).click();
  await find.fill('vase');
  await page.getByRole('option', { name: /Blue vase/ }).click();
  const of = (id: string) => roomFile(box).products.filter((p: { productId: string }) => p.productId === id);
  await expect.poll(() => of('vase').length).toBe(1);
  expect(of('vase')[0].fromFloorMm).toBe(0);

  // PLACE-09.1: drag the vase over the table's top; the readout says where it is going.
  const vase = page.getByTestId('plan-product').filter({ has: page.locator('[aria-label="Blue vase"]') }).or(page.locator('[data-testid="plan-product"][aria-label="Blue vase"]'));
  const table = page.locator('[data-testid="plan-product"][aria-label="Oak table"]');
  const v = (await vase.boundingBox())!;
  const t = (await table.boundingBox())!;
  await page.mouse.move(v.x + v.width / 2, v.y + v.height / 2);
  await page.mouse.down();
  await page.mouse.move(v.x + v.width / 2 - 10, v.y + v.height / 2 - 10, { steps: 3 });
  await page.mouse.move(t.x + t.width * 0.3, t.y + t.height / 2, { steps: 6 });
  await expect(page.getByRole('status').filter({ hasText: "from the room's centre" })).toContainText('On the oak table');
  await page.mouse.up();
  await expect.poll(() => of('vase')[0].fromFloorMm).toBe(750);
  const vaseX = of('vase')[0].xMm;

  // PLACE-09.4: the vase is drawn over the table, so it can still be clicked.
  await page.locator('[data-testid="plan-product"][aria-label="Blue vase"]').click();
  await expect(page.getByTestId('product-details')).toContainText('Blue vase');

  // PLACE-09.2: moving the table carries the vase; duplicating it copies the vase too.
  await page.getByRole('group', { name: 'Products' }).getByRole('button', { name: 'Oak table' }).click();
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => of('vase')[0].xMm).toBe(vaseX + 200);
  expect(of('vase')[0].fromFloorMm).toBe(750);
  await page.getByTestId('product-details').getByRole('button', { name: 'Duplicate' }).click();
  await expect.poll(() => of('vase').length).toBe(2);
  expect(of('vase').map((p: { fromFloorMm: number }) => p.fromFloorMm)).toEqual([750, 750]);

  // PLACE-09.2: removing a table with something on it asks; Keep them puts the vase down.
  await page.keyboard.press('Delete');
  await expect(page.getByRole('dialog', { name: 'Oak table has something on it' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep them' }).click();
  await expect.poll(() => of('table').length).toBe(1);
  expect(of('vase').map((p: { fromFloorMm: number }) => p.fromFloorMm).sort()).toEqual([0, 750]);
  await app.close();
});

test('PLACE-05.6 in 3D a mirror can be dragged up its wall, and the readout says how high it is', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    { ...product('mirror', 'Arched mirror', 900, 40, 1100, 9000), category: 'Decor', shape: 'mirror' },
  ] }));
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  const placed = () => roomFile(box).products[0];
  await page.getByLabel('Add a product from your library', { exact: true }).first().fill('mirror');
  await page.getByRole('option', { name: /Arched mirror/ }).click();
  // Onto wall A, the wall the 3D view faces when it opens.
  const details = page.getByTestId('product-details');
  await details.getByLabel('y from centre').fill('1700');
  await details.getByLabel('y from centre').press('Enter');
  await expect.poll(() => placed()?.yMm).toBe(-20);
  const before = placed().fromFloorMm;
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '3D' }).click();
  const canvas = page.locator('canvas').first();
  await page.waitForTimeout(500);
  const c = (await canvas.boundingBox())!;
  // Find the mirror on screen: the middle column, scanning for the spot that picks it.
  let grabY = -1;
  for (let y = c.y + c.height * 0.2; y < c.y + c.height * 0.7; y += 10) {
    // Only points where the room itself shows (not the Time of day box over it, LIGHT-02.1).
    const onCanvas = await page.evaluate(([x, yy]) => document.elementFromPoint(x!, yy!)?.tagName === 'CANVAS', [c.x + c.width / 2, y]);
    if (!onCanvas) continue;
    await page.mouse.click(c.x + c.width / 2, y);
    if (await details.isVisible() && (await details.textContent())?.includes('Arched mirror')) { grabY = y; break; }
  }
  expect(grabY).toBeGreaterThan(0);
  await page.mouse.move(c.x + c.width / 2, grabY + 5);
  await page.mouse.down();
  await page.mouse.move(c.x + c.width / 2, grabY - 5, { steps: 3 });
  await page.mouse.move(c.x + c.width / 2, grabY - 45, { steps: 6 });
  await expect(page.getByRole('status').filter({ hasText: "from the room's centre" })).toContainText('off the floor');
  await page.mouse.up();
  await expect.poll(() => placed().fromFloorMm).toBeGreaterThan(before + 100);
  expect(placed().yMm).toBe(-20);
  await app.close();
});

test('PLACE-02.6 a product locked in place does not move by dragging, arrow keys or typing until it is unlocked', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '2D plan' }).click();
  await page.getByLabel('Add a product from your library', { exact: true }).first().fill('sofa');
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  const placed = () => roomFile(box).products[0];
  const details = page.getByTestId('product-details');
  await details.getByRole('button', { name: 'Lock in place' }).click();
  await expect.poll(() => placed()?.locked).toBe(true);
  await expect(details.getByText("Locked, so it can't be moved by accident.")).toBeVisible();
  const { xMm, yMm } = placed();
  await expect(details.getByLabel('x from centre')).toBeDisabled();
  await expect(details.getByRole('group', { name: 'Sits on' }).getByRole('button', { name: 'Wall' })).toBeDisabled();

  await page.keyboard.press('Shift+ArrowRight');
  await expect(page.getByText('Linen sofa is locked. Choose "Unlock to move" in its details to move it.')).toBeVisible();

  const sofa = page.getByTestId('plan-product');
  const b = (await sofa.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  expect([placed().xMm, placed().yMm]).toEqual([xMm, yMm]);

  await page.getByTestId('product-details').getByRole('button', { name: 'Unlock to move' }).click();
  await expect.poll(() => placed()?.locked).toBe(false);
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => placed().xMm).toBe(xMm + 100);
  await app.close();
});
