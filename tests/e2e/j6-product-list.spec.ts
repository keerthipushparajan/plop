import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, inList, launchPlop, openFind, skipToHome } from './launch';

// PROD-06: from a room to a list on the clipboard, for a video's description.
const at = '2026-12-30T09:00:00.000Z';
const product = (id: string, name: string, from: string) => ({
  id, name, category: 'Seating', shape: 'chair', widthMm: 500, depthMm: 500, heightMm: 800, price: null,
  from, notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

test('PROD-06 list the products with links, paste a missing one, leave one out, and copy', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [product('oak', 'Oak Chair', 'https://shop.example/oak?tag=me-21'), product('elm', 'Elm Stool', 'West Elm'), product('ash', 'Ash Bench', '')] }));
  const saved = () => Object.fromEntries((JSON.parse(readFileSync(join(lib, 'library.plop.json'), 'utf8')).products as { id: string; from: string }[]).map((p) => [p.id, p.from]));
  const { app, page } = await launchPlop(box);
  const clipboard = () => app.evaluate(({ clipboard: c }) => c.readText());
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  // PROD-06.1: with no products there is nothing to list.
  await expect(page.getByRole('button', { name: 'list with links' })).toHaveCount(0);
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await createNow(page);
  await expect(inList(page, 'list with links')).toHaveCount(0);
  for (const name of ['Oak Chair', 'Oak Chair', 'Elm Stool', 'Ash Bench']) {
    const search = await openFind(page);
    await search.press('ControlOrMeta+a');
    await search.pressSequentially(name);
    await page.getByRole('option', { name: new RegExp(name) }).click();
  }

  // Opened straight away, before the room has had time to save itself.
  await inList(page, 'list with links').click();
  const dialog = page.getByRole('dialog', { name: 'everything, with links.' });
  const text = page.getByTestId('product-list-text');
  await expect(text).toHaveText('Living room\n\nOak Chair (x2)\nhttps://shop.example/oak?tag=me-21\n\nElm Stool\n\nAsh Bench');
  await expect(dialog.getByText('2 still need a link')).toBeVisible();

  // PROD-06.4: a shop name isn't a link; a pasted one is saved beside the shop's name.
  const elm = dialog.getByLabel('link for Elm Stool');
  await elm.pressSequentially('lovely stool');
  await expect(dialog.getByRole('alert')).toContainText("that doesn't look like a link");
  await expect(text).not.toContainText('lovely');
  await elm.press('ControlOrMeta+a');
  await elm.pressSequentially('www.shop.example/elm');
  await expect(text).toContainText('Elm Stool\nhttps://www.shop.example/elm');
  await expect.poll(() => saved().elm).toBe('West Elm https://www.shop.example/elm');
  // PROD-06.5: unticked, the bench is left out and no longer asks for a link.
  await dialog.getByLabel('include Ash Bench').uncheck();
  await expect(dialog.getByText('every one has a link. nice.')).toBeVisible();
  await dialog.getByRole('button', { name: 'copy list' }).click();
  await expect(page.getByTestId('toast')).toContainText('copied.');
  expect((await clipboard()).replace(/\r\n/g, '\n')).toBe('Living room\n\nOak Chair (x2)\nhttps://shop.example/oak?tag=me-21\n\nElm Stool\nhttps://www.shop.example/elm');

  // Everything stays in reach in a small, short window.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 640));
  await expect.poll(async () => { const b = await dialog.getByRole('button', { name: 'copy list' }).boundingBox(); return b!.y + b!.height; }).toBeLessThan(640);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 740));

  // A link typed just before closing is kept, and Edit product in the room knows about it.
  await dialog.getByLabel('link for Ash Bench').pressSequentially('https://shop.example/ash');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => saved().ash).toBe('https://shop.example/ash');
  // The bench is still chosen from being added, so its details are showing.
  await page.getByRole('button', { name: 'edit product' }).click();
  await page.getByRole('button', { name: /price and details/ }).click();
  await expect(page.getByLabel('where it’s from (a reminder for you)')).toHaveValue('https://shop.example/ash');
  await page.getByRole('button', { name: 'cancel' }).first().click();

  // PROD-06.1: a second room, and the whole project from the project screen.
  await page.keyboard.press('ControlOrMeta+s');
  await page.getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Study');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await createNow(page);
  await (await openFind(page)).pressSequentially('Ash');
  await page.getByRole('option', { name: /Ash Bench/ }).click();
  await inList(page, 'list with links').click();
  await expect(text).toHaveText('Study\n\nAsh Bench\nhttps://shop.example/ash');
  await dialog.getByText('whole project').click();
  const all = 'Living room\n\nOak Chair (x2)\nhttps://shop.example/oak?tag=me-21\n\nElm Stool\nhttps://www.shop.example/elm\n\nAsh Bench\nhttps://shop.example/ash\n\n\nStudy\n\nAsh Bench\nhttps://shop.example/ash';
  await expect(text).toHaveText(all);
  await dialog.getByRole('button', { name: 'close' }).click();
  await page.keyboard.press('ControlOrMeta+s');
  await page.getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: 'list with links' }).click();
  await expect(text).toHaveText(all);
  await expect(dialog.getByText('this room')).toHaveCount(0);
  await app.close();
});
