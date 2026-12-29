import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNow, findEdge, freshSandbox, inList, launchPlop, skipToHome } from './launch';

// OPEN-06 and ROOM-00.6 (Keerthi, 29 December 2026).

test('OPEN-06 drag the sides of a window in 3D, while adding a room and after; ROOM-00.6 Create room now asks first', async () => {
  const box = freshSandbox({ welcomeDone: true });
  const { app, page } = await launchPlop(box);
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
  await page.getByRole('group', { name: 'doors and windows' }).getByRole('button', { name: 'window' }).click();
  await page.getByRole('group', { name: 'view', exact: true }).getByRole('button', { name: '3d', exact: true }).click();
  await page.waitForTimeout(700);
  const card = page.getByTestId('item-card');
  await expect(card.getByLabel('width')).toHaveValue('1500 mm');

  // OPEN-06.1 in the add-a-room preview: the right side, from outside the window inwards.
  const right = await findEdge(page, 'ew-resize', [0.95, 0.5], [0.5, 0.5]);
  await page.mouse.down();
  await page.mouse.move(right.x - 30, right.y, { steps: 4 });
  await expect(page.getByTestId('view3d').getByRole('status')).toContainText(' wide × 1200 mm high');
  await page.mouse.up();
  await expect(card.getByLabel('width')).not.toHaveValue('1500 mm');
  await expect(card.getByLabel('from the corner')).toHaveValue('1250 mm');
  await expect(card.getByLabel('height', { exact: true })).toHaveValue('1200 mm');

  // ROOM-00.6: it asks; Keep adding (and Escape) leave everything as it was.
  const ask = page.getByRole('dialog', { name: 'create it now... or keep adding?' });
  await page.getByRole('button', { name: 'create room now' }).click();
  await expect(ask).toContainText("you haven't been to fixed features, sockets and lights, or photos yet.");
  await expect(ask.getByRole('button', { name: 'keep adding' })).toBeFocused();
  await page.screenshot({ path: '/tmp/ask.png' });
  await page.keyboard.press('Enter');
  await expect(ask).toHaveCount(0);
  await expect(card).toHaveCount(1);
  await page.getByRole('button', { name: 'create room now' }).click();
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(page.getByTestId('add-room')).toBeVisible();
  await createNow(page);

  // The same in the finished room: the top, then Undo; the corner cuts nothing off the other sides.
  const file = () => JSON.parse(readFileSync(join(box.projects, 'Flat', 'rooms', 'Living room', 'room.plop.json'), 'utf8')).openings[0];
  await expect(page.getByTestId('room-screen')).toBeVisible();
  const made = file();
  await inList(page, 'window').click();
  await page.waitForTimeout(700);
  const top = await findEdge(page, 'ns-resize', [0.46, 0.15], [0.46, 0.6]);
  await page.screenshot({ path: '/tmp/resize.png' });
  await page.mouse.down();
  await page.mouse.move(top.x, top.y + 25, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => file().heightMm).toBeLessThan(1200);
  expect(file()).toMatchObject({ fromCornerMm: made.fromCornerMm, widthMm: made.widthMm, sillMm: 900 });
  expect(file().heightMm % 10).toBe(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(file).toEqual(made);

  // OPEN-06.3: locked, its sides can't be dragged.
  await page.getByText('window measurements').click();
  await page.getByRole('button', { name: 'lock in place' }).click();
  await expect(findEdge(page, 'ns-resize', [0.46, 0.15], [0.46, 0.6])).rejects.toThrow('no ns-resize found');
  await app.close();
});

test('ROOM-00.6 once every step has been opened, Create room now does not ask', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await page.getByRole('button', { name: 'new project' }).click();
  await page.getByLabel("what's this place called?").fill('Flat');
  await page.getByRole('button', { name: 'create project' }).click();
  await page.getByRole('button', { name: 'add a room' }).click();
  await page.getByLabel('room name').fill('Living room');
  await page.getByRole('button', { name: /photos/ }).click();
  await page.getByRole('button', { name: 'back', exact: true }).click();
  await page.getByRole('button', { name: 'create room now' }).click();
  await expect(page.getByTestId('room-screen')).toBeVisible();
  await app.close();
});
