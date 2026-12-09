import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_DATA_MESSAGE, statusAfterUpdate } from "../../src/lib/status.ts";

test("an empty update after a failed first load shows no recent readings", () => {
  assert.deepEqual(statusAfterUpdate("error", false), { status: "no-data", message: NO_DATA_MESSAGE });
});

test("an empty first update shows no recent readings", () => {
  assert.deepEqual(statusAfterUpdate("loading", false), { status: "no-data", message: NO_DATA_MESSAGE });
});

test("an empty update keeps an existing reading", () => {
  assert.deepEqual(statusAfterUpdate("ready", false), { status: "ready", message: null });
});

test("a row makes the widget ready from any status", () => {
  for (const s of ["loading", "ready", "error", "no-data"] as const) {
    assert.deepEqual(statusAfterUpdate(s, true), { status: "ready", message: null });
  }
});
