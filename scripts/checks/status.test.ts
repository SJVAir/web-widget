import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_DATA_MESSAGE, statusAfterEmptyUpdate } from "../../src/lib/status.ts";

test("an empty update after a failed first load shows no recent readings", () => {
  assert.deepEqual(statusAfterEmptyUpdate("error"), { status: "no-data", message: NO_DATA_MESSAGE });
});

test("an empty first update shows no recent readings", () => {
  assert.deepEqual(statusAfterEmptyUpdate("loading"), { status: "no-data", message: NO_DATA_MESSAGE });
});

test("an empty update while there are no readings keeps showing no recent readings", () => {
  assert.deepEqual(statusAfterEmptyUpdate("no-data"), { status: "no-data", message: NO_DATA_MESSAGE });
});

test("an empty update keeps an existing reading", () => {
  assert.deepEqual(statusAfterEmptyUpdate("ready"), { status: "ready", message: null });
});
