import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Excel from 'exceljs';
import { costSandbox, openFlat, paise, savedJson, savedRoom } from './costProject';
import { inList, launchPlop, skipToHome } from './launch';

// J10: what the room costs, the budget, the Excel file, and design options with a favourite.

const total = (page: Page) => page.getByTestId('running-total');
const resize = (app: ElectronApplication, w: number, h: number) => app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.setContentSize(s[0]!, s[1]!), [w, h]);
const openLiving = async (page: Page) => { await skipToHome(page); await openFlat(page); await page.getByRole('button', { name: 'open room Living room' }).click(); await expect(total(page)).toContainText('project'); };
async function type(page: Page, label: string, words: string) {
  const box = page.getByLabel(label, { exact: true });
  await box.click();
  await box.press('ControlOrMeta+a');
  await box.pressSequentially(words);
}

test('COST-01 / COST-02 / COST-03 / COST-05 the running total opens the cost sheet; prices, tins and the budget are typed there; it saves as excel', async () => {
  const box = costSandbox();
  const { app, page } = await launchPlop(box);
  await openLiving(page);
  // COST-05.4: the sofa, three rolls of wallpaper and the curtain fabric; the bed joins in the project.
  await expect(total(page)).toContainText('project ₹122,790.00');
  const before = paise(await total(page).innerText());
  expect(before).toBe(8379000);
  await expect(total(page)).not.toContainText('budget');
  await total(page).click();
  const sheet = page.getByRole('dialog', { name: 'what it all costs.' });
  await expect(sheet.getByRole('row', { name: /Oak coffee table/ })).toContainText('no price yet');
  await expect(sheet.getByRole('row', { name: /Sage wave wallpaper/ })).toContainText('3 rolls');
  await expect(sheet.getByTestId('cost-sum')).toContainText('this room, without the 2 things that have no price yet');
  await expect(sheet).toContainText('delivery, installation and labour are not included.');

  // COST-01.4 / COST-01.5: a typed price and tin count at once, and are saved.
  await type(page, 'price for one: Oak coffee table', '14,500');
  await expect(sheet.getByRole('row', { name: /Oak coffee table/ })).toContainText('₹14,500.00');
  await type(page, 'price for one: sage, matte', '2400.50');
  await expect(sheet.getByRole('row', { name: /sage, matte/ })).toContainText('₹4,801.00');
  await type(page, 'litres in a tin of sage, matte', '10');
  await expect(sheet.getByRole('row', { name: /sage, matte/ })).toContainText('₹2,400.50');
  await expect(sheet.getByTestId('cost-sum')).toHaveText(/^this room ₹100,690\.50$/);
  await expect.poll(() => savedJson(box.library, 'library.plop.json').products.find((p: { id: string }) => p.id === 'table').price).toEqual({ minor: 1450000, currency: 'INR' });
  await expect.poll(() => savedJson(box.flat, 'project.plop.json').paintPrices).toEqual({ '#B4C2A6 matte': { litres: 10, price: { minor: 240050, currency: 'INR' } } });

  // COST-02.1 / COST-05.3: the budget, then going over it.
  await expect(sheet.getByTestId('budget-left')).toHaveText('type one to see how much is left');
  await type(page, 'project budget', '200000');
  await expect(sheet.getByTestId('budget-left')).toHaveText('₹60,309.50 left');
  await sheet.getByText('whole project').click();
  await expect(sheet.getByRole('row', { name: /Blue bed/ })).toBeVisible();
  await expect(sheet.getByTestId('cost-sum')).toHaveText(/^the whole project ₹139,690\.50$/);
  await type(page, 'project budget', '100000');
  await expect(sheet.getByTestId('budget-left')).toHaveText('! ₹39,690.50 over');

  // COST-03: the file has the same total, and a second one doesn't replace it.
  await sheet.getByRole('button', { name: 'save as excel' }).click();
  await expect(page.getByTestId('toast')).toContainText('saved “Our flat costs.xlsx”');
  await expect(page.getByRole('button', { name: 'show in folder' })).toBeVisible();
  const book = new Excel.Workbook();
  await book.xlsx.readFile(join(box.flat, 'deliverables', 'Our flat costs.xlsx'));
  const all = book.getWorksheet('everything')!;
  expect(all.getRow(all.rowCount).getCell(8).result).toBe(139690.5);
  expect(all.getImages()).toHaveLength(5);
  await sheet.getByRole('button', { name: 'save as excel' }).click();
  await expect.poll(() => readdirSync(join(box.flat, 'deliverables')).sort()).toEqual(['Our flat costs (2).xlsx', 'Our flat costs.xlsx']);

  await sheet.getByRole('button', { name: 'close' }).click();
  await expect(total(page)).toContainText('140% of budget');
  // APP-11.4: the bar and the sheet fit a small window.
  for (const [w, h] of [[1280, 740], [1024, 700], [1024, 640]] as const) {
    await resize(app, w, h);
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(w);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    await total(page).click();
    await expect(sheet.getByRole('button', { name: 'save as excel' })).toBeInViewport({ ratio: 1 });
    await expect(sheet.getByRole('columnheader', { name: 'price for one' })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  }
  await resize(app, 1280, 740);
  // The project screen opens it too.
  await page.getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: 'cost sheet' }).click();
  await expect(sheet.getByTestId('cost-sum')).toContainText('₹139,690.50');
  await expect(sheet.getByText('this room')).toHaveCount(0);
  await app.close();
});

