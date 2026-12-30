import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, inList, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// J8, the clearer room screen (VIEW-06, APP-11, FIN-10, FIN-01.6, FIN-01.7), from the mockup
// Keerthi approved on 29 December 2026.

const TOOLS = ['add a product', 'paint', 'wallpaper', 'tiles and wood', 'curtains', 'lights', 'doors and sockets', 'photos'];
const roomFile = (box: Sandbox) => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8'));
const setSize = (app: ElectronApplication, w: number, h: number) => app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.setContentSize(s[0]!, s[1]!), [w, h]);

function seed(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  const sample = (id: string, name: string, kind: string) => ({
    id, name, category: 'Finishes', shape: 'box', widthMm: 100, depthMm: 10, heightMm: 100, price: null, notes: '', photos: {}, deleted: false, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
    sample: { kind, widthMm: kind === 'wallpaper' ? 530 : 100, lengthMm: kind === 'wallpaper' ? 10000 : 100, repeatMm: 0, priceFor: kind === 'wallpaper' ? 'roll' : 'piece', perBox: null },
  });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 6, products: [sample('zel', 'Green zellige', 'tile'), sample('sq', 'Squiggle paper', 'wallpaper')] }));
}

async function room(page: Page, things: ('window' | 'door')[] = []) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4000');
  await page.getByLabel('width (walls b and d)').fill('3000');
  if (things.length) await page.getByRole('button', { name: 'next', exact: true }).click();
  for (const thing of things) await page.getByRole('group', { name: 'doors and windows' }).getByRole('button', { name: thing }).click();
  await createNow(page);
  await expect(tool(page, 'add a product')).toBeVisible();
}

test('J8 VIEW-06.1 the tool row is always there; VIEW-06.2 a tool keeps its wall; VIEW-06.3 windows open Curtains, doors offer one; VIEW-06.5 nothing chosen', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page, ['window', 'door']);
  const details = page.getByTestId('details');
  await expect(page.getByRole('toolbar', { name: 'tools' }).getByRole('button')).toHaveText(TOOLS);
  await expect(details).toContainText('pick a tool above, or click a wall, the floor or anything in the room.');

  // With no wall chosen, a tool asks Where?, and picking one there turns the view to it.
  await tool(page, 'tiles and wood').click();
  await expect(tool(page, 'tiles and wood')).toHaveAttribute('aria-pressed', 'true');
  await expect(details).toContainText('pick one here, or click it in the room.');
  await expect(details.getByRole('group', { name: 'where?' }).getByRole('button')).toHaveText(['wall a', 'wall b', 'wall c', 'wall d', 'all walls', 'floor']);
  await details.getByRole('button', { name: 'wall c', exact: true }).click();
  await expect(page.getByTestId('view3d')).toHaveAttribute('data-facing', 'c');
  await expect(inList(page, 'wall c')).toHaveAttribute('aria-pressed', 'true');
  // Another tool, the same wall; another wall, the same tool.
  await tool(page, 'wallpaper').click();
  await expect(details.getByRole('button', { name: 'wall c', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await inList(page, 'wall b').click();
  await expect(tool(page, 'wallpaper')).toHaveAttribute('aria-pressed', 'true');
  await inList(page, 'floor').click();
  await expect(tool(page, 'tiles and wood')).toHaveAttribute('aria-pressed', 'true');

  await inList(page, 'window').click();
  await expect(tool(page, 'curtains')).toHaveAttribute('aria-pressed', 'true');
  await expect(details.getByRole('group', { name: 'where?' }).getByRole('button')).toHaveText([/^window on wall [a-d]$/, /^door on wall [a-d]$/]);
  await page.keyboard.press('Escape');
  await tool(page, 'paint').click();
  await inList(page, 'door').click();
  await expect(details.getByRole('heading', { name: 'door', exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'hang a curtain' }).click();
  await expect(details.getByRole('button', { name: /^door on wall/ })).toHaveAttribute('aria-pressed', 'true');
  // Doors and sockets: three plain choices.
  await tool(page, 'doors and sockets').click();
  for (const name of ['a door or window', 'a fixed feature', 'a socket or light']) await expect(details.getByRole('button', { name })).toBeVisible();
  await app.close();
});

test('FIN-01.6 ready-made colours; FIN-10 on all walls, what is there now, Take it off; FIN-01.7 painting over wallpaper', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page);
  const details = page.getByTestId('details');
  const now = details.getByTestId('now-card');
  await tool(page, 'paint').click();
  await details.getByRole('button', { name: 'wall a', exact: true }).click();
  await expect(now).toContainText('nothing yet');
  await expect(details.getByRole('group', { name: 'ready-made colours' }).getByRole('button')).toHaveCount(12);
  await details.getByRole('button', { name: 'sage', exact: true }).click();
  await expect(now).toContainText('on wall a now');
  await expect(now).toContainText('sage');
  await expect(now).toContainText('matte paint');

  // FIN-10.4: all walls together, one undo step.
  await details.getByRole('button', { name: 'all walls', exact: true }).click();
  await expect(now).toContainText('different on each wall');
  await details.getByRole('button', { name: 'sky', exact: true }).click();
  await expect(now).toContainText('sky');
  await expect.poll(() => Object.values(roomFile(box).paint.walls).map((p) => (p as { name: string }).name)).toEqual(['sky', 'sky', 'sky', 'sky']);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(now).toContainText('different on each wall');

  // FIN-10.3: wallpaper covers the paint; Take it off gives the paint back, then takes the paint.
  await inList(page, 'wall a').click();
  await tool(page, 'wallpaper').click();
  await details.getByRole('button', { name: /Squiggle paper/ }).click();
  await expect(now).toContainText('Squiggle paper');
  await expect(now).toContainText('covers the paint');
  await now.getByRole('button', { name: 'take it off' }).click();
  await expect(page.getByText('taken off. undo brings it back.')).toBeVisible();
  await expect(now).toContainText('sage');
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(now).toContainText('Squiggle paper');

  // FIN-01.3: a covered wall can't be compared until it is taken off. FIN-01.7: a new colour shows at once.
  await tool(page, 'paint').click();
  await details.getByRole('button', { name: 'compare two colours' }).click();
  await expect(page.getByText('take the wallpaper or tiles off this wall first.')).toBeVisible();
  await details.getByRole('button', { name: 'teal', exact: true }).click();
  await expect(page.getByText('Squiggle paper taken off so the paint shows. undo brings it back.')).toBeVisible();
  await expect(now).toContainText('teal');
  await expect.poll(() => roomFile(box).finishes.walls['0']).toBeUndefined();
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(now).toContainText('Squiggle paper');
  await app.close();
});

