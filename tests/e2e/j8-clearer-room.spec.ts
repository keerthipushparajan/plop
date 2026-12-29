import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, inList, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// J8, the clearer room screen (VIEW-06, APP-11, FIN-10, FIN-01.6, FIN-01.7), from the mockup
// Keerthi approved on 29 December 2026.

const TOOLS = ['Add a product', 'Paint', 'Wallpaper', 'Tiles and wood', 'Curtains', 'Lights', 'Doors and sockets', 'Photos'];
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

async function room(page: Page, things: ('Window' | 'Door')[] = []) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4000');
  await page.getByLabel('Width (walls B and D)').fill('3000');
  if (things.length) await page.getByRole('button', { name: 'Next', exact: true }).click();
  for (const thing of things) await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: thing }).click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(tool(page, 'Add a product')).toBeVisible();
}

test('J8 VIEW-06.1 the tool row is always there; VIEW-06.2 a tool keeps its wall; VIEW-06.3 windows open Curtains, doors offer one; VIEW-06.5 nothing chosen', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page, ['Window', 'Door']);
  const details = page.getByTestId('details');
  await expect(page.getByRole('toolbar', { name: 'Tools' }).getByRole('button')).toHaveText(TOOLS);
  await expect(details).toContainText('Pick a tool above, or click a wall, the floor or anything in the room.');

  // With no wall chosen, a tool asks Where?, and picking one there turns the view to it.
  await tool(page, 'Tiles and wood').click();
  await expect(tool(page, 'Tiles and wood')).toHaveAttribute('aria-pressed', 'true');
  await expect(details).toContainText('Pick one here, or click it in the room.');
  await expect(details.getByRole('group', { name: 'Where?' }).getByRole('button')).toHaveText(['Wall A', 'Wall B', 'Wall C', 'Wall D', 'All walls', 'Floor']);
  await details.getByRole('button', { name: 'Wall C', exact: true }).click();
  await expect(page.getByTestId('view3d')).toHaveAttribute('data-facing', 'C');
  await expect(inList(page, 'Wall C')).toHaveAttribute('aria-pressed', 'true');
  // Another tool, the same wall; another wall, the same tool.
  await tool(page, 'Wallpaper').click();
  await expect(details.getByRole('button', { name: 'Wall C', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await inList(page, 'Wall B').click();
  await expect(tool(page, 'Wallpaper')).toHaveAttribute('aria-pressed', 'true');
  await inList(page, 'Floor').click();
  await expect(tool(page, 'Tiles and wood')).toHaveAttribute('aria-pressed', 'true');

  await inList(page, 'Window').click();
  await expect(tool(page, 'Curtains')).toHaveAttribute('aria-pressed', 'true');
  await expect(details.getByRole('group', { name: 'Where?' }).getByRole('button')).toHaveText([/^Window on wall [A-D]$/, /^Door on wall [A-D]$/]);
  await page.keyboard.press('Escape');
  await tool(page, 'Paint').click();
  await inList(page, 'Door').click();
  await expect(details.getByRole('heading', { name: 'Door', exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'Hang a curtain' }).click();
  await expect(details.getByRole('button', { name: /^Door on wall/ })).toHaveAttribute('aria-pressed', 'true');
  // Doors and sockets: three plain choices.
  await tool(page, 'Doors and sockets').click();
  for (const name of ['A door or window', 'A fixed feature', 'A socket or light']) await expect(details.getByRole('button', { name })).toBeVisible();
  await app.close();
});

test('FIN-01.6 ready-made colours; FIN-10 on all walls, what is there now, Take it off; FIN-01.7 painting over wallpaper', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page);
  const details = page.getByTestId('details');
  const now = details.getByTestId('now-card');
  await tool(page, 'Paint').click();
  await details.getByRole('button', { name: 'Wall A', exact: true }).click();
  await expect(now).toContainText('Nothing yet');
  await expect(details.getByRole('group', { name: 'Ready-made colours' }).getByRole('button')).toHaveCount(12);
  await details.getByRole('button', { name: 'Sage', exact: true }).click();
  await expect(now).toContainText('On wall A now');
  await expect(now).toContainText('Sage');
  await expect(now).toContainText('Matte paint');

  // FIN-10.4: all walls together, one undo step.
  await details.getByRole('button', { name: 'All walls', exact: true }).click();
  await expect(now).toContainText('Different on each wall');
  await details.getByRole('button', { name: 'Sky', exact: true }).click();
  await expect(now).toContainText('Sky');
  await expect.poll(() => Object.values(roomFile(box).paint.walls).map((p) => (p as { name: string }).name)).toEqual(['Sky', 'Sky', 'Sky', 'Sky']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(now).toContainText('Different on each wall');

  // FIN-10.3: wallpaper covers the paint; Take it off gives the paint back, then takes the paint.
  await inList(page, 'Wall A').click();
  await tool(page, 'Wallpaper').click();
  await details.getByRole('button', { name: /Squiggle paper/ }).click();
  await expect(now).toContainText('Squiggle paper');
  await expect(now).toContainText('covers the paint');
  await now.getByRole('button', { name: 'Take it off' }).click();
  await expect(page.getByText('Taken off. Undo brings it back.')).toBeVisible();
  await expect(now).toContainText('Sage');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(now).toContainText('Squiggle paper');

  // FIN-01.3: a covered wall can't be compared until it is taken off. FIN-01.7: a new colour shows at once.
  await tool(page, 'Paint').click();
  await details.getByRole('button', { name: 'Compare two colours' }).click();
  await expect(page.getByText('Take the wallpaper or tiles off this wall first.')).toBeVisible();
  await details.getByRole('button', { name: 'Teal', exact: true }).click();
  await expect(page.getByText('Squiggle paper taken off so the paint shows. Undo brings it back.')).toBeVisible();
  await expect(now).toContainText('Teal');
  await expect.poll(() => roomFile(box).finishes.walls['0']).toBeUndefined();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(now).toContainText('Squiggle paper');
  await app.close();
});

test('APP-11.2 Home and back; APP-11.3 Library and Settings return to the room with Undo; APP-11.4 named Undo and Redo; APP-11.5 / VIEW-06.6 small windows', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page);
  const details = page.getByTestId('details');
  await tool(page, 'Paint').click();
  await details.getByRole('button', { name: 'Wall A', exact: true }).click();
  await details.getByRole('button', { name: 'Tomato', exact: true }).click();
  for (const [name, back] of [['Library', /Back/], ['Settings', /Back/]] as const) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByTestId('room-screen')).toHaveCount(0);
    await page.getByRole('button', { name: back }).click();
    await expect(page.getByTestId('room-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Living room' }).first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => roomFile(box).paint.walls['0']).toBeUndefined();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect.poll(() => roomFile(box).paint.walls['0']?.name).toBe('Tomato');

  // Small window: every tool and bar button keeps its whole name, on screen, and nothing overlaps.
  await setSize(app, 1024, 700);
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(1024);
  await expect(page.locator('.running-total__project')).toBeHidden();
  await expect(page.getByTestId('running-total')).toContainText('Room');
  const buttons = [...TOOLS.map((n) => tool(page, n)), ...['Home', 'Flat', 'Undo', 'Redo', 'Library', 'Settings'].map((n) => page.locator('.room-bar').getByRole('button', { name: n, exact: true }))];
  for (const b of buttons) {
    const at = (await b.boundingBox())!;
    expect(at.x + at.width).toBeLessThanOrEqual(1024);
    expect(await b.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator('.room-bar').getByRole('button', { name: 'Flat', exact: true }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Open room Living room' }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'Open project Flat' }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByTestId('home')).toBeVisible();
  await app.close();
});

test('APP-11.1 every button on the room screen has a visible outline or a filled shape', async () => {
  const box = freshSandbox({ welcomeDone: true });
  seed(box);
  const { app, page } = await launchPlop(box);
  await room(page, ['Window']);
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
  await tool(page, 'Paint').click();
  await inList(page, 'Wall A').click();
  expect(await plain()).toEqual([]);
  await openFind(page);
  await expect(page.getByRole('dialog', { name: 'Add a product' })).toBeVisible();
  await app.close();
});
