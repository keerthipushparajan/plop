import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, freshSandbox, launchPlop, openFind, skipToHome, tool, type Sandbox } from './launch';

// J9 (REND-04): press reveal!, wait behind the curtain, compare the picture with the design,
// see it from inside and outside, by day and by night, and save it.

const at = '2026-12-30T09:00:00.000Z';
function seedLibrary(box: Sandbox) {
  const lib = join(box.projects, '..', 'PLOP Library');
  mkdirSync(lib, { recursive: true });
  writeFileSync(join(lib, 'library.plop.json'), JSON.stringify({ schemaVersion: 1, products: [
    { id: 'sofa', name: 'Linen sofa', category: 'Seating', shape: 'sofa', widthMm: 2000, depthMm: 900, heightMm: 820, price: { minor: 500000, currency: 'INR' }, from: '', notes: '', settings: [], photos: {}, createdAt: at, updatedAt: at, deleted: false },
  ] }));
}

async function furnishedRoom(page: Page) {
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByLabel('length (walls a and c)').fill('4200');
  await page.getByLabel('width (walls b and d)').fill('3600');
  await page.getByRole('button', { name: 'next', exact: true }).click();
  await page.getByRole('group', { name: 'doors and windows' }).getByRole('button', { name: 'window' }).click();
  await createNow(page);
  await expect(tool(page, 'add a product')).toBeVisible();
  await (await openFind(page)).fill('sofa');
  await page.getByRole('option', { name: /Linen sofa/ }).click();
  await expect(page.getByTestId('details').getByRole('heading', { name: /Linen sofa/ })).toBeVisible();
}
/** A tiny picture, so the test machines don't spend minutes on it. */
const quick = (page: Page, samples = 1) => page.evaluate((n) => { (window as { plopTestReveal?: object }).plopTestReveal = { longest: 160, samples: n }; }, samples);
const button = (page: Page) => page.getByRole('button', { name: 'reveal!', exact: true });
const panel = (page: Page) => page.getByTestId('reveal-panel');
const cut = (page: Page) => page.getByLabel('slide between your design and the picture').evaluate((el) => Number((el as HTMLInputElement).value));
const roomFile = (box: Sandbox) => readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8');

