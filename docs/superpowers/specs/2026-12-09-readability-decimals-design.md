# Readable on any host, status fix and decimals: design

Date: 2026-12-09. Follows `2026-12-08-gauge-tailwind-design.md` (2.1.0).

## Why

The widget sits in a transparent 290×390 iframe and cannot see the host page's
colour. Today parts of it can't be read on some hosts:

- On dark hosts the error and "no recent readings" text, "as of",
  "Powered by", the logo's dark letters and the dial needle are dark on dark.
  On black the error message is invisible.
- On white hosts the white monitor name is only legible through its shadow.

Also deferred from 2.1.0: after a failed first load, an empty later update
leaves the status "error" instead of "no-data". The user also asked for the
value's decimal back (truncated).

## Goals

- Every state (reading, stale, no recent readings, error) reads on white,
  light grey, dark and black hosts, **with no change to existing embeds**.
- An empty update after a failed first load shows "no recent readings".
- The value shows the scale's decimals, truncated.

Non-goals: a theme search parameter; changing the guidelines overlay (stays
14px, left-aligned; decided 2026-12-09). Anti-goals: a different iframe size,
an opaque page background, breaking `?monitor=…&pollutant=…` or `#/<id>`.

## Approaches (readability)

Mocked up with injected CSS and screenshotted on four host colours:

- **B, dark card** behind everything, white text and needle: reads everywhere,
  but heavy grey on white hosts and the logo's navy letters get lost.
- **C, white text with a dark halo**: smudgy on light hosts.
- **D, `theme=light|dark` search parameter**: cleanest, but only for sites that
  edit their embed; existing embeds stay as they are.
- **E, light card** with dark text: looks almost like today on white and grey
  hosts, reads everywhere, needle and logo unchanged, fixes existing embeds.

**Chosen: E** (user, 2026-12-09).

## Design

### 1+2. Light card

- `Gauge.svelte`'s card and `ErrorMessage.svelte`'s root share one card look:
  white at ~88% opacity, a faint dark border (`black/12`), today's blur,
  shadow and `rounded-widget`. Same size as today (`w-widget h-widget`).
- Text on the card is dark (`#111827`, Tailwind `gray-900`): monitor name,
  "as of", "Powered by", "Error:" and messages. The white text shadow goes.
- Unchanged: the dial's centre text (white on its blue panel), the needle,
  the logo, the "Activity Guidelines" button, the overlay.
- *Builder's call, stated to the user:* stale text moves from `gray-400`
  (~2.5:1 on white) to `gray-500` (~4.8:1).

### 3. Status after a failed first load

The rule moves to a pure function in `src/lib/` used by `widget.svelte.ts`:
an update with no row while the status is `error` (monitor loaded) gives
`no-data` with "No recent readings from this monitor."; a row gives `ready`.
A logic check in `scripts/checks/` covers it and fails without the fix.

### 5. Decimals

- Restore `scaleDecimals(scale)`: the most decimals among the levels' `min`
  values, from their JS string form (so NO2's `54.0` counts as 0).
- `formatValue(scale, value)` truncates toward zero to that many decimals
  (EPA convention; truncation never crosses a breakpoint, rounding can:
  9.06 → "9.0", Good, not "9.1", Moderate).
- From today's local metadata: PM2.5 and CO one decimal; PM10, SO2, O3, NO2
  whole. Nothing is hardcoded per pollutant.
- Level, colour and guidelines stay computed from the unrounded value.
- Negative values show as zero ("0.0" or "0"; user, 2026-12-09). The level
  still comes from the unrounded value.
- Checks: 9.06 → 9.0, 9.3 → 9.3, 35.49 → 35.4, a whole-number scale, 0,
  negatives.
- This replaces the 2.1.0 spec's "rounded to a whole number" decision; that
  line gets a pointer here.

### 6. No "as of", no stale grey-out (user, 2026-12-09)

- "as of <hour>" is removed everywhere: under the dial, at the top of the
  guidelines overlay, and from the dial's screen-reader label (which also
  drops "(no recent data)").
- A stale reading is no longer greyed out (dial, needle, value). It looks
  like a fresh one. New ways to show a reading's age come later.
- This supersedes the stale `gray-500` call in section 1+2. The widget still
  tracks staleness internally (`stale`, retries); nothing displays it.

## Checking

- `node --test 'scripts/checks/*.test.ts'` (the bare directory form fails on Node 26), `npm run check`, `npm run build` before each push.
- `scripts/screenshots.mjs`: white, light grey, dark and black hosts; reading,
  stale, no recent readings and error cases; wide values ("125.4 µg/m³",
  "225.4") set through the dev-only `window.__widget` hook to check fit.
  Before/after, opened locally.
- Bundle size before and after, in the PR.

## Left to the builder

Exact Tailwind classes, the helper's name and file, the screenshot script's
case format.

## Release

Version is the user's call at release (no new search parameter, so 2.1.1 fits;
the visible decimal change could argue for 2.2.0).