test('APP-11.2 Home and back; APP-11.3 Library and Settings return to the room with Undo; APP-11.4 named Undo and Redo; APP-11.5 / VIEW-06.6 small windows', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page);
  const details = page.getByTestId('details');
  await tool(page, 'paint').click();
  await details.getByRole('button', { name: 'wall a', exact: true }).click();
  await details.getByRole('button', { name: 'tomato', exact: true }).click();
  for (const [name, back] of [['library', /back/], ['settings', /back/]] as const) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByTestId('room-screen')).toHaveCount(0);
    await page.getByRole('button', { name: back }).click();
    await expect(page.getByTestId('room-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Living room' }).first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'undo', exact: true }).click();
  await expect.poll(() => roomFile(box).paint.walls['0']).toBeUndefined();
  await page.getByRole('button', { name: 'redo', exact: true }).click();
  await expect.poll(() => roomFile(box).paint.walls['0']?.name).toBe('tomato');

  // Small window: every tool and bar button keeps its whole name, on screen, and nothing overlaps.
  await setSize(app, 1024, 700);
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(1024);
  await expect(page.locator('.running-total__project')).toBeHidden();
  await expect(page.getByTestId('running-total')).toContainText('room');
  const buttons = [...TOOLS.map((n) => tool(page, n)), ...['home', 'all rooms', 'undo', 'redo', 'library', 'settings'].map((n) => page.locator('.room-bar').getByRole('button', { name: n, exact: true }))];
  for (const b of buttons) {
    const at = (await b.boundingBox())!;
    expect(at.x + at.width).toBeLessThanOrEqual(1024);
    expect(await b.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator('.room-bar').getByRole('button', { name: 'all rooms', exact: true }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
  await page.getByRole('button', { name: 'open room Living room' }).click();
  await page.getByRole('button', { name: 'home', exact: true }).click();
  await page.getByRole('button', { name: 'open project Flat' }).click();
  await page.getByRole('button', { name: 'home', exact: true }).click();
  await expect(page.getByTestId('home')).toBeVisible();
  await app.close();
});

test('APP-11.1 every button on the room screen has a visible outline or a filled shape', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page, ['window']);
  const plain = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => {
    if (!b.offsetParent || b.closest('nav.room-screen__contents, .find-product__panel, .room-views__switch')) return false;
    // The whole dashed photo box is a button; the outlined one is the words inside it.
    const css = getComputedStyle(b.classList.contains('photo-drop__button') ? b.querySelector('b')! : b);
    return !(parseFloat(css.borderTopWidth) >= 1 && css.borderTopStyle !== 'none');
  }).map((b) => b.getAttribute('aria-label') ?? b.textContent));
  for (const name of TOOLS.slice(1)) {
    await tool(page, name).click();
    expect(await plain(), name).toEqual([]);
  }
  await tool(page, 'paint').click();
  await inList(page, 'wall a').click();
  expect(await plain()).toEqual([]);
  await openFind(page);
  await expect(page.getByRole('dialog', { name: 'add a product' })).toBeVisible();
  await app.close();
});
