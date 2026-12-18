import {defineConfig} from '@playwright/test';

const storybookURL = process.env.STORYBOOK_URL ?? 'http://localhost:9999';
const reporters = [['line']];

if (process.env.TEAMCITY_VERSION) {
  reporters.push(['junit', {outputFile: 'test-results/a11y-audit.xml'}]);
}

export default defineConfig({
  testDir: '.',
  globalSetup: './stories.mjs',
  fullyParallel: true,
  reporter: reporters,
  workers: 2,
  use: {
    baseURL: storybookURL,
    colorScheme: process.env.DARK ? 'dark' : 'light',
  },
});
