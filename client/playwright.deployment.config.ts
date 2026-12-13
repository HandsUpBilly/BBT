import { defineConfig, devices } from '@playwright/test';
const baseURL = process.env.E2E_DEPLOY_URL;
if (!baseURL || !/^https:\/\/(?:deploy-preview-\d+|staging)--turn-16\.netlify\.app\/?$/.test(baseURL)) {
  throw new Error('Deployment smoke requires a Turn 16 preview or staging URL; production is forbidden.');
}
if (!/^[a-f0-9]{40}$/.test(process.env.E2E_EXPECTED_SHA ?? '')) throw new Error('An exact expected commit SHA is required.');
export default defineConfig({
  testDir: './deployment',
  retries: 0,
  forbidOnly: true,
  workers: 2,
  timeout: 45_000,
  reporter: [['line'], ['html', { outputFolder: 'deployment-report', open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone', use: { ...devices['iPhone SE'] } },
  ],
});
