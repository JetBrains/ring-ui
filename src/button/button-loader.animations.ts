import type {ButtonLoaderCornerTiming} from './button-loader.utils';

interface AnimationCacheEntry {
  name: string;
  referenceCount: number;
  css: string;
}

type StyleRoot = Document | ShadowRoot;

const animationCaches = new WeakMap<StyleRoot, Map<string, AnimationCacheEntry>>();
const keyframesContainers = new WeakMap<StyleRoot, {replaceSync: (css: string) => void}>();
let animationCounter = 0;
const PERCENT = 100;
const CSS_NUMBER_PRECISION = 4;
const IDLE_ROTATION = 180;

const formatNumber = (value: number) => Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
const formatPercent = (value: number) => `${formatNumber(value * PERCENT)}%`;

function isShadowRoot(root: StyleRoot): root is ShadowRoot {
  return 'host' in root;
}

function getOwningDocument(root: StyleRoot) {
  return isShadowRoot(root) ? root.ownerDocument : root;
}

function createKeyframesContainer(root: StyleRoot) {
  const owningDocument = getOwningDocument(root);
  const SheetConstructor = owningDocument.defaultView?.CSSStyleSheet;

  if (
    SheetConstructor &&
    typeof SheetConstructor.prototype.replaceSync === 'function' &&
    Array.isArray(root.adoptedStyleSheets)
  ) {
    const sheet = new SheetConstructor();
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return sheet;
  }

  // The adopted-sheet path is used by modern browsers with strict CSP. The
  // legacy fallback preserves a nonce when the host application provides one.
  const style = owningDocument.createElement('style');
  style.nonce = root.querySelector<HTMLStyleElement | HTMLLinkElement>('style[nonce], link[nonce]')?.nonce ?? '';
  if (isShadowRoot(root)) {
    root.appendChild(style);
  } else {
    root.head.appendChild(style);
  }
  return {
    replaceSync: (css: string) => {
      style.textContent = css;
    },
  };
}

function getKeyframesContainer(root: StyleRoot) {
  let container = keyframesContainers.get(root);
  if (!container) {
    container = createKeyframesContainer(root);
    keyframesContainers.set(root, container);
  }
  return container;
}

function getAnimationCache(root: StyleRoot) {
  let cache = animationCaches.get(root);
  if (!cache) {
    cache = new Map<string, AnimationCacheEntry>();
    animationCaches.set(root, cache);
  }
  return cache;
}

function syncKeyframesSheet(root: StyleRoot, cache: Map<string, AnimationCacheEntry>) {
  const css = [...cache.values()].map(entry => entry.css).join('\n');
  getKeyframesContainer(root).replaceSync(css);
}

function createKeyframes(name: string, timing: ButtonLoaderCornerTiming) {
  const angle = 'var(--ring-button-loader-corner-angle)';
  const rotate = (value: number) =>
    `rotate(calc(${angle} ${value < 0 ? '-' : '+'} ${formatNumber(Math.abs(value))}deg))`;

  return `@keyframes ${name} {
    0% { transform: ${rotate(-IDLE_ROTATION)}; }
    ${formatPercent(timing.headEntryRatio)} { transform: ${rotate(-timing.headEntryRotation)}; }
    ${formatPercent(timing.headExitRatio)} { transform: ${rotate(-timing.headExitRotation)}; }${
      timing.headCenterRatio < timing.tailStartRatio
        ? `\n    ${formatPercent(timing.headCenterRatio)} { transform: ${rotate(0)}; }`
        : ''
    }${
      timing.headExitRatio < timing.tailStartRatio
        ? `\n    ${formatPercent(timing.tailStartRatio)} { transform: ${rotate(0)}; }`
        : ''
    }
    ${formatPercent(timing.tailEntryRatio)} { transform: ${rotate(timing.tailEntryRotation)}; }
    ${formatPercent(timing.tailExitRatio)} { transform: ${rotate(timing.tailExitRotation)}; }
    ${formatPercent(timing.idleRatio)}, 100% { transform: ${rotate(IDLE_ROTATION)}; }
  }`;
}

export function acquireButtonLoaderCornerAnimation(timing: ButtonLoaderCornerTiming, root: StyleRoot = document) {
  const cache = getAnimationCache(root);
  const cacheKey = JSON.stringify(timing);
  let entry = cache.get(cacheKey);

  if (!entry) {
    const name = `ringButtonLoaderCorner${++animationCounter}`;
    entry = {name, referenceCount: 0, css: createKeyframes(name, timing)};
    cache.set(cacheKey, entry);
    syncKeyframesSheet(root, cache);
  }

  entry.referenceCount += 1;
  let released = false;

  return {
    name: entry.name,
    release: () => {
      if (released) {
        return;
      }
      released = true;
      const currentEntry = cache.get(cacheKey);
      if (currentEntry !== entry) {
        return;
      }
      currentEntry.referenceCount -= 1;
      if (currentEntry.referenceCount === 0) {
        cache.delete(cacheKey);
        syncKeyframesSheet(root, cache);
      }
    },
  };
}
