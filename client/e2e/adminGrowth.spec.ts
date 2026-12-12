import { test, expect } from '@playwright/test';
import { signInAsGuest } from './helpers';
import { buildEngagementAnalytics } from '../../shared/analyticsStatistics.js';
import { buildPlayerStatistics } from '../../shared/statistics.js';

test('Statistics leads with growth and explains incomplete comparisons', async ({ page }) => {
  const data = buildEngagementAnalytics({ sessions: [], logins: [] });
  for (const row of data.growth!) {
    row.history[0].newPlayers = 5;
    row.current.newPlayers = 5;
    row.current.players = 10;
    row.previous.players = 20;
    row.current.visits = 12345;
    row.previous.visits = 12000;
    row.visitsSince = '2026-08-12T12:00:00Z';
    row.visitsComparable = row.days === 1;
    row.visitsPartial = row.days > 1;
  }
  await page.route('**/api/editor/analytics**', route => route.fulfill({ json: data }));
  await page.route('**/api/editor/logins**', route => route.fulfill({ json: [] }));
  await page.route('**/api/editor/statistics**', route => route.fulfill({
    json: buildPlayerStatistics({ scenarios: [], scenarioBoards: {}, seriesEntries: [] }),
  }));
  await page.goto('/');
  await signInAsGuest(page, 'Stats QA');
  await page.getByRole('button', { name: 'Admin', exact: true }).click();
  await page.getByRole('tab', { name: 'Statistics' }).click();
  const panel = page.getByRole('region', { name: 'Player growth' });
  await expect(panel.getByRole('article')).toHaveCount(8);
  await expect(panel.getByText('↑ +5 from zero')).toBeVisible();
  await expect(panel.getByText('↓ −10 · 50%')).toBeVisible();
  await expect(panel.getByText('12,345', { exact: true })).toBeVisible();
  await expect(panel.getByText('5 returning')).toBeVisible();
  await panel.getByRole('button', { name: '1 hour' }).click();
  const chart = panel.getByRole('region', { name: 'Activity over time' });
  const slider = chart.getByRole('slider');
  await expect(slider).toHaveAttribute('max', '11');
  await expect(slider).toHaveValue('0');
  await slider.press('End');
  await expect(slider).toHaveValue('11');
  await chart.getByRole('combobox').selectOption('visits');
  await expect(slider).toHaveAccessibleName('Inspect activity interval');
  await panel.getByRole('button', { name: '7 days' }).click();
  await expect(slider).toHaveAttribute('max', '6');
  await expect(panel.getByText('Partial period')).toHaveCount(2);
  await panel.getByText('How these numbers are counted').click();
  await expect(panel.getByText(/Logins include guests/)).toBeVisible();
  const box = await panel.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect(await panel.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
});