test('REND-04 J9 reveal!, compare, inside and outside, night, save, and back to the room', async () => {
  test.setTimeout(180_000);
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await furnishedRoom(page);
  await quick(page);
  await page.waitForTimeout(1200);
  const before = roomFile(box);

  // REND-04.5 above the 3D view, not above the plan alone.
  await expect(button(page)).toBeVisible();
  // On the right, with the view switch on the left of the same row, in small windows too.
  const place = async (width: number, height: number) => {
    await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setContentSize(w!, h!), [width, height]);
    await page.waitForTimeout(400);
    const me = (await button(page).boundingBox())!, others = (await page.getByRole('button', { name: 'side by side', exact: true }).boundingBox())!, pane = (await page.locator('.room-views').boundingBox())!;
    expect(me.x).toBeGreaterThan(others.x + others.width);
    expect(pane.x + pane.width - me.x - me.width).toBeLessThan(20);
    expect(Math.abs(me.y + me.height / 2 - others.y - others.height / 2)).toBeLessThan(4);
  };
  for (const [w, h] of [[1024, 700], [1024, 640], [1280, 800]] as const) await place(w, h);
  await page.getByRole('button', { name: '2d plan', exact: true }).click();
  await expect(button(page)).toBeHidden();
  await page.getByRole('button', { name: '3d', exact: true }).click();

  await button(page).click();
  await expect(panel(page)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'ta-da!' })).toBeVisible();
  // REND-04.7 both pictures are the same size and the same view.
  const sizes = await page.getByTestId('reveal-compare').locator('img').evaluateAll((all) => (all as HTMLImageElement[]).map((i) => [i.naturalWidth, i.naturalHeight]));
  expect(sizes[0]).toEqual(sizes[1]);
  expect(Math.max(...sizes[0]!)).toBe(160);
  // The picture shows a room, not one flat colour.
  const shades = await page.getByAltText('the same view as a realistic picture').evaluate((img) => {
    const c = document.createElement('canvas'), i = img as HTMLImageElement;
    c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext('2d')!; g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, seen = new Set<number>();
    for (let k = 0; k < d.length; k += 4) seen.add((d[k]! >> 4) * 256 + (d[k + 1]! >> 4) * 16 + (d[k + 2]! >> 4));
    return seen.size;
  });
  expect(shades).toBeGreaterThan(12);

  // REND-04.11 play goes all the way to the picture, smoothly; the line can be moved by hand.
  await expect.poll(() => cut(page)).toBe(35);
  await page.getByRole('button', { name: 'play before to after' }).click();
  await expect.poll(async () => { const c = await cut(page); return c > 5 && c < 95; }, { intervals: [60] }).toBe(true);
  await expect.poll(() => cut(page), { timeout: 10_000 }).toBe(0);
  const b = (await page.getByTestId('reveal-compare').boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(Math.abs((await cut(page)) - 70)).toBeLessThan(5);

  // REND-04.9 a room opens looking in from outside; the other side is one press away.
  await expect(panel(page).getByRole('button', { name: 'from outside' })).toHaveAttribute('aria-pressed', 'true');
  await panel(page).getByRole('button', { name: 'from inside' }).click();
  await expect(panel(page).getByRole('button', { name: 'from inside' })).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  // Already made, so it comes up at once, without the curtain.
  await panel(page).getByRole('button', { name: 'from outside' }).click();
  await expect(panel(page).getByRole('button', { name: 'from outside' })).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
  await panel(page).getByRole('button', { name: 'do it again at night' }).click();
  await expect(panel(page).getByRole('button', { name: 'do it again at midday' })).toBeVisible({ timeout: 60_000 });

  // REND-04.7 saved in renders/, and never over an older one.
  await page.getByRole('button', { name: 'save the picture' }).click();
  await expect(page.getByText(/saved\. it's in this project's renders folder/)).toBeVisible();
  await page.getByRole('button', { name: 'save the picture' }).click();
  await expect.poll(() => readdirSync(join(box.projects, 'Flat', 'renders')).sort()).toEqual(['Living room reveal, outside, night (2).png', 'Living room reveal, outside, night.png']);

  // Back to the room, just as it was.
  await page.getByRole('button', { name: 'back to the room' }).click();
  await expect(page.getByTestId('reveal-compare')).toBeHidden();
  await expect(page.getByTestId('view3d-canvas')).toBeVisible();
  expect(roomFile(box)).toBe(before);
  expect(errors).toEqual([]);
  await app.close();
});

test('REND-04.6 carry on designing, show me when it is ready, and cancel', async () => {
  test.setTimeout(180_000);
  const box = freshSandbox({ welcomeDone: true });
  seedLibrary(box);
  const { app, page } = await launchPlop(box);
  // The smallest window we support, short as well as narrow.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1024, 640));
  await furnishedRoom(page);
  // Slow enough to be caught at work.
  await quick(page, 4000);
  await button(page).click();
  const wait = page.getByRole('group', { name: 'making your picture' });
  await expect(wait.getByRole('button', { name: 'cancel' })).toBeInViewport({ ratio: 1 });
  await wait.getByRole('button', { name: 'cancel' }).click();
  await expect(page.getByText('stopped. your room is just as you left it.')).toBeVisible();
  await expect(wait).toBeHidden();
  await expect(button(page)).toBeEnabled();

  await quick(page, 60);
  await button(page).click();
  await wait.getByRole('button', { name: 'carry on designing' }).click();
  // The room works meanwhile, and nothing interrupts it.
  await tool(page, 'paint').click();
  await expect(page.getByTestId('details').getByRole('heading', { name: 'paint.' })).toBeVisible();
  await expect(page.getByText("ta-da! it's ready.")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('details').getByRole('heading', { name: 'paint.' })).toBeVisible();
  await page.getByRole('button', { name: 'show me', exact: true }).click();
  await expect(panel(page)).toBeVisible({ timeout: 10_000 });
  // Picking a tool goes back to the room.
  await tool(page, 'lights').click();
  await expect(panel(page)).toBeHidden();
  await expect(page.getByTestId('reveal-compare')).toBeHidden();
  await app.close();
});
