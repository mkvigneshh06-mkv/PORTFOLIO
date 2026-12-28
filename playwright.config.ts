import { defineConfig, devices } from '@playwright/test';

const port = 4329;
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 12,
  timeout: 30_000,
  reporter: [['line']],
  use: { baseURL: `http://localhost:${port}`, trace: 'off' },
  // Builds are separate (npm run build) so browsers can be tested side by side.
  webServer: {
    command: `npx astro preview --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 360, height: 740 } } },
    // FIREFOX_PATH: optional, for machines where the bundled Firefox can't start from its own folder.
    { name: 'firefox', use: { ...devices['Desktop Firefox'], launchOptions: { executablePath: process.env.FIREFOX_PATH }, viewport: { width: 1280, height: 800 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
  ],
});
