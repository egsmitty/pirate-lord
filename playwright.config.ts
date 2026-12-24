import { defineConfig } from '@playwright/test';

/** Several phones at one table, in both browser engines. The built game is tested, not the dev server. */
const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
export default defineConfig({
  testDir: 'tests/browser',
  outputDir: '.cache/browser-tests',
  globalSetup: './tests/browser/build.ts',
  timeout: 480_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { ...phone, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 375, height: 629 } } },
    { name: 'chromium', use: { browserName: 'chromium', viewport: { width: 360, height: 550 } } },
  ],
});
