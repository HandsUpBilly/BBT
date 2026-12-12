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
  await page.getByRole('button', { name: 'Dismiss drill objective' }).click();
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

test('Arena keeps coordinates playable while swapping ends and zooming', async ({ page }) => {
  await page.goto('/?view=arena');
  await signInAsGuest(page, 'Arena Tester');
  const selector = page.getByRole('group', { name: 'Interface' });
  await expect(selector.getByRole('button', { name: 'Arena' })).toHaveAttribute('aria-pressed', 'true');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await page.getByRole('button', { name: 'Start tutorial' }).click();
  await page.locator('.tutorial-chooser__card').first().getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Dismiss drill objective' }).click();
  const carrier = page.locator('.square:has(.piece--carrier)').first();
  const model = carrier.locator('.arena-model');
  await expect(model).toHaveAttribute('data-painted', 'true');
  const firstWidth = (await boxOf(carrier)).width;
  expect(firstWidth).toBeGreaterThan(16);
  expect((await clippedSquares(page)).count).toBe(0);
  const compact = await page.getByRole('button', { name: 'Game tools' }).isVisible();
  async function lens(desktop: string, mobile = desktop) {
    if (compact) {
      await page.getByRole('button', { name: 'Game tools' }).click();
      await page.getByRole('menuitem', { name: mobile, exact: true }).click();
    } else {
      await page.getByRole('button', { name: desktop, exact: true }).click();
    }
  }
  if (!compact) {
    const side = page.locator('.arena-studio canvas');
    await expect(side).toHaveAttribute('data-painted', 'true');
    const pixels = await side.evaluate(el => (el as HTMLCanvasElement).toDataURL());
    await page.getByRole('button', { name: 'Turn miniature right' }).click();
    await expect.poll(() => side.evaluate((el, before) => (el as HTMLCanvasElement).toDataURL() !== before, pixels)).toBe(true);
  }
  await carrier.click();
  await page.locator('.piece-menu__item', { hasText: 'Move' }).first().click();
  await page.locator('.piece-menu__confirm').click();
  const waypoint = page.locator('[data-square="5H"]');
  if (compact) {
    await waypoint.tap();
    await waypoint.tap();
  } else {
    await waypoint.click();
  }
  await expect(waypoint).toHaveClass(/square--path/);
  const start = await page.locator('.square').first().getAttribute('data-square');
  await lens('Swap ends');
  await expect(page.locator('.square').last()).toHaveAttribute('data-square', start!);
  await expect(waypoint).toHaveClass(/square--path/);
  await lens('2×', 'Zoom in 2×');
  await expect.poll(async () => (await boxOf(carrier)).width).toBeGreaterThan(firstWidth * 1.6);
  await expect(carrier).toBeInViewport();
  await lens('Fit', 'Fit pitch');
  await lens('Swap ends');
  await toggle(page, 'Switch to Stadium');
  await expect(carrier.locator('canvas.miniature')).toHaveAttribute('data-painted','true');
  await toggle(page, 'Switch to Classic');
  await expect(carrier.locator('canvas')).toHaveCount(0);
  await toggle(page, 'Switch to Arena');
  await expect(model).toHaveAttribute('data-painted', 'true');
  await expect(waypoint).toHaveClass(/square--path/);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await page.getByRole('button', {name: 'Clear route'}).click();
  await expect(waypoint).not.toHaveClass(/square--path/);
  await expect(carrier.locator('.piece--selected')).toBeVisible();

  // Choose a real reachable end-zone square, independent of the defence.
  const goal = await page.locator('.square--endzone-human.square--reachable').evaluateAll(cells =>
    cells.map(el => ({ name: el.getAttribute('data-square'), col: Number(el.getAttribute('data-col')) }))
      .sort((a,b) => Math.abs(a.col-7) - Math.abs(b.col-7))[0]?.name);
  expect(goal).toBeTruthy();
  const endpoint = page.locator('[data-square="'+goal+'"]');
  const dismissHint = async () => {
    const dismiss = page.locator('.tutorial-context-caption button').first();
    if (await dismiss.isVisible()) await dismiss.click();
  };
  await dismissHint();
  for (let tap = 0; tap < 2; tap++) {
    if (compact) await endpoint.tap();
    else await endpoint.click();
    await dismissHint();
  }
  await page.getByRole('button',{name:'Confirm Move', exact:true}).click();
  const replay = page.getByRole('region',{name:'Review your play'});
  await expect(replay).toBeVisible();
  await expect(page.locator('.arena-finish canvas')).toHaveAttribute('data-painted','true');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await expect(replay.locator('canvas[data-painted]').first()).toBeAttached();
  const slider = replay.getByRole('slider',{name:'Replay step'});
  const total = Number(await slider.getAttribute('max'));
  expect(total).toBeGreaterThan(0);
  await replay.getByRole('button',{name:'Replay',exact:true}).click();
  await expect(slider).toHaveValue('0');
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0);
  await replay.getByRole('button',{name:'Pause',exact:true}).click();
  await replay.getByRole('button',{name:'Routes',exact:true}).click();
  await expect(replay.locator('.play-diagram')).toBeVisible();
  await replay.getByRole('button',{name:'3D',exact:true}).click();
  await expect(replay.locator('.arena-film__screen')).toBeVisible();
});
