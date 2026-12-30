import { expect, type Page } from '@playwright/test';
import { boxOf, isTouch, canHover, clippedSquares, hasHorizontalOverflow, signInAsGuest, startScenario } from './helpers';
import { isolatedSuite } from './isolatedSuite';

async function openDisplay(page: Page) {
  const touch = await isTouch(page);
  const menu = page.getByRole('button', { name: /Player menu for/ });
  if (touch) await menu.tap(); else await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('menuitem', { name: /Switch to/ })).toHaveCount(0);
  await expect(page.getByRole('menuitemcheckbox', { name: /Floodlights|Animations/ })).toHaveCount(0);
  const settings = page.getByRole('menuitem', { name: 'Settings', exact: true });
  if (touch) await settings.tap(); else await settings.click();
  const display = page.locator('.settings-display');
  await expect(display.getByRole('heading', { name: 'Display', exact: true })).toBeVisible();
  await expect(display.getByRole('group', { name: 'Interface' })).toBeVisible();
}

async function back(page: Page) {
  await page.getByRole('button', { name: '← Back' }).click();
}

async function toggle(page: Page, name: string) {
  await openDisplay(page);
  const choice = page.getByRole('group', { name: 'Interface' }).getByRole('button', { name, exact: true });
  await choice.click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await back(page);
}

const loginTest = isolatedSuite('stadium-login');
loginTest('Stadium fills a phone screen without pushing login below the fold', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const hero = page.locator('[data-stadium] .identity-gate__shell');
  const login = page.getByRole('button', { name: 'Log in', exact: true });
  const toggle = page.getByRole('group', { name: 'Interface' });
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    // WebKit can retain the preceding viewport's dynamic height for the
    // first layout after resizing. Check each cold visit at its device size.
    await page.goto('/');
    await expect.poll(async () => Math.abs((await boxOf(hero)).height - height)).toBeLessThan(1);
    const bounds = await boxOf(hero);
    expect(Math.abs(bounds.top)).toBeLessThan(1);
    expect(Math.abs(bounds.width - width)).toBeLessThan(1);
    const artwork = await boxOf(hero.locator('.stadium-art'));
    expect(artwork.top).toBeCloseTo(0, 0);
    expect(artwork.height).toBeGreaterThan(height * .55);
    await expect(toggle).toHaveCount(0);
    await expect(login).toBeInViewport({ ratio: .99 });
    expect(await hasHorizontalOverflow(page)).toBe(false);
  }
});

