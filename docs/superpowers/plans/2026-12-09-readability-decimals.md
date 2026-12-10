# Readability, status fix and decimals: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The widget reads on any host background (light card), an empty update after a failed first load shows "no recent readings", and the value shows the scale's decimals, truncated.

**Architecture:** Pure logic in `src/lib/*.ts` with `node --test` checks in `scripts/checks/`; Svelte components only change classes. Status rule moves out of the rune-based `widget.svelte.ts` into a pure `status.ts` so it can be checked.

**Tech Stack:** Svelte 5, Vite 7, Tailwind v4 (`src/app.css` `@theme`), `@sjvair/sdk` 5.0.0, Node 24 (`node --test` runs `.ts` directly), Playwright from the npx cache for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-09-readability-decimals-design.md`

## Global Constraints

- Work only in `.worktrees/readability-fixes` on branch `readability-fixes`. Never commit to `main`, never push without the user's yes. Never move HEAD in another checkout, never `git stash`; stage by path.
- No Claude or AI attribution: no `Co-Authored-By`, `Claude-Session` or "Generated with" lines in commits or PRs.
- Embed contract unchanged: iframe 290×390, `body` transparent, `?monitor=<id>&pollutant=<type>` and `#/<id>` both work.
- Levels, colours, labels, units and decimals come from `monitors/meta/`; nothing hardcoded per pollutant.
- Level, colour and guidelines are computed from the **unrounded** mean.
- Card: white ~88% opacity, `black/12` border, today's blur, shadow, `rounded-widget`. Card text `#111827` (`text-gray-900`), no white text shadow. Stale text `text-gray-500`.
- Dial centre text (white on blue), needle, logo, "Activity Guidelines" button and the overlay are unchanged (overlay stays 14px, left-aligned).
- No new dependencies.
- Before each push: `node --test scripts/checks/`, `npm run check`, `npm run build` all pass.

## Review Focus

1. Float error at a truncation boundary (`0.3 * 3` = 0.8999…) must show "0.9", not "0.8". Test in Task 1.
2. Negative values (`-0.04`, `-0.3` on PM2.5, `-2` on O3) show as zero, never "-0.0" or a minus sign. Test in Task 1.
3. A scale whose breakpoints are written `54.0` (NO2) must show whole numbers. Test in Task 1.
4. A failed first load followed by an update **with** a row must go to `ready`, and a later empty update while `ready` must keep showing the old reading (not flip to "no recent readings"). Tests in Task 2.
5. Long, two-line monitor names and the widest values ("125.4 µg/m³", "225.4") must fit on the light card at 290×390. Screenshot cases in Task 4.

---

### Task 1: Scale decimals, truncated

**Files:**
- Modify: `src/lib/scale.ts` (`formatValue`, add `scaleDecimals`)
- Modify: `src/lib/Gauge.svelte:15` (call site)
- Test: `scripts/checks/scale.test.ts`

**Interfaces:**
- Produces: `scaleDecimals(scale: Scale): number` and `formatValue(scale: Scale, value: number): string`.

- [ ] **Step 1: Replace the "formatValue rounds to a whole number" test** with these (add an `no2` fixture with `min` values `0.0, 54.0, 101.0, 361.0, 650.0, 1250.0, 2050.0` from the local meta response):

```ts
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
  assert.equal(formatValue(pm25, -0.04), "0.0");
  assert.equal(formatValue(pm25, -0.3), "0.0");
  assert.equal(formatValue(o3, -2), "0");
});
```

- [ ] **Step 2: Run `node --test scripts/checks/`.** Expected: FAIL (`scaleDecimals` is not exported).

- [ ] **Step 3: Implement in `src/lib/scale.ts`.** `scaleDecimals`: the most decimals among non-null level `min`s, from `String(min)` (as removed in 748d40c). `formatValue`: truncate toward zero with a `1e-9` nudge away from zero against float error, `toFixed(decimals)`, and show any negative value as zero (user, 2026-12-09). Doc comments say why truncation (it never crosses a breakpoint). Update `Gauge.svelte` to `formatValue(scale, mean)`.

- [ ] **Step 4: Run `node --test scripts/checks/` and `npm run check`.** Expected: all pass.

- [ ] **Step 5: Commit** `src/lib/scale.ts src/lib/Gauge.svelte scripts/checks/scale.test.ts`: "Shows the scale's decimals, truncated".

### Task 2: Status after an update

*(Changed after review, 2026-12-09: the helper became `statusAfterEmptyUpdate(current)` with no `hasRow`, `tick()` routes its whole empty-update decision through it, and `tick()` is renamed `refresh()`.)*

