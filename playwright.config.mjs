import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  timeout: 60000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    locale: 'it-IT',
    baseURL: 'http://127.0.0.1:4173',
    viewport: {width: 1400, height: 1000},
    acceptDownloads: true,
    serviceWorkers: 'block',
    launchOptions: process.env.PW_CHROME ? {executablePath: process.env.PW_CHROME, args: ['--no-sandbox']} : {},
  },
  webServer: {command: 'node tests/server.mjs', url: 'http://127.0.0.1:4173/index.html', reuseExistingServer: !process.env.CI},
});
