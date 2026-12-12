import { expect, test, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

// PROJ-06.4 to 06.8: the ⋯ menu on room cards.

async function projectWithRoom(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4200');
  await page.getByLabel('Width (walls B and D)').fill('3600');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: 'Window' }).click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Flat' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
}

const card = (page: Page, name: string) => page.locator(`[data-testid="room-card"][data-name="${name}"]`);
async function menu(page: Page, name: string, item: string) {
  await page.getByRole('button', { name: `More for ${name}` }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}
const projectRooms = (projects: string) => JSON.parse(readFileSync(join(projects, 'Flat', 'project.plop.json'), 'utf8')).rooms;

test('PROJ-06.4 the room card menu, PROJ-06.8 Details shows the room, and Edit opens it', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await projectWithRoom(page);

  await page.getByRole('button', { name: 'More for Living room' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Edit', 'Details', 'Rename', 'Duplicate', 'Move to Recycle Bin']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await menu(page, 'Living room', 'Details');
  const spec = page.getByTestId('room-spec');
  await expect(spec).toContainText('Rectangle');
  await expect(spec).toContainText('A: 4200 mm');
  await expect(spec).toContainText('D: 3600 mm');
  await expect(spec).toContainText('2400 mm');
  await expect(spec).toContainText('15.1 m²');
  await expect(spec).toContainText('15600 mm');
  await expect(spec).toContainText('Window: wall A');
  await page.getByRole('button', { name: 'Edit room' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();

  await page.getByRole('button', { name: 'Flat' }).click();
  await menu(page, 'Living room', 'Edit');
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await app.close();
});

test('PROJ-06.5 rename, PROJ-06.6 duplicate, PROJ-06.7 Recycle Bin with Undo', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await projectWithRoom(page);

  await menu(page, 'Living room', 'Rename');
  await page.getByLabel('Room name').fill('Lounge');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Lounge')).toBeVisible();
  await expect.poll(() => projectRooms(box.projects)).toEqual(['Lounge']);
  expect(existsSync(join(box.projects, 'Flat', 'rooms', 'Living room'))).toBe(false);

  await menu(page, 'Lounge', 'Duplicate');
  await expect(page.getByTestId('room-card')).toHaveCount(2);
  await expect(card(page, 'Lounge (2)')).toBeVisible();
  await expect(page.getByTestId('project-meta')).toContainText('2 rooms');
  expect(projectRooms(box.projects)).toEqual(['Lounge', 'Lounge (2)']);

  // Asks first; Undo brings it back.
  await menu(page, 'Lounge (2)', 'Move to Recycle Bin');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(2);
  await menu(page, 'Lounge (2)', 'Move to Recycle Bin');
  await page.getByRole('dialog').getByRole('button', { name: 'Move to Recycle Bin' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(2);

  // Without Undo, the folder goes to the bin once the message has gone.
  await menu(page, 'Lounge (2)', 'Move to Recycle Bin');
  await page.getByRole('dialog').getByRole('button', { name: 'Move to Recycle Bin' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(1);
  await expect.poll(() => projectRooms(box.projects), { timeout: 10_000 }).toEqual(['Lounge']);
  await expect.poll(() => existsSync(join(box.projects, 'Flat', 'rooms', 'Lounge (2)')), { timeout: 5000 }).toBe(false);
  expect(readdirSync(box.bin).length).toBeGreaterThan(0);
  await app.close();
});
