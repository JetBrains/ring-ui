import {GLOBAL_DARK_CLASS_NAME} from '../global/theme';

import defaultStyles from '../global/variables.css';
import darkStyles from '../global/variables_dark.css';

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
  leftCornerPath: string;
  rightCornerPath: string;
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
  initialTransforms: string[];
}

export type ButtonLoaderTheme = 'light' | 'dark';

const SNAKE_LENGTH_RATIO = 0.36;
const BASE_SPEED_PX_PER_SECOND = 86;
const MAX_LAP_SECONDS = 3.6;
const SHIMMER_LAP_RATIO = 1.5;
const SEGMENT_COUNT = 8;
const BORDER_INSET = 1;
const CORNER_CAP_RADIUS = 1;
const RIGHT_ANGLE = 90;
const DIAGONAL_ANGLE = 45;
const FULL_ROTATION = 180;
const CSS_NUMBER_PRECISION = 4;
const SEAM_OVERLAP_PX = 0.25;
const MAX_ASIN_RATIO = 1;
const TOP_SEGMENT_INDEX = 0;
const RIGHT_SEGMENT_INDEX = 2;
const BOTTOM_SEGMENT_INDEX = 4;
const LEFT_SEGMENT_INDEX = 6;
const CORNER_INDEX_OFFSET = 1;
const CORNER_ANGLE_MULTIPLIER = 3;

const getCornerLength = (radius: number) => (Math.PI * radius) / 2;
const getCornerSize = (radius: number) => (radius === 0 ? 0 : radius + BORDER_INSET);
const getCornerDiameter = (radius: number) => (radius === 0 ? 0 : 2 * (radius + BORDER_INSET));

interface CornerKeyframe {
  offset: number;
  rotation: number;
}

function formatTransformNumber(value: number) {
  return Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
}

function getCornerKeyframes(timing: ButtonLoaderCornerTiming): CornerKeyframe[] {
  const keyframes: CornerKeyframe[] = [
    {offset: 0, rotation: -FULL_ROTATION},
    {offset: timing.headEntryRatio, rotation: -timing.headEntryRotation},
    {offset: timing.headExitRatio, rotation: -timing.headExitRotation},
  ];

  if (timing.headCenterRatio < timing.tailStartRatio) {
    keyframes.push({offset: timing.headCenterRatio, rotation: 0});
  }

  if (timing.headExitRatio < timing.tailStartRatio) {
    keyframes.push({offset: timing.tailStartRatio, rotation: 0});
  }

  keyframes.push(
    {offset: timing.tailEntryRatio, rotation: timing.tailEntryRotation},
    {offset: timing.tailExitRatio, rotation: timing.tailExitRotation},
    {offset: timing.idleRatio, rotation: FULL_ROTATION},
    {offset: 1, rotation: FULL_ROTATION},
  );

  return keyframes;
}

function interpolateCornerRotation(timing: ButtonLoaderCornerTiming, progress: number) {
  const keyframes = getCornerKeyframes(timing);

  for (let index = 1; index < keyframes.length; index += 1) {
    const previous = keyframes[index - 1];
    const current = keyframes[index];

    if (progress <= current.offset) {
      const ratio = (progress - previous.offset) / (current.offset - previous.offset);
      return previous.rotation + (current.rotation - previous.rotation) * ratio;
    }
  }

  return FULL_ROTATION;
}

function getCornerInitialTransform(timing: ButtonLoaderCornerTiming, progress: number, cornerAngle: number) {
  return `rotate(${formatTransformNumber(cornerAngle + interpolateCornerRotation(timing, progress))}deg)`;
}

function formatCornerNumber(value: number) {
  return Number(value.toFixed(CSS_NUMBER_PRECISION)).toString();
}

