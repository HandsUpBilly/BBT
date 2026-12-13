import { expect, test } from '@playwright/test';

test('deployed revision serves the app, assets and published catalogue', async ({ page, request }) => {
  const revision = await request.get('/build-info.json');
  expect(revision.ok()).toBe(true);
  expect((await revision.json()).commit).toBe(process.env.E2E_EXPECTED_SHA);
  const catalogue = await request.get('/api/scenarios');
  expect(catalogue.ok()).toBe(true);
  expect(catalogue.headers()['content-type']).toContain('application/json');
  const data = await catalogue.json();
  expect(Array.isArray(data.scenarios)).toBe(true);
  expect(data.scenarios.length).toBeGreaterThan(0);
  expect(data.scenarios.every((s: { published?: boolean }) => s.published !== false)).toBe(true);

  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.url().includes('/assets/') && !response.ok()) failures.push(`${response.status()} ${response.url()}`);
  });
  // Browsing smoke must not write logins, analytics, content or scores to shared storage.
  await page.route('**/api/**', route => ['GET', 'HEAD'].includes(route.request().method())
    ? route.continue() : route.fulfill({ status: 204 }));
  for (const view of ['classic', 'stadium']) {
    const response = await page.goto('/?view=' + view);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Interface' }).getByRole('button', { name: view, exact: false })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(failures).toEqual([]);
});

test('anonymous callers cannot read editor drafts or history', async ({ request }) => {
  for (const path of ['/api/editor/scenarios', '/api/editor/content-history']) {
    const response = await request.get(path);
    expect([401, 403]).toContain(response.status());
    expect(response.headers()['content-type']).toContain('application/json');
  }
});
