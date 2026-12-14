import { test, expect } from '@playwright/test';
import { startScenario, boxOf, canHover, isCompact } from './helpers';

/**
 * Two player cards while a two-player action is being aimed.
 *
 * Deciding a block means holding the attacker's Strength against the
 * defender's. With one card that swapped on hover, that was a memory test: look
 * at the attacker, move the cursor, watch the attacker disappear.
 *
 * Scenario 006 is the fixture — it is the only one with humans and orcs already
 * in contact, so a Block is available without moving first.
 */
test.describe('two-player comparison', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!(await canHover(page)), 'the comparison is driven by hover');
    test.skip(await isCompact(page), 'the side rail is the wide layout');
    await startScenario(page, 'Things are getting serious');
  });

  /** Declares a Block on the human already in contact at 7F. */
  async function declareBlock(page: import('@playwright/test').Page) {
    await page.locator('.square[data-square="7F"] .piece').click();
    await page.locator('.piece-menu').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Block', exact: true }).click();
    await page.locator('.piece-menu__confirm').click();
    await expect(page.locator('.square--block-target').first()).toBeVisible();
  }

  test('shows one card until a second player is involved', async ({ page }) => {
    await page.locator('.square[data-square="7F"]').hover();
    await expect(page.locator('.side-col--right .panel')).toHaveCount(1);
    await expect(page.locator('.panel__role-tag')).toHaveCount(0);
  });

  test('adds the target below the attacker, each one labelled', async ({ page }) => {
    await declareBlock(page);
    await page.locator('.square[data-square="6F"]').hover();

    const panels = page.locator('.side-col--right .panel');
    await expect(panels).toHaveCount(2);
    await expect(panels.nth(0).locator('.panel__role-tag')).toHaveText('Acting');
    await expect(panels.nth(1).locator('.panel__role-tag')).toHaveText('Target');

    // The attacker stays put; the target arrives underneath it.
    const acting = await boxOf(panels.nth(0));
    const target = await boxOf(panels.nth(1));
    expect(target.y, 'target card sits below the acting card').toBeGreaterThan(acting.y);
  });

  test('both cards keep their stats readable', async ({ page }) => {
    await declareBlock(page);
    await page.locator('.square[data-square="6F"]').hover();

    const panels = page.locator('.side-col--right .panel');
    for (const index of [0, 1]) {
      const stats = panels.nth(index).locator('.panel__stat');
      await expect(stats).toHaveCount(5);
      await expect(panels.nth(index).locator('.panel__name')).toBeVisible();

      const statBoxes = await Promise.all(
        Array.from({ length: 5 }, (_, statIndex) => boxOf(stats.nth(statIndex))),
      );
      expect(
        Math.max(...statBoxes.map(box => box.top)) - Math.min(...statBoxes.map(box => box.top)),
        'all five stats share one scan line',
      ).toBeLessThan(2);
    }
  });

  test('uses one compact matchup dossier instead of two full portrait cards', async ({ page }) => {
    await declareBlock(page);
    await page.locator('.square[data-square="6F"]').hover();

    const matchup = page.locator('.player-matchup');
    const panels = matchup.locator('.panel');
    await expect(matchup).toBeVisible();
    await expect(matchup.locator('.player-matchup__divider')).toHaveText('VS');

    for (const index of [0, 1]) {
      const portrait = await boxOf(panels.nth(index).locator('.panel__portrait-wrap'));
      expect(portrait.width, 'compact portrait width').toBeLessThanOrEqual(58);
      expect(portrait.height, 'compact portrait height').toBeLessThanOrEqual(58);
    }

    const matchupBox = await boxOf(matchup);
    expect(matchupBox.height, 'matchup dossier height').toBeLessThan(330);
  });

  test('the pair fits the rail without moving the board', async ({ page }) => {
    await declareBlock(page);
    const boardBefore = await boxOf(page.locator('.pitch__grid'));

    await page.locator('.square[data-square="6F"]').hover();
    await expect(page.locator('.side-col--right .panel')).toHaveCount(2);

    // The fixed-width wrapper owns scrolling. The inner player column fills
    // the width left after the scrollbar and grows with the cards.
    const rail = page.locator('.desktop-sidebar');
    const fits = await rail.evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
    const scrollable = await rail.evaluate((el) => getComputedStyle(el).overflowY);
    // Either it fits, or the rail scrolls — what it must never do is grow the
    // page or squeeze the board.
    expect(fits || scrollable === 'auto' || scrollable === 'scroll').toBe(true);
    if (!fits) await rail.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(rail.locator('.panel').last()).toBeInViewport({ ratio: 0.99 });
    if (!fits) await rail.evaluate(el => { el.scrollTop = 0; });

    const boardAfter = await boxOf(page.locator('.pitch__grid'));
    expect(boardAfter.x, 'board x position unchanged').toBeCloseTo(boardBefore.x, 0);
    expect(boardAfter.y, 'board y position unchanged').toBeCloseTo(boardBefore.y, 0);
    expect(boardAfter.width, 'board width unchanged').toBeCloseTo(boardBefore.width, 0);
    expect(boardAfter.height, 'board height unchanged').toBeCloseTo(boardBefore.height, 0);

    // Leave the pointer stationary over the target. A board that moves when
    // the second card appears removes the hover, moves back, and repeats.
    await page.waitForTimeout(500);
    await expect(page.locator('.side-col--right .panel')).toHaveCount(2);
    const boardSettled = await boxOf(page.locator('.pitch__grid'));
    expect(boardSettled.x, 'board remains horizontally stable').toBeCloseTo(boardBefore.x, 0);
    expect(boardSettled.y, 'board remains vertically stable').toBeCloseTo(boardBefore.y, 0);
  });

  test('drops back to one card when the cursor leaves', async ({ page }) => {
    await declareBlock(page);
    await page.locator('.square[data-square="6F"]').hover();
    await expect(page.locator('.side-col--right .panel')).toHaveCount(2);

    await page.locator('.hud').hover();

    await expect(page.locator('.side-col--right .panel')).toHaveCount(1);
    await expect(page.locator('.panel__role-tag')).toHaveCount(0);
  });
});
