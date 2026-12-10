import { expect, test, type Page } from '@playwright/test';
import { freshSandbox, launchPlop, skipToHome } from './launch';

async function newProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill(name);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByTestId('project-screen')).toBeVisible();
}

test('APP-03.1 Ctrl+S (Cmd+S on Mac) saves and says "Saved ✓"', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
  await expect(page.getByTestId('toast')).toHaveText('Saved ✓');
  await app.close();
});

test('APP-03.3 after a crash, plop. reopens the project that was open; after a normal close, Home', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const first = await launchPlop(box);
  await skipToHome(first.page);
  await newProject(first.page, 'Our flat');
  await first.page.waitForTimeout(300);
  first.app.process().kill('SIGKILL'); // like a power cut

  const second = await launchPlop(box);
  await expect(second.page.getByTestId('project-screen')).toBeVisible();
  await expect(second.page.getByRole('heading', { name: 'Our flat' })).toBeVisible();
  await second.app.close();

  const third = await launchPlop(box);
  await skipToHome(third.page);
  await expect(third.page.getByTestId('project-screen')).toHaveCount(0);
  await third.app.close();
});

test('APP-04.2 Backups lists saves by date and can restore one', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await newProject(page, 'Our flat');
  await page.getByRole('button', { name: 'Backups' }).click();
  await expect(page.getByText('No backups yet')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Project details' }).click();
  await page.getByLabel('Currency for this project').selectOption('GBP');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('£ GBP');

  await page.getByRole('button', { name: 'Backups' }).click();
  await expect(page.getByTestId('backup-list').getByRole('listitem')).toHaveCount(1);
  await page.getByTestId('backup-list').getByRole('button', { name: 'Restore' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByTestId('project-meta')).toContainText('₹ INR');

  await page.getByRole('button', { name: 'Backups' }).click();
  await expect(page.getByTestId('backup-list').getByRole('listitem')).toHaveCount(2);
  await app.close();
});
