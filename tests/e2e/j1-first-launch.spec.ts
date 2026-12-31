import { expect, test } from '@playwright/test';
import { freshAppData, freshSandbox, launchPlop, skipToHome } from './launch';

// J1 First launch, end to end: opening animation, Welcome, Home, and settings kept.
test('J1 first launch reaches Home, and APP-05.2 keeps the choices after a restart', async () => {
  const appData = freshAppData();
  const first = await launchPlop(appData, 'IN');
  const page = first.page;

  await expect(page.getByTestId('opening')).toBeVisible();
  await expect(page.getByTestId('welcome')).toBeVisible();
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 4000 });

  // APP-05.4: pre-filled from the region (India)
  await expect(page.getByRole('radio', { name: /metric/ })).toBeChecked();
  await expect(page.getByLabel('currency')).toHaveValue('INR');

  await page.getByText('imperial', { exact: true }).click();
  await page.getByLabel('currency').selectOption('GBP');
  await page.getByRole('button', { name: "let's go" }).click();

  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'your projects' })).toBeVisible();
  await expect(page.getByTestId('units-chip')).toHaveText('ft·in · £ GBP');
  await first.app.close();

  // APP-05.2: settings persist across restarts, so Welcome doesn't come back.
  const second = await launchPlop(appData, 'IN');
  await expect(second.page.getByTestId('home')).toBeVisible();
  await expect(second.page.getByTestId('welcome')).toHaveCount(0);
  await expect(second.page.getByTestId('units-chip')).toHaveText('ft·in · £ GBP');
  await second.app.close();
});

test('APP-05.4 a United States computer starts with imperial and US dollars', async () => {
  const { app, page } = await launchPlop(freshAppData(), 'US');
  await expect(page.getByRole('radio', { name: /imperial/ })).toBeChecked();
  await expect(page.getByLabel('currency')).toHaveValue('USD');
  await app.close();
});

test('APP-08.1 the opening is over in about 2.5 seconds', async () => {
  const { app, page } = await launchPlop(freshAppData());
  const opening = page.getByTestId('opening');
  await expect(opening).toBeVisible();
  const shownAt = Date.now();
  await expect(opening).toBeHidden({ timeout: 4000 });
  // About 2.5 s of animation, plus a little slack for a busy test computer.
  expect(Date.now() - shownAt).toBeLessThan(3000);
  await app.close();
});

test('APP-08.2 any key skips the opening straight away', async () => {
  const { app, page } = await launchPlop(freshAppData());
  await expect(page.getByTestId('opening')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 300 });
  await app.close();
});

test('APP-08.2 a click skips the opening straight away', async () => {
  const { app, page } = await launchPlop(freshAppData());
  await expect(page.getByTestId('opening')).toBeVisible();
  await page.mouse.click(200, 200);
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 300 });
  await app.close();
});

test('APP-08.3 the letters bounce and the splash plays even with reduce-motion on, and a click still skips', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipToHome(page);
  const replay = page.getByRole('button', { name: 'play the opening again' });
  await replay.click();
  // Look at set moments of each animation, so a slow test computer can't miss one: every letter
  // starts above its place and squashes as it lands, and the ring is drawn.
  const seen = await page.getByTestId('opening').evaluate((el) => {
    const named = (name: string) => el.getAnimations({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === name);
    const at = (animation: Animation, part: number) => {
      const { delay = 0, duration } = animation.effect!.getTiming();
      animation.pause();
      animation.currentTime = delay + Number(duration) * part;
      return getComputedStyle((animation.effect as KeyframeEffect).target!);
    };
    return {
      letters: named('plop-drop').map((a) => ({ startsAt: new DOMMatrix(at(a, 0).transform).f, squash: new DOMMatrix(at(a, 0.55).transform).d })),
      rings: named('plop-splash').map((a) => ({ display: at(a, 0.2).display, opacity: Number(at(a, 0.2).opacity) })),
    };
  });
  expect(seen.letters).toHaveLength(5);
  for (const letter of seen.letters) {
    expect(letter.startsAt).toBeLessThan(-50);
    expect(letter.squash).toBeLessThan(0.85);
  }
  expect(seen.rings).toHaveLength(1);
  expect(seen.rings[0]!.display).toBe('block');
  expect(seen.rings[0]!.opacity).toBeGreaterThan(0.3);
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 4000 });

  await replay.click();
  await expect(page.getByTestId('opening')).toBeVisible();
  await page.mouse.click(200, 200);
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 300 });
  await app.close();
});

test('APP-08.4 the full stop sends out its striped splash while the opening is on screen', async () => {
  const { app, page } = await launchPlop(freshAppData());
  await expect(page.getByTestId('opening')).toBeVisible();
  const splash = page.locator('.opening .wordmark__splash');
  // Sample the ring as it plays: it must be drawn, growing, and visible at some point.
  const seen = await splash.evaluate(async (el) => {
    const samples: { display: string; opacity: number; animation: string }[] = [];
    for (let i = 0; i < 80 && el.isConnected; i += 1) {
      const c = getComputedStyle(el);
      samples.push({ display: c.display, opacity: Number(c.opacity), animation: c.animationName });
      await new Promise((r) => setTimeout(r, 40));
    }
    return samples;
  });
  expect(seen.length).toBeGreaterThan(10);
  expect(seen.every((s) => s.display === 'block' && s.animation === 'plop-splash')).toBe(true);
  expect(Math.max(...seen.map((s) => s.opacity))).toBeGreaterThan(0.3);
  await app.close();
});

test('4.5 plop. makes no network requests', async () => {
  const { app, page } = await launchPlop(freshAppData());
  const result = await page.evaluate(() => fetch('https://example.com').then(() => 'reached', () => 'blocked'));
  expect(result).toBe('blocked');
  await app.close();
});

test('APP-08.5 clicking the wordmark on Home plays the opening again and refreshes Home', async () => {
  const { app, page } = await launchPlop(freshSandbox({ welcomeDone: true }));
  await skipToHome(page);
  await page.getByRole('button', { name: 'play the opening again' }).click();
  await expect(page.getByTestId('opening')).toBeVisible();
  await expect(page.getByTestId('opening')).toBeHidden({ timeout: 4000 });
  await expect(page.getByTestId('home')).toBeVisible();
  await app.close();
});