test('OPT-01 / COST-04 another option starts as a copy; the favourite is what the project counts; compare shows both', async () => {
  const box = costSandbox(20000000);
  const { app, page } = await launchPlop(box);
  await openLiving(page);
  const options = page.getByTestId('design-options');
  const option = (name: string) => options.getByRole('button', { name: new RegExp(`^${name}`) });
  await expect(options.getByRole('button', { name: 'compare' })).toHaveCount(0);

  // OPT-01.4: a copy, named in place.
  await options.getByRole('button', { name: 'try another option' }).click();
  await expect(page.getByTestId('toast')).toContainText('a copy of option a. change anything, the first one stays put.');
  await expect(page.getByLabel('name this option')).toBeFocused();
  await page.keyboard.type('No sofa');
  await page.keyboard.press('Enter');
  await inList(page, 'Olive velvet sofa').click();
  await page.keyboard.press('Delete');
  // OPT-01.5: the room total follows the open option; the project keeps counting the favourite.
  await expect(total(page)).toContainText('room ₹15,290.00');
  await expect(total(page)).toContainText('project ₹122,790.00');
  await total(page).click();
  await expect(page.getByText('you\'re looking at “No sofa”. the project counts “option a”, your favourite.')).toBeVisible();
  await page.getByRole('button', { name: 'close' }).click();
  // PROD-06.8: the product list follows the same rule.
  await inList(page, 'list with links').click();
  const rows = page.getByTestId('product-list-rows');
  await expect(rows).toContainText('Oak coffee table');
  await expect(rows).not.toContainText('Olive velvet sofa');
  await page.getByText('whole project', { exact: true }).click();
  await expect(rows).toContainText('Olive velvet sofa');
  await expect(rows).toContainText('Blue bed');
  await page.getByRole('dialog').getByRole('button', { name: 'close' }).click();
  await options.getByRole('button', { name: 'make “No sofa” your favourite' }).click();
  await expect(total(page)).toContainText('project ₹54,290.00');
  await page.getByRole('button', { name: 'undo', exact: true }).click();
  await expect(total(page)).toContainText('project ₹122,790.00');

  // Switching brings the sofa back, and only there.
  await option('option a').click();
  await expect(inList(page, 'Olive velvet sofa')).toBeVisible();
  await expect.poll(() => savedRoom(box.flat, 'Living room').options.list.map((o: { name: string; design: { products: unknown[] } | null }) => [o.name, o.design?.products.length ?? 'open'])).toEqual([['option a', 'open'], ['No sofa', 1]]);

  // COST-04, from the plan: the pictures still come, and the plan is back afterwards.
  await page.getByRole('button', { name: '2d plan' }).click();
  await options.getByRole('button', { name: 'compare' }).click();
  const compare = page.getByRole('dialog', { name: 'this one, or that one?' });
  await expect(compare.getByRole('article', { name: 'No sofa' })).toContainText('₹68,500.00 less than option a');
  await expect(compare.getByRole('article', { name: 'option a' })).toContainText('your favourite');
  await expect(compare.getByRole('row', { name: /Olive velvet sofa/ })).toContainText('not in it');
  await expect(compare.getByRole('row', { name: /the same in each/ })).toContainText('4 things');
  // COST-04.3: green where the sofa is, in one picture only.
  const greens = (name: string) => compare.getByRole('img', { name: `picture of ${name}` }).evaluate((img: HTMLImageElement) => {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d')!; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1]! > d[i + 2]! + 60 && d[i + 1]! > d[i]! + 15) n++;
    return n;
  });
  await expect.poll(() => greens('option a'), { timeout: 15_000 }).toBeGreaterThan(500);
  await expect.poll(() => greens('No sofa')).toBeLessThan(50);
  await compare.getByRole('button', { name: 'use this one: No sofa' }).click();
  await expect(page.getByTestId('toast')).toContainText('No sofa it is.');
  await expect(page.getByTestId('view3d-canvas')).toHaveCount(0);
  await expect(option('No sofa')).toHaveAttribute('aria-pressed', 'true');

  // OPT-01.3: remove, with undo; and it is all there after coming back.
  await options.getByRole('button', { name: 'remove' }).click();
  await expect(page.getByTestId('toast')).toContainText('No sofa is gone.');
  await expect(option('No sofa')).toHaveCount(0);
  await page.getByTestId('toast').getByRole('button', { name: 'undo' }).click();
  await expect(option('No sofa')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ControlOrMeta+s');
  await page.getByRole('button', { name: 'all rooms' }).click();
  await page.getByRole('button', { name: 'open room Living room' }).click();
  await expect(option('No sofa')).toHaveAttribute('aria-pressed', 'true');
  // CLAUDE.md 7.4: the older room file was backed up before it was upgraded.
  expect(existsSync(join(box.flat, 'backups'))).toBe(true);
  await app.close();
});
