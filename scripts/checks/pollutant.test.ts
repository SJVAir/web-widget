import assert from "node:assert/strict";
import { test } from "node:test";
import { processorFor, resolvePollutant } from "../../src/lib/pollutant.ts";
import type { MetaLike } from "../../src/lib/pollutant.ts";

// Fixture copied from the monitors/meta/ response, reduced to what the checks need.
const scale = { levels: [] };
const entry = (label: string, withScale: boolean) => ({ label, scale: withScale ? scale : null });
const typeEntry = (default_calibration: string) => ({ default_calibration });

const meta = {
  default_pollutant: "pm25",
  available_pollutants: ["o3", "pm25"],
  entries: {
    o3: entry("Ozone", true),
    pm25: entry("PM2.5", true),
    temperature: entry("Temperature", false),
  },
  monitors: {
    purpleair: {
      entries: {
        pm100: typeEntry(""),
        pm25: typeEntry("PM25_EPA_Oct2021"),
      },
    },
    aqlite: { entries: { o3: typeEntry("AQLiteHourlyAggregator") } },
    airnow: { entries: { o3: typeEntry(""), pm25: typeEntry("PM25_FEM_Cleaner") } },
  },
} as unknown as MetaLike;

test("default pollutant when reported", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", ["pm25", "pm10"], null), { ok: true, pollutant: "pm25" });
});

test("falls back when the default is not reported", () => {
  assert.deepEqual(resolvePollutant(meta, "aqlite", ["o3"], null), { ok: true, pollutant: "o3" });
});

test("requested but not reported", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", ["pm25"], "o3"), {
    ok: false,
    message: "This monitor doesn't report Ozone.",
  });
});

test("requested without a scale", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", ["temperature"], "temperature"), {
    ok: false,
    message: "The widget can't show Temperature.",
  });
});

test("requested unknown type", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", ["pm25"], "bogus"), {
    ok: false,
    message: "Unknown pollutant: bogus.",
  });
});

test("nothing showable reported", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", [], null), {
    ok: false,
    message: "This monitor doesn't report a pollutant the widget can show.",
  });
});

test("processor", () => {
  assert.equal(processorFor(meta, "purpleair", "pm25"), "PM25_EPA_Oct2021");
  assert.equal(processorFor(meta, "airnow", "o3"), undefined);
  assert.equal(processorFor(meta, "airnow", "nope"), undefined);
});

test("prototype keys are not pollutants", () => {
  assert.deepEqual(resolvePollutant(meta, "purpleair", ["pm25"], "constructor"), {
    ok: false,
    message: "Unknown pollutant: constructor.",
  });
});
