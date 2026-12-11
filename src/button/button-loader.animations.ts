import type {ButtonLoaderCornerTiming} from './button-loader.utils';

interface AnimationCacheEntry {
  name: string;
  referenceCount: number;
  css: string;
}

const animationCache = new Map<string, AnimationCacheEntry>();
let animationCounter = 0;
let keyframesContainer: {replaceSync: (css: string) => void} | null = null;
const PERCENT = 100;
const CSS_NUMBER_PRECISION = 4;
const IDLE_ROTATION = 180;

const formatNumber = (value: number) => Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
const formatPercent = (value: number) => `${formatNumber(value * PERCENT)}%`;

function supportsAdoptedStyleSheets() {
  return (
    typeof CSSStyleSheet === 'function' &&
    typeof CSSStyleSheet.prototype.replaceSync === 'function' &&
    Array.isArray(document.adoptedStyleSheets)
  );
}

function createKeyframesContainer() {
  if (supportsAdoptedStyleSheets()) {
    const sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return sheet;
  }

  // The adopted-sheet path is used by modern browsers with strict CSP. The
  // legacy fallback preserves a nonce when the host application provides one.
  const style = document.createElement('style');
  style.nonce = document.querySelector<HTMLStyleElement | HTMLLinkElement>('style[nonce], link[nonce]')?.nonce ?? '';
  document.head.appendChild(style);
  return {
    replaceSync: (css: string) => {
      style.textContent = css;
    },
  };
}

function getKeyframesContainer() {
  if (!keyframesContainer) {
    keyframesContainer = createKeyframesContainer();
  }

  return keyframesContainer;
}

function syncKeyframesSheet() {
  const css = [...animationCache.values()].map(entry => entry.css).join('\n');
  getKeyframesContainer().replaceSync(css);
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

export function acquireButtonLoaderCornerAnimation(timing: ButtonLoaderCornerTiming) {
  const cacheKey = JSON.stringify(timing);
  let entry = animationCache.get(cacheKey);

  if (!entry) {
    const name = `ringButtonLoaderCorner${++animationCounter}`;
    entry = {name, referenceCount: 0, css: createKeyframes(name, timing)};
    animationCache.set(cacheKey, entry);
    syncKeyframesSheet();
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
      const currentEntry = animationCache.get(cacheKey);
      if (currentEntry !== entry) {
        return;
      }
      currentEntry.referenceCount -= 1;
      if (currentEntry.referenceCount === 0) {
        animationCache.delete(cacheKey);
        syncKeyframesSheet();
      }
    },
  };
}
