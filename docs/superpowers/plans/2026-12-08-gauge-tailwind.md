# SVG gauge, server levels, hourly data, Tailwind: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the widget's gaugeJS gauge with an SVG dial whose zones come
from the server's scale, show the monitor's hourly summary refreshed once an
hour on a spread schedule, take `?monitor=&pollutant=` (with the old `#/<id>`
still working), and move styling from Sass to Tailwind. Release as 2.1.0.

**Architecture:** Pure, framework-free TypeScript modules in `src/lib/`
(`url.ts`, `pollutant.ts`, `scale.ts`, `schedule.ts`) hold every decision the
spec pins, and are checked with Node's built-in test runner. One Svelte 5
state class (`widget.svelte.ts`) loads the metadata and monitor once, fetches
the hourly rows, and runs the refresh timer. Components (`DialGauge`,
`Gauge`, `Guidelines`, `ErrorMessage`) only render that state.

**Tech Stack:** Svelte 5, Vite 7, TypeScript, `@sjvair/sdk` 5.0.0, Tailwind
v4 (`tailwindcss` + `@tailwindcss/vite`), `color2k`, and `node --test` (Node
26, native type stripping) for the logic checks.

**Spec:** `docs/superpowers/specs/2026-12-08-gauge-tailwind-design.md`. Read
it first; this plan doesn't repeat its reasoning.

## Global Constraints

- Work only in `/home/alex/workspace/sjvair/web-widget/.worktrees/gauge-tailwind`
  (branch `gauge-tailwind`). Never commit to `main`; never push; no tags or
  releases.
- Commit messages carry **no** `Co-Authored-By`, `Claude-Session`, or any AI
  attribution lines. Stage by path; never use `git stash`.
- Don't modify `../mobile`, `../sjvair.com`, `../sdk-js`, or any other repo.
- `@sjvair/sdk` pinned exactly: `"npm:@jsr/sjvair__sdk@5.0.0"`.
- New dependencies: only `tailwindcss` and `@tailwindcss/vite` (`^4.3.2`, MIT).
  No test, lint, or Playwright dependency in `package.json`. Playwright runs
  via `npx` only.
- Remove: `gaugeJS`, `@types/gaugeJS`, `sass-embedded`, and `@tstk/decorators`
  and `@tstk/utils` once nothing imports them.
- Embed: body content box **225×325 px** with **2rem** padding, inside a
  **290×390** iframe; body background **transparent**. Vite `base: "/static/widget"`
  unchanged.
- No breakpoint, colour, level, or guideline text hardcoded. All of it comes from
  `monitors/meta/`.
- No level name rendered visibly anywhere. It appears only in the dial's `aria-label`.
- Pure modules in `src/lib/*.ts` that the checks import must use only
  erasable TypeScript (no `enum`, no parameter properties, no `namespace`),
  only `import type` from `@sjvair/sdk`, and no imports of other local files
  except with an explicit `.ts` extension. This is so `node --test` can run
  them directly. If `.ts`-extension imports are needed, add
  `"allowImportingTsExtensions": true` to `tsconfig.app.json` (with `noEmit`,
  which `@tsconfig/svelte` already sets; verify).
- Copy, exact:
  - `No monitor ID was provided.`
  - `Unable to load monitor with ID: <id>`
  - `This monitor doesn't report <entry label>.` (label from
    `meta.entries[p].label`; fall back to the raw parameter if the type is
    unknown)
  - `The widget can't show <entry label>.` (type exists but `scale` is null)
  - `Unknown pollutant: <param>.` (type not in `meta.entries`)
  - `This monitor doesn't report a pollutant the widget can show.`
  - `No recent readings from this monitor.`
  - Under the dial: `as of <h> <AM|PM>`, e.g. `as of 2 PM` (Pacific).
  - Button: `Activity Guidelines`. Footer: `Powered by` + SJVAir logo linking to
    `https://www.sjvair.com/monitor/<id>`.

## Review Focus

1. **The midnight hours (00:00–01:45 Pacific)** must show yesterday's late
   hours, not "No recent readings". Pinned in Task 3
   (`expectedHourStart`/`pacificDateOf` around midnight).
