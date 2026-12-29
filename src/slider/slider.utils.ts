import {type RefObject} from 'react';

import {isArray} from '../global/typescript-utils';

export const HUNDRED = 100;

export function toPercent(value: number, min: number, max: number) {
  return ((value - min) * HUNDRED) / (max - min);
}

function toValue(percent: number, min: number, max: number) {
  return (max - min) * percent + min;
}

function roundToStep(value: number, step: number, min: number) {
  return Math.round((value - min) / step) * step + min;
}

const MAX_FRACTION_DIGITS = 100;
const DECIMAL_BASE = 10;

function countDecimals(value: number) {
  const [mantissa, exponent = '0'] = value.toString().split('e');
  const fractionLength = mantissa.split('.')[1]?.length ?? 0;
  return Math.max(0, fractionLength - Number(exponent));
}

/**
 * Rounds a computed value to the number of decimals used by the given operands,
 * so that 0.2 + 0.1 gives 0.3 and not 0.30000000000000004
 */
export function roundToDecimalsOf(value: number, ...operands: number[]) {
  const precision = Math.min(MAX_FRACTION_DIGITS, Math.max(...operands.map(countDecimals)));
  return Number(value.toFixed(precision));
}

export function calculateValue(
  ref: RefObject<HTMLDivElement | null>,
  x: number,
  min: number,
  max: number,
  step: number,
) {
  if (!ref.current) {
    return null;
  }
  const {width, left} = ref.current.getBoundingClientRect();
  const value = toValue((x - left) / width, min, max);
  return roundToDecimalsOf(roundToStep(value, step, min), step, min);
}

export function validateValue(value: number, min: number, max: number) {
  if (value <= min) {
    return min;
  }
  if (value >= max) {
    return max;
  }
  return value;
}

export function toRange(value: number | number[], min: number, max: number) {
  if (isArray(value)) {
    const nextValues = value.slice(0, 2).map(val => validateValue(val, min, max));
    if (nextValues[0] > nextValues[1]) {
      nextValues.reverse();
    }
    return nextValues;
  }
  return [validateValue(value, min, max)];
}

export function adjustValues(
  values: number[],
  ref: RefObject<HTMLDivElement | null>,
  index: number,
  x: number,
  max: number,
  min: number,
  step: number,
) {
  const nextValue = calculateValue(ref, x, min, max, step);
  const nextValues = [...values];
  if (nextValue !== null && !isNaN(nextValue)) {
    nextValues[index] = validateValue(nextValue, min, max);
  }
  return nextValues;
}

export function calculateMarks(min: number, max: number, step: number) {
  // Count the steps on integers: (0.3 - 0) / 0.1 is 2.9999999999999996
  const scale = DECIMAL_BASE ** Math.max(countDecimals(min), countDecimals(max), countDecimals(step));
  const numMarks = Math.floor(Math.round((max - min) * scale) / Math.round(step * scale)) + 1;
  return Array.from({length: numMarks}, (_, index) => ({
    value: validateValue(roundToDecimalsOf(min + step * index, min, step), min, max),
  }));
}
