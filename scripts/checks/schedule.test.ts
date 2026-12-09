import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HOUR,
  expectedHourStart,
  formatAsOf,
  nextSlot,
  pacificDateOf,
  randomOffset,
  rowState,
} from "../../src/lib/schedule.ts";

const t = (s: string) => Date.parse(s);

test("expectedHourStart", () => {
  assert.equal(expectedHourStart(t("2026-12-08T15:52:00-08:00")), t("2026-12-08T14:00:00-08:00"));
  assert.equal(expectedHourStart(t("2026-12-08T15:30:00-08:00")), t("2026-12-08T13:00:00-08:00"));
});

test("midnight hours show yesterday's late hours", () => {
  const e = expectedHourStart(t("2026-12-09T00:52:00-08:00"));
  assert.equal(e, t("2026-12-08T23:00:00-08:00"));
  assert.deepEqual(pacificDateOf(e), { year: 2026, month: 12, day: 8 });
  assert.equal(expectedHourStart(t("2026-12-09T01:50:00-08:00")), t("2026-12-09T00:00:00-08:00"));
});

test("daylight saving change", () => {
  assert.deepEqual(pacificDateOf(t("2026-03-08T01:30:00-08:00")), { year: 2026, month: 3, day: 8 });
  assert.equal(expectedHourStart(t("2026-03-08T03:50:00-07:00")), t("2026-03-08T01:00:00-08:00"));
});

test("nextSlot", () => {
  assert.equal(nextSlot(t("2026-12-08T15:50:00Z"), 52 * 60_000), t("2026-12-08T15:52:00Z"));
  assert.equal(nextSlot(t("2026-12-08T15:53:00Z"), 52 * 60_000), t("2026-12-08T16:52:00Z"));
});

test("randomOffset", () => {
  assert.equal(randomOffset(() => 0), 47 * 60_000);
  assert.ok(randomOffset(() => 0.999999) < 60 * 60_000);
});

test("rowState", () => {
  const now = t("2026-12-08T15:52:00-08:00");
  const e = expectedHourStart(now);
  assert.equal(rowState(e, now), "fresh");
  assert.equal(rowState(e - HOUR, now), "late");
  assert.equal(rowState(e - 2 * HOUR, now), "offline");
  assert.equal(rowState(null, now), "none");
});

test("formatAsOf", () => {
  assert.equal(formatAsOf(t("2026-12-08T14:00:00-08:00")), "2 PM");
});
