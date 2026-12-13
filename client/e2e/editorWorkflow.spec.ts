import { test, expect } from '@playwright/test';
import scenario from '../src/scenarios/scenario-006.json' with { type: 'json' };
import { signInAsGuest } from './helpers';

test('editor preserves a rejected draft and separates save from confirmed publish', async ({ page }) => {
  let reject = true;
  const saves: { revision: string | undefined; name: string }[] = [];
  const publications: unknown[] = [];
  await page.route('**/api/editor/access', route => route.fulfill({ json: { isAdmin: true } }));
  await page.route('**/api/editor/scenarios', route => route.fulfill({ json: {
    scenarios: [scenario], series: [], revisions: { 'scenarios/scenario-006': 7 },
    publishedRevisions: { 'scenarios/scenario-006': 5 },
    pendingPublish: { scenarios: [], series: [] },
  } }));
  await page.route('**/api/editor/scenarios/scenario-006', route => {
    const draft = route.request().postDataJSON();
    saves.push({ revision: route.request().headers()['x-editor-revision'], name: draft.name });
    return route.fulfill(reject
      ? { status: 409, json: { errors: ['Draft changed elsewhere. Reload before saving.'] } }
      : { json: { ...draft, revision: 8 } });
  });
  await page.route('**/api/editor/content-publish', route => {
    publications.push(route.request().postDataJSON());
    return route.fulfill({ json: { publishedRevision: 6, public: true } });
  });
  await page.goto('/');
  await signInAsGuest(page, 'Editor regression QA');
  await page.getByRole('button', { name: 'Admin', exact: true }).click();
  const name = page.locator('.editor__metadata').getByLabel('Name', { exact: true });
  await expect(name).toHaveValue(scenario.name);
  await name.fill('Reviewed synthetic draft');
  const save = page.getByRole('button', { name: 'Save Draft', exact: true });
  const publish = page.getByRole('button', { name: 'Publish Draft', exact: true });
  await expect(publish).toBeDisabled();
  await save.click();
  await expect(page.getByRole('status')).toContainText('Draft changed elsewhere');
  await expect(name).toHaveValue('Reviewed synthetic draft');
  await expect(page.locator('.editor__draft-state')).toContainText('Unsaved changes');
  await expect(publish).toBeDisabled();
  expect(publications).toEqual([]);
  // Explicitly model a server accepting the same revision, without navigating
  // away or discarding the user's edit. This is browser UI coverage; the real
  // server CAS rejection is covered by handler tests.
  reject = false;
  await save.click();
  await expect(page.getByRole('status')).toContainText('Saved draft scenario-006');
  expect(saves).toEqual([
    { revision: '7', name: 'Reviewed synthetic draft' },
    { revision: '7', name: 'Reviewed synthetic draft' },
  ]);
  expect(publications).toEqual([]);
  await expect(publish).toBeEnabled();
  await publish.click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toBeVisible();
  expect(publications).toEqual([]);
  await confirmation.getByRole('button', { name: 'Publish Draft', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Published scenario-006');
  expect(publications).toHaveLength(1);
  expect(publications[0]).toMatchObject({ kind: 'scenarios', id: 'scenario-006', expectedRevision: 8, expectedPublishedRevision: 5 });
  await expect(publish).toBeDisabled();
});
