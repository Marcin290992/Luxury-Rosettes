import { defineConfig } from '@playwright/test';

// The responsive tests run on the built site: `npm run build` first, then `npm test`.
// BASE_URL tests another address (a deploy preview) instead of the local build.
const local = 'http://localhost:4399';

export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results/run',
  fullyParallel: true,
  workers: 6, // the WebGL scenes are drawn by the processor here: more pages at once only make each other slow
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: process.env.BASE_URL ?? local },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: 'npm run preview -- --port 4399', url: local, reuseExistingServer: true },
});
