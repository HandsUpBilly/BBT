import { expect, test, type Page } from '@playwright/test';
import { boxOf, clippedSquares, hasHorizontalOverflow, signInAsGuest } from './helpers';

// Temporary visual inspection of the bundled guest fixtures in the CI browsers.
async function inspect(page: Page, stage: string) {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const thumb = await page.screenshot({ type: 'jpeg', quality: 32, scale: 'css', animations: 'disabled' });
  const label = stage + page.viewportSize()?.width;
  for (const row of thumb.toString('base64').match(/.{1,4096}/g) ?? []) console.log('QA_' + label + '_' + row);
}

async function toggle(page: Page, name: string) {
  await page.getByRole('button', { name: /Player menu for/ }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}

test('Classic default, saved preference, temporary links and Free Play', async ({ page }) => {
  await page.goto('/');
  const selector = page.getByRole('group', { name: 'Interface' });
  await expect(selector.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true');
  await selector.getByRole('button', { name: 'Stadium' }).click();
  await page.reload();
  await expect(page.locator('[data-stadium]')).toBeVisible();
  await page.goto('/?view=classic');
  await expect(page.locator('[data-stadium]')).toHaveCount(0);
  await page.goto('/');
  await signInAsGuest(page, 'Table Tester');
  await expect(page.locator('.stadium-hero')).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await inspect(page, 'home');
  await page.getByRole('tab', { name: 'Free Play' }).click();
  await expect(page.locator('.challenge-tile .formation svg').first()).toBeVisible();
  await selector.getByRole('button', { name: 'Classic' }).click();
  await expect(page.getByRole('tab', { name: 'Free Play' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.challenge-tile').first()).toBeVisible();
});

test('a selected player survives both cameras and both interfaces', async ({ page }) => {
  await page.goto('/?view=stadium');
  await signInAsGuest(page, 'Pitch Tester');
  await page.getByRole('button', { name: 'Start tutorial' }).click();
  await page.locator('.tutorial-chooser__card').first().getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('.pitch__grid').waitFor();
  await page.getByRole('button', { name: 'Dismiss drill objective' }).click();
  await expect(page.locator('.square')).toHaveCount(390);
  const carrier = page.locator('.square:has(.piece--carrier)').first();
  const figure = carrier.locator('canvas.miniature');
  await expect(figure).toHaveAttribute('data-painted', 'true');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect((await clippedSquares(page)).count).toBe(0);
  expect((await boxOf(carrier)).width).toBeGreaterThan(16);
  await inspect(page, 'game');
  await carrier.click();
  await page.locator('.piece-menu__item', { hasText: 'Move' }).first().click();
  await inspect(page, 'menu');
  await page.locator('.piece-menu__confirm').click();
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  const targets = page.locator('.square--reachable');
  await expect(targets.first()).toBeVisible();
  // A preview replaces the .square--reachable class as the pointer moves.
  // Check a real, committed waypoint rather than counting transient highlights.
  const waypoint = page.locator('[data-square="5H"]');
  if (await page.evaluate(() => matchMedia('(any-hover: hover)').matches)) {
    await waypoint.click();
  } else {
    await waypoint.tap();
    await waypoint.tap();
  }
  await expect(waypoint).toHaveClass(/square--path/);
  await toggle(page, 'Use overhead view');
  await expect(page.locator('.app')).toHaveAttribute('data-stadium', 'overhead');
  await expect(figure).toHaveCount(0);
  await toggle(page, 'Switch to Classic');
  await expect(page.locator('[data-stadium]')).toHaveCount(0);
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(waypoint).toHaveClass(/square--path/);
  await toggle(page, 'Switch to Stadium');
  await toggle(page, 'Use 3D table');
  await expect(figure).toHaveAttribute('data-painted', 'true');
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(waypoint).toHaveClass(/square--path/);
  expect((await clippedSquares(page)).count).toBe(0);
});