function getCornerPath(radius: number) {
  if (radius === 0) {
    return '';
  }

  const center = radius + BORDER_INSET;
  const endpointOffset = radius / Math.SQRT2;
  const start = formatCornerNumber(center - endpointOffset);
  const end = formatCornerNumber(center + endpointOffset);

  return `M${start} ${start}A${radius} ${radius} 0 0 1 ${end} ${end}`;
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
  const capAngle = (Math.asin(Math.min(MAX_ASIN_RATIO, CORNER_CAP_RADIUS / radius)) * FULL_ROTATION) / Math.PI;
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
  const totalRadius = leftOuterRadius + rightOuterRadius;
  const scale = Math.min(
    1,
    totalRadius === 0 ? 1 : width / totalRadius,
    leftOuterRadius === 0 ? 1 : height / (2 * leftOuterRadius),
    rightOuterRadius === 0 ? 1 : height / (2 * rightOuterRadius),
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

function parseOptionalOuterRadius(element: HTMLElement, value: string, fallback: number) {
  const radiusValue = value.trim();

  if (radiusValue === 'auto' || radiusValue === '') {
    return fallback;
  }

  if (radiusValue.endsWith('px')) {
    const radius = parseFloat(radiusValue);
    return Number.isFinite(radius) ? Math.max(0, radius) : fallback;
  }

  // Registered custom properties can retain relative units and calc() in their
  // computed values. Measure a hidden probe in the same style context so
  // rem/em/percent-free calc values are converted to border-box pixels.
  const owningDocument = element.ownerDocument;
  const probe = owningDocument.createElement('div');
  probe.style.display = 'block';
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  probe.style.width = radiusValue;

  try {
    element.appendChild(probe);
    const radius = parseFloat(getComputedStyle(probe).width);
    return Number.isFinite(radius) ? Math.max(0, radius) : fallback;
  } finally {
    probe.remove();
  }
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
      leftCornerPath: getCornerPath(leftRadius),
      rightCornerPath: getCornerPath(rightRadius),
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
      initialTransforms: Array.from({length: SEGMENT_COUNT}, () => 'none'),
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

  const cornerAngles = [0, RIGHT_ANGLE, 2 * RIGHT_ANGLE, CORNER_ANGLE_MULTIPLIER * RIGHT_ANGLE];
  const initialTransforms = segmentLengths.map((_length, index) => {
    const progress = (-segmentDelays[index] / lapSeconds) % 1;

    if (index === TOP_SEGMENT_INDEX) {
      return `translateX(${formatTransformNumber(perimeter * progress)}px)`;
    }

    if (index === RIGHT_SEGMENT_INDEX) {
      return `translateY(${formatTransformNumber(perimeter * progress)}px)`;
    }

    if (index === BOTTOM_SEGMENT_INDEX) {
      return `translateX(${formatTransformNumber(-perimeter * progress)}px)`;
    }

    if (index === LEFT_SEGMENT_INDEX) {
      return `translateY(${formatTransformNumber(-perimeter * progress)}px)`;
    }

    const cornerIndex = Math.floor((index - CORNER_INDEX_OFFSET) / 2);
    const timing =
      index === TOP_SEGMENT_INDEX + CORNER_INDEX_OFFSET || index === RIGHT_SEGMENT_INDEX + CORNER_INDEX_OFFSET
        ? getCornerTiming(rightRadius, perimeter)
        : getCornerTiming(leftRadius, perimeter);
    const adjustedProgress = (-(segmentDelays[index] - timing.headAdvanceRatio * lapSeconds) / lapSeconds) % 1;

    return getCornerInitialTransform(timing, adjustedProgress, cornerAngles[cornerIndex]);
  });

  return {
    leftRadius,
    rightRadius,
    leftCornerSize: getCornerSize(leftRadius),
    rightCornerSize: getCornerSize(rightRadius),
    leftCornerDiameter: getCornerDiameter(leftRadius),
    rightCornerDiameter: getCornerDiameter(rightRadius),
    leftCornerPath: getCornerPath(leftRadius),
    rightCornerPath: getCornerPath(rightRadius),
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
    initialTransforms,
  };
}

export function getButtonLoaderGeometry(element: HTMLElement): ButtonLoaderGeometry {
  const computedStyle = getComputedStyle(element);
  const width = parseFloat(computedStyle.width);
  const height = parseFloat(computedStyle.height);
  const leftOuterRadius = parseOptionalOuterRadius(
    element,
    computedStyle.getPropertyValue('--ring-button-loader-left-outer-radius'),
    parseOuterRadius(computedStyle.borderTopLeftRadius),
  );
  const rightOuterRadius = parseOptionalOuterRadius(
    element,
    computedStyle.getPropertyValue('--ring-button-loader-right-outer-radius'),
    parseOuterRadius(computedStyle.borderTopRightRadius),
  );

  return calculateButtonLoaderGeometry(width, height, leftOuterRadius, rightOuterRadius);
}

export function getComposedParentElement(element: HTMLElement): HTMLElement | null {
  const parent: HTMLElement | null = element.parentElement;
  if (parent) {
    return parent;
  }

  const rootNode = element.getRootNode();
  return 'host' in rootNode ? ((rootNode as ShadowRoot).host as HTMLElement) : null;
}

export function getButtonLoaderTheme(element: HTMLElement): ButtonLoaderTheme {
  let current: HTMLElement | null = element;
  while (current) {
    if (current.classList.contains(defaultStyles.light)) {
      return 'light';
    }

    if (current.classList.contains(darkStyles.dark) || current.classList.contains(GLOBAL_DARK_CLASS_NAME)) {
      return 'dark';
    }

    current = getComposedParentElement(current);
  }

  return 'light';
}
