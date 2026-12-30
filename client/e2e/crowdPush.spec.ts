import { test, expect } from '@playwright/test';
import { startScenario } from './helpers';

for (const view of ['classic', 'stadium'] as const) {
  for (const chain of [false, true]) {
    test(`${view}: ${chain ? 'chain push' : 'direct push'} must use the pitch before the crowd`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const piece = (id: string, team: string, col: number, row: number) => ({
        id, team, role: 'lineman', name: id, position: { col, row },
        ma: 6, st: team === 'human' ? 6 : 3, ag: 3, pa: 4, av: 9,
        skills: [], hasBall: false,
      });
      const pieces = [piece('attacker', 'human', 4, 1), piece('defender', 'orc', 5, 0)];
      if (chain) pieces.push(piece('chain-player', 'orc', 6, 0));
      await page.route('**/api/scenarios', route => route.fulfill({ json: {
        scenarios: [{ id: 'ci-crowd', name: 'CI crowd priority', description: 'Isolated push regression',
          activeTeam: 'human', teams: ['human', 'orc'], objective: 'crowd-surf',
          enabledActions: ['block'], freePlay: true, published: true, ballPosition: null, pieces }], series: [],
      } }));
      await startScenario(page, 'CI crowd priority', 'Push QA', view);
      await page.locator('[data-square="1E"]').press('Enter');
      const block = page.getByRole('button', { name: 'Block', exact: true });
      await block.press('Enter');
      await expect(block).toHaveAttribute('aria-pressed', 'true');
      await page.locator('.piece-menu__confirm').press('Enter');
      await page.locator('[data-square="0F"]').press('Enter');
      await page.locator('.block-split').getByRole('button', { name: view === 'classic' ? 'Progress' : 'Play outcomes' }).click();
      const intro = page.locator('.universe-intro');
      if (await intro.isVisible()) await page.keyboard.press('Escape');
      await expect(page.locator('.square--push-target')).toHaveCount(1);
      await expect(page.locator('[data-square="0G"]')).toHaveClass(/square--push-target/);
      await expect(page.getByRole('button', { name: 'Push into crowd' })).toHaveCount(0);
      if (chain) {
        await page.locator('[data-square="0G"]').press('Enter');
        await expect(page.locator('.square--push-target')).toHaveCount(2);
        await expect(page.locator('[data-square="0H"]')).toHaveClass(/square--push-target/);
        await expect(page.locator('[data-square="1H"]')).toHaveClass(/square--push-target/);
        await expect(page.getByRole('button', { name: 'Push into crowd' })).toHaveCount(0);
      }
    });
  }
}
