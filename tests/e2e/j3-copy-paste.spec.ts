import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { freshSandbox, inList, launchPlop, skipToHome, tool } from './launch';

// OPEN-05: Ctrl+C and Ctrl+V for doors and windows (Keerthi, 29 December 2026).

test('OPEN-05.1 to 05.5 a door copies and pastes in a finished room, right after picking its options', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
  await skipToHome(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel("What's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByLabel('Room name').fill('Living room');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Length (walls A and C)').fill('4000');
  await page.getByLabel('Width (walls B and D)').fill('3000');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('group', { name: 'Doors and windows' }).getByRole('button', { name: 'Door' }).click();
  await page.getByRole('button', { name: 'Create room now' }).click();
  await expect(tool(page, 'Add a product')).toBeVisible();
  const openings = () => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8')).openings as { wall: number; fromCornerMm: number; swing: string; hinge: string }[];
  const details = page.getByTestId('details');

  // Nothing copied yet: Ctrl+V does nothing.
  await page.keyboard.press('ControlOrMeta+v');
  await expect(inList(page, /^Door/)).toHaveCount(1);

  // Keerthi's steps: click the door, choose how it opens, then copy and paste.
  await inList(page, 'Door').click();
  await details.getByText('Out of the room', { exact: true }).click();
  await page.keyboard.press('ControlOrMeta+c');
  await expect(page.getByText(/^Door copied\. Press .+ to add another\.$/)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(details.getByRole('heading', { name: 'Door 2', exact: true })).toBeVisible();
  await expect(page.getByText('Door 2 added on wall C. Undo takes it away.')).toBeVisible();
  await expect.poll(openings).toEqual([expect.objectContaining({ wall: 2, fromCornerMm: 300, swing: 'out' }), expect.objectContaining({ wall: 2, fromCornerMm: 1300, swing: 'out' })]);

  // Again, then onto a wall chosen in the list.
  await page.keyboard.press('ControlOrMeta+v');
  await expect(inList(page, /^Door/)).toHaveCount(3);
  await inList(page, 'Wall B').click();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(page.getByText('Door 4 added on wall B. Undo takes it away.')).toBeVisible();
  await expect.poll(() => openings().at(-1)).toMatchObject({ wall: 1, fromCornerMm: 300, swing: 'out' });

  // OPEN-05.5: Undo right after clicking an option.
  await details.getByText('Right', { exact: true }).click();
  await expect.poll(() => openings().at(-1)?.hinge).toBe('right');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => openings().at(-1)?.hinge).toBe('left');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(inList(page, /^Door/)).toHaveCount(3);

  // In a box, the keys copy and paste words and add no doors.
  await inList(page, 'Door 1').click();
  await details.getByLabel('Width').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.press('ControlOrMeta+v');
  await expect(details.getByLabel('Width')).toHaveValue('900 mm');
  await expect(inList(page, /^Door/)).toHaveCount(3);
  await page.screenshot({ path: '/tmp/paste.png' });
  await app.close();
});
