import type {ButtonLoaderCornerTiming} from './button-loader.utils';

interface AnimationCacheEntry {
  name: string;
  referenceCount: number;
  style: HTMLStyleElement;
}

const animationCache = new Map<string, AnimationCacheEntry>();
let animationCounter = 0;
const PERCENT = 100;
const CSS_NUMBER_PRECISION = 4;
const IDLE_ROTATION = 180;

const formatNumber = (value: number) => Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
const formatPercent = (value: number) => `${formatNumber(value * PERCENT)}%`;

function createKeyframes(name: string, timing: ButtonLoaderCornerTiming) {
  const angle = 'var(--ring-button-loader-corner-angle)';
  const rotate = (value: number) =>
    `rotate(calc(${angle} ${value < 0 ? '-' : '+'} ${formatNumber(Math.abs(value))}deg))`;
  const headCenterSpan = timing.headCenterRatio - timing.headEntryRatio;
  const tailStartProgress = (timing.tailStartRatio - timing.headEntryRatio) / headCenterSpan;
  const tailStartRotation =
    timing.tailStartRatio < timing.headCenterRatio ? -timing.headEntryRotation * (1 - tailStartProgress) : 0;

  return `@keyframes ${name} {
    0% { transform: ${rotate(-IDLE_ROTATION)}; }
    ${formatPercent(timing.headEntryRatio)} { transform: ${rotate(-timing.headEntryRotation)}; }${
      timing.headExitRatio < timing.tailStartRatio
        ? `\n    ${formatPercent(timing.headExitRatio)} { transform: ${rotate(-timing.headExitRotation)}; }`
        : ''
    }${
      timing.headCenterRatio < timing.tailStartRatio
        ? `\n    ${formatPercent(timing.headCenterRatio)} { transform: ${rotate(0)}; }`
        : ''
    }
    ${formatPercent(timing.tailStartRatio)} { transform: ${rotate(tailStartRotation)}; }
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
    const style = document.createElement('style');
    style.textContent = createKeyframes(name, timing);
    document.head.appendChild(style);
    entry = {name, referenceCount: 0, style};
    animationCache.set(cacheKey, entry);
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
        currentEntry.style.remove();
        animationCache.delete(cacheKey);
      }
    },
  };
}
