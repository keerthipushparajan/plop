import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// HARM-01: feng shui and vastu hints. Off, the room never mentions them; on, they show under
// the fit checks and change as things move.

const at = '2026-12-30T09:00:00.000Z';
const product = (id: string, name: string, category: string, shape: string, w: number, d: number, h: number) => ({
  id, name, category, shape, widthMm: w, depthMm: d, heightMm: h, price: { minor: 100000, currency: 'INR' },
  from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false,
});

function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  // The bed is left on Box, the default, as Keerthi often does: its name makes it a bed.
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    product('bed', 'Oak bed', 'Beds', 'box', 1600, 2000, 1000),
    product('side', 'Side table', 'Tables', 'table', 400, 400, 500),
  ] }));
}

const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Bedroom', 'room.plop.json'), 'utf8'));
const hint = (page: Page, rule: string) => page.locator(`[data-testid="harmony-hint"][data-rule="${rule}"]`);

/** From the room: opens Settings, does something there, and comes back. */
async function inSettings(page: Page, change: () => Promise<void>) {
  await page.getByRole('button', { name: 'settings' }).click();
  await change();
  await page.getByRole('button', { name: '← back' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await planOnly(page);
}

/** VIEW-01.11: a room opens in 3D only; the north arrow is on the plan. */
const planOnly = (page: Page) => page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: '2d plan' }).click();

test('HARM-01.2 to 01.7 off says nothing; on, hints follow the room, can be explained, hidden and switched off again', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Bedroom');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await planOnly(page);
  await openFind(page);
  await page.getByRole('option', { name: /Oak bed/ }).click();
  await expect(page.getByTestId('fit-hints')).toContainText('this layout works');

  // HARM-01.3: off to start with, and not a word about it.
  await expect(page.getByTestId('harmony')).toHaveCount(0);
  await expect(page.getByTestId('room-screen')).not.toContainText(/vastu|feng/i);

  await inSettings(page, async () => {
    const hints = page.getByRole('switch', { name: 'feng shui and vastu hints' });
    await expect(hints).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText('which ones?')).toHaveCount(0);
    await hints.click();
    await expect(page.getByText('which ones?')).toBeVisible();
  });

  // HARM-01.7: it asks for the direction once; the button goes to the question in Lights.
  const harmony = page.getByTestId('harmony');
  await expect(harmony).toContainText('which way does this room face?');
  await expect(hint(page, 'head')).toHaveCount(0);
  await expect(hint(page, 'noWall')).toContainText('the Oak bed has no wall behind its head.');
  await harmony.getByRole('button', { name: 'set the direction' }).click();
  await page.getByRole('button', { name: 'wall a faces north', exact: true }).click();
  await expect(harmony).not.toContainText('which way does this room face?');
  await expect(hint(page, 'head')).toContainText('the head of the Oak bed points north.');
  await expect(hint(page, 'head')).toContainText('vastu');

  // HARM-01.4: the fit summary is untouched. HARM-01.5: why? opens and closes.
  await expect(page.getByTestId('fit-hints')).toContainText('this layout works');
  await hint(page, 'head').getByRole('button', { name: 'why?' }).click();
  await expect(hint(page, 'head')).toContainText('keep your head away from');

  // HARM-01.1: the north arrow dragged a quarter turn is one undo step.
  const arrow = page.getByTestId('north-arrow');
  await expect(arrow).toHaveAttribute('data-turn', '0');
  const dial = (await arrow.locator('circle').boundingBox())!;
  const middle = { x: dial.x + dial.width / 2, y: dial.y + dial.height / 2 };
  await page.mouse.move(middle.x, middle.y - dial.height / 4);
  await page.mouse.down();
  await page.mouse.move(middle.x + 25, middle.y - 25, { steps: 4 });
  await page.mouse.move(middle.x + 40, middle.y, { steps: 4 });
  await expect(arrow).toHaveAttribute('data-turn', '90');
  await page.mouse.up();
  // HARM-01.13: the head now points west, so that hint goes.
  await expect(hint(page, 'head')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('hints.png') });
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(arrow).toHaveAttribute('data-turn', '0');
  await expect(hint(page, 'head')).toHaveCount(1);

  // HARM-01.4: show me selects the bed; not for me hides the hint, is saved, and undo brings it back.
  await tool(page, 'lights').click();
  await hint(page, 'head').getByRole('button', { name: 'show me' }).click();
  await expect(page.getByTestId('product-details')).toContainText('Oak bed');
  await hint(page, 'head').getByRole('button', { name: 'not for me' }).click();
  await expect(hint(page, 'head')).toHaveCount(0);
  await expect.poll(() => roomFile(box).products[0].dismissed).toEqual(['harmony:head']);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(hint(page, 'head')).toHaveCount(1);

  // HARM-01.2: just feng shui leaves vastu out.
  await inSettings(page, async () => { await page.getByText('feng shui', { exact: true }).click(); });
  await expect(harmony.getByRole('heading')).toHaveText('feng shui.');
  await expect(hint(page, 'head')).toHaveCount(0);
  await expect(hint(page, 'noWall')).toHaveCount(1);

  // Off again: silent. The choice is remembered after a restart.
  await inSettings(page, async () => { await page.getByRole('switch', { name: 'feng shui and vastu hints' }).click(); });
  await expect(page.getByTestId('room-screen')).not.toContainText(/vastu|feng/i);
  await app.close();
  expect(JSON.parse(readFileSync(join(box.appData, 'settings.json'), 'utf8'))).toMatchObject({ schemaVersion: 4, harmonyHints: false, harmonyFrom: 'fengshui' });
});
