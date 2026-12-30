import { test, expect } from '@playwright/test';

test('a long branch review keeps its action log reachable inside the viewport', async ({ page }) => {
  await page.goto('/?view=stadium');
  await expect(page.locator('.identity-gate__login')).toBeVisible();
  await expect(page.locator('.view-switch')).toHaveCount(0);
  await page.evaluate(async () => {
    document.getElementById('root')!.style.display = 'none';
    const fixture = '/src/test/stadiumResultFixture.tsx';
    await import(fixture);
  });
  const score = page.getByRole('button', { name: 'Score this route' });
  await score.click();
  await expect(page.locator('.universe-current strong')).toHaveText('Universe 2');
  await score.click();
  const modal = page.getByRole('dialog', { name: 'Touchdown!' });
  const total = modal.locator('.result-total');
  const submit = modal.getByRole('button', { name: 'Submit Score' });
  await expect(total).toContainText('83.3%');
  await expect(modal.getByText('3 of 3 universes scored')).toBeVisible();
  await modal.getByRole('button', { name: 'Game tree' }).click();
  await expect(modal.locator('.branch-chip__rewind, .branch-chip__concede')).toHaveCount(0);
  await modal.getByRole('button', { name: /^Universe 2:/ }).click();
  const scroll = modal.locator('.result-body');
  const ledger = modal.getByRole('heading', { name: 'Decision log' });
  await expect(ledger).toBeAttached();
  for (const size of [page.viewportSize()!, { width: 320, height: 568 }, { width: 568, height: 320 }]) {
    await page.setViewportSize(size);
    await expect(total).toBeInViewport({ ratio: .99 });
    await expect(submit).toBeInViewport({ ratio: .99 });
    expect(await modal.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await scroll.evaluate(el => getComputedStyle(el).overflowY)).toBe('auto');
    await ledger.scrollIntoViewIfNeeded();
    await expect(ledger).toBeInViewport();
    await expect(submit).toBeInViewport({ ratio: .99 });
    await expect(total).toBeInViewport({ ratio: .99 });
  }
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('button', { name: 'Overview' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
});
