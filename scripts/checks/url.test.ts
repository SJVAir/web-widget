import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWidgetUrl } from "../../src/lib/url.ts";

test("query parameters", () => {
  assert.deepEqual(parseWidgetUrl("https://x.test/widget/?monitor=abc&pollutant=o3"), {
    monitorId: "abc",
    pollutant: "o3",
  });
});

test("hash path", () => {
  assert.deepEqual(parseWidgetUrl("https://x.test/static/widget/#/abc"), {
    monitorId: "abc",
    pollutant: null,
  });
});

test("query wins over hash", () => {
  assert.equal(parseWidgetUrl("https://x.test/?monitor=abc#/zzz").monitorId, "abc");
});

test("nothing given", () => {
  assert.deepEqual(parseWidgetUrl("https://x.test/widget/"), { monitorId: null, pollutant: null });
  assert.equal(parseWidgetUrl("https://x.test/widget/#/").monitorId, null);
});
