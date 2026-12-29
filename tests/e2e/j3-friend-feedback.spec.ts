import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { onWall, walls, type Point } from '../../src/core/room/geometry';
import type { RoomShape } from '../../src/core/room/schema';
import { EYE_MM, facingEye, fovFor } from '../../src/view3d/camera';
import { freshSandbox, launchPlop, skipToHome, type Sandbox, tool } from './launch';

// The first feedback from someone other than Keerthi (26 December 2026): beams in the middle of
// the ceiling, clicking a wall to pick it, taking a picture, and which way the room faces.

const shape: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const roomDir = (box: Sandbox) => join(box.projects, 'Flat', 'rooms', 'Living room');
const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(roomDir(box), 'room.plop.json'), 'utf8'));
const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const card = (page: Page) => page.getByTestId('item-card');

async function toShapeStep(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await next(page);
  await page.getByLabel('Length (walls A and C)').fill('4200');
  await page.getByLabel('Width (walls B and D)').fill('3600');
}

/** Where a point of the room (plan x and y, height) shows on screen in 3D, facing wall `face`. */
async function on3D(page: Page, face: number, [x, y]: Point, heightMm: number): Promise<{ x: number; y: number }> {
  const b = (await page.getByTestId('view3d-canvas').boundingBox())!;
  const eye = facingEye(shape, face);
  const look: Point = [eye.target[0] - eye.position[0], eye.target[1] - eye.position[1]];
  const len = Math.hypot(...look);
  const ahead: Point = [look[0] / len, look[1] / len];
  const d: Point = [x - eye.position[0], y - eye.position[1]];
  const depth = d[0] * ahead[0] + d[1] * ahead[1];
  const right = d[0] * ahead[1] - d[1] * ahead[0];
  const half = Math.tan((fovFor(b.width / b.height) * Math.PI) / 360);
  return { x: b.x + b.width / 2 + (right / depth / half) * (b.height / 2), y: b.y + b.height / 2 - ((heightMm - EYE_MM) / depth / half) * (b.height / 2) };
}
/** Clicks a wall in 3D, a quarter of the way along it at 1 m up. */
async function clickWall3D(page: Page, face: number, wall: number) {
  const p = await on3D(page, face, onWall(walls(shape)[wall]!, walls(shape)[wall]!.lengthMm * 0.25), 1000);
  await page.mouse.click(p.x, p.y);
}
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
}
const only = (page: Page, view: string) => page.getByRole('group', { name: 'View', exact: true }).getByRole('button', { name: view }).click();
const mmOf = async (page: Page, label: string) => Number((await card(page).getByLabel(label).inputValue()).replace(/[^\d]/g, ''));

test('FIX-01.3 a beam drags to the middle of the ceiling in 3D and on the plan, and can be typed there', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  await next(page);
  await next(page);
  await page.getByRole('group', { name: 'Fixed features' }).getByRole('button', { name: 'Beam' }).click();
  await expect(card(page).getByLabel('Out from that wall')).toHaveValue('0 mm');

  // In 3D, facing wall A: the beam runs along wall B, on the right. Picked up at its near end, low on its side.
  await only(page, '3D');
  await page.waitForTimeout(300);
  const from = await on3D(page, 0, [3900, -1500], 2250);
  const to = await on3D(page, 0, [2250 - 300, -1500], 2250);
  await drag(page, from, to);
  await expect(page.locator('.view3d__readout')).toContainText('from wall B');
  await page.mouse.up();
  const out = await mmOf(page, 'Out from that wall');
  expect(out).toBeGreaterThan(1850);
  expect(out).toBeLessThan(2050);
  expect(await page.getByTestId('view3d').getAttribute('data-facing')).toBe('A');

  // On the plan it drags back to the wall and out again.
  await only(page, '2D plan');
  const beam = page.locator('[data-testid^="fixed-"]');
  const b = (await beam.boundingBox())!;
  await drag(page, { x: b.x + b.width / 2, y: b.y + b.height * 0.8 }, { x: b.x + b.width / 2 + 600, y: b.y + b.height * 0.8 });
  await page.mouse.up();
  expect(await mmOf(page, 'Out from that wall')).toBe(0);
  await card(page).getByLabel('Out from that wall').fill('1950');
  await card(page).getByLabel('Out from that wall').press('Enter');
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(roomFile(box).fixed[0]).toMatchObject({ kind: 'beam', wall: 1, outMm: 1950 });
  await app.close();
});

