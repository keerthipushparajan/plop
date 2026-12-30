import { expect, test, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome, tool } from './launch';

// J3 steps 3 to 6: doors and windows, fixed features, sockets and lights, photos.

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAFElEQVR4nGP8z8DAwMDAxMDAwAAADycBA4hU4O0AAAAASUVORK5CYII=';
const roomFile = (projects: string, project: string, room: string) =>
  JSON.parse(readFileSync(join(projects, project, 'rooms', room, 'room.plop.json'), 'utf8'));

async function dragBy(page: Page, testId: string, dx: number, dy: number) {
  const box = (await page.getByTestId(testId).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

test('J3 a room with a door, a window, an AC unit, a ceiling light and a photo', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photo = join(box.appData, '..', 'Living room 1.png');
  writeFileSync(photo, Buffer.from(PNG, 'base64'));
  const { app, page } = await launchPlop({ ...box, photos: [photo] });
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

  // Step 3: doors and windows (OPEN-01, OPEN-02).
  await expect(page.getByRole('heading', { name: 'doors and windows' })).toBeVisible();
  const adds = page.getByRole('group', { name: 'doors and windows' });
  await adds.getByRole('button', { name: 'door' }).click();
  await adds.getByRole('button', { name: 'window' }).click();
  const cards = page.getByTestId('item-card');
  await expect(cards).toHaveCount(2);
  const door = cards.filter({ hasText: 'door' });
  await expect(door.getByLabel('wall')).toHaveValue('2');
  await expect(door.getByLabel('from the corner')).toHaveValue('300 mm');
  const window = cards.filter({ hasText: 'window' });
  await window.getByLabel('from the corner').fill('500');
  await window.getByLabel('from the corner').press('Enter');

  // ROOM-08.1 / 08.5: dragging the door along wall C changes its typed distance from the corner.
  const doorId = (await page.locator('[data-testid^="opening-"]').first().getAttribute('data-testid'))!;
  await dragBy(page, doorId, -60, 0);
  await expect(door.getByLabel('from the corner')).not.toHaveValue('300 mm');
  // OPEN-04.1: a window too wide for its wall says why.
  await window.getByLabel('width').fill('5 m');
  await window.getByLabel('width').press('Enter');
  await expect(window.getByRole('alert')).toContainText('runs past the end of its wall');
  await window.getByLabel('width').fill('1200');
  await window.getByLabel('width').press('Enter');
  await expect(window.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'next', exact: true }).click();

  // Step 4: fixed features, including Something else (FIX-01).
  await page.getByRole('group', { name: 'fixed features' }).getByRole('button', { name: 'something else' }).click();
  await page.getByLabel('what is it?').fill('AC unit');
  await page.getByLabel('what is it?').press('Enter');
  await expect(page.getByTestId('item-card').getByRole('heading')).toHaveText('AC unit');
  await page.getByRole('button', { name: 'next', exact: true }).click();

  // Step 5: sockets and lights, on the ceiling too (SOCK-01.3).
  await page.getByRole('group', { name: 'sockets and lights' }).getByRole('button', { name: 'light point' }).click();
  await expect(page.getByRole('radio', { name: 'on the ceiling' })).toBeChecked();
  await page.getByRole('group', { name: 'sockets and lights' }).getByRole('button', { name: 'power socket' }).click();
  await page.getByRole('button', { name: 'next', exact: true }).click();

  // Step 6: photos (ROOM-06.1, 06.2).
  await expect(page.getByText('stand in a corner')).toBeVisible();
  await page.getByRole('button', { name: /add photos/ }).click();
  await expect(page.getByTestId('photo-thumb')).toHaveCount(1);
  await page.getByRole('button', { name: 'create room', exact: true }).click();

  await expect(page.getByTestId('room-screen')).toBeVisible();

  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.

  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  const saved = roomFile(box.projects, 'Flat', 'Living room');
  expect(saved.openings.map((o: { kind: string }) => o.kind)).toEqual(['door', 'window']);
  expect(saved.openings[1]).toMatchObject({ wall: 0, fromCornerMm: 500, widthMm: 1200, sillMm: 900 });
  expect(saved.fixed[0]).toMatchObject({ kind: 'other', name: 'AC unit', locked: true });
  expect(saved.sockets.map((s: { kind: string }) => s.kind)).toEqual(['light', 'power']);
  expect(saved.photos).toEqual([{ file: 'photos/Living room 1.png' }]);

  // VIEW-04.1: grouped by name in the calm list.
  const list = page.locator('.room-screen__contents');
  await expect(list.getByRole('group', { name: 'doors and windows' }).getByRole('button')).toHaveText(['door', 'window']);
  await expect(list.getByRole('group', { name: 'fixed features' }).getByRole('button')).toHaveText(['AC unit']);
  // VIEW-06.1: the photos open from the tool row.
  await tool(page, 'photos').click();
  await expect(page.getByTestId('details').getByTestId('photo-thumb')).toHaveCount(1);

  // FIX-01.2: the AC unit is locked, so dragging it says so and it stays put.
  const acId = (await page.locator('[data-testid^="fixed-"]').first().getAttribute('data-testid'))!;
  await dragBy(page, acId, 0, 60);
  await expect(page.getByText("AC unit's locked.")).toBeVisible();
  await page.getByRole('button', { name: 'unlock to move' }).click();
  await dragBy(page, acId, 0, 60);
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Living room').fixed[0].fromCornerMm, { timeout: 5000 }).not.toBe(0);
  // Each drag is one undo step (ROOM-08.5).
  await page.getByRole('button', { name: 'undo' }).click();
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Living room').fixed[0].fromCornerMm, { timeout: 5000 }).toBe(0);

  // VIEW-04.2: hide for now leaves it in the list but out of the drawing.
  await page.getByRole('button', { name: 'hide for now' }).click();
  await expect(page.locator(`[data-testid="${acId}"]`)).toHaveCount(0);
  await expect(list.getByRole('button', { name: /AC unit/ })).toContainText('(hidden)');
  await app.close();
});
