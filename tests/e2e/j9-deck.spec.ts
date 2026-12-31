import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { onPhoto, type PhotoCamera } from '../../src/core/photo/match';
import { ENOUGH_MARKS, placeOf, spotsFor, type RoomForPhotos } from '../../src/core/photo/spots';
import { costSandbox, openFlat, savedJson, savedRoom } from './costProject';
import { launchPlop, openFind, skipToHome, tool } from './launch';
import { madeUpPhoto } from './madeUpPhoto';

// J9 (DECK-01): a PowerPoint deck of how a room came together.

const FILE = 'Living room, how it came together';
const steps = (page: Page) => page.getByTestId('deck-step');
const names = (page: Page) => steps(page).getByRole('button').filter({ hasNotText: /^[↑↓]$/ });
const small = (page: Page) => page.evaluate(() => { (window as { plopTestReveal?: object }).plopTestReveal = { longest: 120, samples: 2 }; });
const openRoom = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^(open )?${name}`) }).first().click();
async function deck(path: string) {
  const zip = await JSZip.loadAsync(readFileSync(path)), slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  const xml = await Promise.all(slides.sort((a, b) => Number(/\d+/.exec(a)![0]) - Number(/\d+/.exec(b)![0])).map((f) => zip.file(f)!.async('string')));
  return { xml, words: xml.map((x) => [...x.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1])), pictures: xml.map((x) => (x.match(/<p:pic>/g) ?? []).length) };
}
async function start(box: ReturnType<typeof costSandbox>) {
  const { app, page } = await launchPlop(box), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 640));
  await skipToHome(page);
  await openFlat(page);
  return { app, page, errors };
}

test('DECK-01.1 DECK-01.3 DECK-01.4 DECK-01.7 J9 a room designed before: put the steps right, add an earlier spot, reword, and make the deck', async () => {
  const box = costSandbox(), { app, page, errors } = await start(box);
  await openRoom(page, 'Living room');
  await page.getByRole('button', { name: 'make a deck' }).click();
  await expect(page.getByText('this is a starting order, not what really happened', { exact: false })).toBeVisible();
  await expect(names(page)).toHaveText(['the empty Living room.', 'new paint.', 'up go the curtains.', 'in goes the Olive velvet sofa.', 'in goes the Oak coffee table.']);

  // DECK-01.3: the table went in before the sofa.
  await page.getByRole('button', { name: 'earlier: in goes the Oak coffee table.' }).click();
  await expect(names(page)).toHaveText(['the empty Living room.', 'new paint.', 'up go the curtains.', 'in goes the Oak coffee table.', 'in goes the Olive velvet sofa.']);

  // And the sofa stood further down first.
  await page.getByRole('button', { name: 'add an earlier spot' }).click();
  const dialog = page.getByRole('dialog', { name: 'where did it stand before?' });
  await expect(dialog.getByRole('button', { name: 'add this step' })).toBeDisabled();
  const sofa = dialog.getByTestId('plan-product'), b = (await sofa.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 60, { steps: 6 });
  await page.mouse.up();
  expect((await sofa.boundingBox())!.y).toBeGreaterThan(b.y + 40);
  await page.keyboard.press('ArrowDown');
  await dialog.getByRole('button', { name: 'add this step' }).click();
  await expect(names(page).nth(5)).toHaveText('the Olive velvet sofa moves.');
  await expect(page.getByTestId('deck-slide').getByText('where it was')).toBeVisible();

  // DECK-01.4: one left out, one in other words, capitals and all.
  await page.getByRole('checkbox', { name: 'use this step: up go the curtains.' }).uncheck();
  await names(page).nth(1).click();
  const title = page.getByLabel('slide title');
  await title.fill('');
  await title.pressSequentially('Sage & paper!');
  await expect(names(page).nth(1)).toHaveText('Sage & paper!');
  await expect(page.getByRole('status').filter({ hasText: 'slide 3 of 7' })).toBeVisible();

  // Nothing in this room is off the screen in a small window.
  const make = page.getByRole('button', { name: 'make the deck' });
  await expect(make).toBeInViewport({ ratio: 1 });
  await small(page);
  await expect(page.getByRole('button', { name: 'cartoon' })).toHaveAttribute('aria-pressed', 'true');
  await make.click();
  await expect(page.getByRole('dialog', { name: 'ta-da! your deck is ready.' })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText(`${FILE}.pptx`, { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'close', exact: true }).click();

  const made = await deck(join(box.flat, 'deliverables', `${FILE}.pptx`));
  expect(made.words.map((w) => w[0])).toEqual(['Living room.', 'the empty Living room.', 'Sage &amp; paper!', 'in goes the Oak coffee table.', 'in goes the Olive velvet sofa.', 'the Olive velvet sofa moves.', 'from this... to this!']);
  // The picture and the plan; a move also has where it was.
  expect(made.pictures).toEqual([2, 2, 2, 2, 2, 3, 2]);

  // DECK-01.7: a second deck never replaces the first, and no pictures are left lying about.
  await make.click();
  await expect(page.getByRole('dialog', { name: 'ta-da! your deck is ready.' })).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press('Escape');
  expect(readdirSync(join(box.flat, 'deliverables')).sort()).toEqual([`${FILE} (2).pptx`, `${FILE}.pptx`].sort());
  expect(readdirSync(join(box.flat, 'rooms', 'Living room')).sort()).toEqual(['photos', 'room.plop.json', 'story.plop.json']);

  // What was changed is still there after coming back to the room, and the room itself didn't change.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('deck')).toHaveCount(0);
  await page.getByRole('button', { name: 'all rooms', exact: true }).click();
  await openRoom(page, 'Living room');
  await page.getByRole('button', { name: 'make a deck' }).click();
  await expect(names(page).nth(1)).toHaveText('Sage & paper!');
  await expect(page.getByRole('checkbox', { name: 'use this step: up go the curtains.' })).not.toBeChecked();
  expect(savedRoom(box.flat, 'Living room').products).toHaveLength(2);
  expect(errors).toEqual([]);
  await app.close();
});

test('DECK-01.2 J9 plop. notes the steps while a room is designed, and forgets what was undone', async () => {
  const box = costSandbox(), empty = { ...savedRoom(box.flat, 'Bedroom'), products: [] };
  writeFileSync(join(box.flat, 'rooms', 'Bedroom', 'room.plop.json'), JSON.stringify(empty));
  const { app, page, errors } = await start(box), storyFile = join(box.flat, 'rooms', 'Bedroom', 'story.plop.json');
  await openRoom(page, 'Bedroom');
  await expect(tool(page, 'photos')).toBeVisible();
  await page.waitForTimeout(1200);
  // Only looking at a room writes nothing.
  expect(existsSync(storyFile)).toBe(false);
  const add = async (name: string) => { await openFind(page); await page.getByRole('option', { name: new RegExp(name) }).click(); };
  await add('Blue bed');
  // Finding its place straight away is part of putting it in.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await add('Oak coffee table');
  await add('Grey linen sofa');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => (existsSync(storyFile) ? savedJson(storyFile).options.first.notes.length : 0), { timeout: 8000 }).toBe(2);
  await page.getByRole('button', { name: 'all rooms', exact: true }).click();
  await openRoom(page, 'Bedroom');
  await page.getByRole('button', { name: 'make a deck' }).click();
  await expect(page.getByText('plop. noted these while you designed.', { exact: false })).toBeVisible();
  await expect(names(page)).toHaveText(['the empty Bedroom.', 'in goes the Blue bed.', 'in goes the Oak coffee table.']);
  await expect(page.getByRole('button', { name: 'add an earlier spot' })).toHaveCount(0);
  expect(readFileSync(storyFile, 'utf8')).not.toContain('data:');
  expect(errors).toEqual([]);
  await app.close();
});

test('DECK-01.5 DECK-01.6 DECK-01.7 J9 each step goes into the room photo, in the background, and can be stopped', async () => {
  test.setTimeout(120_000);
  const box = costSandbox(), size = { width: 480, height: 720 }, dir = join(box.flat, 'rooms', 'Living room');
  const hall: RoomForPhotos = { shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, ceilingMm: 2600, openings: savedRoom(box.flat, 'Living room').openings };
  const camera: PhotoCamera = { at: [300, -3300, 1500], turnDeg: 55, pitchDeg: -4, rollDeg: 0, focalPx: 0.5 * size.height };
  mkdirSync(join(dir, 'photos'), { recursive: true });
  writeFileSync(join(dir, 'photos', 'one.png'), madeUpPhoto(hall, camera, size.width, size.height));
  const marks = spotsFor(hall, 0).flatMap((s) => { const p = onPhoto(camera, size, placeOf(hall, s.id)!); return p && p[0] > 0 && p[1] > 0 && p[0] < size.width && p[1] < size.height ? [{ spot: s.id, x: p[0] / size.width, y: p[1] / size.height }] : []; }).slice(0, ENOUGH_MARKS);
  expect(marks.length).toBeGreaterThan(3);
  writeFileSync(join(dir, 'room.plop.json'), JSON.stringify({ ...savedRoom(box.flat, 'Living room'), schemaVersion: 15, options: { openId: 'first', favouriteId: 'first', list: [{ id: 'first', name: 'option a', design: null }] }, photos: [{ file: 'photos/one.png', match: { facing: 0, marks, skipped: [], step: 'ready', frame: null, empty: null } }] }));
  const { app, page, errors } = await start(box);
  await openRoom(page, 'Living room');
  await page.getByRole('button', { name: 'make a deck' }).click();
  await expect(page.getByRole('button', { name: 'real photo' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText("this photo isn't emptied yet", { exact: false })).toBeVisible();
  await expect(page.getByText('5 pictures, a few minutes each', { exact: false })).toBeVisible();
  await page.evaluate(() => { (window as { plopTestReveal?: object }).plopTestReveal = { longest: 500, samples: 60 }; });
  await page.getByRole('button', { name: 'make the deck' }).click();
  await expect(page.getByText(/^picture 2 of 5$/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'carry on designing' }).click();
  // The room can be used meanwhile, and stopping leaves no file.
  await expect(page.getByTestId('deck')).toHaveCount(0);
  await expect(page.getByText('making your deck')).toBeVisible();
  await tool(page, 'paint').click();
  await page.getByRole('button', { name: 'cancel', exact: true }).click();
  await expect(page.getByText('stopped. the pictures made so far are kept', { exact: false })).toBeVisible();
  expect(existsSync(join(box.flat, 'deliverables'))).toBe(false);
  await tool(page, 'photos').click();
  await page.getByRole('button', { name: 'all rooms', exact: true }).click();
  await openRoom(page, 'Living room');

  await small(page);
  await page.getByRole('button', { name: 'make a deck' }).click();
  await page.getByRole('button', { name: 'make the deck' }).click();
  await expect(page.getByRole('dialog', { name: 'ta-da! your deck is ready.' })).toBeVisible({ timeout: 60_000 });
  const made = await deck(join(box.flat, 'deliverables', `${FILE}.pptx`));
  expect(made.pictures).toEqual([2, 2, 2, 2, 2, 2, 2]);
  expect(made.xml.every((x) => x.includes('<p:fade/>'))).toBe(true);
  expect(errors).toEqual([]);
  await app.close();
});
