import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, openFind, skipToHome } from './launch';

// APP-05.3: a project moves from rupees to pounds and back, with real prices in its room.
const at = '2026-12-30T09:00:00.000Z';
const product = (id: string, name: string, minor: number, currency: string) => ({
  id, name, category: 'Lighting', shape: 'lamp', widthMm: 300, depthMm: 300, heightMm: 500, price: { minor, currency },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

test('APP-05.3 changing currency asks for the rate, shows what each price becomes, converts the total, and can be undone', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [product('lamp', 'Brass Lamp', 1_200_000, 'INR'), product('usd', 'Dollar Lamp', 5000, 'USD')] }));
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await createNow(page);
  await (await openFind(page)).pressSequentially('brass');
  await page.getByRole('option', { name: /Brass Lamp/ }).click();
  const total = page.getByTestId('running-total');
  await expect(total).toContainText('room ₹12,000.00');
  await page.keyboard.press('ControlOrMeta+s');
  await page.getByRole('button', { name: 'all rooms' }).click();

  // The rate is needed before the currency changes; one that could be read two ways is refused.
  await page.getByRole('button', { name: 'project details' }).click();
  await page.getByLabel('currency for this project').selectOption('GBP');
  await expect(page.getByText('this project has no prices yet')).toHaveCount(0);
  const rate = page.getByLabel('how many INR is 1 GBP?');
  await page.getByRole('button', { name: 'save' }).click();
  await expect(page.getByRole('alert')).toContainText('type a number without commas');
  await rate.pressSequentially('1,200');
  await expect(page.getByRole('alert')).toBeVisible();
  await rate.press('ControlOrMeta+a');
  await rate.pressSequentially('120');
  await expect(page.getByTestId('rate-preview')).toContainText('₹12,000.00 → £100.00');
  await page.getByRole('button', { name: 'save' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('£ GBP');

  // Undo puts the currency back; then change it again and look in the room.
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('₹ INR');
  await page.getByRole('button', { name: 'project details' }).click();
  await page.getByLabel('currency for this project').selectOption('GBP');
  await page.getByLabel('how many INR is 1 GBP?').pressSequentially('120');
  await page.getByRole('button', { name: 'save' }).click();
  await page.getByRole('button', { name: 'open room Living room' }).click();
  await expect(total).toContainText('room £100.00');
  await page.getByRole('navigation', { name: 'in this room' }).getByRole('button', { name: 'Brass Lamp' }).click();
  await expect(page.getByTestId('product-details')).toContainText('£100.00 (₹12,000.00)');

  // A price in a currency with no rate yet is never dropped silently.
  await (await openFind(page)).pressSequentially('dollar');
  await page.getByRole('option', { name: /Dollar Lamp/ }).click();
  await expect(page.getByText("Dollar Lamp is in. its price is in another currency, so it isn't in the total yet.")).toBeVisible();
  await expect(total).toContainText('1 not counted');
  // In a small window it shortens to +1, and the bar's buttons keep their names on one line.
  const backButton = page.getByRole('button', { name: 'all rooms' });
  const oneLine = (await backButton.boundingBox())!.height;
  const resize = (width: number, height: number) => app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size[0]!, size[1]!), [width, height]);
  await resize(1024, 640);
  await expect(total.getByText('+1', { exact: true })).toBeVisible();
  expect((await backButton.boundingBox())!.height).toBeLessThanOrEqual(oneLine + 1);
  await resize(1280, 740);
  await page.keyboard.press('ControlOrMeta+s');
  await page.getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: 'project details' }).click();
  await expect(page.getByLabel('how many INR is 1 GBP?')).toHaveValue('120');
  await page.getByLabel('how many USD is 1 GBP?').pressSequentially('1.25');
  await expect(page.getByTestId('rate-preview')).toContainText('$50.00 → £40.00');
  // With two rates in a short window the box scrolls, so save can always be reached.
  await resize(1024, 640);
  const dialog = (await page.getByRole('dialog').boundingBox())!;
  expect(dialog.y).toBeGreaterThanOrEqual(0);
  expect(dialog.y + dialog.height).toBeLessThanOrEqual(640);
  await page.getByRole('button', { name: 'save' }).click();
  await page.getByRole('button', { name: 'open room Living room' }).click();
  await expect(total).toContainText('room £140.00');
  await expect(total).not.toContainText('not counted');

  // The library still has the prices exactly as they were typed.
  const saved = JSON.parse(readFileSync(join(lib, 'library.plop.json'), 'utf8')).products;
  expect(saved.map((p: { price: unknown }) => p.price)).toEqual([{ minor: 1_200_000, currency: 'INR' }, { minor: 5000, currency: 'USD' }]);
  await app.close();
});
