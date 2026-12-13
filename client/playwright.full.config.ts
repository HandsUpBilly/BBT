import { defineConfig } from '@playwright/test';
import focusedConfig from './playwright.config';
import { fullProjects } from './playwright.projects';

export default defineConfig({
  ...focusedConfig,
  projects: fullProjects,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 45_000,
  globalTimeout: process.env.CI ? 780_000 : 0,
  expect: { timeout: 8_000 },
  outputDir: 'test-results/full',
  reporter: process.env.CI ? [['line'], ['blob']] : [['list'], ['html', { open: 'never' }]],
  use: {
    ...focusedConfig.use,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
});