2. **An out-of-state or wrong-clock-zone client** must use Pacific dates and
   show "as of" in Pacific time. Pinned in Task 3 (checks run with
   `TZ=Asia/Tokyo`).
3. **A value exactly on a breakpoint** (`9.1` for PM2.5) belongs to the upper
   level, and the shown number never crosses its colour's level. Pinned in
   Task 2.
4. **An open-ended top level with an extreme value** (PM2.5 9965, seen on
   local PurpleAir monitors) must clamp the needle to the end and not overflow
   the arc. Pinned in Task 2.
5. **A failed hourly request after a good load** keeps the reading on screen
   and doesn't switch to the error view. Pinned in Task 6's hand check (Step 5).

---

### Task 1: Baseline, SDK 5.0.0, Tailwind wired in

**Files:**
- Modify: `package.json`, `vite.config.ts`, `src/app.css`, `.gitignore` (no
  change expected; verify `.env` is ignored), `src/Monitors/requests.ts`,
  any file `npm run check` flags after the SDK bump
- Create: `.env` already exists in the worktree (`VITE_DEV_URL=http://localhost:8000`);
  don't commit it

**Interfaces:**
- Produces: Tailwind available in every component; `@theme` tokens
  `--width-widget: 225px`, `--height-widget: 325px`, `--radius-widget: 16px`,
  `--color-light-blue: #1fb9ef` (so classes like `w-widget`, `h-widget`,
  `rounded-widget`, `bg-light-blue` exist).

- [ ] **Step 1: Record the baseline.** Run `npm install && npm run check && npm run build`
  on the untouched branch. Record the `dist/` sizes (`du -b dist/assets/*` and
  Vite's gzip column) in the commit message of Step 5. (Before-screenshots
  come from `origin/main` in Task 8.)
- [ ] **Step 2: Bump the SDK and add Tailwind.**
  `npm install -D @sjvair/sdk@npm:@jsr/sjvair__sdk@5.0.0 tailwindcss@^4.3.2 @tailwindcss/vite@^4.3.2`.
  Check the `package.json` entry is the exact pin (no caret).
- [ ] **Step 3: Wire Tailwind.** Add `tailwindcss()` to `vite.config.ts`
  plugins (before `svelte()`, as mobile does). In `src/app.css`, add
  `@import "tailwindcss";` at the top and the `@theme` tokens above. Keep
  the existing `:root` vars until Task 7 removes their last users. Keep the
  body rules (transparent, `overflow: hidden`, padding 2rem, 225×325,
  Verdana).
- [ ] **Step 4: Fix SDK 5 type errors.** Run `npm run check`. Fix only what
  the bump breaks, keeping current behaviour.
- [ ] **Step 5: Verify and commit.** `npm run check` → 0 errors; `npm run build` succeeds;
  `npm run dev` and open `http://localhost:5173/static/widget/#/a_ys3N9OR2-mEIwO8pglxQ`,
  and the old widget still renders. Commit `package.json package-lock.json vite.config.ts src/app.css`
  plus the fixed files: "Moves to @sjvair/sdk 5.0.0 and adds Tailwind" with the baseline
  sizes in the body.

### Task 2: Scale maths (`src/lib/scale.ts`)

**Files:**
- Create: `src/lib/scale.ts`, `scripts/checks/scale.test.ts`

