export interface ButtonLoaderGeometry {
  leftRadius: number;
  rightRadius: number;
  leftCornerSize: number;
  rightCornerSize: number;
  leftCornerDiameter: number;
  rightCornerDiameter: number;
  perimeter: number;
  snakeLength: number;
  lapSeconds: number;
  shimmerSeconds: number;
  segmentDelays: number[];
}

const SNAKE_LENGTH_RATIO = 0.36;
const BASE_SPEED_PX_PER_SECOND = 86;
const MAX_LAP_SECONDS = 3.6;
const SHIMMER_LAP_RATIO = 1.5;
const SEGMENT_COUNT = 8;
const BORDER_INSET = 1;

const getCornerLength = (radius: number) => (Math.PI * radius) / 2;
const getCornerSize = (radius: number) => (radius === 0 ? 0 : radius + 2 * BORDER_INSET);
const getCornerDiameter = (radius: number) => (radius === 0 ? 0 : 2 * (radius + BORDER_INSET));

function parseOuterRadius(value: string) {
  const radius = parseFloat(value);
  return Number.isFinite(radius) ? Math.max(0, radius) : 0;
}

export function calculateButtonLoaderGeometry(
  width: number,
  height: number,
  leftOuterRadius: number,
  rightOuterRadius: number,
): ButtonLoaderGeometry {
  const leftRadius = Math.max(0, leftOuterRadius - BORDER_INSET);
  const rightRadius = Math.max(0, rightOuterRadius - BORDER_INSET);
  const horizontalSide = Math.max(0, width - 2 - leftRadius - rightRadius);
  const leftVerticalSide = Math.max(0, height - 2 - 2 * leftRadius);
  const rightVerticalSide = Math.max(0, height - 2 - 2 * rightRadius);

  const segmentLengths = [
    horizontalSide,
    getCornerLength(rightRadius),
    rightVerticalSide,
    getCornerLength(rightRadius),
    horizontalSide,
    getCornerLength(leftRadius),
    leftVerticalSide,
    getCornerLength(leftRadius),
  ];
  const perimeter = segmentLengths.reduce((sum, length) => sum + length, 0);

  if (perimeter === 0) {
    return {
      leftRadius,
      rightRadius,
      leftCornerSize: getCornerSize(leftRadius),
      rightCornerSize: getCornerSize(rightRadius),
      leftCornerDiameter: getCornerDiameter(leftRadius),
      rightCornerDiameter: getCornerDiameter(rightRadius),
      perimeter,
      snakeLength: 0,
      lapSeconds: 0,
      shimmerSeconds: 0,
      segmentDelays: Array.from({length: SEGMENT_COUNT}, () => 0),
    };
  }

  const snakeLength = perimeter * SNAKE_LENGTH_RATIO;
  const lapSeconds = Math.min(perimeter / BASE_SPEED_PX_PER_SECOND, MAX_LAP_SECONDS);
  let segmentOffset = 0;
  const segmentDelays = segmentLengths.map(length => {
    const delay = lapSeconds * (segmentOffset / perimeter - 1);
    segmentOffset += length;
    return delay;
  });

  return {
    leftRadius,
    rightRadius,
    leftCornerSize: getCornerSize(leftRadius),
    rightCornerSize: getCornerSize(rightRadius),
    leftCornerDiameter: getCornerDiameter(leftRadius),
    rightCornerDiameter: getCornerDiameter(rightRadius),
    perimeter,
    snakeLength,
    lapSeconds,
    shimmerSeconds: lapSeconds * SHIMMER_LAP_RATIO,
    segmentDelays,
  };
}

export function getButtonLoaderGeometry(element: HTMLElement): ButtonLoaderGeometry {
  const {width, height} = element.getBoundingClientRect();
  const computedStyle = getComputedStyle(element);

  return calculateButtonLoaderGeometry(
    width,
    height,
    parseOuterRadius(computedStyle.borderTopLeftRadius),
    parseOuterRadius(computedStyle.borderTopRightRadius),
  );
}
