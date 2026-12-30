import { test as base } from '@playwright/test';

// Playwright shares a process between files with the same worker fixtures.
// Give these navigation-heavy suites distinct worker identities. This starts
// each in a fresh browser without changing the project, context or assertions.
export function isolatedSuite(name: string) {
  return base.extend<Record<never, never>, { browserSuite: string }>({
    browserSuite: [name, { scope: 'worker' }],
  });
}
