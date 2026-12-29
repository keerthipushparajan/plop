import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

// VIEW-01..03 and ROOM-08.2: the 3D view on the room screen.

const roomFile = (projects: string, project: string, room: string) =>
  JSON.parse(readFileSync(join(projects, project, 'rooms', room, 'room.plop.json'), 'utf8'));

/** A 4200 × 3600 room with one window, centred on wall A at eye height (sill 900, 1200 tall). */
async function roomWithWindow(page: Page) {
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
  // VIEW-01.5: the Add a room preview has the 3D view too.
  await expect(page.getByTestId('view3d')).toBeVisible();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
}

test('VIEW-01.11 a room opens showing only the 3D view; VIEW-01.1 the switch shows the plan, the 3D or both; VIEW-02.1 the arrows turn to face the next wall', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await roomWithWindow(page);

  const switcher = page.getByRole('group', { name: 'View', exact: true });
  await expect(switcher.getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('view3d')).toBeVisible();
  await expect(page.getByTestId('wall-A')).toHaveCount(0);
  await switcher.getByRole('button', { name: 'Side by side' }).click();
  await expect(switcher.getByRole('button', { name: 'Side by side' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('view3d')).toBeVisible();
  await expect(page.getByTestId('wall-A')).toBeVisible();

  await switcher.getByRole('button', { name: '2D plan' }).click();
  await expect(page.getByTestId('view3d')).toHaveCount(0);
  await expect(page.getByTestId('wall-A')).toBeVisible();

  await switcher.getByRole('button', { name: '3D', exact: true }).click();
  await expect(page.getByTestId('view3d')).toBeVisible();
  await expect(page.getByTestId('wall-A')).toHaveCount(0);

  const view = page.getByTestId('view3d');
  await expect(view).toHaveAttribute('data-facing', 'A');
  await expect(page.getByTestId('facing')).toHaveText('Facing Wall A');
  await page.getByRole('button', { name: 'Turn right' }).click();
  await expect(view).toHaveAttribute('data-facing', 'B');
  await page.getByRole('button', { name: 'Turn left' }).click();
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect(view).toHaveAttribute('data-facing', 'D');
  await app.close();
});

test('VIEW-03.1 click a window in 3D to select it; ROOM-08.2 drag it in 3D to change its place and height', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await roomWithWindow(page);
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '3D', exact: true }).click();
  const view = page.getByTestId('view3d');
  await expect(view).toHaveAttribute('data-facing', 'A');
  await page.waitForTimeout(600); // let the turn animation settle

  // Facing wall A from eye height, the middle of the picture is the middle of the window.
  const canvas = (await page.getByTestId('view3d-canvas').boundingBox())!;
  const x = canvas.x + canvas.width / 2;
  const y = canvas.y + canvas.height / 2;
  await page.mouse.click(x, y);
  const card = page.getByTestId('details');
  // VIEW-06.3: a window opens Curtains, with its measurements folded underneath.
  await expect(card.getByRole('heading', { name: 'Curtains', exact: true })).toBeVisible();
  await card.getByText('Window measurements').click();
  await expect(card.getByLabel('From the corner')).toHaveValue('1350 mm');

  // Drag up and to the right: further from the left-hand corner, and higher off the floor.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y - 10, { steps: 4 });
  await expect(view.getByRole('status')).toBeVisible();
  await page.mouse.move(x + 40, y - 20, { steps: 4 });
  await page.mouse.up();
  await expect(view.getByRole('status')).toHaveCount(0);

  await expect.poll(() => roomFile(box.projects, 'Flat', 'Living room').openings[0].fromCornerMm, { timeout: 5000 }).toBeGreaterThan(1350);
  const saved = roomFile(box.projects, 'Flat', 'Living room').openings[0];
  expect(saved.sillMm).toBeGreaterThan(900);
  await expect(card.getByLabel('From the corner')).toHaveValue(`${saved.fromCornerMm} mm`);

  // APP-02.1: a 3D drag undoes in one step.
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => roomFile(box.projects, 'Flat', 'Living room').openings[0].fromCornerMm, { timeout: 5000 }).toBe(1350);
  await app.close();
});

test('VIEW-03.2 clicking the ceiling in 3D selects it; VIEW-01.9 Hide ceiling hides it', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await roomWithWindow(page);
  await page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: '3D', exact: true }).click();
  await page.waitForTimeout(600);

  // From eye height the ceiling shows just above the far wall, a little above the middle.
  const canvas = (await page.getByTestId('view3d-canvas').boundingBox())!;
  const top = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height * 0.37 };
  await page.mouse.click(top.x, top.y);
  const row = page.getByRole('navigation', { name: 'In this room' }).getByRole('button', { name: 'Ceiling', exact: true });
  await expect(row).toHaveAttribute('aria-pressed', 'true');

  // The button says what it will do.
  await page.getByRole('button', { name: 'Hide ceiling' }).click();
  await expect(page.getByRole('button', { name: 'Show ceiling' })).toBeVisible();
  // With the ceiling hidden, the same spot is just open air: nothing is selected there.
  await page.keyboard.press('Escape');
  await page.mouse.click(top.x, top.y);
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Show ceiling' }).click();
  await expect(page.getByRole('button', { name: 'Hide ceiling' })).toBeVisible();
  await app.close();
});
