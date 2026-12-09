import type { Scale, ScaleLevel } from "@sjvair/sdk/meta/types";

const SWEEP_START = 135;
const SWEEP_TOTAL = 270;

const minOf = (level: ScaleLevel): number => level.min ?? -Infinity;

/** The highest level whose min is <= value (null min is -infinity); 0 if none. */
export function levelIndex(scale: Scale, value: number): number {
  let index = 0;
  scale.levels.forEach((level, i) => {
    if (minOf(level) <= value) index = i;
  });
  return index;
}

export function levelFor(scale: Scale, value: number): ScaleLevel {
  return scale.levels[levelIndex(scale, value)];
}

/**
 * Position on the dial, 0..1. Every level takes an equal share of the arc;
 * the value moves within its level's share. An open top level spans the same
 * width as the level below it. Values outside the scale clamp to the ends.
 */
export function gaugeFraction(scale: Scale, value: number): number {
  const levels = scale.levels;
  const first = levels[0];
  if (!first || !Number.isFinite(value) || value <= minOf(first)) return 0;

  const i = levelIndex(scale, value);
  const level = levels[i];
  const min = minOf(level);
  let width: number;
  if (level.max !== null) {
    width = level.max - min;
  } else if (i > 0) {
    const prev = levels[i - 1];
    width = (prev.max ?? minOf(level)) - minOf(prev);
  } else {
    width = 0;
  }
  const within =
    Number.isFinite(width) && width > 0
      ? Math.min(Math.max((value - min) / width, 0), 1)
      : 0;
  return Math.min((i + within) / levels.length, 1);
}

/** The most decimals among the levels' mins, read from their string form. */
export function scaleDecimals(scale: Scale): number {
  let decimals = 0;
  for (const level of scale.levels) {
    if (level.min === null) continue;
    const fraction = String(level.min).split(".")[1];
    decimals = Math.max(decimals, fraction ? fraction.length : 0);
  }
  return decimals;
}

/** Truncates toward zero to the scale's precision, so the number never crosses its level's colour. */
export function formatValue(scale: Scale, value: number): string {
  const d = scaleDecimals(scale);
  const factor = 10 ** d;
  const nudge = value < 0 ? -1e-9 : 1e-9;
  return (Math.trunc(value * factor + nudge) / factor).toFixed(d);
}

/** Dial zones in degrees: equal sizes, clockwise, from 135 over a 270 degree sweep. */
export function zoneAngles(count: number): Array<{ start: number; end: number }> {
  const size = SWEEP_TOTAL / count;
  return Array.from({ length: count }, (_, i) => ({
    start: SWEEP_START + i * size,
    end: SWEEP_START + (i + 1) * size,
  }));
}
