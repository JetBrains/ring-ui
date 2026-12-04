const {test, describe} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cssPlugin = require('./css-plugin');

describe('cssPlugin', () => {
  test('resolves "@value" imports without inlining the imported file', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'css-plugin-'));
    const valuesFile = path.join(dir, 'values.css');
    const entryFile = path.join(dir, 'entry.css');
    fs.writeFileSync(valuesFile, '@value unit: 8px;\n.foo { color: red; }\n');
    fs.writeFileSync(entryFile, `@value unit from './values.css';\n.foo { margin: unit; }\n`);

    const plugin = cssPlugin({include: '**/*.css'});
    const result = await plugin.transform(fs.readFileSync(entryFile, 'utf-8'), entryFile);

    assert.ok(result.code.includes('"foo"'), 'entry file should export css-modules mapping');

    const emitted = [];
    await plugin.generateBundle.call({emitFile: asset => emitted.push(asset)});
    const css = emitted[0].source;
    assert.match(css, /margin:\s*8px/, '"@value" import should be resolved to its value');

    // The imported file is emitted once, on its own, so the entry must not repeat its rules.
    const entryRules = css.split('/* entry.css */')[1];
    assert.doesNotMatch(entryRules, /color:\s*red/, 'imported rules should not be inlined into the importer');
  });
});
