export interface ButtonLoaderCornerTiming {
  transitionRatio: number;
  headEntryRatio: number;
  headAdvanceRatio: number;
  headExitRatio: number;
  headCenterRatio: number;
  tailStartRatio: number;
  tailEntryRatio: number;
  tailExitRatio: number;
  idleRatio: number;
  headEntryRotation: number;
  headExitRotation: number;
  tailEntryRotation: number;
  tailExitRotation: number;
}

export interface ButtonLoaderGeometry {
  leftRadius: number;
  rightRadius: number;
  leftCornerSize: number;
  rightCornerSize: number;
  leftCornerDiameter: number;
  rightCornerDiameter: number;
  leftCornerMask: string;
  rightCornerMask: string;
  leftCornerTiming: ButtonLoaderCornerTiming;
  rightCornerTiming: ButtonLoaderCornerTiming;
  horizontalSide: number;
  leftVerticalSide: number;
  rightVerticalSide: number;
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
const MASK_STROKE_WIDTH = 2;
const MASK_CAP_RADIUS = 1;
const RIGHT_ANGLE = 90;
const DIAGONAL_ANGLE = 45;
const FULL_ROTATION = 180;
const CSS_NUMBER_PRECISION = 4;
const SEAM_OVERLAP_PX = 0.25;
const MAX_ASIN_RATIO = 1;

const getCornerLength = (radius: number) => (Math.PI * radius) / 2;
const getCornerSize = (radius: number) => (radius === 0 ? 0 : radius + BORDER_INSET);
const getCornerDiameter = (radius: number) => (radius === 0 ? 0 : 2 * (radius + BORDER_INSET));

function formatMaskNumber(value: number) {
  return Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
}

function getCornerMask(radius: number) {
  if (radius === 0) {
    return 'none';
  }

  const diameter = getCornerDiameter(radius);
  const center = radius + BORDER_INSET;
  const endpointOffset = radius / Math.SQRT2;
  const start = formatMaskNumber(center - endpointOffset);
  const end = formatMaskNumber(center + endpointOffset);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${diameter} ${diameter}'><path d='M${start} ${start}A${radius} ${radius} 0 0 1 ${end} ${end}' fill='none' stroke='black' stroke-width='${MASK_STROKE_WIDTH}' stroke-linecap='round'/></svg>`;

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function getCornerTiming(radius: number, perimeter: number): ButtonLoaderCornerTiming {
  if (radius === 0 || perimeter === 0) {
    return {
      transitionRatio: 0,
      headEntryRatio: 0,
      headAdvanceRatio: 0,
      headExitRatio: 0,
      headCenterRatio: 0,
      tailStartRatio: 0,
      tailEntryRatio: 0,
      tailExitRatio: 0,
      idleRatio: 0,
      headEntryRotation: 0,
      headExitRotation: 0,
      tailEntryRotation: 0,
      tailExitRotation: 0,
    };
  }

  const transitionRatio = getCornerLength(radius) / perimeter;
  const capAngle = (Math.asin(Math.min(MAX_ASIN_RATIO, MASK_CAP_RADIUS / radius)) * FULL_ROTATION) / Math.PI;
  const entryAngle = Math.max(0, DIAGONAL_ANGLE - capAngle);
  const exitAngle = Math.min(RIGHT_ANGLE, DIAGONAL_ANGLE + capAngle);
  const headEntryRatio = transitionRatio * (entryAngle / RIGHT_ANGLE);
  // Advance the circular cap slightly to bridge antialiasing at the segment seam.
  const headAdvanceRatio = headEntryRatio + SEAM_OVERLAP_PX / perimeter;
  const headExitRatio = headEntryRatio + transitionRatio;
  const headCenterRatio = transitionRatio * ((FULL_ROTATION - entryAngle) / RIGHT_ANGLE);
  const tailEntryRatio = headEntryRatio + SNAKE_LENGTH_RATIO;
  const tailStartRatio = tailEntryRatio - transitionRatio * (exitAngle / RIGHT_ANGLE);
  const tailExitRatio = tailEntryRatio + transitionRatio;
  const idleRatio = tailStartRatio + (FULL_ROTATION * transitionRatio) / RIGHT_ANGLE;

  return {
    transitionRatio,
    headEntryRatio,
    headAdvanceRatio,
    headExitRatio,
    headCenterRatio,
    tailStartRatio,
    tailEntryRatio,
    tailExitRatio,
    idleRatio,
    headEntryRotation: FULL_ROTATION - entryAngle,
    headExitRotation: RIGHT_ANGLE - entryAngle,
    tailEntryRotation: exitAngle,
    tailExitRotation: RIGHT_ANGLE + exitAngle,
  };
}

function resolveOuterRadii(width: number, height: number, leftOuterRadius: number, rightOuterRadius: number) {
  // CSS scales radii down when their sums overlap on any button side.
  const scale = Math.min(
    1,
    width / (leftOuterRadius + rightOuterRadius),
    height / (2 * leftOuterRadius),
    height / (2 * rightOuterRadius),
  );

  return {
    left: leftOuterRadius * scale,
    right: rightOuterRadius * scale,
  };
}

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
  const resolvedOuterRadii = resolveOuterRadii(width, height, leftOuterRadius, rightOuterRadius);
  const leftRadius = Math.max(0, resolvedOuterRadii.left - BORDER_INSET);
  const rightRadius = Math.max(0, resolvedOuterRadii.right - BORDER_INSET);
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
      leftCornerMask: getCornerMask(leftRadius),
      rightCornerMask: getCornerMask(rightRadius),
      leftCornerTiming: getCornerTiming(leftRadius, perimeter),
      rightCornerTiming: getCornerTiming(rightRadius, perimeter),
      horizontalSide,
      leftVerticalSide,
      rightVerticalSide,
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
    leftCornerMask: getCornerMask(leftRadius),
    rightCornerMask: getCornerMask(rightRadius),
    leftCornerTiming: getCornerTiming(leftRadius, perimeter),
    rightCornerTiming: getCornerTiming(rightRadius, perimeter),
    horizontalSide,
    leftVerticalSide,
    rightVerticalSide,
    perimeter,
    snakeLength,
    lapSeconds,
    shimmerSeconds: lapSeconds * SHIMMER_LAP_RATIO,
    segmentDelays,
  };
}

export function getButtonLoaderGeometry(element: HTMLElement): ButtonLoaderGeometry {
  const computedStyle = getComputedStyle(element);
  const width = parseFloat(computedStyle.width);
  const height = parseFloat(computedStyle.height);

  return calculateButtonLoaderGeometry(
    width,
    height,
    parseOuterRadius(computedStyle.borderTopLeftRadius),
    parseOuterRadius(computedStyle.borderTopRightRadius),
  );
}
