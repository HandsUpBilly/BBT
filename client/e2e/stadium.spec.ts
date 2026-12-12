import { expect, test, type Page } from '@playwright/test';
import { boxOf, clippedSquares, hasHorizontalOverflow, signInAsGuest } from './helpers';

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
  for (const name of ['Begin Puzzle', 'Skip guide']) {
    const button = page.getByRole('button', { name });
    if (await button.isVisible()) await button.click();
  }
  await expect(page.locator('.square')).toHaveCount(390);
  const carrier = page.locator('.square:has(.piece--carrier)').first();
  const figure = carrier.locator('canvas.miniature');
  await expect(figure).toHaveAttribute('data-painted', 'true');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect((await clippedSquares(page)).count).toBe(0);
  expect((await boxOf(carrier)).width).toBeGreaterThan(16);
  await carrier.click();
  await page.locator('.piece-menu__item', { hasText: 'Move' }).first().click();
  await page.locator('.piece-menu__confirm').click();
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  const targets = page.locator('.square--reachable');
  await expect(targets.first()).toBeVisible();
  const moves = await targets.count();
  await toggle(page, 'Use overhead view');
  await expect(page.locator('.app')).toHaveAttribute('data-stadium', 'overhead');
  await expect(figure).toHaveCount(0);
  await toggle(page, 'Switch to Classic');
  await expect(page.locator('[data-stadium]')).toHaveCount(0);
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(targets).toHaveCount(moves);
  await toggle(page, 'Switch to Stadium');
  await toggle(page, 'Use 3D table');
  await expect(figure).toHaveAttribute('data-painted', 'true');
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(targets).toHaveCount(moves);
  expect((await clippedSquares(page)).count).toBe(0);
});
