import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';
import { BUSY, png, writeBusyPhoto } from './testPhoto';

// A tiny real PNG (2 × 2 pixels), so the photo preview has something to read.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';

// J5 Add products to the library: photos, size, price, notes, then the card in the library.
test('J5 add a product from a photo; PROD-01.2 the photo is copied; PROD-01.4 notes pick settings; PROD-03 it shows as a card', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photo = join(box.appData, '..', 'Floor lamp.png');
  writeFileSync(photo, Buffer.from(PNG, 'base64'));
  const { app, page } = await launchPlop({ ...box, photos: [photo] });
  await skipToHome(page);

  await page.getByRole('button', { name: 'library' }).click();
  await expect(page.getByText('nothing here... yet.')).toBeVisible();
  await page.getByRole('button', { name: 'add product' }).click();

  // Step 1: photos
  await page.getByRole('button', { name: 'browse for the front photo' }).click();
  await expect(page.getByRole('button', { name: 'remove the front photo' })).toBeVisible();
  await page.getByRole('button', { name: 'next' }).click();

  // Step 2: shape and size (PROD-02.5: the preview has the 1.7 m person)
  await page.getByRole('button', { name: 'round' }).click();
  await page.getByLabel('width').fill('400');
  await page.getByLabel('depth').fill('400');
  await page.getByLabel('height').fill('1.5 m');
  await expect(page.getByRole('img', { name: /1500 mm high, beside a 1.7 metre person/ })).toBeVisible();
  await page.getByRole('button', { name: 'next' }).click();

  // Step 3: price and details
  await expect(page.getByRole('button', { name: 'next' })).toBeDisabled();
  // VIEW-05.13: the name's words pick the category until one is picked by hand.
  await page.getByLabel('name').fill('Leopard side table');
  await expect(page.getByLabel('category')).toHaveValue('Tables');
  await page.getByLabel('name').fill('Paper floor lamp');
  await expect(page.getByLabel('category')).toHaveValue('Lighting');
  await page.getByLabel('category').selectOption('Lighting');
  await page.getByLabel('price').fill('7,200');
  await page.getByRole('button', { name: 'next' }).click();

  // Step 4: notes (PROD-01.4)
  await page.getByLabel('notes').fill('Warm light, soft glow, not harsh');
  await expect(page.getByText(/picked from your notes: needs power, warm 2700k, soft glow/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'warm 2700k' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'cool 4000k+' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'save to library' }).click();

  const card = page.getByTestId('product-card');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Paper floor lamp');
  await expect(card).toContainText('400 mm × 400 mm × 1500 mm');
  await expect(card).toContainText('₹7,200.00');
  await expect(card.locator('img')).toBeVisible();

  const library = join(box.projects, '..', 'PLOP Library');
  const saved = JSON.parse(readFileSync(join(library, 'library.plop.json'), 'utf8'));
  expect(saved.products[0]).toMatchObject({ name: 'Paper floor lamp', shape: 'round', heightMm: 1500, price: { minor: 720000, currency: 'INR' }, photos: { front: 'photos/Floor lamp.png' } });
  expect(saved.products[0].settings).toEqual(expect.arrayContaining(['power', 'warm', 'soft']));
  expect(existsSync(join(library, 'photos', 'Floor lamp.png'))).toBe(true);
  expect(existsSync(photo)).toBe(true);
  await app.close();
});

