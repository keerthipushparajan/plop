import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { onPhoto, type PhotoCamera } from '../../src/core/photo/match';
import { ENOUGH_MARKS, placeOf, spotsFor, type RoomForPhotos } from '../../src/core/photo/spots';
import { createNow, freshSandbox, launchPlop, skipToHome, tool, type Sandbox } from './launch';
import { madeUpPhoto } from './madeUpPhoto';

// J9 (PHOTO-01, REND-03): a before and after for every photo of the room, from where each was taken.

const SIZE = { width: 480, height: 720 };
const door = { id: 'd', kind: 'door', wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2050, sillMm: 0, hinge: 'left', swing: 'in', hidden: false, locked: false, glass: false } as const;
/** An invented hall: three walls, open on the left, a door on wall c. */
const hall: RoomForPhotos = { shape: { kind: 'walls', drawn: true, openSide: true, walls: [{ lengthMm: 3000, cornerDeg: 90 }, { lengthMm: 1700, cornerDeg: 90 }, { lengthMm: 3000, cornerDeg: 90 }] }, ceilingMm: 2700, openings: [door] };
const outside: PhotoCamera = { at: [-1900, -900, 1450], turnDeg: 2, pitchDeg: -4, rollDeg: 1.5, focalPx: 0.68 * SIZE.height };
const inside: PhotoCamera = { at: [150, -750, 1500], turnDeg: -3, pitchDeg: -3, rollDeg: -0.8, focalPx: 0.42 * SIZE.height };

const roomPath = (box: Sandbox) => join(box.projects, 'Flat', 'rooms', 'Hall', 'room.plop.json');
const readRoom = (box: Sandbox) => JSON.parse(readFileSync(roomPath(box), 'utf8'));
const panel = (page: Page) => page.getByTestId('before-after-panel');

/** The hall, with its door typed too short, and its two photos. */
async function hallWithPhotos(page: Page, box: Sandbox) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Hall');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('3000');
  await page.getByLabel('width (walls b and d)').fill('1700');
  await createNow(page);
  await expect(tool(page, 'photos')).toBeVisible();
  await page.getByRole('button', { name: 'all rooms', exact: true }).click();
  const photos = join(box.projects, 'Flat', 'rooms', 'Hall', 'photos');
  mkdirSync(photos, { recursive: true });
  writeFileSync(join(photos, 'outside.png'), madeUpPhoto(hall, outside, SIZE.width, SIZE.height));
  writeFileSync(join(photos, 'inside.png'), madeUpPhoto(hall, inside, SIZE.width, SIZE.height));
  const paint = { hex: '#2F6B4F', name: '', finish: 'matte', coats: 2, coverageM2: 10 };
  writeFileSync(roomPath(box), JSON.stringify({ ...readRoom(box), ...hall, openings: [{ ...door, heightMm: 1650 }], photos: [{ file: 'photos/outside.png' }, { file: 'photos/inside.png' }], paint: { walls: { 1: paint } } }));
  await page.getByText('Hall', { exact: true }).first().click();
  await tool(page, 'photos').click();
  await page.evaluate(() => { (window as { plopTestReveal?: object }).plopTestReveal = { longest: 120, samples: 2 }; });
}

/** Clicks each spot plop. asks for where the camera really sees it; says so when it can't be seen. */
async function markAll(page: Page, camera: PhotoCamera) {
  const stage = page.getByTestId('photo-stage');
  let marked = 0;
  for (const s of spotsFor(hall, 1)) {
    if (marked === ENOUGH_MARKS) break;
    await expect(panel(page).getByRole('heading', { name: 'click the corners.' })).toBeVisible();
    const p = onPhoto(camera, SIZE, placeOf(hall, s.id)!), b = (await stage.boundingBox())!;
    const seen = p && p[0] > 4 && p[1] > 4 && p[0] < SIZE.width - 4 && p[1] < SIZE.height - 4;
    if (seen) { await page.mouse.click(b.x + (p[0] / SIZE.width) * b.width, b.y + (p[1] / SIZE.height) * b.height); marked++; }
    else await panel(page).getByRole('button', { name: "i can't see it" }).click();
  }
  await expect(panel(page).getByRole('heading', { name: 'all marked!' })).toBeVisible();
}
/** One dot of each finished picture, at a place given as shares. */
const dotsAt = (page: Page, x: number, y: number) => page.getByTestId('reveal-compare').locator('img').evaluateAll((all, [u, v]) => (all as HTMLImageElement[]).map((i) => {
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d')!; g.drawImage(i, 0, 0);
  return [...g.getImageData(Math.round(u! * c.width), Math.round(v! * c.height), 1, 1).data.slice(0, 3)];
}), [x, y]);