**Interfaces:**
- Consumes: `import type { Scale, ScaleLevel } from "@sjvair/sdk"` (if the root
  doesn't export them, use `@sjvair/sdk/meta/types`).
- Produces:
  - `levelIndex(scale: Scale, value: number): number`: the highest level whose
    `min` (null treated as −∞) is `<= value`; `0` if none.
  - `levelFor(scale: Scale, value: number): ScaleLevel`
  - `gaugeFraction(scale: Scale, value: number): number`: 0..1 position on the dial.
  - `scaleDecimals(scale: Scale): number`: the most decimals among the levels'
    `min`s, read from `String(min)`.
  - `formatValue(scale: Scale, value: number): string`: truncated (toward zero)
    to `scaleDecimals`, then `toFixed`.
  - `zoneAngles(count: number): Array<{ start: number; end: number }>`: degrees,
    `start` of zone 0 = 135, total sweep 270, equal sizes, clockwise.

- [ ] **Step 1: Write the failing checks** in `scripts/checks/scale.test.ts` with
  `node:test` and `node:assert/strict`. Use fixture scales copied from the
  local `monitors/meta/` response (pm25 6 levels with mins 0.0, 9.1, 35.5, 55.5,
  125.5, 225.5 and the last `max: null`; o3 with integer mins 0, 125, 165, 205, 405, 605;
  co with 0.0, 4.5, 9.5, 12.5, 15.5, 30.5, 50.4):
  - `levelIndex(pm25, 9.0) === 0`, `levelIndex(pm25, 9.1) === 1`, `levelIndex(pm25, -3) === 0`,
    `levelIndex(pm25, 9965) === 5`
  - `gaugeFraction(pm25, 0) === 0`; `gaugeFraction(pm25, 9.1)` ≈ `1/6`;
    `gaugeFraction(pm25, 22.3)` ≈ `(1 + (22.3-9.1)/(35.5-9.1))/6`;
    `gaugeFraction(pm25, 9965) === 1`;
    `gaugeFraction(pm25, 275.5)` ≈ `(5 + 50/100)/6` (open top level spans the previous level's width, 100)
  - `scaleDecimals(pm25) === 1`, `scaleDecimals(o3) === 0`, `scaleDecimals(co) === 1`
  - `formatValue(pm25, 9.06) === "9.0"`, `formatValue(pm25, 27.44) === "27.4"`,
    `formatValue(o3, 124.9) === "124"`, `formatValue(co, 4.49) === "4.4"`
  - `zoneAngles(6)[0]` deep-equals `{ start: 135, end: 180 }`, `zoneAngles(6)[5].end === 405`,
    `zoneAngles(5)[0].end === 189`
- [ ] **Step 2: Run** `node --test scripts/checks/` and expect it to FAIL (module not found).
- [ ] **Step 3: Implement `src/lib/scale.ts`** to the signatures above. Use
  floating-safe truncation: `Math.trunc(value * 10**d + 1e-9) / 10**d`.
- [ ] **Step 4: Run** `node --test scripts/checks/` and expect PASS; then `npm run check` with 0 errors.
- [ ] **Step 5: Commit** `src/lib/scale.ts scripts/checks/scale.test.ts`: "Adds scale maths for the dial".

### Task 3: URL, pollutant choice, schedule (`url.ts`, `pollutant.ts`, `schedule.ts`)

**Files:**
- Create: `src/lib/url.ts`, `src/lib/pollutant.ts`, `src/lib/schedule.ts`,
  `scripts/checks/url.test.ts`, `scripts/checks/pollutant.test.ts`,
  `scripts/checks/schedule.test.ts`

**Interfaces:**
- Produces, `url.ts`:
  - `parseWidgetUrl(href: string): { monitorId: string | null; pollutant: string | null }`.
    `?monitor=` wins; otherwise the last non-empty `/` segment of the hash
    (`#/<id>`). Empty strings become `null`.
- Produces, `pollutant.ts` (structural input so the checks can pass plain objects):
  - `type MetaLike = Pick<SJVAirMonitorsMeta, "default_pollutant" | "available_pollutants" | "entries" | "monitors">`
  - `type PollutantChoice = { ok: true; pollutant: string } | { ok: false; message: string }`
  - `resolvePollutant(meta: MetaLike, monitorType: string, reported: ReadonlyArray<string>, requested: string | null): PollutantChoice`.
    `reported` is the keys of the monitor's `latest`. When `requested` is set,
    use the copy from Global Constraints in this order: unknown type, no scale,
    not reported. When `requested` is null: `default_pollutant` if it's showable
    and reported; else the first showable+reported in `available_pollutants`
    order, then in `Object.keys(meta.monitors[monitorType].entries)` order;
    else the "doesn't report a pollutant" copy.
  - `processorFor(meta: MetaLike, monitorType: string, pollutant: string): string | undefined`:
    `default_calibration`, or `undefined` when it's `''` or missing.
- Produces, `schedule.ts` (all times epoch ms; `HOUR = 3_600_000`):
  - `expectedHourStart(now: number): number`: floor `now` to the hour (H);
    minute ≥ 45 → `H − HOUR`, else `H − 2·HOUR`. Pacific offsets are whole
    hours, so UTC flooring is correct.
  - `pacificDateOf(t: number): { year: number; month: number; day: number }` via
    `Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", … })`.
  - `randomOffset(rand?: () => number): number` in `[47·60_000, 60·60_000)`.
  - `nextSlot(now: number, offset: number): number`: the smallest
    `floor(now/HOUR)·HOUR + offset + k·HOUR` that is `> now`.
  - `type RowState = "fresh" | "late" | "offline" | "none"`
  - `rowState(rowStart: number | null, now: number): RowState`: `none` if null;
    `fresh` if `rowStart >= expectedHourStart(now)`; `late` if exactly one hour
    short; else `offline`.
  - `RETRY_DELAY = 10 · 60_000`
  - `formatAsOf(rowStart: number): string`: Pacific `"2 PM"` (`hour: "numeric"`).

- [ ] **Step 1: Write the failing checks.**
  - url: `?monitor=abc&pollutant=o3` → `{abc, o3}`; `/static/widget/#/abc` → `{abc, null}`;
    `?monitor=abc#/zzz` → `abc`; `/widget/` → `{null, null}`; `#/` → `null`.
  - pollutant (fixture meta from local `monitors/meta/`: `default_pollutant "pm25"`,
    `available_pollutants ["o3","pm25"]`, entries `pm25` and `o3` with scales,
    `temperature` with `scale: null`, monitor types `purpleair` {pm100, pm25},
    `aqlite` {o3}, `airnow` with `default_calibration` `''` for o3):
    purpleair reported `["pm25","pm10"]`, null → `pm25`; aqlite reported `["o3"]`, null → `o3`;
    purpleair requested `"o3"` → message `This monitor doesn't report Ozone.` (use the fixture's label);
    requested `"temperature"` → `The widget can't show Temperature.`;
    requested `"bogus"` → `Unknown pollutant: bogus.`;
    reported `[]`, null → the "doesn't report a pollutant" copy;
    `processorFor(meta,"purpleair","pm25") === "PM25_EPA_Oct2021"`, `processorFor(meta,"airnow","o3") === undefined`.
  - schedule (run with `TZ=Asia/Tokyo node --test scripts/checks/`):
    `expectedHourStart(Date.parse("2026-12-08T15:52:00-08:00")) === Date.parse("2026-12-08T14:00:00-08:00")`;
    at `15:30-08:00` → `13:00-08:00`; at `00:52-08:00` on 12-09 → `23:00` on 12-08 and
    `pacificDateOf` of it → `{2026,12,8}`; at `01:50` on 12-09 → `00:00` on 12-09;
    DST: `pacificDateOf(Date.parse("2026-03-08T01:30:00-08:00"))` → `{2026,3,8}`,
    and `expectedHourStart(Date.parse("2026-03-08T03:50:00-07:00")) === Date.parse("2026-03-08T01:00:00-08:00")`;
    `nextSlot(Date.parse("2026-12-08T15:50:00Z"), 52*60_000) === Date.parse("2026-12-08T15:52:00Z")`,
    `nextSlot(Date.parse("2026-12-08T15:53:00Z"), 52*60_000) === Date.parse("2026-12-08T16:52:00Z")`;
    `randomOffset(() => 0) === 47*60_000`, `randomOffset(() => 0.999999) < 60*60_000`;
    `rowState` returns fresh/late/offline/none for rows at expected, expected−1h, expected−2h, null;
    `formatAsOf(Date.parse("2026-12-08T14:00:00-08:00")) === "2 PM"`.
- [ ] **Step 2: Run** `TZ=Asia/Tokyo node --test scripts/checks/` and expect FAIL.
- [ ] **Step 3: Implement** the three modules to the signatures above.
- [ ] **Step 4: Run** the same command and expect PASS; `npm run check` with 0 errors.
- [ ] **Step 5: Commit** the six files: "Adds URL, pollutant and refresh schedule logic".

### Task 4: Widget state (`src/lib/widget.svelte.ts`)

**Files:**
- Create: `src/lib/widget.svelte.ts`
- Modify: `src/Monitors/requests.ts` → move `setOrigin` into `widget.svelte.ts`
  (the origin rule is unchanged: `import.meta.env.PROD ? window.location.origin : import.meta.env.VITE_DEV_URL`)

**Interfaces:**
- Consumes: Tasks 2 and 3; `getMonitorsMeta`, `getMonitorDetails`,
  `getMonitorSummariesHourly` from `@sjvair/sdk`; `setOrigin` from `@sjvair/sdk/http`.
- Produces:
  ```ts
  export class Widget {
    status: "loading" | "ready" | "error" | "no-data";  // $state
    message: string | null;                               // error / no-data copy
    monitor: MonitorDetails | null;
    entry: SJVAirEntryMeta | null;                        // meta.entries[pollutant]
    scale: Scale | null;                                  // entry.scale (non-null when ready)
    reading: MonitorSummary | null;                       // newest hourly row
    stale: boolean;
    start(href: string): Promise<void>;
    stop(): void;
  }
  ```
- [ ] **Step 1: Implement `start`.** `parseWidgetUrl`, then, in parallel,
  `getMonitorsMeta()` and `getMonitorDetails(id)`. A details failure →
  `error` + "Unable to load…"; a meta failure → `error` with the same copy.
  Then `resolvePollutant` (with `Object.keys(monitor.latest)`), `processorFor`,
  the first `fetchReading`, and set `stale` per the spec's "Staleness"
  section (a `late` row on first load stays not-stale while its retry is
  pending). Schedule `nextSlot(Date.now(), offset)` with one `randomOffset()`
  chosen per `start`.
- [ ] **Step 2: Implement `fetchReading(now)`** (private): request the day
  `pacificDateOf(expectedHourStart(now))`. If it has no rows, request the day
  of `expectedHourStart(now) − 24h` once. Return the last row or `null`.
  `null` on the first load → `no-data` + "No recent readings from this monitor."
- [ ] **Step 3: Implement the tick.** `setTimeout` to the next slot. On fire:
  fetch; `rowState` → `late` → one `setTimeout(RETRY_DELAY)` and keep `stale`
  unchanged until it resolves; after the retry (or with no retry),
  `stale = rowState !== "fresh"`. On a request error: `console.error`, keep
  `reading`, set `stale = rowState(current row, now) !== "fresh"`, and never
  change `status`. Reschedule from the wall clock every time. `stop()` clears
  both timers.
- [ ] **Step 4: Verify.** `npm run check` with 0 errors. Commit
  `src/lib/widget.svelte.ts src/Monitors/requests.ts`: "Adds widget state with
  hourly refresh". The UI is wired in Task 6; the existing view still uses the
  old controller until then.

### Task 5: The dial (`src/lib/DialGauge.svelte`)

**Files:**
- Create: `src/lib/DialGauge.svelte`

**Interfaces:**
- Consumes: `zoneAngles`, `gaugeFraction` (Task 2).
- Produces: `DialGauge` props `{ scale: Scale; value: number; stale: boolean; label: string; children?: Snippet }`.

- [ ] **Step 1: Build it** from mobile's geometry (spec "Gauge"): viewBox
  `0 0 400 400`, arc radius 150 centred at 200,200, stroke 32, butt caps.
  One `<path>` per `zoneAngles(scale.levels.length)` entry, built from the
  angles (point = `200 + 150·cos θ`, `200 + 150·sin θ`, θ in SVG degrees,
  clockwise; check zone 0 runs from (94,306) to (50,200) like mobile's
  hardcoded path). Stroke = `level.color` or, when `stale`, one neutral grey.
  Needle: mobile's polygon `200,80 196,200 204,200` rotated
  `225 + gaugeFraction·270` about 200,200 (grey when stale). Hub `r=10`. Then
  the blue display path and the absolutely positioned centre slot (`top: 78.75%`),
  both copied from mobile. `role="img"`, `aria-label={label}`.
  Tailwind classes, no `<style>`.
- [ ] **Step 2: Verify geometry by eye.** Temporarily render it in
  `MyAir.svelte` next to the old gauge with the pm25 scale and value 27. The
  needle should sit in the second (yellow) zone, about 34% of the way through
  it. Revert the temporary render.
- [ ] **Step 3: Verify and commit.** `npm run check` with 0 errors. Commit
  `src/lib/DialGauge.svelte`: "Adds SVG dial gauge built from a scale".

### Task 6: Gauge view, guidelines overlay, wiring; old code removed

**Files:**
- Create: `src/lib/Gauge.svelte`, `src/lib/Guidelines.svelte`, `src/lib/CloseIcon.svelte`,
  `src/lib/ErrorMessage.svelte`
- Modify: `src/App.svelte`, `src/main.ts` (if needed), `index.html` (drop the
  Material Symbols `<link>` and the `document.fonts.load` script)
- **Delete** (the user approved this list with the plan): `src/lib/PMGauge.svelte`,
  `src/lib/air-quality-guidelines/AirQualityGuidelines.svelte`,
  `src/lib/air-quality-guidelines/guidelines.ts`, `src/colors.ts`,
  `src/views/MyAir.svelte`, `src/views/Error.svelte`,
  `src/views/view-controller.svelte.ts`, `src/widget-service.svelte.ts`,
  `src/error-service.svelte.ts`, `src/Monitors/index.ts`, `src/Monitors/requests.ts`,
  `src/assets/close-circle-svgrepo-com.svg` (if unused). Before deleting,
  `grep -rn` each name to confirm nothing else imports it.

**Interfaces:**
- Consumes: `Widget` (Task 4), `DialGauge` (Task 5), `levelFor`, `formatValue`,
  `formatAsOf`.
- Produces: `Gauge` props `{ widget: Widget }` (reads `widget.monitor`,
  `entry`, `scale`, `reading`, `stale`). `Guidelines` props
  `{ entry: SJVAirEntryMeta; level: ScaleLevel; asOf: string; stale: boolean }`.
  `ErrorMessage` props `{ message: string; monitor?: MonitorDetails | null }`.

- [ ] **Step 1: `App.svelte`.** Create one `Widget`, call `start(window.location.href)`
  in `onMount`, and `stop()` on destroy. `loading` → the existing spinner
  (converted to Tailwind; the `spin` keyframes are Tailwind's `animate-spin`).
  `ready` → `Gauge`. `error` and `no-data` → `ErrorMessage` (`no-data` also
  shows the monitor name and the "Powered by" link).
- [ ] **Step 2: `Gauge.svelte`.** Same layout and look as today's `PMGauge`:
  the frosted card (`backdrop-blur`, `bg-white/9`, `border-white/30`, the 30px
  shadow), the white monitor name with a text shadow, the dial at
  `width / 1.15`, the centre text (value via `formatValue`, then `scale.units`,
  then `entry.label`), `as of …` under the dial, `Guidelines`, and the
  "Powered by" footer. The `aria-label` is
  `` `${entry.label} ${value} ${scale.units}, ${level.label}, as of ${asOf}` ``,
  plus ` (no recent data)` when stale. When stale, the value text and "as of"
  are greyed too.
- [ ] **Step 3: `Guidelines.svelte`.** Same trigger button and slide-up
  overlay as today. Background `transparentize(level.color, 0.05)`, text
  `readableColor(level.color)`, a 4px border in `level.color`. `CloseIcon`
  is a hand-drawn inline SVG (circle and ×, `stroke="currentColor"`, about 24px)
  in a `<button aria-label="Close">`. Body: if `entry.school_guidelines`, for each
  activity: **label**, its duration if non-null, then the paragraphs
  `activity.levels[level.key]`. Otherwise: `level.description`, then
  `level.guidance` if non-empty. When `stale`, show `as of …` at the top.
  No level name anywhere.
- [ ] **Step 4: Delete the listed files, and remove the unused dependencies**
  `gaugeJS @types/gaugeJS sass-embedded @tstk/decorators @tstk/utils` with
  `npm uninstall`. Confirm with `grep -rn "gaugeJS\|lang=\"scss\"\|@tstk\|material-symbols" src index.html`
  → no matches. Remove the `:root` vars from `app.css` that nothing uses.
- [ ] **Step 5: Verify.** `npm run check` with 0 errors; `npm run build` succeeds.
  `npm run dev` and load each URL, expecting:
  `?monitor=a_ys3N9OR2-mEIwO8pglxQ` (PM2.5, calibrated mean, one decimal);
  `#/a_ys3N9OR2-mEIwO8pglxQ` (same);
  `?monitor=a_ys3N9OR2-mEIwO8pglxQ&pollutant=o3` ("This monitor doesn't report Ozone.");
  `?pollutant=temperature&monitor=…` ("The widget can't show Temperature.");
  an AQLite monitor id with no pollutant (ozone);
  `/` with no id ("No monitor ID was provided.").
  Check that the number matches
  `curl "localhost:8000/api/2.0/monitors/<id>/summaries/pm25/hourly/<y>/<m>/<d>/?processor=PM25_EPA_Oct2021"`'s
  last `mean`, truncated. **Review Focus 5:** in devtools, set the network to
  offline, then call the tick by hand (expose `window.__widget` in dev only,
  under `import.meta.env.DEV`). The reading stays on screen, greyed only
  per the staleness rule.
- [ ] **Step 6: Commit** by path: "Replaces gaugeJS with the SVG dial and reads levels and guidelines from metadata".

### Task 7: README and version

**Files:**
- Modify: `README.md`, `package.json` (`"version": "2.1.0"`)

- [ ] **Step 1: README.** The embed code becomes
  `<iframe src="https://www.sjvair.com/widget/?monitor=[ MONITOR_ID ]" frameborder="0" allowtransparency="true" style="overflow: hidden; width: 290px; height: 390px;"></iframe>`.
  Add: optional `&pollutant=` with the pollutants that have a scale (`pm25`,
  `pm100`, `o3`, `no2`, `co`, `so2`), and that the default is the server's
  default pollutant or the first one the monitor reports. Add: the number is the
  hourly average, updated hourly. Add: the old `#/<id>` links still work. Fix
  the `.env` step: `.env.template` doesn't exist, so the README says to create
  `.env` with `VITE_DEV_URL=http://localhost:8000`. Nothing about other
  repos' follow-ups.
- [ ] **Step 2: Version.** Set `"version": "2.1.0"` in `package.json` and
  run `npm install` so the lock file matches.
- [ ] **Step 3: Commit** `README.md package.json package-lock.json`: "Documents the new URL form and bumps to 2.1.0".

### Task 8: Before/after screenshots and bundle size

**Files:**
- Create: `scripts/screenshots.mjs` (Playwright via `npx -y playwright@latest`;
  not in `package.json`). Outputs go to the session scratchpad, not the repo.

- [ ] **Step 1: Script.** For each case, render the widget in a 290×390
  iframe on a host page twice, once with a white and once with a `#1f2937`
  background, and screenshot it. Cases: PM2.5 monitors in at least three
  levels (pick from `localhost:8000/api/2.0/monitors/pm25/current/`), an O3
  monitor, an AQLite monitor with no pollutant, `pollutant=o3` on a PurpleAir
  monitor, `pollutant=temperature`, the old `#/<id>`, a stale monitor (one
  whose latest row is two or more hours behind), and the overlay open (click
  "Activity Guidelines"). "Before" runs against `origin/main` in a temporary
  worktree on another port; take only the cases the old widget supports.
- [ ] **Step 2: Run it** against the local stack. If `localhost:8000` is
  down, stop and say so. Don't point it at production.
- [ ] **Step 3: Report.** Put the images in one contact sheet and open it with
  `xdg-open`. Report the `dist/` sizes before (Task 1) and after `npm run build`.
- [ ] **Step 4: Commit** `scripts/screenshots.mjs`: "Adds screenshot script
  for the widget". Remove the temporary "before" worktree (tell the user
  the path first).
