import { expect, test } from '@playwright/test';
import { hasHorizontalOverflow, signInAsGuest } from './helpers';

async function openTutorialChooser(page: import('@playwright/test').Page) {
  await page.goto('/');
  await signInAsGuest(page, 'Tutorial Coach Tester');
  await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
}

async function startFirstGuidedAttempt(page: import('@playwright/test').Page) {
  await openTutorialChooser(page);
  await page.getByRole('button', { name: 'Play', exact: true }).first().click();
  const objective = page.getByRole('complementary', { name: 'Tutorial drill objective' });
  await expect(objective.getByText('Movement', { exact: true })).toBeVisible();
  await objective.getByRole('button', { name: 'Dismiss drill objective' }).click();
}

async function openGuide(page: import('@playwright/test').Page) {
  const tools = page.getByRole('button', { name: 'Game tools' });
  if (await tools.isVisible()) {
    await tools.click();
    await page.getByRole('menuitem', { name: 'Tutorial guide' }).click();
  } else {
    await page.getByRole('button', { name: 'Tutorial guide' }).click();
  }
  const guide = page.getByRole('dialog', { name: 'Movement', exact: true });
  await expect(guide).toBeVisible();
  return guide;
}

test('series chooser can start Puzzle 6 with its own objective', async ({ page }, testInfo) => {
  test.skip(!['iphone-se', 'desktop'].includes(testInfo.project.name), 'Representative phone and desktop coverage');
  await openTutorialChooser(page);

  await expect(page.getByRole('heading', { name: 'Choose a Tutorial drill' })).toBeVisible();
  await expect(page.getByText('0 complete · 6 remaining')).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).last().click();

  const objective = page.getByRole('complementary', { name: 'Tutorial drill objective' });
  await expect(objective.getByText('Blocking, Pickups and Parallel Universes')).toBeVisible();
  await expect(page.getByText(/Series progress 0 \/ 6 complete/)).toBeVisible();
});

test('series chooser keeps per-drill rankings and returns to the run', async ({ page }, testInfo) => {
  test.skip(!['iphone-se', 'desktop'].includes(testInfo.project.name), 'Representative phone and desktop coverage');
  await openTutorialChooser(page);

  await expect(page.getByRole('button', { name: /^Rankings for / })).toHaveCount(6);
  await page.getByRole('button', { name: /^Rankings for / }).first().click();
  await expect(page.locator('.leaderboard')).toBeVisible();
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a Tutorial drill' })).toBeVisible();
  await expect(page.getByText('0 complete · 6 remaining')).toBeVisible();
});

test('movement help follows selection and the guide reveals a diagram and suggestion', async ({ page }, testInfo) => {
  test.skip(!['iphone-se', 'desktop'].includes(testInfo.project.name), 'Representative phone and desktop coverage');
  await startFirstGuidedAttempt(page);
  const caption = page.getByRole('complementary', { name: 'Movement guidance' });
  await expect(caption).toBeHidden();
  await page.locator('.square:has(.piece--carrier)').first().click();
  await expect(caption).toBeVisible();
  await expect(caption.getByText(/Move previews every reachable destination/)).toBeVisible();
  await caption.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(caption).toBeHidden();
  await page.locator('.piece-menu__item', { hasText: 'Move' }).first().click();
  await page.locator('.piece-menu__confirm').click();
  await expect(page.locator('.square--reachable').first()).toBeVisible();
  const guide = await openGuide(page);
  await guide.getByRole('button', { name: /^Movement/ }).click();
  await expect(guide.getByRole('img', { name: /selected player and the Move action/i })).toBeVisible();
  const suggestion = guide.getByText(/Choose the player that advances/);
  await expect(suggestion).toBeHidden();
  await guide.getByRole('button', { name: 'Suggest what to consider next' }).click();
  await expect(suggestion).toBeVisible();
  await guide.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.square--reachable').first()).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

test('guide actions remain reachable in a narrow, magnified viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'iphone-se', 'Narrow phone coverage');
  await page.setViewportSize({ width: 320, height: 568 });
  await startFirstGuidedAttempt(page);
  const guide = await openGuide(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const close = guide.getByRole('button', { name: 'Close' });
  await close.scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await close.click();
  await expect(guide).toBeHidden();
});

test('dismissing the objective is local to this attempt and the guidance setting survives restart', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'iphone-se', 'Compact Game Tools coverage');
  await startFirstGuidedAttempt(page);
  const objective = page.getByRole('complementary', { name: 'Tutorial drill objective' });
  const restart = async () => {
    await page.getByRole('button', { name: 'Game tools' }).click();
    await page.getByRole('menuitem', { name: 'Restart turn' }).click();
  };
  await expect(objective).toBeHidden();
  const guide = await openGuide(page);
  await guide.getByRole('button', { name: 'Close' }).click();
  await restart();
  await expect(objective).toBeVisible();
  await objective.getByRole('button', { name: 'Dismiss drill objective' }).click();
  await page.getByRole('button', { name: /player menu for/i }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  const guidance = page.getByRole('checkbox', { name: /Tutorial guidance/ });
  await expect(guidance).toBeChecked();
  await guidance.uncheck();
  await page.getByRole('button', { name: '← Back' }).click();
  await restart();
  await expect(objective).toBeHidden();
  await expect(await openGuide(page)).toBeVisible();
});