test('FIX-01.4 a column drags anywhere in the room in 3D and on the plan, and can be typed there', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  await next(page);
  await next(page);
  await page.getByRole('group', { name: 'Fixed features' }).getByRole('button', { name: 'Column' }).click();
  await expect(card(page).getByLabel('Out from that wall')).toHaveValue('0 mm');
  await only(page, '3D');
  await page.waitForTimeout(300);
  // Facing wall A: it stands against wall B, on the right, in the far corner. Picked up at eye height
  // (where following it on that level would never work), it follows by its foot.
  const foot = await on3D(page, 0, [4000, -200], 0);
  const grab = await on3D(page, 0, [4000, -200], EYE_MM);
  const goal = await on3D(page, 0, [2100, -1200], 0);
  await drag(page, grab, { x: grab.x + goal.x - foot.x, y: grab.y + goal.y - foot.y });
  await expect(page.locator('.view3d__readout')).toContainText('Along wall B');
  await page.mouse.up();
  const out = await mmOf(page, 'Out from that wall');
  expect(out).toBeGreaterThan(1850);
  expect(out).toBeLessThan(1950);
  const along = await mmOf(page, 'From the corner');
  expect(along).toBeGreaterThan(950);
  expect(along).toBeLessThan(1050);

  // On the plan it drags back against the wall; typed past the opposite wall, it stops there.
  await only(page, '2D plan');
  const column = page.locator('[data-testid^="fixed-"]');
  const b = (await column.boundingBox())!;
  await drag(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, { x: b.x + b.width / 2 + 600, y: b.y + b.height / 2 });
  await page.mouse.up();
  expect(await mmOf(page, 'Out from that wall')).toBe(0);
  await card(page).getByLabel('Out from that wall').fill('9000');
  await card(page).getByLabel('Out from that wall').press('Enter');
  await expect(card(page).getByLabel('Out from that wall')).toHaveValue('3800 mm');
  await card(page).getByLabel('Out from that wall').fill('1900');
  await card(page).getByLabel('Out from that wall').press('Enter');
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(roomFile(box).fixed[0]).toMatchObject({ kind: 'column', wall: 1, outMm: 1900 });
  await app.close();
});

test('FIX-01.5 Centre it puts a beam in the middle of the ceiling, as one undo step', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  await next(page);
  await next(page);
  await page.getByRole('group', { name: 'Fixed features' }).getByRole('button', { name: 'Beam' }).click();
  // Quick changes in a row are one undo step while adding a room (APP-02.5), so pause as a person would.
  await page.waitForTimeout(800);
  await card(page).getByRole('button', { name: 'Centre it' }).click();
  await expect(card(page).getByLabel('From the corner')).toHaveValue('300 mm');
  await expect(card(page).getByLabel('Out from that wall')).toHaveValue('1950 mm');
  await expect(card(page)).toContainText('In the middle.');
  await expect(card(page).getByRole('button', { name: 'Centre it' })).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(card(page).getByLabel('Out from that wall')).toHaveValue('0 mm');
  await card(page).getByRole('button', { name: 'Centre it' }).click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(roomFile(box).fixed[0]).toMatchObject({ kind: 'beam', wall: 1, fromCornerMm: 300, outMm: 1950 });
  await app.close();
});

test('ROOM-08.7 clicking a wall in 3D or on the plan picks it in the form', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  await next(page);
  await next(page);
  await only(page, '3D');
  await page.getByRole('group', { name: 'Fixed features' }).getByRole('button', { name: 'Radiator' }).click();
  await expect(card(page).getByLabel('Wall', { exact: true })).toHaveValue('1');
  // Facing wall A, wall D is on the left. The view then turns to the wall just picked (VIEW-02.2).
  await clickWall3D(page, 0, 3);
  await expect(card(page).getByLabel('Wall', { exact: true })).toHaveValue('3');
  await expect(card(page)).toHaveClass(/is-selected/);
  await expect(page.getByTestId('view3d')).toHaveAttribute('data-facing', 'D');
  // The same on the plan.
  await only(page, '2D plan');
  await page.getByTestId('wall-A').click();
  await expect(card(page).getByLabel('Wall', { exact: true })).toHaveValue('0');

  // With nothing selected, a clicked wall is where the next thing goes.
  await next(page);
  await page.getByTestId('wall-B').click();
  await expect(page.getByText('Wall B is picked.')).toBeVisible();
  await page.getByRole('group', { name: 'Sockets and lights' }).getByRole('button', { name: 'Power socket' }).click();
  await expect(card(page).getByLabel('Wall', { exact: true })).toHaveValue('1');
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(roomFile(box).fixed[0]).toMatchObject({ kind: 'radiator', wall: 0 });
  await app.close();
});

