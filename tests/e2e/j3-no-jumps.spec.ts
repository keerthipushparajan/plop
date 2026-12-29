import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { createNow, freshSandbox, inList, launchPlop, skipToHome, tool } from './launch';

// APP-11.6: Keerthi, 29 December 2026: choosing "Out of the room" for a door scrolled the page down
// to a blank space. Each option hides a real radio button; those must stay inside their panel.

/** Resizes the window and waits for the page to follow. A small screen (GitHub's Mac) caps the size, so wait for the size the window really got. */
async function resizeTo(app: ElectronApplication, page: Page, w: number, h: number) {
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.setContentSize(s[0]!, s[1]!), [w, h]);
  await expect.poll(async () => {
    const real = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getContentSize());
    const seen = await page.evaluate(() => [window.innerWidth, window.innerHeight]);
    return real[0]! <= w && real[1]! <= h && real.join() === seen.join();
  }).toBe(true);
}
const page0 = (page: Page) => page.evaluate(() => ({ scrolled: document.scrollingElement!.scrollTop, spare: document.scrollingElement!.scrollHeight - window.innerHeight }));

/** Picks every option in every row of choices, by mouse and by keyboard; the page must stay put. */
async function pickEverything(page: Page, where: Locator) {
  const options = where.locator('.choice__option');
  const count = await options.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const name = await options.nth(i).textContent();
    await options.nth(i).click();
    await expect(options.nth(i), name!).toHaveAttribute('data-checked', 'true');
    expect(await page0(page), `after ${name}`).toEqual({ scrolled: 0, spare: 0 });
    await page.keyboard.press('ArrowRight');
    expect(await page0(page), `after the arrow key on ${name}`).toEqual({ scrolled: 0, spare: 0 });
  }
}

test('APP-11.6 choosing how a door opens, or any other option, never scrolls the page', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4000');
  await page.getByLabel('width (walls b and d)').fill('3000');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  const adds = page.getByRole('group', { name: 'doors and windows' });
  for (const thing of ['door', 'door', 'window']) await adds.getByRole('button', { name: thing }).click();
  for (const [w, h] of [[1280, 800], [1024, 640]] as const) {
    await resizeTo(app, page, w, h);
    await pickEverything(page, page.locator('.add-room__form'));
  }

  await createNow(page);
  await expect(tool(page, 'add a product')).toBeVisible();
  await inList(page, /door/i).first().click();
  for (const [w, h] of [[1280, 800], [1024, 640]] as const) {
    await resizeTo(app, page, w, h);
    await pickEverything(page, page.getByTestId('details'));
  }
  // The other tools, with their long panels and hidden labels.
  for (const name of ['paint', 'wallpaper', 'tiles and wood', 'curtains', 'lights', 'doors and sockets', 'photos']) {
    await tool(page, name).click();
    expect(await page0(page), name).toEqual({ scrolled: 0, spare: 0 });
  }
  await app.close();
});