**Files:**
- Create: `src/lib/status.ts`
- Modify: `src/lib/widget.svelte.ts` (`WidgetStatus` import/re-export, `#load`'s no-row branch, `tick()`)
- Test: `scripts/checks/status.test.ts`

**Interfaces:**
- Produces: `type WidgetStatus = "loading" | "ready" | "error" | "no-data"` (moved here; `widget.svelte.ts` re-exports it), `NO_DATA_MESSAGE = "No recent readings from this monitor."`, `statusAfterUpdate(current: WidgetStatus, hasRow: boolean): { status: WidgetStatus; message: string | null }`.

- [ ] **Step 1: Write `scripts/checks/status.test.ts`:**

```ts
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
  for (const s of ["loading", "ready", "error", "no-data"] as const)
    assert.deepEqual(statusAfterUpdate(s, true), { status: "ready", message: null });
});
```

- [ ] **Step 2: Show the bug first.** Before writing `status.ts`, add a temporary `status.ts` whose `statusAfterUpdate` copies today's `tick()` behaviour (no row: status and message unchanged; row: ready). Run `node --test scripts/checks/status.test.ts`. Expected: FAIL on "an empty update after a failed first load" only. Don't commit this.

- [ ] **Step 3: Implement `statusAfterUpdate`** per the tests. In `widget.svelte.ts`, `#load`'s no-row branch and `tick()`'s no-row path set `status` and `message` from it (a row still goes through `#apply`). Leave `stale`, retries and the error `catch` paths as they are.

- [ ] **Step 4: Run `node --test scripts/checks/` and `npm run check`.** Expected: all pass.

- [ ] **Step 5: Commit** `src/lib/status.ts src/lib/widget.svelte.ts scripts/checks/status.test.ts`: "Shows no recent readings after an empty update that follows a failed first load".

### Task 3: Light card

**Files:**
- Modify: `src/lib/Gauge.svelte` (card root, `h1`, value colour when stale, "as of")
- Modify: `src/lib/ErrorMessage.svelte` (root, `h1`s, text)

**Interfaces:** none new.

- [ ] **Step 1: Gauge card.** Root: replace `border-white/30 bg-white/9` with `border-black/12 bg-white/88 text-gray-900`; keep blur, shadow, `rounded-widget`, size. `h1`: `text-gray-900`, drop the inline `text-shadow`. Stale "as of": `text-gray-500`. Dial centre text stays `text-white`; its stale colour stays as it is (it sits on the blue panel).

- [ ] **Step 2: ErrorMessage card.** Root gets the same card classes as the Gauge root (`relative overflow-hidden rounded-widget border border-black/12 bg-white/88 text-gray-900 shadow-[0_4px_30px_rgba(0,0,0,0.1)] backdrop-blur-[9.9px]`), keeping `flex h-widget w-widget flex-col items-center justify-center gap-3 text-center` and adding `px-3` so long messages don't touch the edge. Monitor `h1`: `text-gray-900`, no text shadow.

- [ ] **Step 3: Run `npm run check` and `npm run build`.** Expected: pass. Note the build's JS and CSS sizes.

- [ ] **Step 4: Commit** `src/lib/Gauge.svelte src/lib/ErrorMessage.svelte`: "Puts the widget on a light card so it reads on any host page".

### Task 4: Screenshots on four hosts, bundle size

**Files:**
- Modify: `scripts/screenshots.mjs`

**Interfaces:**
- Consumes: the dev-only `window.__widget` (`Widget` instance; `reading` is a `MonitorSummary` with `mean`).

- [ ] **Step 1: Extend the script.** `BACKGROUNDS`: `white #ffffff`, `light-grey #e5e7eb`, `dark #1f2937`, `black #000000`. Freeze the clock on both sides when `c.clock` is set (both sides are now 2.1.0-era code). New case fields: `mean` (a number set after load via `frame.evaluate` on `window.__widget.reading = { ...reading, mean }`). New default cases: `error-unknown-monitor` (`id: "not-a-real-monitor"`, `before: true`), `wide-pm25` (`hOD5819lT9ue8p8Vv41bdA`, `mean: 125.4`), `wide-pm25-hazardous` (same, `mean: 225.4`), `wide-o3` (`qEHz2BYhQOGzrwVv5E27qA`, `query: "pollutant=o3"`, `mean: 604.9`). Contact sheet: one row per case, before/after × four hosts. Update the header comment.

- [ ] **Step 2: "Before" server.** `git worktree add --detach .worktrees/before-2.1.0 origin/main`, copy `.env`, `npm ci`, `npx vite --port 5198 --strictPort`. "After": this worktree on 5199. Local stack must be up (`curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/2.0/monitors/meta/` → 200); if it's down, stop and tell the user.

- [ ] **Step 3: Run** `AFTER=http://localhost:5199 BEFORE=http://localhost:5198 OUT=<scratchpad>/shots node scripts/screenshots.mjs`. Expected: no `pageerror` lines; every case on four hosts. Look at each: all text reads on every host; wide values and two-line names fit; error and "no recent readings" show on the card. `xdg-open` the contact sheet for the user.

- [ ] **Step 4: Bundle size.** `npm run build` in both worktrees; record `dist/` JS and CSS sizes (raw and gzip from Vite's output) for the PR.

- [ ] **Step 5: Commit** `scripts/screenshots.mjs`: "Screenshots the widget on four host colours, with errors and wide values". Stop both dev servers (by their task ids). The `before-2.1.0` worktree is listed for the user before removal.

### Final

- [ ] `node --test scripts/checks/`, `npm run check`, `npm run build`: all pass, output shown.
- [ ] Whole-branch review, then report to the user and the coordinator. Push and PR each need the user's separate yes.