test('ROOM-08.8 in a finished room, clicking a wall picks it in the open Wall list', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  await next(page);
  await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: 'Window' }).click();
  await next(page);
  await page.getByRole('group', { name: 'Fixed features' }).getByRole('button', { name: 'Radiator' }).click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  const wallList = page.getByLabel('Wall', { exact: true });
  const toast = page.getByTestId('toast');

  // In 3D, facing wall A with its window open: wall D, on the left, is picked for it.
  await only(page, '3D');
  // VIEW-06.3: a window opens Curtains; its Wall list is in its measurements.
  await page.getByRole('button', { name: 'Window', exact: true }).click();
  await page.getByText('Window measurements').click();
  await expect(wallList).toHaveValue('0');
  await page.waitForTimeout(600);
  await clickWall3D(page, 0, 3);
  await expect(wallList).toHaveValue('3');
  await expect(toast).toHaveText('Window is now on wall D. Undo puts it back.');
  await expect(page.getByTestId('view3d')).toHaveAttribute('data-facing', 'D');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(wallList).toHaveValue('0');

  // On the plan too. The wall it's already on opens as usual.
  await only(page, '2D plan');
  await page.getByTestId('wall-B').click();
  await expect(wallList).toHaveValue('1');
  await expect.poll(() => roomFile(box).openings[0].wall).toBe(1);
  // Clicked near its end: the window and the radiator cover the rest.
  const b = (await page.getByTestId('wall-B').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.92);
  await expect(page.getByTestId('details').getByRole('heading', { name: 'Paint' })).toBeVisible();
  await expect(page.getByTestId('details').getByRole('button', { name: 'Wall B', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // A locked radiator stays put and says why; unlocked, it moves.
  await page.getByRole('button', { name: 'Radiator', exact: true }).first().click();
  await page.getByTestId('wall-C').click();
  await expect(toast).toContainText('Radiator is locked.');
  await expect(wallList).toHaveValue('1');
  await page.getByRole('button', { name: 'Unlock to move' }).click();
  await page.getByTestId('wall-C').click();
  await expect(wallList).toHaveValue('2');

  // Lights: Which way does it face? asks about the clicked wall.
  await tool(page, 'Lights').click();
  await page.getByTestId('wall-D').click();
  await expect(page.getByTestId('direction').getByLabel('Wall', { exact: true })).toHaveValue('3');

  // With the window's measurements folded, a wall click opens the wall, and doesn't move the window.
  const was = roomFile(box).openings[0].wall;
  await page.getByRole('button', { name: 'Window', exact: true }).click();
  await page.getByText('Window measurements').click();
  await page.getByTestId('wall-D').click();
  await expect(tool(page, 'Paint')).toHaveAttribute('aria-pressed', 'true');
  expect(roomFile(box).openings[0].wall).toBe(was);
  await app.close();
});

test('ROOM-09 which way the room faces, asked while adding the room and used by the daylight, glass doors too', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  const field = page.getByTestId('direction');
  await expect(field).toContainText('Not set yet');
  // Any wall can be answered for: click it in the preview, or pick it in the list.
  await page.getByTestId('wall-C').click();
  await expect(field.getByLabel('Wall', { exact: true })).toHaveValue('2');
  await field.getByRole('button', { name: 'Wall C faces west' }).click();
  await expect(field).toContainText('Wall A faces east, Wall B faces south, Wall C faces west, Wall D faces north.');
  await expect(page.getByTestId('north-arrow')).toHaveAttribute('data-turn', '270');
  await next(page);
  // OPEN-01.3: a balcony door.
  await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: 'Door' }).click();
  await card(page).getByText('Glass or balcony').click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  expect(roomFile(box)).toMatchObject({ wallAFacesDeg: 90, openings: [{ kind: 'door', glass: true, wall: 2 }] });

  // On the room screen it's in Lights, which counts the glass door.
  await tool(page, 'Lights').click();
  await expect(page.getByTestId('direction')).toContainText('Wall C faces west');
  await expect(page.getByTestId('facing-note')).toContainText('Door on wall C faces west.');
  await app.close();
});

test('ROOM-06.3 take a picture while adding a room; it is saved with the room', async () => {
  const box: Sandbox = { ...freshSandbox({ welcomeDone: true }), camera: true };
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  for (let i = 0; i < 4; i++) await next(page);
  await page.getByRole('button', { name: 'Take a picture' }).click();
  const dialog = page.getByRole('dialog', { name: 'Take a picture' });
  await expect(dialog.getByTestId('camera')).toHaveAttribute('data-on', 'true', { timeout: 15_000 });
  await dialog.getByRole('button', { name: 'Take picture' }).click();
  await expect(dialog.getByText('1 picture added.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('photo-thumb').locator('img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Create room', exact: true }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  const { photos } = roomFile(box);
  expect(photos).toHaveLength(1);
  expect(photos[0].file).toMatch(/^photos\/Camera \d{4}-\d\d-\d\d /);
  expect(existsSync(join(roomDir(box), photos[0].file))).toBe(true);
  // Only the camera is allowed: never the microphone.
  expect(await page.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'allowed', () => 'refused'))).toBe('refused');
  await app.close();
});

test('ROOM-06.3 says so plainly when there is no camera', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await toShapeStep(page);
  for (let i = 0; i < 4; i++) await next(page);
  // Test machines may or may not have a camera, so this one pretends there is none.
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError')); });
  await page.getByRole('button', { name: 'Take a picture' }).click();
  await expect(page.getByRole('alert')).toContainText("can't find a camera");
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await app.close();
});
