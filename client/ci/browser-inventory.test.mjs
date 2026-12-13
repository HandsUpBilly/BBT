import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './browser-inventory.mjs';
const key = 'desktop | example.spec.ts | works';
const manifest = { cases: { [key]: { status: 'passed' } } };
const report = () => ({ suites: [{ specs: [{ title: 'works', file: 'example.spec.ts', tests: [{ projectName: 'desktop', expectedStatus: 'passed', annotations: [], status: 'expected', results: [{ status: 'passed' }] }] }] }] });
test('accepts a complete single execution', () => assert.deepEqual(validate(report(), manifest), []));
test('rejects missing and duplicate cases', () => {
  assert.match(validate({ suites: [] }, manifest).join(), /Missing/);
  const r = report(); r.suites.push(r.suites[0]);
  assert.match(validate(r, manifest).join(), /Duplicate/);
});
test('rejects unexpected skips, retries and failures', () => {
  for (const status of ['skipped', 'failed', 'timedOut', 'interrupted']) {
    const r = report(); r.suites[0].specs[0].tests[0].results[0].status = status;
    assert.ok(validate(r, manifest).length);
  }
  const r = report(); r.suites[0].specs[0].tests[0].results.push({ status: 'passed' });
  assert.match(validate(r, manifest).join(), /exactly once/);
});
test('requires the reviewed skip reason', () => {
  const m = { cases: { [key]: { status: 'skipped', reason: 'touch only' } } };
  const r = report(); const t = r.suites[0].specs[0].tests[0];
  t.results[0].status = 'skipped';
  assert.match(validate(r, m).join(), /reason changed/);
  t.annotations = [{ type: 'skip', description: 'touch only' }];
  assert.deepEqual(validate(r, m), []);
});
