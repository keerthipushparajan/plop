import { expect, test, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, skipToHome } from './launch';

// PROJ-06.4 to 06.8: the ⋯ menu on room cards.

async function projectWithRoom(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByRole('group', { name: 'doors and windows' }).getByRole('button', { name: 'window' }).click();
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await page.getByRole('button', { name: 'all rooms' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
}

const card = (page: Page, name: string) => page.locator(`[data-testid="room-card"][data-name="${name}"]`);
async function menu(page: Page, name: string, item: string) {
  await page.getByRole('button', { name: `more for ${name}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}
const projectRooms = (projects: string) => JSON.parse(readFileSync(join(projects, 'Flat', 'project.plop.json'), 'utf8')).rooms;

test('PROJ-06.4 the room card menu, PROJ-06.8 Details shows the room, and Edit opens it', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await projectWithRoom(page);

  await page.getByRole('button', { name: 'more for Living room' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['edit', 'details', 'rename', 'duplicate', 'move to recycle bin']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await menu(page, 'Living room', 'details');
  const spec = page.getByTestId('room-spec');
  await expect(spec).toContainText('rectangle');
  await expect(spec).toContainText('a: 4200 mm');
  await expect(spec).toContainText('d: 3600 mm');
  await expect(spec).toContainText('2400 mm');
  await expect(spec).toContainText('15.1 m²');
  await expect(spec).toContainText('15600 mm');
  await expect(spec).toContainText('window: wall a');
  await page.getByRole('button', { name: 'edit room' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();

  await page.getByRole('button', { name: 'all rooms' }).click();
  await menu(page, 'Living room', 'edit');
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await app.close();
});

test('PROJ-06.5 rename, PROJ-06.6 duplicate, PROJ-06.7 Recycle Bin with Undo', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await projectWithRoom(page);

  await menu(page, 'Living room', 'rename');
  await page.getByLabel('room name').fill('Lounge');
  await page.getByRole('button', { name: 'save' }).click();
  await expect(card(page, 'Lounge')).toBeVisible();
  await expect.poll(() => projectRooms(box.projects)).toEqual(['Lounge']);
  expect(existsSync(join(box.projects, 'Flat', 'rooms', 'Living room'))).toBe(false);

  await menu(page, 'Lounge', 'duplicate');
  await expect(page.getByTestId('room-card')).toHaveCount(2);
  await expect(card(page, 'Lounge (2)')).toBeVisible();
  await expect(page.getByTestId('project-meta')).toContainText('2 rooms');
  expect(projectRooms(box.projects)).toEqual(['Lounge', 'Lounge (2)']);

  // Asks first; Undo brings it back.
  await menu(page, 'Lounge (2)', 'move to recycle bin');
  await page.getByRole('button', { name: 'keep it' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(2);
  await menu(page, 'Lounge (2)', 'move to recycle bin');
  await page.getByRole('dialog').getByRole('button', { name: 'move to recycle bin' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(2);

  // Without Undo, the folder goes to the bin once the message has gone.
  await menu(page, 'Lounge (2)', 'move to recycle bin');
  await page.getByRole('dialog').getByRole('button', { name: 'move to recycle bin' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(1);
  await expect.poll(() => projectRooms(box.projects), { timeout: 10_000 }).toEqual(['Lounge']);
  await expect.poll(() => existsSync(join(box.projects, 'Flat', 'rooms', 'Lounge (2)')), { timeout: 5000 }).toBe(false);
  expect(readdirSync(box.bin).length).toBeGreaterThan(0);
  await app.close();
});
