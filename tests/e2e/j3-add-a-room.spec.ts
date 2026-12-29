import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, skipToHome } from './launch';

async function newProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill(name);
  await page.getByRole('button', { name: 'create project' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
}

async function addRectangleRoom(page: Page, name: string, length: string, width: string) {
  await page.getByRole('button', { name: 'add a room' }).click();
  await expect(page.getByTestId('add-room')).toBeVisible();
  await page.getByLabel('room name').fill(name);
  await page.getByRole('button', { name: 'next' }).click();
  await page.getByLabel('length (walls a and c)').fill(length);
  await page.getByLabel('width (walls b and d)').fill(width);
  await page.getByLabel('width (walls b and d)').press('Tab');
}

const roomFile = (projects: string, project: string, room: string) =>
  JSON.parse(readFileSync(join(projects, project, 'rooms', room, 'room.plop.json'), 'utf8'));

test('J3 add a room: ROOM-01.1 a 4200 × 3600 room shows exactly those lengths, and is saved as its own folder', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Our flat');
  await expect(page.getByText('add your first room')).toBeVisible();

  await addRectangleRoom(page, 'Living room', '4.2 m', '360 cm');
  // The live preview follows what was typed (ROOM-00, VIEW-01.2: every length while adding).
  await expect(page.getByTestId('length-a')).toHaveText('4.20 m');
  await expect(page.getByTestId('length-b')).toHaveText('3.60 m');
  await expect(page.getByTestId('length-c')).toHaveText('4.20 m');
  await expect(page.getByTestId('length-d')).toHaveText('3.60 m');
  await createNow(page);

  await expect(page.getByTestId('room-screen')).toBeVisible();

  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.

  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  const folder = join(box.projects, 'Our flat', 'rooms', 'Living room');
  expect(existsSync(join(folder, 'photos'))).toBe(true);
  expect(roomFile(box.projects, 'Our flat', 'Living room')).toMatchObject({ name: 'Living room', type: 'living', ceilingMm: 2400, shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 } });

  // Calm by default: no lengths on the room screen until a wall is clicked.
  await expect(page.getByTestId('length-a')).toHaveCount(0);
  await page.getByTestId('wall-b').click();
  await expect(page.getByTestId('length-b')).toHaveText('3.60 m');
  // VIEW-06.2: clicking a wall opens Paint for it.
  await expect(page.getByTestId('details').getByRole('heading', { name: 'paint' })).toBeVisible();
  await expect(page.getByTestId('details').getByRole('button', { name: 'wall b', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'all rooms' }).click();
  await expect(page.getByTestId('room-card')).toHaveCount(1);
  await expect(page.getByTestId('room-card')).toContainText('Living room');
  await expect(page.getByTestId('room-card')).toContainText('15.1 m²');
  await app.close();
});

test('ROOM-00.2 Back and Next keep what was typed; ROOM-00.1 a room needs a name', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Flat');
  await addRectangleRoom(page, 'Study', '3000', '2800');
  await page.getByRole('button', { name: 'back' }).click();
  await expect(page.getByLabel('room name')).toHaveValue('Study');
  await page.getByLabel('room name').fill('');
  await expect(page.getByText('give the room a name to carry on.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'next' })).toBeDisabled();
  await page.getByLabel('room name').fill('Study');
  await page.getByRole('button', { name: 'next' }).click();
  await expect(page.getByLabel('length (walls a and c)')).toHaveValue('3000 mm');
  await expect(page.getByLabel('width (walls b and d)')).toHaveValue('2800 mm');
  await app.close();
});

test('ROOM-01.2 an unusual size asks "Are you sure?" but is not blocked', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Flat');
  await addRectangleRoom(page, 'Cupboard', '400', '2000');
  await expect(page.getByText("are you sure? that's an unusual length for a wall.")).toBeVisible();
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  expect(roomFile(box.projects, 'Flat', 'Cupboard').shape.lengthMm).toBe(400);
  await app.close();
});

test('ROOM-05.1 and APP-02.1: change a wall length, then undo and redo it; the change is saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Flat');
  await addRectangleRoom(page, 'Bedroom', '4200', '3600');
  await createNow(page);
  // VIEW-01.11: the room opens in 3D only; the plan's lengths are checked here.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();

  await page.getByTestId('details').waitFor();
  await page.locator('.room-screen__contents').getByRole('button', { name: 'wall c' }).click();
  await page.getByText('wall c measurements').click();
  await page.getByLabel('length').fill('5 m');
  await page.getByLabel('length').press('Enter');
  await expect(page.getByTestId('length-c')).toHaveText('5.00 m');
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Bedroom').shape.lengthMm, { timeout: 5000 }).toBe(5000);

  await page.getByRole('button', { name: 'undo' }).click();
  await expect(page.getByTestId('length-c')).toHaveText('4.20 m');
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Bedroom').shape.lengthMm, { timeout: 5000 }).toBe(4200);

  await page.keyboard.press('ControlOrMeta+y');
  await expect(page.getByTestId('length-c')).toHaveText('5.00 m');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByTestId('length-c')).toHaveText('4.20 m');
  await app.close();
});
