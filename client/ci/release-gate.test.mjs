import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual workflow command, including Bash's errexit semantics.
// A failing && list followed by a successful command must never pass the gate.
const workflow = readFileSync(new URL('../../.github/workflows/browser-matrix.yml', import.meta.url), 'utf8');
const gate = workflow.slice(workflow.indexOf('  browser-gate:'));
const command = gate.match(/        run: \|\n((?: {10}[^\n]*\n?)+)/)?.[1]
  .split('\n').map(line => line.slice(10)).join('\n');
assert.ok(command, 'the release gate must contain an executable command');
function passes(overrides) {
  const env = { ...process.env, FIRST: 'success', SECOND: 'success', THIRD: 'success',
    DEPLOYMENT: 'success', DEPLOYMENT_REQUIRED: 'true', RUN_ATTEMPT: '1', ...overrides };
  return spawnSync('bash', ['-e', '-c', command], { env }).status === 0;
}
test('every failed, cancelled or skipped prerequisite closes the release gate', () => {
  const statuses = ['success', 'failure', 'cancelled', 'skipped'];
  for (const FIRST of statuses) for (const SECOND of statuses) for (const THIRD of statuses) for (const DEPLOYMENT of statuses) {
    const state = { FIRST, SECOND, THIRD, DEPLOYMENT };
    assert.equal(passes(state), Object.values(state).every(s => s === 'success'), JSON.stringify(state));
  }
});
test('non-deployment events still require a fresh complete qualification', () => {
  assert.equal(passes({ DEPLOYMENT_REQUIRED: 'false', DEPLOYMENT: 'skipped' }), true);
  assert.equal(passes({ RUN_ATTEMPT: '2' }), false);
  assert.equal(passes({ DEPLOYMENT_REQUIRED: 'false', DEPLOYMENT: 'skipped', RUN_ATTEMPT: '2' }), false);
});
