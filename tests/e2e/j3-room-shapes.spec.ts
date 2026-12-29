import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, skipToHome } from './launch';

// J3 step 2 with the other shapes: L-shaped (ROOM-02) and wall by wall (ROOM-03).

const roomFile = (projects: string, room: string) => JSON.parse(readFileSync(join(projects, 'Flat', 'rooms', room, 'room.plop.json'), 'utf8'));

async function toShapeStep(page: Page, name: string) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill(name);
  await page.getByRole('button', { name: 'next', exact: true }).click();
}

async function type(page: Page, label: string, value: string) {
  await page.getByRole('textbox', { name: label, exact: true }).fill(value);
  await page.getByRole('textbox', { name: label, exact: true }).press('Tab');
}

test('ROOM-02.1 an L-shaped room: the sides must add up before it can be made', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page, 'Lounge');
  await page.getByRole('button', { name: /l-shaped/ }).click();
  await expect(page.getByTestId('length-f')).toBeVisible();
  await type(page, 'wall a', '3000');
  // A + C no longer equals E, so E is flagged and nothing can be made yet.
  await expect(page.getByText('wall e should be a + c')).toBeVisible();
  await expect(page.getByRole('button', { name: 'next', exact: true })).toBeDisabled();
  await type(page, 'wall e', '4680');
  await expect(page.getByText('wall e should be a + c')).toHaveCount(0);
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  expect(roomFile(box.projects, 'Lounge').shape).toEqual({ kind: 'l-shape', wallsMm: [3000, 1440, 1680, 2160, 4680, 3600] });
  // On the room screen, E follows A + C (ROOM-05.1).
  await page.getByTestId('wall-a').click();
  await page.getByText('wall a measurements').click();
  await page.getByLabel('length').fill('3500');
  await page.getByLabel('length').press('Enter');
  await expect.poll(() => roomFile(box.projects, 'Lounge').shape.wallsMm, { timeout: 5000 }).toEqual([3500, 1440, 1680, 2160, 5180, 3600]);
  await app.close();
});

test('ROOM-03 a room typed wall by wall: gaps, closing them, adding and removing walls', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page, 'Bay room');
  await page.getByRole('button', { name: /wall by wall/ }).click();
  // It starts from the rectangle that was there: four walls, square corners (ROOM-00.2).
  await expect(page.getByTestId('wall-row')).toHaveCount(4);
  await expect(page.getByRole('textbox', { name: 'wall b length' })).toHaveValue('3600 mm');
  await expect(page.getByRole('textbox', { name: 'corner a–b' })).toHaveValue('90°');

  // ROOM-03.3 a small gap can be closed in one click.
  await type(page, 'wall d length', '3590');
  await expect(page.getByText('short of the first corner')).toBeVisible();
  await page.getByRole('button', { name: 'close the gap' }).click();
  await expect(page.getByRole('textbox', { name: 'wall d length' })).toHaveValue('3600 mm');

  // ROOM-03.3 a bigger gap must be fixed by hand; ROOM-03.1 walls can be added and removed.
  await page.getByRole('button', { name: 'add a wall' }).click();
  await expect(page.getByTestId('wall-row')).toHaveCount(5);
  await expect(page.getByText('away from the first corner')).toBeVisible();
  await expect(page.getByRole('button', { name: 'next', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'remove wall e' }).click();
  await expect(page.getByText('away from the first corner')).toHaveCount(0);

  // ROOM-03.2 walls under 100 mm are refused with a reason.
  await type(page, 'wall a length', '50');
  await expect(page.getByText('choose between')).toBeVisible();
  await type(page, 'wall a length', '4200');

  // A five-sided room with a 135° corner cut across one corner.
  await page.getByRole('button', { name: 'add a wall' }).click();
  await type(page, 'wall a length', '3000');
  await type(page, 'corner a–b', '135');
  await type(page, 'wall b length', '1697.06');
  await type(page, 'corner b–c', '135');
  await type(page, 'wall c length', '2400');
  await type(page, 'wall d length', '4200');
  await type(page, 'wall e length', '3600');
  await expect(page.getByText('first corner')).toHaveCount(0);
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  const shape = roomFile(box.projects, 'Bay room').shape;
  expect(shape.kind).toBe('walls');
  expect(shape.walls).toHaveLength(5);
  expect(shape.walls[1]).toEqual({ lengthMm: 1697.1, cornerDeg: 135 });
  await app.close();
});

test('ROOM-03.6 dragging a wall on the plan slides it; the walls either side follow and the typed lengths update', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page, 'Entry');
  const lengthOf = async (label: string) => parseFloat((await page.getByRole('textbox', { name: label, exact: true }).inputValue()).replace(/[^\d.]/g, ''));
  const dragWall = async (letter: string, dx: number, dy: number) => {
    const b = (await page.getByTestId(`wall-${letter}`).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx / 2, b.y + b.height / 2 + dy / 2, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 4 });
    await page.mouse.up();
  };

  // A rectangle: sliding wall B (the right wall) in makes the room shorter.
  const before = await lengthOf('length (walls a and c)');
  await dragWall('b', -60, 0);
  expect(await lengthOf('length (walls a and c)')).toBeLessThan(before);

  // Keerthi's entry space: three walls, one side open.
  await page.getByRole('button', { name: /wall by wall/ }).click();
  await page.getByRole('button', { name: 'remove wall d' }).click();
  await type(page, 'wall a length', '2040');
  await type(page, 'wall b length', '1270');
  await type(page, 'wall c length', '2680');
  await dragWall('b', -60, 0);
  const a = await lengthOf('wall a length'), c = await lengthOf('wall c length');
  expect(a).toBeLessThan(2040);
  expect(c - a).toBeCloseTo(640, 0);
  expect(await lengthOf('wall b length')).toBe(1270);

  // ROOM-03.7: the dotted side can be left open, and the room can then be made.
  await expect(page.getByRole('button', { name: 'create room now' })).toBeDisabled();
  await page.getByRole('button', { name: 'leave this side open' }).click();
  await expect(page.getByText('the dotted side is left open')).toBeVisible();
  await createNow(page);
  await expect(page.getByTestId('room-screen')).toBeVisible();
  // VIEW-01.11: the room opens in 3D only; these checks use the plan too.
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: 'side by side' }).click();
  expect(roomFile(box.projects, 'Entry').shape).toMatchObject({ kind: 'walls', openSide: true });
  await app.close();
});

test('APP-02.5 undo and redo work while adding a room (buttons and Ctrl+Z / Ctrl+Y)', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page, 'Study');
  const length = page.getByRole('textbox', { name: 'length (walls a and c)', exact: true });
  const undoButton = page.getByRole('button', { name: 'undo', exact: true });
  const redoButton = page.getByRole('button', { name: 'redo', exact: true });
  await expect(undoButton).toBeDisabled();
  const before = await length.inputValue();
  await type(page, 'length (walls a and c)', '5000');
  await expect(length).toHaveValue('5000 mm');
  await page.waitForTimeout(800);
  // Switching shape is a step of its own, and comes back with Undo too.
  await page.getByRole('button', { name: /wall by wall/ }).click();
  await expect(page.getByTestId('wall-row')).toHaveCount(4);
  await page.waitForTimeout(800);
  await undoButton.click();
  await expect(length).toHaveValue('5000 mm');
  await undoButton.click();
  await expect(length).toHaveValue(before);
  await redoButton.click();
  await expect(length).toHaveValue('5000 mm');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(length).toHaveValue(before);
  await page.keyboard.press('ControlOrMeta+y');
  await expect(length).toHaveValue('5000 mm');
  await app.close();
});
