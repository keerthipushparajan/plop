import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

async function newProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill(name);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
}

async function addRectangleRoom(page: Page, name: string, length: string, width: string) {
  await page.getByRole('button', { name: 'Add a room' }).click();
  await expect(page.getByTestId('add-room')).toBeVisible();
  await page.getByLabel('Room name').fill(name);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Length (walls A and C)').fill(length);
  await page.getByLabel('Width (walls B and D)').fill(width);
  await page.getByLabel('Width (walls B and D)').press('Tab');
}

const roomFile = (projects: string, project: string, room: string) =>
  JSON.parse(readFileSync(join(projects, project, 'rooms', room, 'room.plop.json'), 'utf8'));

test('J3 add a room: ROOM-01.1 a 4200 × 3600 room shows exactly those lengths, and is saved as its own folder', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Our flat');
  await expect(page.getByText('Add your first room')).toBeVisible();

  await addRectangleRoom(page, 'Living room', '4.2 m', '360 cm');
  // The live preview follows what was typed (ROOM-00, VIEW-01.2: every length while adding).
  await expect(page.getByTestId('length-A')).toHaveText('4.20 m');
  await expect(page.getByTestId('length-B')).toHaveText('3.60 m');
  await expect(page.getByTestId('length-C')).toHaveText('4.20 m');
  await expect(page.getByTestId('length-D')).toHaveText('3.60 m');
  await page.getByRole('button', { name: 'Create room' }).click();

  await expect(page.getByTestId('room-screen')).toBeVisible();

  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.

  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();
  const folder = join(box.projects, 'Our flat', 'rooms', 'Living room');
  expect(existsSync(join(folder, 'photos'))).toBe(true);
  expect(roomFile(box.projects, 'Our flat', 'Living room')).toMatchObject({ name: 'Living room', type: 'living', ceilingMm: 2400, shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 } });

  // Calm by default: no lengths on the room screen until a wall is clicked.
  await expect(page.getByTestId('length-A')).toHaveCount(0);
  await page.getByTestId('wall-B').click();
  await expect(page.getByTestId('length-B')).toHaveText('3.60 m');
  // VIEW-06.2: clicking a wall opens Paint for it.
  await expect(page.getByTestId('details').getByRole('heading', { name: 'Paint' })).toBeVisible();
  await expect(page.getByTestId('details').getByRole('button', { name: 'Wall B', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Our flat' }).click();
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
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Room name')).toHaveValue('Study');
  await page.getByLabel('Room name').fill('');
  await expect(page.getByText('Give the room a name to carry on.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByLabel('Room name').fill('Study');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByLabel('Length (walls A and C)')).toHaveValue('3000 mm');
  await expect(page.getByLabel('Width (walls B and D)')).toHaveValue('2800 mm');
  await app.close();
});

test('ROOM-01.2 an unusual size asks "Are you sure?" but is not blocked', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Flat');
  await addRectangleRoom(page, 'Cupboard', '400', '2000');
  await expect(page.getByText('Are you sure? That is an unusual length for a wall.')).toBeVisible();
  await page.getByRole('button', { name: 'Create room' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();
  expect(roomFile(box.projects, 'Flat', 'Cupboard').shape.lengthMm).toBe(400);
  await app.close();
});

test('ROOM-05.1 and APP-02.1: change a wall length, then undo and redo it; the change is saved', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await newProject(page, 'Flat');
  await addRectangleRoom(page, 'Bedroom', '4200', '3600');
  await page.getByRole('button', { name: 'Create room' }).click();
  // VIEW-01.11: the room opens in 3D only; the plan's lengths are checked here.
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: 'Side by side' }).click();

  await page.getByTestId('details').waitFor();
  await page.locator('.room-screen__contents').getByRole('button', { name: 'Wall C' }).click();
  await page.getByText('Wall C measurements').click();
  await page.getByLabel('Length').fill('5 m');
  await page.getByLabel('Length').press('Enter');
  await expect(page.getByTestId('length-C')).toHaveText('5.00 m');
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Bedroom').shape.lengthMm, { timeout: 5000 }).toBe(5000);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('length-C')).toHaveText('4.20 m');
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Bedroom').shape.lengthMm, { timeout: 5000 }).toBe(4200);

  await page.keyboard.press('ControlOrMeta+y');
  await expect(page.getByTestId('length-C')).toHaveText('5.00 m');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByTestId('length-C')).toHaveText('4.20 m');
  await app.close();
});
