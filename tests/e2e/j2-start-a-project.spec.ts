import { expect, test, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, launchPlop, skipToHome } from './launch';

async function createProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill(name);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
}
const card = (page: Page, name: string) => page.locator(`[data-testid="project-card"][data-name="${name}"]`);
const menu = async (page: Page, name: string, item: string) => {
  await page.getByRole('button', { name: `More for ${name}` }).click();
  await page.getByRole('menuitem', { name: item }).click();
};

test('J2 start a project: PROJ-01.1 creates the folder, and the card shows on Home', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await expect(page.getByText('Your first room starts here')).toBeVisible();

  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Our flat: Chennai');
  await expect(page.getByTestId('folder-preview')).toContainText('PLOP Projects › Our flat Chennai');
  await page.getByRole('button', { name: 'Create project' }).click();

  await expect(page.getByTestId('project-screen')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our flat Chennai' })).toBeVisible();
  const folder = join(box.projects, 'Our flat Chennai');
  expect(readdirSync(folder).sort()).toEqual(['backups', 'deliverables', 'project.plop.json', 'rooms']);
  expect(JSON.parse(readFileSync(join(folder, 'project.plop.json'), 'utf8'))).toMatchObject({ name: 'Our flat Chennai', currency: 'INR', unitSystem: 'metric' });

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(card(page, 'Our flat Chennai')).toContainText('0 rooms · opened today');
  await app.close();
});

test('PROJ-01.2 and APP-01.2: same names get (2), newest opened first, search filters', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await createProject(page, 'Studio');
  await createProject(page, 'Our flat');
  await createProject(page, 'our flat');
  await expect(page.getByTestId('project-card')).toHaveCount(3);
  await expect(page.getByTestId('project-card').first()).toHaveAttribute('data-name', 'our flat (2)');
  await page.getByRole('button', { name: 'Open Studio' }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.getByTestId('project-card').first()).toHaveAttribute('data-name', 'Studio');
  await page.getByLabel('Search projects').fill('FLAT');
  await expect(page.getByTestId('project-card')).toHaveCount(2);
  await page.getByLabel('Search projects').fill('zzz');
  await expect(page.getByText('No project called “zzz”')).toBeVisible();
  await app.close();
});

test('PROJ-02.1 rename changes the folder too, and PROJ-02.2 duplicate copies it', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await createProject(page, 'Our flat');
  await menu(page, 'Our flat', 'Rename');
  await page.getByLabel("What's this place called?").fill('Chennai flat');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(card(page, 'Chennai flat')).toBeVisible();
  expect(readdirSync(box.projects)).toEqual(['Chennai flat']);

  await menu(page, 'Chennai flat', 'Duplicate');
  await expect(card(page, 'Chennai flat (2)')).toBeVisible();
  expect(readdirSync(box.projects).sort()).toEqual(['Chennai flat', 'Chennai flat (2)']);
  await app.close();
});

test('PROJ-03.1 and APP-07.3: Recycle Bin asks first, Undo puts it back, otherwise it goes to the bin', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await createProject(page, 'Our flat');
  const folder = join(box.projects, 'Our flat');

  await menu(page, 'Our flat', 'Move to Recycle Bin');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(card(page, 'Our flat')).toBeVisible();

  await menu(page, 'Our flat', 'Move to Recycle Bin');
  await page.getByRole('button', { name: 'Move to Recycle Bin' }).click();
  await expect(card(page, 'Our flat')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card(page, 'Our flat')).toBeVisible();
  await page.waitForTimeout(5500);
  expect(existsSync(folder)).toBe(true);

  await menu(page, 'Our flat', 'Move to Recycle Bin');
  await page.getByRole('button', { name: 'Move to Recycle Bin' }).click();
  await expect(card(page, 'Our flat')).toHaveCount(0);
  await expect.poll(() => existsSync(folder), { timeout: 8000 }).toBe(false);
  expect(readdirSync(box.bin)).toHaveLength(1);
  await app.close();
});

test('APP-01.3 a missing project says so, and "Remove from list" can be undone', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const first = await launchPlop(box);
  await skipToHome(first.page);
  await createProject(first.page, 'Old flat');
  await first.app.close();
  renameSync(join(box.projects, 'Old flat'), join(box.appData, 'moved away'));

  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await expect(card(page, 'Old flat')).toContainText("Can't find this project");
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await expect(card(page, 'Old flat')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card(page, 'Old flat')).toBeVisible();
  await app.close();
});
