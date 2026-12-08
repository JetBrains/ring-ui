/* eslint-disable import/no-extraneous-dependencies */
const path = require('path');
const fs = require('fs/promises');
const cssNano = require('cssnano');
const loadPostcssConfig = require('postcss-load-config');
const postcss = require('postcss');
const postcssImport = require('postcss-import');
const postcssUrl = require('postcss-url');
const cssModules = require('postcss-modules');
// postcss-modules@9 doesn't expose ./build/FileSystemLoader in "exports", resolve it manually
const FileSystemLoader = require(
  path.join(path.dirname(require.resolve('postcss-modules/package.json')), 'build/FileSystemLoader.js'),
).default;
const {createFilter} = require('@rollup/pluginutils');

const {DependencyGraph} = require('./css-plugin-dependencies');

function removeDuplicatePaths(paths) {
  const seenPaths = new Set();
  return paths.filter(p => {
    if (seenPaths.has(p)) {
      return false;
    }
    seenPaths.add(p);
    return true;
  });
}

const postcssConfigPromise = loadPostcssConfig();

module.exports = function cssPlugin(options = {}) {
  const filter = createFilter(options.include || '**/*.css', options.exclude);
  const extractPath = options.extract || 'bundle.css';
  const log = options.log || (() => {});
  const depGraph = new DependencyGraph();
  const sourcesList = [];

  const compiledCodeMap = new Map();

  return {
    name: 'css',

    async transform(code, id) {
      if (!filter(id)) {
        return null;
      }
      let plugins = [];

      const cssModulesCache = new Map();
      sourcesList.push(id);
      const postcssConfig = await postcssConfigPromise;

      async function compileIfNeeded(resolvedPath) {
        if (compiledCodeMap.has(resolvedPath)) {
          return;
        }
        const fileContent = await fs.readFile(resolvedPath, 'utf-8');
        const result = await postcss(plugins).process(fileContent, {
          from: resolvedPath,
          to: resolvedPath,
          map: false,
        });
        log('compileIfNeeded.compiled', resolvedPath);

        compiledCodeMap.set(resolvedPath, result.css);
      }

      plugins = [
        postcssImport({
          resolve: (fileId, basedir) => {
            const resolvedPath = path.resolve(basedir, fileId);
            log('postcssImport.resolve', fileId, basedir, resolvedPath);
            depGraph.addDependency(id, resolvedPath);
            return resolvedPath;
          },
          load: async filename => {
            await compileIfNeeded(filename);

            return `/* "@import" of "${path.basename(filename)}" extracted */\n`;
          },
        }),
        ...(postcssConfig.plugins || []),
        postcssUrl({
          includeUriFragment: true,
          url: 'inline',
        }),
        cssModules({
          generateScopedName(name, filename) {
            return `ring-${path.basename(filename, '.css')}-${name}`;
          },
          getJSON: (filepath, json) => {
            cssModulesCache.set(filepath, json);
          },
          // Imported files are compiled and emitted by compileIfNeeded + depGraph, so css-modules must only
          // expose their exported tokens, not inline their rules. postcss-modules can prepend either
          // `loader.finalSources` or `loader.finalSource`; both are read-only views of a private store,
          // so shadow both getters with empty values.
          Loader: class CustomLoader extends FileSystemLoader {
            constructor(root, loaderPlugins, fileResolve) {
              // The loader factory passes fileSystem only to the default loader, so provide the built-in one.
              super(root, loaderPlugins, fileResolve, require('fs'));
              Object.defineProperties(this, {
                finalSources: {get: () => [], configurable: true},
                finalSource: {get: () => '', configurable: true},
              });
            }
          },
          resolve: async (file, importer) => {
            const resolvedPath = path.resolve(path.dirname(importer), file);
            log('cssModules.resolve', file, importer, resolvedPath);
            await compileIfNeeded(resolvedPath);
            depGraph.addDependency(id, resolvedPath);
            return resolvedPath;
          },
        }),
      ];

      const result = await postcss(plugins).process(code, {
        from: id,
        to: id,
        map: false,
      });
      log('source.compiled', id);

      compiledCodeMap.set(id, result.css);

      return {
        code: `export default ${JSON.stringify(cssModulesCache.get(id))};`,
        map: result.map,
        moduleSideEffects: 'no-treeshake',
      };
    },

    async generateBundle() {
      const orderedFiles = removeDuplicatePaths([...depGraph.topologicalSort(), ...sourcesList]);

      const sources = orderedFiles
        .map(filePath => {
          if (!compiledCodeMap.has(filePath)) {
            throw new Error(`No compiled code for ${filePath}`);
          }
          return `/* ${path.basename(filePath)} */\n${compiledCodeMap.get(filePath)}`;
        })
        .filter(Boolean);

      let combinedCSS = sources.join('\n');

      if (options.minimize) {
        log('Minimizing...');
        const result = await postcss(cssNano()).process(combinedCSS, {
          from: extractPath,
          to: extractPath,
          map: false,
        });
        log('Done minimizing');
        combinedCSS = result.css;
      }

      this.emitFile({
        type: 'asset',
        fileName: extractPath,
        source: combinedCSS,
      });
    },
  };
};
