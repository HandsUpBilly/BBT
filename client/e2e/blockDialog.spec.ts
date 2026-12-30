import { test, expect } from '@playwright/test';
import { boxOf, hasHorizontalOverflow, startScenario } from './helpers';

// This spec drives a complete Puzzle 6 block before it can inspect the modal.
// The iPhone desktop-website emulation can approach the shared 60s ceiling
// when the animated playbook is running alongside another browser worker.
test.setTimeout(90_000);

test.beforeEach(async ({ page }) => {
  await startScenario(page, 'Things are getting serious', 'Block Dialog Tester', 'classic');

  await page.locator('.square[data-square="7F"]').press('Enter');
  await page.getByRole('button', { name: 'Block', exact: true }).press('Enter');
  await page.locator('.piece-menu__confirm').press('Enter');
  const target = page.locator('.square[data-square="6F"]');
  await expect(target).toHaveClass(/square--block-target/);
  await target.press('Enter');
  await page.locator('.block-split').waitFor({ state: 'visible' });
});

test('explains the dice and fits every supported viewport', async ({ page }) => {
  const dialog = page.locator('.block-split');
  await expect(page.locator('.action-dock .block-split')).toHaveCount(0);
  await expect(page.locator('.app--game > .modal-backdrop .block-split')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInViewport({ ratio: .99 });
  await expect(dialog.getByText('Possible outcomes')).toBeVisible();
  await expect(dialog.getByText(/ST \d+ \+ \d+ assists? = \d+/).first()).toBeVisible();
  await expect(dialog.getByText(/\d dice?, (even strength|uphill|downhill)/)).toBeVisible();
  await expect(dialog.locator('.block-split__row--dead small')).not.toBeEmpty();
  await expect(dialog.getByRole('button', { name: 'Progress' })).toBeVisible();
  await expect(dialog.getByText(/pick/i)).toHaveCount(0);

  const dice = dialog.locator('.block-die-icon');
  const diceCount = await dice.count();
  expect(diceCount).toBeGreaterThan(0);
  await expect(dialog.locator('.block-die-icon__face')).toHaveCount(diceCount * 5);
  const reducedMotion = await page.evaluate(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches);
  const animationName = await dialog.locator('.block-die-icon__face').first()
    .evaluate(el => getComputedStyle(el).animationName);
  if (reducedMotion) {
    expect(animationName).toBe('none');
  } else {
    expect(animationName).toContain('block-die-face-');
  }

  const rollStyles = await dice.evaluateAll(elements => elements.map((element) => {
    const style = getComputedStyle(element);
    return {
      duration: style.getPropertyValue('--die-reel-duration'),
      delay: style.getPropertyValue('--die-reel-delay'),
    };
  }));
  for (const style of rollStyles) {
    expect(style.duration).toMatch(/^\d+\.\d{2}s$/);
    expect(style.delay).toMatch(/^-?\d+\.\d{2}s$/);
  }

  for (let index = 0; index < diceCount; index += 1) {
    const die = await boxOf(dice.nth(index));
    expect(die.width, 'preview block die is deliberately prominent').toBeGreaterThanOrEqual(56);
  }

  const viewport = page.viewportSize()!;
  const bounds = await boxOf(dialog);
  expect(bounds.left).toBeGreaterThanOrEqual(-1);
  expect(bounds.right).toBeLessThanOrEqual(viewport.width + 1);
  expect(bounds.top).toBeGreaterThanOrEqual(-1);
  expect(bounds.bottom).toBeLessThanOrEqual(viewport.height + 1);
  expect(await hasHorizontalOverflow(page)).toBe(false);
});