test('PHOTO-01 REND-03 J9 mark the corners, say what is in front, and get a before and after for every photo', async () => {
  test.setTimeout(180_000);
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 640));
  await hallWithPhotos(page, box);
  await page.getByRole('button', { name: 'before and after', exact: true }).click();
  const list = page.getByRole('navigation', { name: 'photos of this room.' });
  await expect(list.getByRole('button')).toHaveCount(2);

  // PHOTO-01.5 which wall is straight ahead, then the corners, one at a time.
  await panel(page).getByRole('button', { name: 'wall b', exact: true }).click();
  await expect(panel(page).getByText('the back left corner, at the floor').first()).toBeVisible();
  await markAll(page, outside);
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/pm/e1.png' });
  // PHOTO-01.3 the door was typed too short: said plainly, and put right with one press.
  await expect(panel(page).getByText(/^hmm, .+ looks different\.$/)).toBeVisible();
  await panel(page).getByRole('button', { name: /^use 20\d/ }).click();
  await expect(panel(page).getByText('spot on.')).toBeVisible();
  // PHOTO-01.4 a dot pulled away is noticed; one undo puts it back.
  const dot = page.getByRole('button', { name: /^the back left corner, at the floor\./ }), d = (await dot.boundingBox())!;
  await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2);
  await page.mouse.down(); await page.mouse.move(d.x - 60, d.y + 10, { steps: 4 }); await page.mouse.up();
  await expect(panel(page).getByText('one dot looks off.')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(panel(page).getByText('spot on.')).toBeVisible();
  // With the keyboard too.
  await dot.focus(); await page.keyboard.press('Shift+ArrowRight');
  await expect(panel(page).getByText('spot on.')).toBeVisible();
  await panel(page).getByRole('button', { name: 'looks right' }).click();

  // PHOTO-01.6 taken from outside, so it asks what is in front.
  await expect(panel(page).getByRole('heading', { name: "what's in front?" })).toBeVisible();
  expect(await page.getByRole('button', { name: /^edge dot/ }).count()).toBeGreaterThanOrEqual(4);
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/pm/e2.png' });
  await panel(page).getByRole('button', { name: 'looks right' }).click();
  await panel(page).getByRole('button', { name: 'reveal!', exact: true }).click();
  await expect(panel(page).getByRole('heading', { name: 'ta-da!' })).toBeVisible({ timeout: 60_000 });

  if (process.env.SHOTS) { await page.waitForTimeout(2500); await page.screenshot({ path: '/tmp/pm/e3.png' }); }
  // REND-03.1 the same shape as the photo; what was in front is untouched, the new paint is there.
  const sizes = await page.getByTestId('reveal-compare').locator('img').evaluateAll((all) => (all as HTMLImageElement[]).map((i) => [i.naturalWidth, i.naturalHeight]));
  expect(sizes).toEqual([[SIZE.width, SIZE.height], [SIZE.width, SIZE.height]]);
  const [frontBefore, frontAfter] = await dotsAt(page, 0.03, 0.5);
  expect(frontAfter).toEqual(frontBefore);
  const wall = onPhoto(outside, SIZE, [3000, -850, 1500])!, [, painted] = await dotsAt(page, wall[0] / SIZE.width, wall[1] / SIZE.height);
  expect(painted![1]! - painted![0]!).toBeGreaterThan(15);

  // REND-03.3 saved as two pictures, or as one side by side.
  await panel(page).getByRole('button', { name: 'save before and after' }).click();
  await expect(page.getByText(/saved\. both pictures/)).toBeVisible();
  await panel(page).getByRole('button', { name: 'save them side by side' }).click();
  await expect.poll(() => readdirSync(join(box.projects, 'Flat', 'deliverables')).sort()).toEqual(['Hall photo 1, after.png', 'Hall photo 1, before and after.png', 'Hall photo 1, before.png']);

  // REND-03.2 the next photo, this time from inside, so nothing is in front. Designing carries on meanwhile.
  await panel(page).getByRole('button', { name: 'next: photo 2' }).click();
  await panel(page).getByRole('button', { name: 'wall b', exact: true }).click();
  await markAll(page, inside);
  await expect(panel(page).getByText('spot on.')).toBeVisible();
  await panel(page).getByRole('button', { name: 'looks right' }).click();
  await expect(panel(page).getByRole('heading', { name: 'ready when you are.' })).toBeVisible();
  await page.evaluate(() => { (window as { plopTestReveal?: object }).plopTestReveal = { longest: 120, samples: 60 }; });
  await panel(page).getByRole('button', { name: 'reveal!', exact: true }).click();
  await page.getByRole('button', { name: 'carry on designing' }).click();
  await expect(page.getByTestId('before-after')).toBeHidden();
  await expect(page.getByText('ta-da! the before and after of photo 2 is ready.')).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: 'before and after', exact: true }).click();
  await expect(list.getByText('ta-da! ready')).toHaveCount(2);

  // A change to the design marks the pictures as old, and the marks are kept with the room.
  await page.keyboard.press('Escape');
  await tool(page, 'lights').click();
  await page.keyboard.press('ControlOrMeta+z');
  await tool(page, 'photos').click();
  await page.getByRole('button', { name: 'before and after', exact: true }).click();
  await expect(list.getByText('your design changed since')).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => readRoom(box).photos.map((p: { match?: { step: string } }) => p.match?.step)).toEqual(['ready', 'ready']);
  expect(errors).toEqual([]);
  await app.close();
});
