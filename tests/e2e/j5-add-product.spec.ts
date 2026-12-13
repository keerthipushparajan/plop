import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

// A tiny real PNG (2 × 2 pixels), so the photo preview has something to read.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';

// J5 Add products to the library: photos, size, price, notes, then the card in the library.
test('J5 add a product from a photo; PROD-01.2 the photo is copied; PROD-01.4 notes pick settings; PROD-03 it shows as a card', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const photo = join(box.appData, '..', 'Floor lamp.png');
  writeFileSync(photo, Buffer.from(PNG, 'base64'));
  const { app, page } = await launchPlop({ ...box, photos: [photo] });
  await skipToHome(page);

  await page.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByText('Your library is empty')).toBeVisible();
  await page.getByRole('button', { name: 'Add product' }).click();

  // Step 1: photos
  await page.getByRole('button', { name: 'Add a front photo' }).click();
  await expect(page.getByRole('button', { name: 'Remove the front photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 2: shape and size (PROD-02.5: the preview has the 1.7 m person)
  await page.getByRole('button', { name: 'Round' }).click();
  await page.getByLabel('Width').fill('400');
  await page.getByLabel('Depth').fill('400');
  await page.getByLabel('Height').fill('1.5 m');
  await expect(page.getByRole('img', { name: /1500 mm high, beside a 1.7 metre person/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 3: price and details
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  // VIEW-05.13: the name's words pick the category until one is picked by hand.
  await page.getByLabel('Name').fill('Leopard side table');
  await expect(page.getByLabel('Category')).toHaveValue('Tables');
  await page.getByLabel('Name').fill('Paper floor lamp');
  await expect(page.getByLabel('Category')).toHaveValue('Lighting');
  await page.getByLabel('Category').selectOption('Lighting');
  await page.getByLabel('Price').fill('7,200');
  await page.getByRole('button', { name: 'Next' }).click();

  // Step 4: notes (PROD-01.4)
  await page.getByLabel('Notes').fill('Warm light, soft glow, not harsh');
  await expect(page.getByText(/Picked from your notes: needs power, warm 2700K, soft glow/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Warm 2700K' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Cool 4000K+' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Save to library' }).click();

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
  await page.getByRole('button', { name: 'Library' }).click();

  const add = async (name: string, category: string) => {
    await page.getByRole('button', { name: 'Add product' }).click();
    await page.getByRole('button', { name: 'Price and details' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Category').selectOption(category);
    await page.getByRole('button', { name: 'Notes' }).click();
    await page.getByRole('button', { name: 'Save to library' }).click();
    await expect(page.getByTestId('product-card').filter({ hasText: name })).toBeVisible();
  };
  await add('Linen sofa', 'Seating');
  await add('Oak coffee table', 'Tables');

  await page.getByLabel('Search the library').fill('oak');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByLabel('Search the library').fill('');
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Seating' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'All' }).click();

  await page.getByRole('button', { name: 'More for Linen sofa' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Linen sofa (copy)' })).toBeVisible();

  await page.getByRole('button', { name: 'More for Linen sofa (copy)' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Price and details' }).click();
  await page.getByLabel('Name').fill('Green sofa');
  await page.getByRole('button', { name: 'Notes' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByTestId('product-card').filter({ hasText: 'Green sofa' })).toBeVisible();

  await page.getByRole('button', { name: 'More for Green sofa' }).click();
  await page.getByRole('menuitem', { name: 'Delete from library' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(3);
  await app.close();
});

test('PROD-01.9 a picture copied from a web page or app can be pasted into the photos with Ctrl+V', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add product' }).click();
  await expect(page.getByText(/Press (Ctrl\+V|⌘V) to paste it in/)).toBeVisible();
  // A copied picture arrives as a file with no path on the computer.
  const paste = (type: string) => page.evaluate(async ({ png, type }) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], 'image.png', { type }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  }, { png: PNG, type });
  await paste('image/png');
  await expect(page.getByRole('button', { name: 'Remove the front photo' })).toBeVisible();
  // The next paste fills the next empty slot.
  await paste('image/png');
  await expect(page.getByRole('button', { name: 'Remove the side photo' })).toBeVisible();
  await app.close();
});

test('PROD-02.6 a Mirror shape; PROD-02.7 a new category made in Add product, shown in the library, renamed and removed', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add product' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  for (const shape of ['Mirror', 'Wall art', 'Plant', 'Curtain', 'Cushion']) await expect(page.getByRole('button', { name: shape, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mirror', exact: true }).click();
  await page.getByLabel('Width').fill('600');
  await page.getByLabel('Depth').fill('30');
  await page.getByLabel('Height').fill('900');
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByLabel('Name').fill('Arched mirror');
  await expect(page.getByLabel('Category')).toHaveValue('Decor');
  await page.getByLabel('Category').selectOption({ label: '+ New category…' });
  await page.getByLabel('Category').fill('decor');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('That category is already there')).toBeVisible();
  await page.getByLabel('Category').fill('Hallway');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByLabel('Category')).toHaveValue('Hallway');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();

  await expect(page.getByTestId('product-card')).toContainText('Arched mirror');
  await page.getByRole('button', { name: 'Hallway' }).click();
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByLabel('New name for this category').fill('Entry');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entry' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('product-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove category' }).click();
  await expect(page.getByText('Its 1 product move to Other')).toBeVisible();
  await page.getByRole('button', { name: 'Remove category' }).click();
  await expect(page.getByRole('button', { name: 'Entry' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Other', exact: true }).click();
  await expect(page.getByTestId('product-card')).toContainText('Arched mirror');
  await app.close();
});
