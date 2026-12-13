import { test, expect, type Locator } from '@playwright/test';
import { signInAsGuest, boxOf, hasHorizontalOverflow } from './helpers';

async function press(locator: Locator) {
  if (test.info().project.use.hasTouch) await locator.tap();
  else await locator.click();
}

test('mobile coach keeps actions outside pitch zoom and warns before an invalid hand-off', async ({ page }) => {
  await page.goto('/?view=stadium');
  await signInAsGuest(page, 'Coach Tester');
  await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
  await page.locator('.tutorial-chooser__card').filter({ hasText: 'The Reikland Handoff' }).getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Interactive coach' })).toBeVisible();
  await page.screenshot({ path: 'test-results/coaching-start.png', fullPage: true });
  await press(page.locator('[data-square="14H"]'));
  await page.getByRole('button', { name: 'Hand-off', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Move', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Hand-off', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/coaching-menu.png', fullPage: true });
  const menu = await boxOf(page.locator('.piece-menu'));
  const pitch = await boxOf(page.locator('.pitch-wrapper'));
  expect(menu.top >= pitch.bottom || menu.left >= pitch.right).toBe(true);
  await page.getByRole('button', { name: 'Start Hand-off', exact: true }).click();
  await page.getByRole('button', { name: 'Choose receiver', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Move beside a standing teammate');
  await expect(page.locator('.piece--selected')).toHaveCount(1);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  const fit = page.getByRole('button', { name: 'Fit pitch', exact: true });
  if (await fit.count()) {
    await fit.click();
    const controls = await boxOf(page.locator('.action-dock'));
    await page.getByRole('button', { name: 'Zoom 2×', exact: true }).click();
    const zoomed = await boxOf(page.locator('.action-dock'));
    expect(zoomed.width).toBeCloseTo(controls.width, 0);
    await expect(fit).toBeInViewport();
  }
  // Move next to the receiver, finish the route, then explicitly confirm the transfer.
  const destination = page.locator('[data-square="9H"]');
  await press(destination);
  await press(destination);
  await expect(destination).toHaveClass(/square--path/);
  await press(destination);
  await page.getByRole('button', { name: 'Confirm Move', exact: true }).click();
  await press(page.locator('[data-square="8H"]'));
  await page.getByRole('button', { name: 'Confirm Hand-off', exact: true }).click();
  await expect(page.locator('[data-square="8H"] .piece--carrier')).toHaveCount(1);
  await expect(page.locator('[data-square="9H"] .piece--activated')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/coaching-handoff.png', fullPage: true });
});

test('movement drill teaches preview and confirmation, explains the result and permits another route', async ({ page }) => {
  await page.goto('/?view=stadium');
  await signInAsGuest(page, 'Movement Coach Tester');
  await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
  await page.locator('.tutorial-chooser__card').first().getByRole('button', { name: 'Play', exact: true }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Show example', exact: true }).click();
  await expect(page.locator('.coach-demo svg')).toBeVisible();
  expect(await page.locator('.coach-demo__tap').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
  await page.getByRole('button', { name: 'Replay demonstration', exact: true }).click();
  await expect(page.locator('.piece--selected, .piece--activated')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hide example', exact: true }).click();
  await press(page.locator('.square:has(.piece--carrier)'));
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await page.getByRole('button', { name: 'Start Move', exact: true }).click();
  const goal = await page.locator('.square--endzone-human.square--reachable').evaluateAll(cells => cells.map(cell => cell.getAttribute('data-square'))[0]);
  expect(goal).toBeTruthy();
  const destination = page.locator(`[data-square="${goal}"]`);
  await press(destination);
  await expect(page.getByRole('region', { name: 'Interactive coach' })).toContainText('Preview only');
  await press(destination);
  const confirm = page.getByRole('button', { name: 'Confirm Move', exact: true });
  await expect(confirm).toBeInViewport();
  await expect(page.locator('.action-dock__decision')).toContainText('Confirm move');
  await confirm.click();
  await expect(page.getByRole('dialog')).toContainText('Your route required');
  await page.getByRole('group', { name: 'Result views' }).getByRole('button', { name: 'Replay' }).click();
  await expect(page.getByRole('region', { name: 'Review your play' })).toBeVisible();
  await page.getByRole('button', { name: 'Try another route', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Interactive coach' })).toContainText('Tap an available player');
});
