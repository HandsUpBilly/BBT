import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function cases(report) {
  const found = [];
  function visit(suite, parents = []) {
    const titles = suite.column ? [...parents, suite.title] : parents;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) found.push({
        key: [test.projectName, spec.file, ...titles, spec.title].join(' | '),
        file: spec.file, test,
      });
    }
    for (const child of suite.suites ?? []) visit(child, titles);
  }
  for (const suite of report.suites) visit(suite);
  return found;
}

export function validate(report, manifest, discovery = false) {
  const errors = [];
  const actual = cases(report);
  const seen = new Set();
  if (report.errors?.length) errors.push('Runner errors: ' + JSON.stringify(report.errors));
  for (const { key, test } of actual) {
    if (seen.has(key)) errors.push('Duplicate: ' + key);
    seen.add(key);
    const expected = manifest.cases[key];
    if (!expected) { errors.push('Unreviewed case: ' + key); continue; }
    if (discovery) continue;
    if (test.results.length !== 1) errors.push('Must execute exactly once without retries: ' + key);
    const result = test.results[0];
    if (result?.status !== expected.status) errors.push(`${key}: expected ${expected.status}, got ${result?.status}`);
    if (expected.status === 'skipped' && !test.annotations.some(a => a.type === 'skip' && a.description === expected.reason)) {
      errors.push('Skip reason changed: ' + key);
    }
    if (test.expectedStatus === 'failed' || test.status === 'flaky') errors.push('Failure expectation or flaky result: ' + key);
  }
  for (const key of Object.keys(manifest.cases)) if (!seen.has(key)) errors.push('Missing: ' + key);
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, reportFile] = process.argv.slice(2);
  if (!['discovery', 'results'].includes(mode) || !reportFile) throw Error('Usage: node ci/browser-inventory.mjs discovery|results report.json');
  const manifest = JSON.parse(readFileSync(new URL('./browser-inventory.json', import.meta.url)));
  const report = JSON.parse(readFileSync(reportFile));
  const errors = validate(report, manifest, mode === 'discovery');
  const covered = new Set(cases(report).map(c => c.file));
  for (const file of readdirSync(new URL('../e2e/', import.meta.url)).filter(f => f.endsWith('.spec.ts'))) {
    if (!covered.has(file)) errors.push('Spec omitted from every project: ' + file);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log(`Inventory verified: ${Object.keys(manifest.cases).length} cases (${mode}).`);
}
