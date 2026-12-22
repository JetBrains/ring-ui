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
    await page.waitForFunction(() => globalThis.document.documentElement.classList.contains('ring-ui-theme-dark'));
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
    const getActiveA11y = async () => {
      // eslint-disable-next-line no-underscore-dangle
      const preview = globalThis.__STORYBOOK_PREVIEW__;
      const storyContext = await preview.storyStoreValue.getStoryContext(preview.currentRender.story);
      const parameters = storyContext.parameters?.a11y ?? {};
      const globals = storyContext.globals ?? {};

      return {parameters, globals};
    };

    const isAuditDisabled = ({parameters, globals}) =>
      parameters.disable === true || parameters.test === 'off' || globals.a11y?.manual === true;

    const buildAxeContext = parameters => {
      const axeContext = {
        include: globalThis.document.body,
        exclude: ['.sb-wrapper', '#storybook-docs', '#storybook-highlights-root'],
      };
      const parameterContext = parameters.context;

      if (!parameterContext) {
        return axeContext;
      }

      const hasInclude =
        typeof parameterContext === 'object' && 'include' in parameterContext && parameterContext.include !== undefined;
      const hasExclude =
        typeof parameterContext === 'object' && 'exclude' in parameterContext && parameterContext.exclude !== undefined;

      if (hasInclude) {
        axeContext.include = parameterContext.include;
      } else if (!hasInclude && !hasExclude) {
        axeContext.include = parameterContext;
      }

      if (hasExclude) {
        axeContext.exclude = axeContext.exclude.concat(parameterContext.exclude);
      }

      return axeContext;
    };

    const mergeDisabledRules = (runOptions, configRules) => {
      if (!runOptions.runOnly) {
        return runOptions;
      }

      const disabledRules = {};
      for (const {id, enabled} of configRules) {
        if (id && typeof enabled === 'boolean') {
          if (enabled) {
            delete disabledRules[id];
          } else {
            disabledRules[id] = {enabled: false};
          }
        }
      }

      if (Object.keys(disabledRules).length === 0) {
        return runOptions;
      }

      return {...runOptions, rules: {...disabledRules, ...runOptions.rules}};
    };

    const runA11yAudit = async parameters => {
      await globalThis.document.fonts.ready;
      // eslint-disable-next-line no-underscore-dangle
      const previewApi = globalThis.__STORYBOOK_MODULE_PREVIEW_API__;
      await previewApi.waitForAnimations();

      const configRules = [{id: 'region', enabled: false}, ...(parameters.config?.rules ?? [])];
      const axe = globalThis.window.axe;

      axe.reset();
      axe.configure({
        ...parameters.config,
        rules: configRules,
      });

      const results = await axe.run(
        buildAxeContext(parameters),
        mergeDisabledRules(parameters.options ?? {}, configRules),
      );

      return results.violations.map(violation => ({
        id: violation.id,
        help: violation.help,
        failures: violation.nodes.map(node => node.failureSummary),
      }));
    };

    const activeA11y = await getActiveA11y();

    if (isAuditDisabled(activeA11y)) {
      return [];
    }

    return runA11yAudit(activeA11y.parameters);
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
