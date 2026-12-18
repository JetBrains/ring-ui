import {defineConfig} from '@playwright/test';

const storybookURL = process.env.STORYBOOK_URL ?? 'http://localhost:9999';
const isDarkTheme = process.env.DARK === 'true';
const junitReportFile = `../../test-results/a11y-audit-${isDarkTheme ? 'dark' : 'light'}.xml`;
const reporters = [['line']];

if (process.env.TEAMCITY_VERSION) {
  reporters.push(['junit', {outputFile: junitReportFile}]);
}

export default defineConfig({
  testDir: '.',
  globalSetup: './stories.mjs',
  fullyParallel: true,
  reporter: reporters,
  // Keep disposable Playwright artifacts out of the report directory so the dark run does not clean the light report.
  outputDir: '../../build/a11y-audit',
  workers: 2,
  use: {
    baseURL: storybookURL,
    colorScheme: isDarkTheme ? 'dark' : 'light',
  },
});
