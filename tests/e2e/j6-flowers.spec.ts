import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// J6 step 5 (PLACE-11): dress a vase with flowers: which kind, how big, what colour, or none.

const at = '2026-12-26T09:00:00.000Z';
const product = (id: string, name: string, category: string, shape: string, w: number, d: number, h: number) => ({
  id, name, category, shape, widthMm: w, depthMm: d, heightMm: h, price: { minor: 500000, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    product('vase', 'Clay vase', 'Decor', 'round', 300, 300, 600),
    product('bowl', 'Brass bowl', 'Decor', 'round', 300, 300, 120),
    product('sofa', 'Linen sofa', 'Seating', 'sofa', 2000, 900, 820),
  ] }));
}

const placed = (box: Sandbox): { id: string; productId: string; flowers?: { kind: string; size: string; hex: string } }[] =>
  JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8')).products;
const flowersOf = (box: Sandbox, id: string) => placed(box).filter((p) => p.productId === id).map((p) => p.flowers);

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
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await createNow(page);
  await expect(tool(page, 'add a product')).toBeVisible();
}

async function place(page: Page, name: string) {
  await openFind(page);
  await (await openFind(page)).fill(name);
  await page.getByRole('option', { name: new RegExp(name) }).click();
  await expect(page.getByTestId('product-details').getByRole('heading', { name })).toBeVisible();
}

/** How many dots of the 3D view are close to a colour. */
async function dotsLike(page: Page, rgb: [number, number, number]): Promise<number> {
  const shot = (await page.getByTestId('view3d-canvas').screenshot()).toString('base64');
  return page.evaluate(async ({ shot, rgb }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${shot}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i]! - rgb[0]) + Math.abs(d[i + 1]! - rgb[1]) + Math.abs(d[i + 2]! - rgb[2]) < 60) n++;
    return n;
  }, { shot, rgb });
}

test('J6 PLACE-11 flowers in a vase: kind, size, colour, none; drawn in 3D and on the plan; undo, copy, no price, saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await place(page, 'Clay vase');
  const total = await page.getByTestId('running-total').innerText();

  // PLACE-11.2a: a vase starts with none, and only the kinds show.
  const fields = page.getByTestId('flower-fields');
  const kinds = fields.getByRole('group', { name: 'flowers' });
  await expect(kinds.getByRole('button')).toHaveText(['no flowers', 'roses', 'tulips', 'daisies', 'leafy stems', 'pampas']);
  await expect(kinds.getByRole('button', { name: 'no flowers' })).toHaveAttribute('aria-pressed', 'true');
  await expect(fields.getByRole('group', { name: 'size' })).toHaveCount(0);

  // The first kind goes in at Medium, in its usual colour.
  await kinds.getByRole('button', { name: 'roses' }).click();
  await expect.poll(() => flowersOf(box, 'vase')).toEqual([{ kind: 'roses', size: 'medium', hex: '#D9483B' }]);
  // PLACE-11.3: they are drawn in the 3D view: lilac shows up only once the flowers are lilac.
  const before = await dotsLike(page, [169, 139, 201]);
  await fields.getByRole('group', { name: 'size' }).getByRole('button', { name: 'tall' }).click();
  await fields.getByRole('button', { name: 'lilac' }).click();
  await expect.poll(() => flowersOf(box, 'vase')).toEqual([{ kind: 'roses', size: 'tall', hex: '#A98BC9' }]);
  await expect.poll(() => dotsLike(page, [169, 139, 201])).toBeGreaterThan(before + 100);

  // Another kind keeps the size and the picked colour; the picker takes any colour, more than once.
  await kinds.getByRole('button', { name: 'pampas' }).click();
  for (const hex of ['#c06080', '#2040a0']) {
    await fields.getByLabel('pick another colour').evaluate((el: HTMLInputElement, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, hex);
    await expect.poll(() => flowersOf(box, 'vase')).toEqual([{ kind: 'pampas', size: 'tall', hex: hex.toUpperCase() }]);
  }

  // One undo step each.
  await page.getByRole('button', { name: 'undo' }).click();
  await expect.poll(() => flowersOf(box, 'vase')).toEqual([{ kind: 'pampas', size: 'tall', hex: '#C06080' }]);

  // PLACE-11.3: a copy keeps its flowers; changing the copy leaves the first vase alone.
  await page.getByTestId('product-details').getByRole('button', { name: 'duplicate' }).click();
  await fields.getByRole('group', { name: 'flowers' }).getByRole('button', { name: 'daisies' }).click();
  await expect.poll(() => flowersOf(box, 'vase').map((f) => f?.kind)).toEqual(['pampas', 'daisies']);
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  await expect(page.getByTestId('plan-flower')).toHaveCount(2);

  // No flowers takes them out.
  await kinds.getByRole('button', { name: 'no flowers' }).click();
  await expect.poll(() => flowersOf(box, 'vase').map((f) => f?.kind)).toEqual(['pampas', undefined]);
  await expect(page.getByTestId('plan-flower')).toHaveCount(1);
  await page.getByTestId('product-details').getByRole('button', { name: 'remove' }).click();

  // PLACE-11.5: flowers have no price: one dressed vase costs what one vase did.
  expect(await page.getByTestId('running-total').innerText()).toBe(total);
  await app.close();
});

test('J6 PLACE-11.4 other Decor only offers flowers with a button; furniture does not', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await emptyRoom(page);
  await place(page, 'Linen sofa');
  await expect(page.getByRole('button', { name: 'add flowers' })).toHaveCount(0);
  await expect(page.getByTestId('flower-fields')).toHaveCount(0);
  await place(page, 'Brass bowl');
  await expect(page.getByTestId('flower-fields')).toHaveCount(0);
  await page.getByRole('button', { name: 'add flowers' }).click();
  await page.getByTestId('flower-fields').getByRole('button', { name: 'tulips' }).click();
  await expect.poll(() => flowersOf(box, 'bowl')).toEqual([{ kind: 'tulips', size: 'medium', hex: '#F2B632' }]);
  await app.close();
});
