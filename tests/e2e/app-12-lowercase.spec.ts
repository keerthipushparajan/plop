import { expect, test, type Page } from '@playwright/test';
import { createNow, freshSandbox, inList, launchPlop, openFind, skipToHome, tool } from './launch';

// APP-12: walks the main screens with lowercase names typed in, so any capital left on screen is plop.'s own.

/** Currency codes, colour codes, units and the real folder name keep their capitals. */
const NOT_WORDS = /\b(INR|GBP|USD|EUR|AUD|CAD|NZD|SGD|AED|SAR|LKR|MYR|ZAR|CHF|SEK|JPY)\b|(A|C|NZ|S)\$|\b(Rs|RM|R)\b|#[0-9A-F]{6}|\b(KB|MB|GB|TB)\b|\d+ ?K\b|\d L\b|PLOP Projects/g;

const capitals = (page: Page) => page.evaluate((allowed) => {
  const found = new Set<string>();
  const check = (words: string | null) => { if (words && /\p{Lu}/u.test(words.replace(new RegExp(allowed, 'g'), ''))) found.add(words.trim()); };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement!;
    // Where things are kept on this computer is shown as it is.
    if (el.closest('script, style, [data-testid="folder-preview"], [data-testid="projects-folder"]')) continue;
    if (getComputedStyle(el).textTransform === 'uppercase' && !el.closest('.paint__hex')) found.add(`shown in capitals: ${n.textContent}`);
    check(n.textContent);
  }
  for (const el of document.querySelectorAll('*')) for (const a of ['aria-label', 'title', 'placeholder', 'alt']) check(el.getAttribute(a));
  return [...found];
}, NOT_WORDS.source);

test('APP-12.1 no capital letters on any main screen, apart from what the user types', async () => {
  test.setTimeout(150_000);
  const { app, page } = await launchPlop(freshSandbox());
  const calm = async (where: string) => expect(await capitals(page), where).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: "let's go" })).toBeVisible({ timeout: 15_000 });
  await calm('welcome');
  await page.getByRole('button', { name: "let's go" }).click();
  await expect(page.getByRole('button', { name: 'new project' }).first()).toBeVisible();
  await calm('home, empty');
  await page.getByRole('button', { name: 'settings' }).click();
  await expect(page.getByLabel('narrowest comfortable walkway')).toBeVisible();
  await calm('settings');
  await page.getByRole('button', { name: '← back' }).click();
  await page.getByRole('button', { name: 'library' }).click();
  await calm('library, empty');
  await page.getByRole('button', { name: 'add product' }).first().click();
  for (const step of ['photos', 'shape and size', 'price and details', 'notes']) {
    await expect(page.getByRole('heading', { name: step })).toBeVisible();
    if (step === 'price and details') await page.getByLabel('name', { exact: true }).fill('velvet armchair');
    await calm(`add product: ${step}`);
    if (step !== 'notes') await page.getByRole('button', { name: 'next', exact: true }).click();
  }
  await page.getByRole('button', { name: 'save to library' }).click();
  await expect(page.getByTestId('toast')).toContainText('plop.');
  await calm('library');
  await page.getByRole('button', { name: 'add many' }).click();
  await calm('add many');
  await page.getByRole('button', { name: 'cancel' }).first().click();
  await page.getByRole('button', { name: 'back', exact: true }).first().click();

  await page.getByRole('button', { name: 'new project' }).first().click();
  await page.getByLabel("what's this place called?").fill('flat');
  await calm('new project');
  await page.getByRole('button', { name: 'create project' }).click();
  await calm('project, empty');
  await page.getByRole('button', { name: 'project details' }).click();
  await calm('project details');
  await page.getByRole('button', { name: 'cancel' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await calm('add a room: name');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await calm('add a room: shape');
  for (const step of ['doors and windows', 'fixed features', 'sockets and lights']) {
    await page.getByRole('button', { name: 'next', exact: true }).click();
    const adds = page.getByRole('group', { name: step }).getByRole('button');
    for (let i = 0; i < await adds.count(); i++) await adds.nth(i).click();
    await calm(`add a room: ${step}`);
  }
  await createNow(page);
  await expect(tool(page, 'paint')).toBeVisible();
  await calm('the room');
  for (const name of ['paint', 'wallpaper', 'tiles and wood', 'curtains', 'lights', 'doors and sockets', 'photos']) {
    await tool(page, name).click();
    await calm(name);
  }
  await openFind(page);
  await calm('add a product');
  await page.getByRole('option', { name: /velvet armchair/ }).click();
  await inList(page, 'list with links').click();
  await expect(page.getByTestId('product-list-text')).toContainText('velvet armchair');
  await calm('list with links');
  await page.getByRole('dialog').getByRole('button', { name: 'copy list' }).click();
  await expect(page.getByTestId('toast')).toContainText('copied.');
  await calm('list copied');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'side by side' }).click();
  for (const part of ['door', 'window', 'archway', 'radiator', 'power socket', 'light point', 'wall a', 'floor']) {
    await page.getByRole('navigation', { name: 'in this room' }).getByRole('button', { name: new RegExp(`^${part}`) }).first().click();
    await calm(part);
  }
  await page.locator('.room-bar').getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: /^more for/ }).click();
  await calm('room card menu');
  await page.getByRole('menuitem', { name: 'details' }).click();
  await calm('room details');
  await app.close();
});

test('APP-12.2 names the user types keep their capitals', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Mum & Dad’s Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await expect(page.getByRole('heading', { name: 'Mum & Dad’s Flat', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('TV Room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await createNow(page);
  await expect(page.locator('.room-bar')).toContainText('TV Room');
  await app.close();
});
