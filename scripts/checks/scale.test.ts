import assert from "node:assert/strict";
import { test } from "node:test";
import type { Scale } from "@sjvair/sdk/meta/types";
import {
  formatValue,
  gaugeFraction,
  levelFor,
  levelIndex,
  scaleDecimals,
  zoneAngles,
} from "../../src/lib/scale.ts";

// Fixture scales copied from the monitors/meta/ response.
const pm25: Scale = {
  levels: [
    {"key": "good", "label": "Good", "color": "#00e400", "min": 0.0, "max": 9.1},
    {"key": "moderate", "label": "Moderate", "color": "#ffff00", "min": 9.1, "max": 35.5},
    {"key": "unhealthy_sensitive", "label": "Unhealthy for Sensitive Groups", "color": "#ff7e00", "min": 35.5, "max": 55.5},
    {"key": "unhealthy", "label": "Unhealthy", "color": "#ff0000", "min": 55.5, "max": 125.5},
    {"key": "very_unhealthy", "label": "Very Unhealthy", "color": "#8f3f97", "min": 125.5, "max": 225.5},
    {"key": "hazardous", "label": "Hazardous", "color": "#7e0023", "min": 225.5, "max": null},
  ],
} as Scale;

const o3: Scale = {
  levels: [
    {"key": "good", "label": "Good", "color": "#00e400", "min": 0.0, "max": 125},
    {"key": "unhealthy_sensitive", "label": "Unhealthy for Sensitive Groups", "color": "#ff7e00", "min": 125, "max": 165},
    {"key": "unhealthy", "label": "Unhealthy", "color": "#ff0000", "min": 165, "max": 205},
    {"key": "very_unhealthy", "label": "Very Unhealthy", "color": "#8f3f97", "min": 205, "max": 405},
    {"key": "hazardous", "label": "Hazardous", "color": "#7e0023", "min": 405, "max": 605},
    {"key": "very_hazardous", "label": "Very Hazardous", "color": "#7e0023", "min": 605, "max": null},
  ],
} as Scale;

const co: Scale = {
  levels: [
    {"key": "good", "label": "Good", "color": "#00e400", "min": 0.0, "max": 4.5},
    {"key": "moderate", "label": "Moderate", "color": "#ffff00", "min": 4.5, "max": 9.5},
    {"key": "unhealthy_sensitive", "label": "Unhealthy for Sensitive Groups", "color": "#ff7e00", "min": 9.5, "max": 12.5},
    {"key": "unhealthy", "label": "Unhealthy", "color": "#ff0000", "min": 12.5, "max": 15.5},
    {"key": "very_unhealthy", "label": "Very Unhealthy", "color": "#8f3f97", "min": 15.5, "max": 30.5},
    {"key": "hazardous", "label": "Hazardous", "color": "#7e0023", "min": 30.5, "max": 50.4},
    {"key": "very_hazardous", "label": "Very Hazardous", "color": "#7e0023", "min": 50.4, "max": null},
  ],
} as Scale;
const no2: Scale = {
  levels: [
    {"key": "good", "label": "Good", "color": "#00e400", "min": 0.0, "max": 54.0},
    {"key": "moderate", "label": "Moderate", "color": "#ffff00", "min": 54.0, "max": 101.0},
    {"key": "unhealthy_sensitive", "label": "Unhealthy for Sensitive Groups", "color": "#ff7e00", "min": 101.0, "max": 361.0},
    {"key": "unhealthy", "label": "Unhealthy", "color": "#ff0000", "min": 361.0, "max": 650.0},
    {"key": "very_unhealthy", "label": "Very Unhealthy", "color": "#8f3f97", "min": 650.0, "max": 1250.0},
    {"key": "hazardous", "label": "Hazardous", "color": "#7e0023", "min": 1250.0, "max": 2050.0},
    {"key": "very_hazardous", "label": "Very Hazardous", "color": "#7e0023", "min": 2050.0, "max": null},
  ],
} as Scale;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);

test("levelIndex puts a breakpoint value in the upper level", () => {
  assert.equal(levelIndex(pm25, 9.0), 0);
  assert.equal(levelIndex(pm25, 9.1), 1);
  assert.equal(levelIndex(pm25, -3), 0);
  assert.equal(levelIndex(pm25, 9965), 5);
});

test("levelIndex treats a null min as -infinity", () => {
  const s = { levels: [{ min: null }, { min: 10 }] } as unknown as Scale;
  assert.equal(levelIndex(s, -1e9), 0);
  assert.equal(levelIndex(s, 10), 1);
});

test("levelFor returns the level object", () => {
  assert.equal(levelFor(pm25, 9.1).key, "moderate");
  assert.equal(levelFor(pm25, 2).color, "#00e400");
});

test("gaugeFraction", () => {
  assert.equal(gaugeFraction(pm25, 0), 0);
  assert.equal(gaugeFraction(pm25, -5), 0);
  near(gaugeFraction(pm25, 9.1), 1 / 6);
  near(gaugeFraction(pm25, 22.3), (1 + (22.3 - 9.1) / (35.5 - 9.1)) / 6);
  assert.equal(gaugeFraction(pm25, 9965), 1);
  near(gaugeFraction(pm25, 275.5), (5 + 50 / 100) / 6);
});

test("scaleDecimals reads the breakpoints", () => {
  assert.equal(scaleDecimals(pm25), 1);
  assert.equal(scaleDecimals(co), 1);
  assert.equal(scaleDecimals(o3), 0);
  assert.equal(scaleDecimals(no2), 0);
});

test("formatValue truncates to the scale's decimals", () => {
  assert.equal(formatValue(pm25, 9.06), "9.0");
  assert.equal(formatValue(pm25, 9.3), "9.3");
  assert.equal(formatValue(pm25, 35.49), "35.4");
  assert.equal(formatValue(pm25, 0.3 * 3), "0.9");
  assert.equal(formatValue(pm25, 125.4), "125.4");
  assert.equal(formatValue(co, 4.49), "4.4");
  assert.equal(formatValue(o3, 124.9), "124");
  assert.equal(formatValue(no2, 53.99), "53");
  assert.equal(formatValue(pm25, 0), "0.0");
  assert.equal(formatValue(o3, 0), "0");
});

test("formatValue never shows a value past the breakpoint its level is below", () => {
  // A float-sum artifact of 9.1, which levelFor puts in Good.
  assert.equal(levelFor(pm25, 9.099999999999998).key, "good");
  assert.equal(formatValue(pm25, 9.099999999999998), "9.0");
});

test("formatValue shows a value that isn't a number as zero", () => {
  assert.equal(formatValue(pm25, NaN), "0.0");
  assert.equal(formatValue(o3, Infinity), "0");
});

test("formatValue shows negative values as zero", () => {
  assert.equal(formatValue(pm25, -0.04), "0.0");
  assert.equal(formatValue(pm25, -0.3), "0.0");
  assert.equal(formatValue(o3, -2), "0");
});

test("zoneAngles", () => {
  assert.deepEqual(zoneAngles(6)[0], { start: 135, end: 180 });
  assert.equal(zoneAngles(6)[5].end, 405);
  assert.equal(zoneAngles(5)[0].end, 189);
});
