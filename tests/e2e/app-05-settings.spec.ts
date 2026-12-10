import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

test('APP-05 Settings: changes save straight away and survive a restart (APP-05.1, APP-05.2, APP-10.2)', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const first = await launchPlop(box);
  const page = first.page;
  await skipToHome(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('settings')).toBeVisible();

  // Typed the way people type, shown in the chosen unit (spec 4.1).
  const walkway = page.getByLabel('Narrowest comfortable walkway');
  await expect(walkway).toHaveValue('900 mm');
  await walkway.fill('1.1 m');
  await walkway.press('Enter');
  await expect(walkway).toHaveValue('1100 mm');
  await expect(page.getByText('Saved ✓')).toBeVisible();

  await walkway.fill('lots');
  await walkway.press('Enter');
  await expect(page.getByRole('alert')).toContainText("Couldn't read that");
  await walkway.fill('10 cm');
  await walkway.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Choose between 300 mm and 3000 mm');

  // APP-05.1: switching units changes what is shown, not what is stored.
  await page.getByText('Imperial (feet and inches)').click();
  await expect(walkway).toHaveValue(`3' 7 1/4"`);
  // This test computer starts with sounds off; switch them on.
  await expect(page.getByRole('switch', { name: 'Sounds' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'Sounds' }).click();
  await expect(page.getByRole('switch', { name: 'Sounds' })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('Currency for new projects').selectOption('EUR');
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByTestId('units-chip')).toHaveText('ft·in · € EUR');
  await first.app.close();

  const saved = JSON.parse(readFileSync(join(box.appData, 'settings.json'), 'utf8'));
  expect(saved).toMatchObject({ schemaVersion: 3, unitSystem: 'imperial', currency: 'EUR', sounds: true, walkwayMm: 1100 });

  const second = await launchPlop(box);
  await skipToHome(second.page);
  await second.page.getByTestId('units-chip').click();
  await expect(second.page.getByLabel('Narrowest comfortable walkway')).toHaveValue(`3' 7 1/4"`);
  await expect(second.page.getByRole('switch', { name: 'Sounds' })).toHaveAttribute('aria-checked', 'true');
  await second.app.close();
});

test('APP-05.1 a project keeps its own unit and currency', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('London flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('mm · ₹ INR');

  await page.getByRole('button', { name: 'Project details' }).click();
  await page.getByText('Imperial', { exact: true }).click();
  await page.getByLabel('Currency for this project').selectOption('GBP');
  await expect(page.getByText('This project has no prices yet')).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('ft·in · £ GBP');
  const file = JSON.parse(readFileSync(join(box.projects, 'London flat', 'project.plop.json'), 'utf8'));
  expect(file).toMatchObject({ unitSystem: 'imperial', currency: 'GBP' });
  await page.getByRole('button', { name: '← All projects' }).click();
  await expect(page.getByTestId('units-chip')).toHaveText('mm · ₹ INR');
  await app.close();
});
