import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

test('APP-05 Settings: changes save straight away and survive a restart (APP-05.1, APP-05.2, APP-10.2)', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const first = await launchPlop(box);
  const page = first.page;
  await skipToHome(page);
  await page.getByRole('button', { name: 'settings' }).click();
  await expect(page.getByTestId('settings')).toBeVisible();

  // Typed the way people type, shown in the chosen unit (spec 4.1).
  const walkway = page.getByLabel('narrowest comfortable walkway');
  await expect(walkway).toHaveValue('900 mm');
  await walkway.fill('1.1 m');
  await walkway.press('Enter');
  await expect(walkway).toHaveValue('1100 mm');
  await expect(page.getByText('saved ✓')).toBeVisible();

  await walkway.fill('lots');
  await walkway.press('Enter');
  await expect(page.getByRole('alert')).toContainText("couldn't read that");
  await walkway.fill('10 cm');
  await walkway.press('Enter');
  await expect(page.getByRole('alert')).toContainText('choose between 300 mm and 3000 mm');

  // APP-05.1: switching units changes what is shown, not what is stored.
  await page.getByText('imperial (feet and inches)').click();
  await expect(walkway).toHaveValue(`3' 7 1/4"`);
  // This test computer starts with sounds off; switch them on.
  await expect(page.getByRole('switch', { name: 'sounds' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'sounds' }).click();
  await expect(page.getByRole('switch', { name: 'sounds' })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('currency for new projects').selectOption('EUR');
  await page.getByRole('button', { name: '← back' }).click();
  await expect(page.getByTestId('units-chip')).toHaveText('ft·in · € EUR');
  await first.app.close();

  const saved = JSON.parse(readFileSync(join(box.appData, 'settings.json'), 'utf8'));
  expect(saved).toMatchObject({ schemaVersion: 4, unitSystem: 'imperial', currency: 'EUR', sounds: true, walkwayMm: 1100 });

  const second = await launchPlop(box);
  await skipToHome(second.page);
  await second.page.getByTestId('units-chip').click();
  await expect(second.page.getByLabel('narrowest comfortable walkway')).toHaveValue(`3' 7 1/4"`);
  await expect(second.page.getByRole('switch', { name: 'sounds' })).toHaveAttribute('aria-checked', 'true');
  await second.app.close();
});

test('APP-05.1 a project keeps its own unit and currency', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('London flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('mm · ₹ INR');

  await page.getByRole('button', { name: 'project details' }).click();
  await page.getByText('imperial', { exact: true }).click();
  await page.getByLabel('currency for this project').selectOption('GBP');
  await expect(page.getByText('this project has no prices yet')).toBeVisible();
  await page.getByRole('button', { name: 'save' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('ft·in · £ GBP');
  const file = JSON.parse(readFileSync(join(box.projects, 'London flat', 'project.plop.json'), 'utf8'));
  expect(file).toMatchObject({ unitSystem: 'imperial', currency: 'GBP' });
  await page.getByRole('button', { name: 'home', exact: true }).click();
  await expect(page.getByTestId('units-chip')).toHaveText('mm · ₹ INR');
  await app.close();
});

test('APP-09.4 the Storage page shows what plop. keeps, and Clear cache works', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Our flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'settings' }).click();
  const storage = page.getByTestId('storage');
  await expect(storage).toContainText('design files');
  await expect(storage.locator('.storage__row', { hasText: 'design files' }).locator('dd')).toHaveText(/bytes|KB/);
  await expect(storage.locator('.storage__row', { hasText: 'your photos' }).locator('dd')).toHaveText('0 bytes');
  await page.getByRole('button', { name: 'clear cache' }).click();
  await expect(page.getByText('cache cleared.')).toBeVisible();
  await app.close();
});

test('PROJ-05.3 a project from a newer plop. is shown but not opened or changed', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const folder = join(box.projects, 'From the future');
  mkdirSync(folder, { recursive: true });
  const text = JSON.stringify({ schemaVersion: 99, name: 'From the future' });
  writeFileSync(join(folder, 'project.plop.json'), text);
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await expect(page.locator('[data-name="From the future"]')).toContainText('made with a newer plop.');
  expect(readFileSync(join(folder, 'project.plop.json'), 'utf8')).toBe(text);
  await app.close();
});
