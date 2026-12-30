import { test, expect } from '@playwright/test';
import { dismissUniverseIntroduction, hasHorizontalOverflow, startScenario, boxOf, isCompact } from './helpers';

test.setTimeout(120_000);

test('game tree switches universes without overlaying sibling boards', async ({ page }) => {
  await startScenario(page, /Loose Ball on the Goal Line|Things are getting serious/, 'Split Point Tester', 'classic');

  const desktop = !(await isCompact(page));
  const initialPitch = await boxOf(page.locator('.pitch__grid'));

  // Make the real first block in this drill. The board state is shared with
  // blockDialog.spec.ts, so both outcomes come from actual game data.
  // Keyboard activation exercises the square's accessible route and avoids
  // WebKit tap-hit ambiguity over small pitch tokens.
  await page.locator('.square[data-square="7F"]').press('Enter');
  const blockChoice = page.getByRole('button', { name: 'Block', exact: true });
  await blockChoice.press('Enter');
  await expect(blockChoice).toHaveAttribute('aria-pressed', 'true');
  // WebKit can dispatch a forced tap through the floating menu instead of to
  // its confirmation control. Keyboard activation targets the button directly.
  await page.locator('.piece-menu__confirm').press('Enter');
  // The target overlay can lag behind the menu closing in WebKit. Wait for
  // the actual rules-engine targeting state before attempting the block.
  await expect(page.locator('.square[data-square="6F"]')).toHaveClass(/square--block-target/);
  await page.locator('.square[data-square="6F"]').click({ force: true });
  await page.locator('.block-split').waitFor({ state: 'visible', timeout: 30_000 });
  await page.locator('.block-split').getByRole('button', { name: 'Progress' }).click({ force: true });

  await dismissUniverseIntroduction(page, !!test.info().project.use.hasTouch);

  // Complete one outcome so the universes have observably different boards.
  // Select an empty legal destination explicitly. DOM order can put an occupied
  // chain link first on a compact WebKit viewport.
  const push = page.locator('.square--push-target').filter({ hasNot: page.locator('.piece') }).first();
  await expect(push).toBeVisible();
  await push.press('Enter');
  await expect(page.getByRole('button', { name: 'Follow Up', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Follow Up', exact: true }).click();

  const cards = page.locator('button.branch-chip');
  const current = page.locator('button.branch-chip[aria-current="true"]');
  const overlays = page.locator('.pitch-splits, .pitch-split-point__trigger, .piece--branch-ghost, .square--branch-ghost, .square__branch-flag, .square[aria-label*="other universes"]');
  const indicator = page.locator('.universe-current strong');
  const open = page.getByRole('button', { name: 'Game tree' });
  const pitch = page.locator('.pitch__grid');
  // A phone user must scroll to the launcher before tapping it. Include
  // every pixel of movement after that tap, including document scrolling.
  await open.scrollIntoViewIfNeeded();
  await expect(open).toBeInViewport({ ratio: 0.99 });
  const scrollY = await page.evaluate(() => window.scrollY);
  const baseline = await pitch.boundingBox();
  expect(baseline).not.toBeNull();
  await open.click();
  await expect(page.getByRole('dialog', { name: 'Game tree' })).toBeVisible();
  expect(await pitch.boundingBox()).toEqual(baseline);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  await expect(cards.nth(1)).toBeVisible();
  await expect(cards.first().locator('.branch-chip__dice')).toBeVisible();
  await expect(current).toHaveCount(1);
  await expect(overlays).toHaveCount(0);
  const board = () => page.locator('.square:has(> .piece)').evaluateAll(squares =>
    squares.map(square => ({
      square: square.getAttribute('data-square'),
      pieces: Array.from(square.querySelectorAll(':scope > .piece')).map(piece => piece.className),
    })));
  const originalBoard = await board();
  const original = await current.locator('.branch-chip__number').innerText();
  const other = page.locator('button.branch-chip:not([aria-current])').first();
  const alternate = await other.locator('.branch-chip__number').innerText();

  for (const number of [alternate, original]) {
    const card = page.locator('button.branch-chip[aria-label^="Universe ' + number + ':"]');
    await card.click();
    await expect(open).toHaveAttribute('aria-expanded', 'false');
    await expect(indicator).toHaveText('Universe ' + number);
    expect(await pitch.boundingBox()).toEqual(baseline);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    await open.click();
    await expect(card).toHaveAttribute('aria-current', 'true');
    await expect(current).toHaveCount(1);
    await expect(overlays).toHaveCount(0);
    if (number === original) await expect.poll(board).toEqual(originalBoard);
    else await expect.poll(board).not.toEqual(originalBoard);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  }
  if (desktop) {
    const stable = async () => {
      const box = await boxOf(page.locator('.pitch__grid'));
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(box[key] - initialPitch[key]), `tree changed pitch ${key}`).toBeLessThanOrEqual(0.5);
      }
    };
    await stable();
    await page.getByRole('button', { name: 'Back to pitch' }).click();
    await expect(page.locator('.universe-switch')).toContainText('Universe');
    await stable();
    await open.click();
    await stable();
    // Stress the real rendered tree's containment with many additional rows.
    // This checks layout growth, not rules-engine branching semantics.
    const scroll = page.locator('.branch-tree-nav__scroll');
    await scroll.evaluate(element => {
      const rows = element.querySelector('.branch-tree-strips')!;
      const row = rows.firstElementChild!;
      for (let i = 0; i < 20; i++) rows.appendChild(row.cloneNode(true));
      element.scrollTop = element.scrollHeight;
    });
    expect(await scroll.evaluate(el => el.scrollHeight > el.clientHeight && el.scrollTop > 0)).toBe(true);
    await stable();
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});