test('PROD-03.2 search and category filter; PROD-03.5 duplicate, edit and delete with Undo', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();

  const add = async (name: string, category: string) => {
    await page.getByRole('button', { name: 'add product' }).click();
    await page.getByRole('button', { name: 'price and details' }).click();
    await page.getByLabel('name').fill(name);
    await page.getByLabel('category').selectOption(category);
    await page.getByRole('button', { name: 'notes' }).click();
    await page.getByRole('button', { name: 'save to library' }).click();
    await expect(page.getByTestId('product-card').filter({ hasText: name })).toBeVisible();
  };
  await add('Linen sofa', 'Seating');
  await add('Oak coffee table', 'Tables');

  await page.getByLabel('search the library').fill('oak');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByLabel('search the library').fill('');
  await page.getByRole('group', { name: 'category' }).getByRole('button', { name: 'seating' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('group', { name: 'category' }).getByRole('button', { name: 'all' }).click();

  await page.getByRole('button', { name: 'more for Linen sofa' }).click();
  await page.getByRole('menuitem', { name: 'duplicate' }).click();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Linen sofa (copy)' })).toBeVisible();

  await page.getByRole('button', { name: 'more for Linen sofa (copy)' }).click();
  await page.getByRole('menuitem', { name: 'edit' }).click();
  await page.getByRole('button', { name: 'price and details' }).click();
  await page.getByLabel('name').fill('Green sofa');
  await page.getByRole('button', { name: 'notes' }).click();
  await page.getByRole('button', { name: 'save changes' }).click();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Green sofa' })).toBeVisible();

  await page.getByRole('button', { name: 'more for Green sofa' }).click();
  await page.getByRole('menuitem', { name: 'delete from library' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(2);
  await page.getByRole('button', { name: 'undo' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(3);
  await app.close();
});

test('PROD-01.9 a picture copied from a web page or app can be pasted into the photos with Ctrl+V', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  await expect(page.getByText(/then press (ctrl\+v|⌘v) to paste it in/)).toBeVisible();
  // A copied picture arrives as a file with no path on the computer.
  const paste = (type: string) => page.evaluate(async ({ png, type }) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], 'image.png', { type }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  }, { png: PNG, type });
  await paste('image/png');
  await expect(page.getByRole('button', { name: 'remove the front photo' })).toBeVisible();
  // The next paste fills the next empty slot.
  await paste('image/png');
  await expect(page.getByRole('button', { name: 'remove the side photo' })).toBeVisible();
  await app.close();
});

test('PROD-01.10 click a photo box to choose where the next photo is pasted, in any order', async () => {
  const box = freshSandbox({ welcomeDone: true });
  box.photos = [join(box.appData, 'chosen.png')];
  writeFileSync(box.photos[0]!, Buffer.from(PNG, 'base64'));
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  const slot = (name: string) => page.getByRole('button', { name, exact: true });
  const remove = (angle: string) => slot(`remove the ${angle} photo`);
  // The real clipboard and the real keys, as Keerthi does it.
  const copy = (picture: string) => app.evaluate(({ clipboard, ClipboardItem }, data) => clipboard.write([new ClipboardItem({ 'image/png': new Blob([Buffer.from(data, 'base64')], { type: 'image/png' }) })]), picture);
  await copy(PNG);
  const paste = () => page.keyboard.press('ControlOrMeta+v');

  // The front box is ready to start with. Clicking another picks it, and opens nothing.
  await expect(slot('paste the front photo here')).toHaveAttribute('aria-pressed', 'true');
  await slot('paste the back photo here').click();
  await expect(slot('paste the back photo here')).toHaveAttribute('aria-pressed', 'true');
  await expect(slot('paste the front photo here')).toHaveAttribute('aria-pressed', 'false');
  await expect(remove('back')).toHaveCount(0);
  await paste();
  await expect(remove('back')).toBeVisible();
  await expect(remove('front')).toHaveCount(0);

  // Then the first empty box is ready again; top can go before side.
  await expect(slot('paste the front photo here')).toHaveAttribute('aria-pressed', 'true');
  await slot('paste the top photo here').click();
  await paste();
  await expect(remove('top')).toBeVisible();
  await paste();
  await expect(remove('front')).toBeVisible();
  await expect(remove('side')).toHaveCount(0);

  // Browsing is a button in the picked box.
  await slot('browse for the side photo').click();
  await expect(remove('side')).toBeVisible();

  // All full: a paste changes nothing and says what to do; a clicked box is replaced.
  await paste();
  await expect(page.getByText('all four boxes are full.')).toBeVisible();
  const picture = () => slot('replace the side photo').locator('img').getAttribute('src');
  const before = await picture();
  await copy(png(40, 40, () => [200, 60, 50]).toString('base64'));
  await slot('replace the side photo').click();
  await expect(page.getByText('all four boxes are full.')).toHaveCount(0);
  await paste();
  await expect.poll(picture).not.toBe(before);

  // × still takes a photo out, and that box is then the ready one.
  await remove('back').click();
  await expect(slot('paste the back photo here')).toHaveAttribute('aria-pressed', 'true');
  await app.close();
});

test('PROD-02.6 a Mirror shape; PROD-02.7 a new category made in Add product, shown in the library, renamed and removed', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  await page.getByRole('button', { name: 'next' }).click();

  for (const shape of ['mirror', 'wall art', 'plant', 'cushion']) await expect(page.getByRole('button', { name: shape, exact: true })).toBeVisible();
  // FIN-09.14: curtains are made from fabric, so Curtain is no longer a shape to pick.
  await expect(page.getByRole('button', { name: 'curtain', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'mirror', exact: true }).click();
  // VIEW-05.15: a small turning cartoon of the product sits in the preview.
  await expect(page.getByRole('img', { name: 'how this product will look in your room, turning slowly' }).locator('canvas')).toBeVisible();
  await page.getByLabel('width').fill('600');
  await page.getByLabel('depth').fill('30');
  await page.getByLabel('height').fill('900');
  await page.getByRole('button', { name: 'next' }).click();

  await page.getByLabel('name').fill('Arched mirror');
  await expect(page.getByLabel('category')).toHaveValue('Decor');
  await page.getByLabel('category').selectOption({ label: '+ new category…' });
  await page.getByLabel('category').fill('decor');
  await page.getByRole('button', { name: 'add', exact: true }).click();
  await expect(page.getByText('that category is already there')).toBeVisible();
  await page.getByLabel('category').fill('Hallway');
  await page.getByRole('button', { name: 'add', exact: true }).click();
  await expect(page.getByLabel('category')).toHaveValue('Hallway');
  await page.getByRole('button', { name: 'next' }).click();
  await page.getByRole('button', { name: 'save to library' }).click();

  await expect(page.getByTestId('product-card')).toContainText('Arched mirror');
  await page.getByRole('button', { name: 'Hallway' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'rename' }).click();
  await page.getByLabel('new name for this category').fill('Entry');
  await page.getByRole('button', { name: 'save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entry' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'remove category' }).click();
  await expect(page.getByText('its 1 product move to other')).toBeVisible();
  await page.getByRole('button', { name: 'remove category' }).click();
  await expect(page.getByRole('button', { name: 'Entry' })).toHaveCount(0);
  await page.getByRole('button', { name: 'other', exact: true }).click();
  await expect(page.getByTestId('product-card')).toContainText('Arched mirror');
  await app.close();
});

test('PROD-05 Add many products: 22 photos become 22 rows on one page, more photos per row, names from files, one button adds them all', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const names = ['arched-brass-mirror', 'leopard_side_table', 'Linen sofa', 'IMG_2041', ...Array.from({ length: 18 }, (_, i) => `chair-${i + 1}`)];
  const photos = names.map((n, i) => {
    const file = join(box.appData, '..', `${n}.png`);
    // Each picture different, so none is taken as a copy of another.
    const png = Buffer.from(PNG, 'base64');
    writeFileSync(file, Buffer.concat([png, Buffer.from([i])]));
    return file;
  });
  const { app, page } = await launchPlop({ ...box, photos });
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add many' }).click();
  await page.getByRole('button', { name: 'pick photos' }).click();

  const rows = page.getByTestId('bulk-row');
  await expect(rows).toHaveCount(22);
  await expect(page.getByText('22 products, one below the other')).toBeVisible();
  const row = (n: number) => page.getByRole('group', { name: `product ${n}`, exact: true });
  await expect(row(1).getByLabel('name')).toHaveValue('arched brass mirror');
  await expect(row(1).getByLabel('category')).toHaveValue('Decor');
  await expect(row(2).getByLabel('name')).toHaveValue('leopard side table');
  await expect(row(2).getByLabel('category')).toHaveValue('Tables');
  await expect(row(4).getByLabel('name')).toHaveValue('');

  // PROD-05.3: more photos for a product, right in its row.
  await row(1).getByRole('button', { name: 'add a side photo of product 1' }).click();
  await expect(row(1).getByRole('button', { name: 'remove the side photo of product 1' })).toBeVisible();

  // PROD-05.4: rows still missing something are pointed out; nothing is lost.
  await page.getByRole('button', { name: 'add all 22 to library' }).click();
  await expect(page.getByText('22 need a name or size')).toBeVisible();
  await expect(row(4).getByText('give it a name')).toBeVisible();
  await row(22).getByRole('button', { name: 'leave product 22 out' }).click();
  await expect(rows).toHaveCount(21);
  await row(4).getByLabel('name').fill('Rattan pendant');
  await expect(row(4).getByLabel('category')).toHaveValue('Lighting');
  for (let n = 1; n <= 21; n++) {
    await row(n).getByLabel('width').fill('600');
    await row(n).getByLabel('depth').fill('50 cm');
    await row(n).getByLabel('height').fill('900');
  }
  // PROD-05.6: any unit; Enter or leaving the box shows it in millimetres straight away.
  await row(2).getByLabel('width').fill('54"');
  await row(2).getByLabel('width').press('Enter');
  await expect(row(2).getByLabel('width')).toHaveValue('1372 mm');
  await row(2).getByLabel('height').fill('30 inches');
  await row(2).getByLabel('price').click();
  await expect(row(2).getByLabel('height')).toHaveValue('762 mm');
  await expect(row(2).getByLabel('depth')).toHaveValue('500 mm');
  await row(3).getByLabel('price').fill('84,000');
  await expect(page.getByText('21 products ready to add')).toBeVisible();
  // PROD-05.7: the same sofa in a bigger size, straight below it.
  await row(3).getByRole('button', { name: 'duplicate product 3 (for another size)' }).click();
  await expect(rows).toHaveCount(22);
  await expect(row(4).getByLabel('name')).toHaveValue('Linen sofa');
  await expect(row(4).getByLabel('price')).toHaveValue('84,000');
  await row(4).getByLabel('width').fill('2400');
  await expect(page.getByText('22 products ready to add')).toBeVisible();
  await page.getByRole('button', { name: 'add all 22 to library' }).click();

  await expect(page.getByText('22 products added to your library... time to decorate!')).toBeVisible();
  await expect(page.getByTestId('product-card')).toHaveCount(22);
  const saved = JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
  expect(saved.products).toHaveLength(22);
  expect(saved.products.filter((p: { name: string }) => p.name === 'Linen sofa').map((p: { widthMm: number }) => p.widthMm).sort()).toEqual([2400, 600]);
  const mirror = saved.products.find((p: { name: string }) => p.name === 'arched brass mirror');
  expect(mirror.depthMm).toBe(500);
  expect(Object.keys(mirror.photos).sort()).toEqual(['front', 'side']);
  expect(saved.products.find((p: { name: string }) => p.name === 'Linen sofa').price).toEqual({ minor: 8400000, currency: 'INR' });
  expect(saved.products.find((p: { name: string }) => p.name === 'Rattan pendant').settings).toEqual(['power']);
  await app.close();
});

// PROD-02.9 / 02.10: Tidy the cut-out, in Add product and again in Edit product.
test('PROD-02.9 Tidy the cut-out: click, box, undo and start again, saved as steps; PROD-02.10 the cartoon and cut-out show beside the photo', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photo = join(box.appData, '..', 'Green vase.png');
  writeBusyPhoto(photo);
  const { app, page } = await launchPlop({ ...box, photos: [photo] });
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  await expect(page.getByRole('button', { name: /tidy the cut-out/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'browse for the front photo' }).click();

  // PROD-02.9.1: the button opens the photo split into pieces.
  await page.getByRole('button', { name: /tidy the cut-out/ }).click();
  const tidy = page.getByTestId('tidy-cutout');
  await expect(tidy.getByRole('heading', { name: 'tidy the cut-out' })).toBeVisible();
  const canvas = page.getByTestId('tidy-photo');
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  // PROD-02.10: the cartoon and the cut-out beside it.
  await expect(tidy.getByTestId('cartoon-preview')).toBeVisible();
  await expect(tidy.getByTestId('tidy-cut')).toBeVisible();
  await expect(tidy.getByRole('button', { name: /undo/ })).toBeDisabled();
  await expect(tidy.getByRole('button', { name: 'start again' })).toBeDisabled();

  const point = async ([u, v]: readonly [number, number]) => {
    const r = (await canvas.boundingBox())!;
    return { x: r.x + u * r.width, y: r.y + v * r.height };
  };
  // PROD-02.9.2: a click on the wall flips it.
  const wall = await point(BUSY.wall);
  await page.mouse.click(wall.x, wall.y);
  await expect(tidy.getByRole('button', { name: /undo/ })).toBeEnabled();
  // PROD-02.9.5: Undo takes it back; Ctrl+Z too.
  await tidy.getByRole('button', { name: /undo/ }).click();
  await expect(tidy.getByRole('button', { name: /undo/ })).toBeDisabled();
  await page.mouse.click(wall.x, wall.y);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await expect(tidy.getByRole('button', { name: /undo/ })).toBeDisabled();

  // PROD-02.9.3 small pieces, then a drag over the pot.
  await tidy.getByRole('button', { name: 'small pieces' }).click();
  await expect(tidy.getByRole('button', { name: 'small pieces' })).toHaveAttribute('aria-pressed', 'true');
  const pot = await point(BUSY.pot);
  await page.mouse.move(pot.x, pot.y - 20);
  await page.mouse.down();
  await page.mouse.move(pot.x, pot.y + 20, { steps: 8 });
  await page.mouse.up();
  // PROD-02.9.4: a box round the vase.
  await tidy.getByRole('button', { name: /draw a box/ }).click();
  const a = await point([0.33, 0.2]), b = await point([0.67, 0.8]);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  await expect(tidy.getByRole('button', { name: /draw a box/ })).toHaveAttribute('aria-pressed', 'false');
  await tidy.getByRole('button', { name: 'use this cut-out' }).click();

  await page.getByRole('button', { name: 'price and details' }).click();
  await page.getByLabel('name').fill('Green vase');
  await page.getByRole('button', { name: 'notes' }).click();
  await page.getByRole('button', { name: 'save to library' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(1);

  // PROD-02.9.6: saved as a short list of steps (text), with no new picture.
  const library = join(box.projects, '..', 'PLOP Library');
  const saved = JSON.parse(readFileSync(join(library, 'library.plop.json'), 'utf8'));
  const steps = saved.products[0].cutouts.front;
  expect(steps).toHaveLength(2);
  expect(steps[0]).toMatchObject({ flip: expect.any(String), pieces: 'small' });
  expect(steps[1].box).toHaveLength(4);
  expect(readdirSync(join(library, 'photos'))).toHaveLength(1);

  // Edit product: the steps come back, and Start again goes back to plop.'s own guess.
  // APP-11.8: a real button with its word on it (it was a tiny blank box from 0.34.0 to 0.36.0).
  const more = page.getByRole('button', { name: 'more for Green vase' });
  await expect(more).toHaveText('more');
  expect((await more.boundingBox())!.height).toBeGreaterThan(32);
  await more.click();
  await page.getByRole('menuitem', { name: 'edit' }).click();
  await page.getByRole('button', { name: /tidy the cut-out/ }).click();
  await expect(page.getByTestId('tidy-photo')).toBeVisible({ timeout: 15_000 });
  await expect(tidy.getByRole('button', { name: 'start again' })).toBeEnabled();
  await tidy.getByRole('button', { name: 'start again' }).click();
  await expect(tidy.getByRole('button', { name: 'start again' })).toBeDisabled();
  await tidy.getByRole('button', { name: 'use this cut-out' }).click();
  await page.getByRole('button', { name: 'notes' }).click();
  await page.getByRole('button', { name: 'save changes' }).click();
  await expect(page.getByText('saved. all good.')).toBeVisible();
  expect(JSON.parse(readFileSync(join(library, 'library.plop.json'), 'utf8')).products[0].cutouts).toEqual({});
  await app.close();
});

// PROD-02.9.1: the same Tidy the cut-out from a row of Add many (Keerthi, 17 December 2026).
test('PROD-02.9.1 Tidy the cut-out from an Add many row: a box is kept with that row and saved with its product', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const vase = join(box.appData, '..', 'Green vase.png');
  writeBusyPhoto(vase);
  const plain = join(box.appData, '..', 'Paper lamp.png');
  writeFileSync(plain, Buffer.from(PNG, 'base64'));
  const { app, page } = await launchPlop({ ...box, photos: [vase, plain] });
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add many' }).click();
  await page.getByRole('button', { name: 'pick photos' }).click();
  const row = (n: number) => page.getByRole('group', { name: `product ${n}`, exact: true });
  await expect(page.getByTestId('bulk-row')).toHaveCount(2);
  await row(1).getByLabel('width').fill('300');

  await row(1).getByRole('button', { name: 'tidy the cut-out of product 1' }).click();
  const tidy = page.getByTestId('tidy-cutout');
  const canvas = page.getByTestId('tidy-photo');
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await expect(tidy.getByTestId('cartoon-preview')).toBeVisible();
  // Back leaves the row as it was.
  await tidy.getByRole('button', { name: /back/ }).click();
  await expect(row(1).getByRole('button', { name: 'tidy the cut-out of product 1' })).toBeVisible();
  await expect(row(1).getByLabel('width')).toHaveValue('300 mm');

  await row(1).getByRole('button', { name: 'tidy the cut-out of product 1' }).click();
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  const r = (await canvas.boundingBox())!;
  await tidy.getByRole('button', { name: /draw a box/ }).click();
  await page.mouse.move(r.x + 0.33 * r.width, r.y + 0.2 * r.height);
  await page.mouse.down();
  await page.mouse.move(r.x + 0.67 * r.width, r.y + 0.8 * r.height, { steps: 6 });
  await page.mouse.up();
  await tidy.getByRole('button', { name: 'use this cut-out' }).click();
  // The row shows it was tidied; the typed width is still there.
  await expect(row(1).getByRole('button', { name: 'tidy the cut-out of product 1 (tidied)' })).toBeVisible();
  await expect(row(1).getByLabel('width')).toHaveValue('300 mm');

  // A duplicate keeps the choices; a new front photo would forget them (same rule as Add product).
  await row(1).getByRole('button', { name: 'duplicate product 1 (for another size)' }).click();
  await expect(row(2).getByRole('button', { name: 'tidy the cut-out of product 2 (tidied)' })).toBeVisible();
  await expect(row(3).getByRole('button', { name: 'tidy the cut-out of product 3' })).toBeVisible();

  for (const n of [1, 2, 3]) {
    if (n !== 1) await row(n).getByLabel('width').fill('300');
    await row(n).getByLabel('depth').fill('300');
    await row(n).getByLabel('height').fill('500');
  }
  await page.getByRole('button', { name: 'add all 3 to library' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(3);
  const saved = JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8'));
  const vases = saved.products.filter((p: { name: string }) => p.name === 'Green vase');
  expect(vases).toHaveLength(2);
  for (const v of vases) expect(v.cutouts.front[0].box).toHaveLength(4);
  expect(saved.products.find((p: { name: string }) => p.name === 'Paper lamp').cutouts).toEqual({});
  await app.close();
});

/** Made-up photos of a red L-shaped sofa: from the front with its long part on the left (and a shop's arrow under it), and from the side. */
function writeCornerPhotos(dir: string): { front: string; side: string } {
  const plain: [number, number, number] = [241, 241, 241], red: [number, number, number] = [150, 60, 60], gold: [number, number, number] = [214, 180, 100];
  const near = (u: number, ...at: number[]) => at.some((a) => Math.abs(u - a) < 0.012);
  const front = join(dir, 'corner front.png'), side = join(dir, 'corner side.png');
  writeFileSync(front, png(400, 240, (x, y) => {
    const u = (x / 400 - 0.1) / 0.8, v = (y / 240 - 0.1) / 0.6;
    if (u < 0 || u > 1 || v < 0) return plain;
    if (v < (u < 0.3 ? 0.85 : 0.6) && v > (u < 0.06 ? 0.2 : 0)) return red;
    if ((v < 1 && near(u, 0.03, 0.27)) || (v < 0.75 && near(u, 0.36, 0.97))) return gold;
    return v > 1.2 && v < 1.22 ? [40, 40, 40] : plain;
  }));
  writeFileSync(side, png(400, 240, (x, y) => {
    const u = (x / 400 - 0.1) / 0.8, v = (y / 240 - 0.15) / 0.7;
    if (u < 0 || u > 1 || v < 0 || v > 1) return plain;
    if (v < 0.8) return v > (u < 0.56 ? 0 : 0.45) ? red : plain;
    return near(u, 0.04, 0.96) ? gold : plain;
  }));
  return { front, side };
}

test('VIEW-05.19 an L-shaped sofa is recognised from its photos, its measurements can be changed, and they are saved and drawn on the plan', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photos = writeCornerPhotos(join(box.appData, '..'));
  const { app, page } = await launchPlop({ ...box, photos: [photos.front, photos.side] });
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  await page.getByRole('button', { name: 'choose photos from the computer' }).click();
  await expect(page.getByRole('button', { name: 'remove the side photo' })).toBeVisible();
  await page.getByRole('button', { name: 'next' }).click();

  // VIEW-05.19d: both photos show an L, so the shape is picked, at a usual size.
  const shape = page.getByRole('button', { name: 'l-shaped sofa', exact: true });
  await expect(shape).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('width', { exact: true })).toHaveValue('2500 mm');
  await expect(page.getByRole('button', { name: 'left', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // VIEW-05.19c: another shape hides its own measurements, and coming back keeps them.
  await page.getByRole('button', { name: 'sofa', exact: true }).click();
  await expect(page.getByLabel('seat height')).toHaveCount(0);
  await shape.click();
  const type = async (label: string, value: string) => { const f = page.getByLabel(label, { exact: true }); await f.clear(); await f.pressSequentially(value); await f.press('Tab'); };
  await type('width', '256 cm');
  await type('depth', '152 cm');
  await type('height', '84 cm');
  await type('long part, width', '29 in');
  await type('seat height', '43 cm');
  await expect(page.getByLabel('seat height')).toHaveValue('430 mm');
  await page.getByRole('button', { name: 'right', exact: true }).click();
  await page.getByRole('button', { name: 'next' }).click();
  await page.getByLabel('name').pressSequentially('Rust corner sofa');
  await page.getByRole('button', { name: 'next' }).click();
  await page.getByRole('button', { name: 'save to library' }).click();
  await expect(page.getByTestId('product-card')).toContainText('Rust corner sofa');
  const saved = JSON.parse(readFileSync(join(box.projects, '..', 'PLOP Library', 'library.plop.json'), 'utf8')).products[0];
  expect(saved).toMatchObject({ shape: 'lsofa', widthMm: 2560, corner: { longSide: 'right', seatHeightMm: 430 } });
  expect(saved.corner.longWidthMm).toBeCloseTo(736.6, 0);
  // VIEW-05.19b: the other end's depth came from the side photo (56% of the sofa's depth).
  expect(saved.corner.seatDepthMm / 1520).toBeCloseTo(0.56, 1);
  await app.close();
});

test('VIEW-05.19d a plain sofa name, or a photo from the front only, never turns a new product into an L-shape', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photos = writeCornerPhotos(join(box.appData, '..'));
  const { app, page } = await launchPlop({ ...box, photos: [photos.front] });
  await skipToHome(page);
  await page.getByRole('button', { name: 'library' }).click();
  await page.getByRole('button', { name: 'add product' }).click();
  await page.getByRole('button', { name: 'choose photos from the computer' }).click();
  await expect(page.getByRole('button', { name: 'remove the front photo' })).toBeVisible();
  await page.getByRole('button', { name: 'next' }).click();
  await expect(page.getByLabel('width', { exact: true })).toHaveValue('800 mm');
  await expect(page.getByRole('button', { name: 'box', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // VIEW-05.19d: the name picks it.
  await page.getByRole('button', { name: 'price and details' }).click();
  await page.getByLabel('name').pressSequentially('L-shaped sofa');
  await page.getByRole('button', { name: 'shape and size' }).click();
  await expect(page.getByLabel('seat height')).toBeVisible();
  await expect(page.getByLabel('width', { exact: true })).toHaveValue('2500 mm');
  await app.close();
});
