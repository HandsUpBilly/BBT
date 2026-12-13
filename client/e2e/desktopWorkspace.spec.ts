import { test, expect } from '@playwright/test';
import { startScenario, boxOf, canHover } from './helpers';

for (const view of ['classic', 'stadium'] as const) {
  test(`${view} desktop pitch stays fixed through action selection and cancellation`, async ({ page }) => {
    await startScenario(page, 'Things are getting serious', 'Workspace QA', view);
    const pitch = page.locator('.pitch__grid');
    const before = await boxOf(pitch);
    const stable = async () => {
      const after = await boxOf(pitch);
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(after[key] - before[key]), `pitch ${key} shifted`).toBeLessThanOrEqual(0.5);
      }
    };
    await page.locator('.square[data-square="7F"]').click();
    await expect(page.locator('.piece-menu')).toBeVisible();
    await stable();
    await page.getByRole('button', { name: 'Block', exact: true }).click();
    await stable();
    await page.locator('.piece-menu__confirm').click();
    await expect(page.locator('.square[data-square="6F"]')).toHaveClass(/square--block-target/);
    await stable();
    await page.keyboard.press('Escape');
    await stable();
    await page.locator('.square[data-square="7F"]').click();
    await page.getByRole('button', { name: 'Move', exact: true }).click();
    await page.getByRole('button', { name: 'Start Move', exact: true }).click();
    const target = page.locator('.square[data-square="8F"]');
    await expect(target).toHaveClass(/square--reachable/);
    if (!(await canHover(page))) {
      // Touch first previews a waypoint, then commits it, then finishes the
      // route. Assert the preview before progressing instead of skipping it.
      await target.tap();
      await expect(target.locator('.square__roll-target')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Confirm Move', exact: true })).toHaveCount(0);
      await stable();
      await target.tap();
      await expect(target).toHaveClass(/square--path/);
      await expect(target.locator('.step-num--committed')).toBeVisible();
      await stable();
      await target.tap();
    } else {
      await target.click();
      await stable();
      await target.click();
    }
    const confirm = page.getByRole('button', { name: 'Confirm Move', exact: true });
    await expect(confirm).toBeInViewport();
    await stable();
    await confirm.click();
    await stable();
    const dock = await boxOf(page.getByRole('region', { name: 'Game controls' }));
    expect(dock.left).toBeGreaterThanOrEqual(before.right);
  });
}