const preferencesTest = isolatedSuite('stadium-preferences');
preferencesTest('Stadium default, saved preference, temporary links and Free Play', async ({ page }) => {
  await page.goto('/');
  await signInAsGuest(page, 'Stadium Tester');
  await expect(page.locator('.series-row .formation')).toHaveCount(0);
  await expect(page.locator('.series-row__crest').first()).toBeVisible();
  await expect(page.locator('.series-row[data-tutorial] .learn-banner')).toBeVisible();
  await openDisplay(page);
  const selector = page.getByRole('group', { name: 'Interface' });
  await expect(selector.getByRole('button')).toHaveCount(2);
  const stadium = selector.getByRole('button', { name: 'Stadium' });
  const classic = selector.getByRole('button', { name: 'Classic' });
  await expect(stadium).toHaveAttribute('aria-pressed', 'true');
  await classic.click();
  await page.reload();
  await openDisplay(page);
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/?view=stadium');
  await openDisplay(page);
  await expect(stadium).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/');
  await openDisplay(page);
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await stadium.click();
  await page.goto('/?view=classic');
  await openDisplay(page);
  await expect(classic).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/');
  await expect(page.locator('.stadium-hero')).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await page.getByRole('tab', { name: 'Free Play' }).click();
  await expect(page.locator('.challenge-tile .formation svg').first()).toBeVisible();
  await toggle(page, 'Classic');
  await expect(page.getByRole('tab', { name: 'Free Play' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.challenge-tile').first()).toBeVisible();
});

const rankingsTest = isolatedSuite('stadium-rankings');
rankingsTest('returning from rankings keeps Free Play and leaving an empty series needs no warning', async ({ page }) => {
  await page.route('**/api/leaderboard/*', route => route.fulfill({ json: [{
    id: 'example', name: 'A long name on a phone', scenarioId: 'scenario-008', probability: 0.84,
    diceCount: 3, moves: [], date: '2026-06-01T12:00:00.000Z',
  }] }));
  await page.goto('/');
  await signInAsGuest(page, 'Menu Tester');
  const free = page.getByRole('tab', { name: 'Free Play' });
  await free.click();
  const filter = page.getByRole('button', { name: 'Specials' });
  await filter.click();
  const card = page.locator('.challenge-tile', { hasText: 'The Broken Crown' });
  await card.getByRole('button', { name: 'Rankings' }).click();
  const back = page.getByRole('button', { name: '← Back' });
  await expect(back).toBeInViewport();
  const score = page.getByRole('button', { name: 'View play by A long name on a phone' });
  await expect(score).toBeVisible();
  await expect(page.locator('.lb-table__prob')).toHaveText('84%');
  const account = await boxOf(page.getByRole('button', { name: /Player menu for/ }));
  const title = await boxOf(page.locator('.leaderboard__title'));
  expect(account.bottom).toBeLessThanOrEqual(title.top);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect(await page.locator('.lb-table').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await back.click();
  await expect(free).toHaveAttribute('aria-selected', 'true');
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toBeInViewport();
  await page.getByRole('button', { name: 'Start tutorial' }).click();
  await expect(page.getByRole('progressbar', { name: 'Series progress' })).toHaveAttribute('value', '0');
  await page.getByRole('button', { name: '← Main menu' }).click();
  await expect(free).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

const moveTest = isolatedSuite('stadium-move');
moveTest('a plotted move survives floodlight and interface changes', async ({ page }) => {
  await page.goto('/?view=stadium');
  await signInAsGuest(page, 'Pitch Tester');
  await page.getByRole('button', { name: 'Start tutorial' }).click();
  await page.locator('.tutorial-chooser__card').first().getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('.pitch__grid').waitFor();
  await page.getByRole('button', { name: 'Skip coaching', exact: true }).click();
  // Tutorial interaction starts zoomed; Fit is a whole-pitch overview.
  expect((await boxOf(page.locator('.square:has(.piece--carrier)').first())).width).toBeGreaterThan(16);
  const fitPitch = page.getByRole('button', { name: 'Fit pitch', exact: true });
  if (await fitPitch.isVisible()) await fitPitch.click();
  await expect(page.locator('.square')).toHaveCount(390);
  const carrier = page.locator('.square:has(.piece--carrier)').first();
  const portrait = carrier.locator('img.piece__portrait');
  await expect(portrait).toBeVisible();
  await expect(page.locator('.pitch canvas')).toHaveCount(0);
  await expect(page.locator('.stadium-lamps')).toHaveCount(2);
  const face = await portrait.getAttribute('src');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect((await clippedSquares(page)).count).toBe(0);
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
  const lights = page.getByRole('checkbox', { name: /Floodlights/ });
  const bounds = await boxOf(carrier);
  const badge = await boxOf(carrier.locator('.piece--carrier > .ball-marker'));
  expect(badge.left).toBeGreaterThan(bounds.left + bounds.width / 2);
  expect(badge.bottom).toBeLessThan(bounds.top + bounds.height / 2);
  await openDisplay(page);
  await lights.click();
  await expect(lights).not.toBeChecked();
  const animations = page.getByRole('checkbox', { name: /Animations/ });
  await animations.uncheck();
  await back(page);
  await expect(page.locator('.app--game')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('.stadium-seats')).toHaveCount(0);
  await expect(waypoint).toHaveClass(/square--path/);
  expect(await boxOf(carrier)).toEqual(bounds);
  await openDisplay(page);
  await lights.click();
  await expect(lights).toBeChecked();
  await animations.check();
  await back(page);
  await expect(page.locator('.app--game')).toHaveAttribute('data-motion', 'on');
  await toggle(page, 'Classic');
  await expect(page.locator('[data-stadium]')).toHaveCount(0);
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(waypoint).toHaveClass(/square--path/);
  await toggle(page, 'Stadium');
  await expect(portrait).toHaveAttribute('src', face!);
  if (await page.getByRole('button', { name: 'Game tools' }).isVisible()) {
    await expect(page.locator('.stadium-seats')).toBeHidden();
  } else {
    await expect(page.locator('.stadium-seats')).toBeVisible();
  }
  await expect(carrier.locator('.piece--selected')).toBeVisible();
  await expect(waypoint).toHaveClass(/square--path/);
  expect((await clippedSquares(page)).count).toBe(0);
});

const replayTest = isolatedSuite('stadium-replay');
replayTest('an old Arena link opens Stadium with flat tokens, zoom and replay', async ({ page }) => {
  replayTest.setTimeout(120_000);
  await page.goto('/?view=arena');
  await signInAsGuest(page, 'Replay Tester');
  await openDisplay(page);
  const selector = page.getByRole('group', { name: 'Interface' });
  await expect(selector.getByRole('button', { name: 'Arena' })).toHaveCount(0);
  await expect(selector.getByRole('button', { name: 'Stadium' })).toHaveAttribute('aria-pressed', 'true');
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await back(page);
  await page.getByRole('button', { name: 'Start tutorial' }).click();
  await page.locator('.tutorial-chooser__card').first().getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Skip coaching', exact: true }).click();
  // Tutorial interaction starts zoomed; Fit is a whole-pitch overview.
  expect((await boxOf(page.locator('.square:has(.piece--carrier)').first())).width).toBeGreaterThan(16);
  const fitPitch = page.getByRole('button', { name: 'Fit pitch', exact: true });
  if (await fitPitch.isVisible()) await fitPitch.click();
  const carrier = page.locator('.square:has(.piece--carrier)').first();
  const portrait = carrier.locator('img.piece__portrait');
  await expect(portrait).toBeVisible();
  const face = await portrait.getAttribute('src');
  await expect(page.locator('.pitch canvas')).toHaveCount(0);
  const firstWidth = (await boxOf(carrier)).width;
  expect((await clippedSquares(page)).count).toBe(0);
  const compact = await page.getByRole('button', { name: 'Game tools' }).isVisible();
  async function lens(desktop: string, mobile = desktop) {
    if (compact) {
      const shortcuts = page.getByRole('group', { name: 'Pitch shortcuts' });
      await expect(fitPitch).toBeVisible();
      await shortcuts.getByRole('button', { name: mobile, exact: true }).tap();
      const tools = page.getByRole('button', { name: 'Game tools' });
      await tools.tap();
      await expect(tools).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByRole('menuitem', { name: /Fit pitch|Zoom|Follow|Swap ends/ })).toHaveCount(0);
      await tools.tap();
      await expect(tools).toHaveAttribute('aria-expanded', 'false');
    } else {
      await page.getByRole('button', { name: desktop, exact: true }).click();
    }
  }
  if (!compact) {
    await expect(page.locator('.side-col--right .panel__portrait')).toHaveAttribute('src', face!);
  }
  await carrier.click();
  await page.locator('.piece-menu__item', { hasText: 'Move' }).first().click();
  await page.locator('.piece-menu__confirm').click();
  const waypoint = page.locator('[data-square="5H"]');
  if (!(await canHover(page))) {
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
  await lens('2×', 'Zoom 2×');
  await expect.poll(async () => (await boxOf(carrier)).width).toBeGreaterThan(firstWidth * 1.6);
  await expect(carrier).toBeInViewport();
  await lens('Fit', 'Fit pitch');
  await lens('Swap ends');
  await toggle(page, 'Classic');
  await expect(page.locator('.stadium-seats')).toHaveCount(0);
  await toggle(page, 'Stadium');
  await expect(portrait).toHaveAttribute('src', face!);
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
  await expect(page.getByText('Overall score', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  const replay = page.getByRole('region',{name:'Review your play'});
  await expect(replay).toBeVisible();
  await expect(page.locator('.stadium-finish img')).toHaveAttribute('src', face!);
  await expect(page.locator('.stadium-finish__lights')).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await expect(replay.locator('canvas')).toHaveCount(0);
  const modes = replay.getByRole('group', { name: 'Replay mode' });
  await expect(modes.getByRole('button').first()).toHaveText('Routes');
  await expect(modes.getByRole('button', { name: 'Routes' })).toHaveAttribute('aria-pressed', 'true');
  await expect(replay.locator('.play-diagram__svg')).toBeVisible();
  await expect(replay.locator('.stadium-film__screen')).toHaveCount(0);
  const route = replay.locator('[data-route-kind="movement"]').first();
  const points = await route.getAttribute('points');
  expect(points?.split(' ').length).toBeGreaterThan(1);
  const slider = replay.getByRole('slider',{name:'Replay step'});
  await expect(slider).toHaveValue('1');
  const total = Number(await slider.getAttribute('max'));
  expect(total).toBeGreaterThan(1);
  await replay.getByRole('button',{name:'Replay',exact:true}).click();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(1);
  await replay.getByRole('button',{name:'Pause',exact:true}).click();
  await expect(replay.locator('.play-diagram__cursor')).toBeVisible();
  await expect(route).toHaveAttribute('points', points!);
  const paused = await slider.inputValue();
  await modes.getByRole('button',{name:'Pitch',exact:true}).click();
  await expect(replay.locator('.film-player img').first()).toBeVisible();
  await expect(slider).toHaveValue(paused);
  await modes.getByRole('button',{name:'Routes',exact:true}).click();
  await slider.press('End');
  await expect(slider).toHaveValue(String(total));
  await expect(route).toHaveAttribute('points', points!);
  await slider.press('Home');
  await expect(slider).toHaveValue('1');
  await expect(replay.locator('.play-diagram__cursor')).toHaveCount(0);
  await expect(route).toHaveAttribute('points', points!);
});

const resultTest = isolatedSuite('stadium-result');
resultTest('the scored universe card keeps its next action aligned, visible and focused', async ({ page }) => {
  await page.goto('/?view=stadium');
  await expect(page.locator('.identity-gate__login')).toBeVisible();
  await expect(page.locator('.view-switch')).toHaveCount(0);
  await page.evaluate(async () => {
    document.getElementById('root')!.style.display = 'none';
    const fixture = '/src/test/stadiumResultFixture.tsx';
    await import(fixture);
  });
  const score = page.getByRole('button', { name: 'Score this route' });
  const current = page.locator('.universe-current strong');
  await expect(current).toHaveText('Universe 1');
  const before = await boxOf(page.locator('.branch-strip'));
  await score.click();
  await expect(current).toHaveText('Universe 2');
  const back = page.getByRole('button', { name: 'Return to 1' });
  await expect(back).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await boxOf(page.locator('.branch-strip'))).height).toBe(before.height);
  for (const size of [page.viewportSize()!, { width: 320, height: 568 }, { width: 568, height: 320 }]) {
    await page.setViewportSize(size);
    await expect(back).toBeInViewport({ ratio: .99 });
    await expect(page.getByRole('status').filter({ hasText: 'scored' })).toContainText('Universe 1 scored');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  }
  await back.click();
  await expect(current).toHaveText('Universe 1');
  await expect(page.getByRole('button', { name: 'Game tree' })).toBeFocused();
  await page.getByRole('button', { name: 'Next open universe 2' }).click();
  await expect(current).toHaveText('Universe 2');
  await page.getByRole('button', { name: 'Dismiss score update' }).click();
  await expect(back).toHaveCount(0);
  await score.click();
  await expect(page.getByRole('dialog', { name: 'Touchdown!' })).toBeVisible();
});

const blockTest = isolatedSuite('stadium-block');
blockTest('Stadium block preview keeps outcome odds and actions reachable', async ({ page }) => {
  blockTest.setTimeout(120_000);
  await startScenario(page, /Loose Ball on the Goal Line|Things are getting serious/, 'Preview Tester');
  await expect(page.locator('[data-stadium]')).toBeVisible();
  await page.locator('.square[data-square="7F"]').press('Enter');
  const playerName = page.locator('.piece-menu__identity strong');
  await expect(playerName).toBeVisible();
  expect(await playerName.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const block = page.locator('.piece-menu__item', { hasText: 'Block' });
  // Stay on the keyboard throughout. A synthetic mouse click on the
  // floating menu leaves a pointer over the pitch as the menu closes.
  await block.press('Enter');
  await expect(block).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.piece-menu__confirm').press('Enter');
  const target = page.locator('.square[data-square="6F"]');
  await expect(target).toHaveClass(/square--block-target/);
  const boardBeforeComparison = await boxOf(page.locator('.pitch__grid'));
  await expect(page.locator('.piece-menu')).toHaveCount(0);
  await target.focus();
  await expect(target).toBeFocused();
  const sheet = page.locator('.info-sheet');
  const cards = (await sheet.isVisible() ? sheet : page.locator('.side-col--right')).locator('.panel');
  await expect(cards).toHaveCount(2);
  expect(await boxOf(page.locator('.pitch__grid'))).toEqual(boardBeforeComparison);
  if (await page.locator('.info-sheet').isVisible()) {
    await sheet.locator('.info-sheet__tab').click();
    await expect(cards.first().locator('.panel__stats')).toBeVisible();
    const stats = await Promise.all([0, 1].map(async index => {
      const card = cards.nth(index);
      const name = await boxOf(card.locator('.panel__name'));
      const line = await boxOf(card.locator('.panel__stats'));
      expect(name.bottom).toBeLessThanOrEqual(line.top + 1);
      expect((await boxOf(card.locator('.panel__role-tag'))).bottom).toBeLessThanOrEqual(name.top + 1);
      return line;
    }));
    if ((await boxOf(sheet)).width >= 282) {
      expect(Math.abs(stats[0].top - stats[1].top)).toBeLessThan(1);
    } else {
      expect(stats[1].top).toBeGreaterThan(stats[0].bottom);
      for (const card of await cards.all()) {
        await card.locator('.panel__stats').scrollIntoViewIfNeeded();
        await expect(card.locator('.panel__stats')).toBeInViewport();
        expect(await card.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
    }
  }
  await target.press('Enter');
  const preview = page.locator('.block-split');
  const play = preview.getByRole('button', { name: 'Play outcomes' });
  await expect(play).toBeVisible({ timeout: 30_000 });
  await expect(preview.locator('.block-split__row--dead .block-split__chance')).toBeVisible();
  await expect(preview.locator('.block-split__dice-graphic .block-die-icon').first()).toBeVisible();
  for (const size of [page.viewportSize()!, { width: 568, height: 320 }]) {
    await page.setViewportSize(size);
    await preview.evaluate(el => { el.scrollTop = 0; });
    await expect(play).toBeInViewport({ ratio: 0.99 });
    await expect(preview.getByRole('button', { name: 'Cancel' })).toBeInViewport({ ratio: 0.99 });
    expect(await preview.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await play.click();
  await expect(preview).toHaveCount(0);
  const intro = page.locator('.universe-intro');
  await expect(intro).toBeVisible();
  const outcomes = intro.locator('.universe-outcome');
  await expect(outcomes).toHaveCount(2);
  await expect(outcomes.first()).toContainText('Pushed + Down');
  await expect(outcomes.last()).toContainText('Universe 2');
  await page.keyboard.press('Escape');
  await expect(intro).toHaveCount(0);

  // Keep a real split on the pitch. Safari used to retain the 2x row
  // height while shrinking the columns back to Fit on portrait phones.
  await page.setViewportSize({ width: 430, height: 775 });
  await expect(page.locator('.universe-switch strong')).toBeVisible();
  await expect(page.locator('.pitch-splits')).toHaveCount(0);
  await page.locator('.branch-strip__introduction button').click();
  await expect(page.locator('.pitch--portrait')).toBeVisible();
  const stay = page.getByRole('button', { name: 'Stay', exact: true });
  const square = (id: string) => page.locator('[data-square="' + id + '"]');
  await square('5F').press('Enter');
  await stay.press('Enter');
  await expect(stay).toHaveCount(0);
  // Changing one's mind before declaring the second block must leave the first intact.
  await square('7G').click();
  await block.click();
  await page.locator('.piece-menu__confirm').click();
  await expect(square('6G')).toHaveClass(/square--block-target/);
  await page.getByRole('button', { name: 'Cancel action' }).click();
  await expect(square('6G')).not.toHaveClass(/square--block-target/);
  await expect(page.locator('.universe-switch strong')).toHaveText('Universe 1');
  await square('7G').click();
  await block.click();
  await page.locator('.piece-menu__confirm').click();
  await expect(square('6G')).toHaveClass(/square--block-target/);
  await square('6G').click();
  await play.click();
  await expect(preview).toHaveCount(0);
  await expect(intro).toHaveCount(0);
  await expect(page.locator('.universe-switch strong')).toHaveText('Universe 1.1');
  const wrapper = page.locator('.pitch-wrapper');
  const grid = page.locator('.pitch__grid');
  const shortcuts = page.getByRole('group', { name: 'Pitch shortcuts' });
  const fit = shortcuts.getByRole('button', { name: 'Fit pitch' });
  const zoom = shortcuts.getByRole('button', { name: 'Zoom 2×' });
  await expect(zoom).toBeVisible();
  const tree = page.locator('.universe-switch button').first();
  await expect(tree).toHaveAttribute('aria-expanded', 'false');
  await tree.click();
  await expect(tree).toHaveAttribute('aria-expanded', 'true');
  const list = page.locator('.branch-tree-nav__scroll');
  await expect(list.locator('.branch-strip-row')).toHaveCount(2);
  expect(await list.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(list.locator('button.branch-chip[aria-current="true"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Back to pitch' }).click();
  await expect(list).toHaveCount(0);
  const touch = await isTouch(page);
  const original = await boxOf(grid);
  for (let cycle = 0; cycle < 2; cycle++) {
    if (touch) await zoom.tap(); else await zoom.click();
    await expect(fit).toBeVisible();
    expect((await boxOf(grid)).width).toBeGreaterThan(original.width * 1.8);
    await wrapper.evaluate(el => { el.scrollTop = 150; el.scrollLeft = 65; });
    if (touch) await fit.tap(); else await fit.click();
    await expect(zoom).toBeVisible();
    const board = await boxOf(grid);
    const frame = await boxOf(wrapper);
    expect(Math.abs(board.height - original.height)).toBeLessThan(1);
    expect(Math.abs(board.width - original.width)).toBeLessThan(1);
    expect(board.top).toBeGreaterThanOrEqual(frame.top - 1);
    expect(board.bottom).toBeLessThanOrEqual(frame.bottom + 1);
    expect(await wrapper.evaluate(el => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
    const distortion = await grid.locator('.square').evaluateAll(cells =>
      Math.max(...cells.map(el => {
        const rect = el.getBoundingClientRect();
        return Math.abs(rect.width - rect.height);
      })));
    expect(distortion).toBeLessThan(1);
  }
  for (const viewport of [{ width: 775, height: 430 }, { width: 430, height: 775 }]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => (await clippedSquares(page)).count).toBe(0);
    const distortion = await grid.locator('.square').evaluateAll(cells => Math.max(...cells.map(el => {
      const rect = el.getBoundingClientRect();
      return Math.abs(rect.width - rect.height);
    })));
    expect(distortion).toBeLessThan(1);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await expect(page.locator('.universe-switch strong')).toHaveText('Universe 1.1');
  }
  await square('5G').press('Enter');
  await stay.press('Enter');
  await expect(stay).toHaveCount(0);
  const active = page.locator('.universe-switch strong');
  const before = await active.textContent();
  await page.getByRole('button', { name: /^Next open universe/ }).click();
  await expect(active).not.toHaveText(before!);
  await expect(preview).toHaveCount(0);
  await expect(intro).toHaveCount(0);
});

const statsTest = isolatedSuite('stadium-stats');
statsTest('compact player stats keep the inspected square under the pointer', async ({ page }) => {
  statsTest.setTimeout(90_000);
  // Both layouts have room above the pitch minimum. A sheet that grows on
  // inspection would borrow height from the board on either one.
  const mouse = await canHover(page);
  await page.setViewportSize(mouse ? { width: 800, height: 1050 } : { width: 390, height: 844 });
  await startScenario(page, /Loose Ball on the Goal Line|Things are getting serious/, 'Stats Tester');
  await expect(page.locator('[data-stadium]')).toBeVisible();
  const grid = page.locator('.pitch__grid');
  const sheet = page.getByRole('region', { name: 'Player details' });
  const tab = sheet.locator('.info-sheet__tab');
  const player = page.locator('.square[data-square="6F"]');
  await expect(sheet).toBeVisible();
  await expect(tab).toHaveAttribute('aria-expanded', 'false');
  // Inspection updates the collapsed label without opening a panel. Opening
  // details is explicit; once open, hovering/focusing another player is stable.
  if (mouse) await player.hover();
  else await player.tap();
  await expect(tab).toHaveAttribute('aria-expanded', 'false');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-expanded', 'true');
  await expect(sheet.locator('.panel__name')).toHaveText('Nobgul Linebasher');
  await expect(sheet.locator('.panel__stat-label')).toHaveText(['MA', 'ST', 'AG', 'PA', 'AV']);
  await expect(sheet.locator('.panel__stats')).toBeInViewport();
  const pitchBefore = await boxOf(grid);
  const cellBefore = await boxOf(player);
  const sheetBefore = await boxOf(sheet);
  const x = cellBefore.left + cellBefore.width / 2;
  const y = cellBefore.top + cellBefore.height / 2;
  const assertStable = async () => {
    expect(await boxOf(grid)).toEqual(pitchBefore);
    expect(await boxOf(player)).toEqual(cellBefore);
    expect(await boxOf(sheet)).toEqual(sheetBefore);
    expect(await page.evaluate(({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('.square')?.getAttribute('data-square'),
    { x, y })).toBe('6F');
  };
  // Focus uses the same inspection path, even without a mouse or pen.
  await page.locator('.square[data-square="6G"]').focus();
  await expect(sheet.locator('.panel__name')).toHaveText('Muzgash Skullkrak');
  await assertStable();
  await tab.click();
  await expect(tab).toHaveAttribute('aria-expanded', 'false');
  expect((await clippedSquares(page)).count).toBe(0);
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

const formationTest = isolatedSuite('stadium-formation');
formationTest('formation preview matches the card, closes and starts the chosen puzzle', async ({ page }) => {
  await page.goto('/');
  await signInAsGuest(page, 'Formation Tester');
  await page.getByRole('tab', { name: 'Free Play' }).click();
  const filters = page.locator('.challenge-filter');
  expect(await filters.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const card = page.locator('.challenge-tile').first();
  const inspect = card.getByRole('button', { name: /^Inspect formation/ });
  const markers = await card.locator('.formation svg g[transform]').count();
  expect(markers).toBeGreaterThan(0);
  await inspect.click();
  const preview = page.getByRole('dialog');
  await expect(preview).toBeVisible();
  await expect(preview.locator('svg g[transform]')).toHaveCount(markers);
  await expect(preview.getByRole('heading')).toHaveText(await card.locator('.challenge-tile__name').textContent() ?? '');
  await expect(preview.getByRole('button', { name: 'Close' })).toBeInViewport();
  expect(await preview.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await inspect.click();
  await preview.getByRole('button', { name: 'Play puzzle' }).click();
  await expect(page.locator('.pitch__grid')).toBeVisible();
});
