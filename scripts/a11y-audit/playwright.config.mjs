import {defineConfig} from '@playwright/test';

const storybookURL = process.env.STORYBOOK_URL ?? 'http://localhost:9999';

export default defineConfig({
  testDir: '.',
  globalSetup: './stories.mjs',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: storybookURL,
    colorScheme: process.env.DARK ? 'dark' : 'light',
  },
});
