import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';

const storybookURL = process.env.STORYBOOK_URL ?? 'http://localhost:9999';
const indexFile = resolve('node_modules/.cache/storybook-playwright/index.json');

export default async function globalSetup() {
  const response = await fetch(`${storybookURL}/index.json`);

  if (!response.ok) {
    throw new Error(`Failed to fetch ${storybookURL}/index.json: ${response.status}`);
  }

  mkdirSync(dirname(indexFile), {recursive: true});
  writeFileSync(indexFile, await response.text());
}

export function loadStories() {
  const index = JSON.parse(readFileSync(indexFile, 'utf8'));

  return Object.values(index.entries)
    .filter(entry => entry.type === 'story' && entry.tags?.includes('test') && !entry.tags.includes('skip-test'))
    .map(entry => [`${entry.title} > ${entry.name}`, ({page}) => visitStory(page, entry)]);
}

async function visitStory(page, entry) {
  await page.emulateMedia({colorScheme: process.env.DARK ? 'dark' : 'light'});
  await page.addInitScript(captureStoryResult);
  const themeGlobals = process.env.DARK ? '&globals=theme%3Adark' : '';
  await page.goto(`/iframe.html?id=${entry.id}&viewMode=story${themeGlobals}`);

  if (process.env.DARK) {
    await page.waitForFunction(() => document.documentElement.classList.contains('ring-ui-theme-dark'));
  }

  const handle = await page.waitForFunction(() => globalThis.ringUIStoryResult);
  const result = await handle.jsonValue();

  if (result.status === 'missing' || result.errors.length > 0) {
    throw new Error(
      [
        `Story "${entry.title} > ${entry.name}" ${result.status === 'missing' ? 'is missing' : 'failed'}.`,
        `Open it in Storybook: ${storybookURL}/?path=/story/${entry.id}`,
        '',
        ...result.errors,
      ].join('\n'),
    );
  }

  const violations = await page.evaluate(async () => {
    await document.fonts.ready;

    const finiteAnimations = document.getAnimations().filter(animation => {
      const timing = animation.effect?.getComputedTiming();
      return Number.isFinite(Number(timing?.duration)) && Number.isFinite(Number(timing?.iterations));
    });
    await Promise.all(finiteAnimations.map(animation => animation.finished.catch(() => {})));

    const placeholderRules = [];
    for (const sheet of document.styleSheets) {
      const roots = [];
      try {
        roots.push(...Array.from(sheet.cssRules));
      } catch {
        // Cross-origin stylesheets are not used by the Ring UI stories.
      }

      const visit = rule => {
        if (rule.cssRules) {
          Array.from(rule.cssRules).forEach(visit);
        }

        const match = rule.selectorText?.match(/\.placeholder_[A-Za-z0-9_-]+/);
        if (match) {
          placeholderRules.push(match[0].slice(1));
        }
      };
      roots.forEach(visit);
    }
    const placeholderClass = placeholderRules[0];

    window.axe.reset();
    window.axe.configure({
      rules: [
        {id: 'region', enabled: false},
        {
          id: 'color-contrast',
          enabled: true,
          selector: placeholderClass ? `*:not(.${placeholderClass})` : undefined,
        },
        {id: 'link-in-text-block', enabled: false},
      ],
    });

    const results = await window.axe.run({
      include: document.body,
      exclude: ['.sb-wrapper', '#storybook-docs', '#storybook-highlights-root'],
    });

    return results.violations.map(violation => ({
      id: violation.id,
      help: violation.help,
      failures: violation.nodes.map(node => node.failureSummary),
    }));
  });

  if (violations.length > 0) {
    throw new Error(
      [
        `Story "${entry.title} > ${entry.name}" failed the accessibility audit.`,
        `Open it in Storybook: ${storybookURL}/?path=/story/${entry.id}`,
        '',
        ...violations.flatMap(violation => [`${violation.id}: ${violation.help}`, ...violation.failures]),
      ].join('\n'),
    );
  }
}

function captureStoryResult() {
  const errors = [];
  const serialize = error => error.stack ?? `${error.name}: ${error.message}`;

  let channel;
  Object.defineProperty(globalThis, '__STORYBOOK_ADDONS_CHANNEL__', {
    configurable: true,
    get: () => channel,
    set: value => {
      channel = value;
      channel.on('storyErrored', ({title, description}) => errors.push(`${title}\n${description}`));
      channel.on('storyThrewException', error => errors.push(serialize(error)));
      channel.on('playFunctionThrewException', error => errors.push(serialize(error)));
      channel.on('unhandledErrorsWhilePlaying', unhandled => errors.push(...unhandled.map(serialize)));
      channel.on('storyMissing', id => {
        globalThis.ringUIStoryResult = {
          status: 'missing',
          errors: [`Story "${id}" not found`],
        };
      });
      channel.on('storyFinished', ({status, reporters}) => {
        for (const failedReport of reporters.filter(report => report.status === 'failed')) {
          // The accessibility report can run before all CSS modules settle.
          // The Playwright test reruns it after Storybook reports completion.
          if (failedReport.type === 'a11y') {
            continue;
          }

          const violations = failedReport.result?.violations ?? [];
          errors.push(
            [
              `${failedReport.type} report failed`,
              ...violations.map(violation => `- ${violation.id}: ${violation.help}`),
            ].join('\n'),
          );
        }
        globalThis.ringUIStoryResult = {status, errors};
      });
    },
  });
}
