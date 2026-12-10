# Web widget: SVG dial gauge, server levels, hourly data, Tailwind

Date: 2026-12-08. Status: draft for approval. Target version: **2.1.0**.

## Why

The widget is embedded by other sites, and a school district shows it on its
home page on every computer in its schools. Several thousand clients each poll
the server every 2 minutes for the latest raw reading. The aim is to cut that
load: show the **hourly summaries** and refresh **once an hour**.

At the same time, the widget's pollutant levels are hardcoded and out of date
(PM2.5 "Good" up to 12.0; the server uses EPA's 2024 breakpoints, Good up to
9.0), and its school activity guidelines are hardcoded text. Both move to the
server's metadata, so the widget never drifts from the server again.

The canvas gauge (gaugeJS) is replaced by the SVG dial from the mobile app's My
Air view, and styling moves from Sass to Tailwind CSS.

## Goals

- Gauge zones, colours, the current level and the activity guidelines come from
  `monitors/meta/`; nothing about levels is hardcoded.
- Any pollutant the metadata gives a scale for can be shown, chosen by URL.
- Data is the monitor's hourly summary, fetched about once an hour per client,
  spread so thousands of clients don't hit the server in the same minute.
- Existing embeds keep working unchanged (see "Embed contract").
- Sass, gaugeJS and the Material Symbols webfont are gone; styling is Tailwind.

## Non-goals

- No server or SDK changes. If the widget can't do something with the
  endpoints as they are, that is raised with the server's owners, not worked
  around here.
- No test or lint tooling is added. The checks are `npm run check`,
  `npm run build`, and scripted screenshot comparisons against the local server.
- No visual redesign beyond swapping the gauge: same layout (monitor name,
  gauge, "Activity Guidelines" button, "Powered by SJVAir").
- No level names on screen (see "Level names").

## Anti-goals (failure even if it works)

- Breaking existing embeds: a different iframe size, an opaque background, or
  old `#/<id>` links no longer loading.
- Clients refreshing in lockstep, producing an hourly spike.
- Any hardcoded breakpoint, colour, level or guideline text.
- A reading that doesn't match what sjvair.com shows for the same monitor and
  hour (wrong processor).

## Constraints

- Embed: iframe **290×390**, transparent background (README's embed code).
  Today's body is 225×325 with 2rem padding; keep the rendered footprint.
- Served by sjvair.com at `/widget/`; Vite `base: "/static/widget"` unchanged.
- Svelte 5 + Vite 7. Production API origin is `window.location.origin`; dev uses
  `VITE_DEV_URL` (the worktree's `.env` points at `http://localhost:8000`).
- New dependencies only under permissive licences (Tailwind and
  `@tailwindcss/vite` are MIT).
- The SDK moves from `npm:@jsr/sjvair__sdk@^2.0.0-rc.8` to
  `npm:@jsr/sjvair__sdk@5.0.0` (pinned, as mobile pins it). Its getters don't
  validate responses at runtime (plain `jsonCall`), so the bundle doesn't take
  on zod's runtime for these calls. Confirm with the bundle size.

## Server facts this design relies on (checked 2026-12-08)

Checked against sjvair.com `origin/main` 556ab277 and the local stack.

- `monitors/meta/` (`getMonitorsMeta()`):
  - `default_pollutant`: `pm25`.
  - `available_pollutants`: the pollutants published on the map, `["o3", "pm25"]`.
  - `entries.<type>.scale`: `{ kind: "range", units, levels: [{ key, label, color, min, max, … }] }`
    for pm25, pm100, o3, no2, co, so2; `null` for the other 18 entry types.
    Levels are contiguous: each `max` equals the next `min`. The last level's
    `max` is `null` (open-ended). Level counts differ by pollutant (so2 5;
    pm25 and o3 6; pm100, no2 and co 7), and colours can repeat (o3's
    hazardous and very_hazardous are both `#7e0023`).
  - `entries.pm25.school_guidelines`: `{ label, resolution: "hour", activities: [{ key, label, duration, levels: { <level key>: [paragraph, …] } }] }`.
    Only pm25 has it.
  - `monitors.<monitor type>.entries.<type>.default_calibration`: the processor
    shown by default, e.g. airgradient pm25 `PM25_EPA_Oct2021`, airnow pm25
    `PM25_FEM_Cleaner`, aqlite o3 `AQLiteHourlyAggregator`; `''` where the type
    has none (e.g. airnow o3).
  - Sends no `Cache-Control` and costs ~36 queries locally. That's a
    server-side question and is not worked around here.
- `monitors/<id>/` (`getMonitorDetails`): `name`, `type`, `latest.<entry type>`
  for each entry type the monitor reports. Cached server-side for 60 s.
- `monitors/<id>/summaries/<type>/hourly/<y>/<m>/<d>/`
  (`getMonitorSummariesHourly({ monitorId, entryType, year, month, day, processor })`):
  - The date path is a **Pacific (America/Los_Angeles)** day, midnight to midnight.
  - Rows are oldest first. `timestamp` is the hour's start in Pacific time
    (e.g. `2026-12-08T13:00:00-08:00`), with `mean`, `count`, `is_complete`
    and `is_final`.
  - Without `?processor=` the endpoint returns **raw rows only**. Calibrated
    rows exist when the processor is named. For example, for airgradient
    `a_ys3N9OR2-mEIwO8pglxQ` on 2026-12-08 13:00, the raw mean was 40.7 and
    the `PM25_EPA_Oct2021` mean was 27.4.
  - An open range (today) is sent `private, max-age=60` with an ETag (304 on
    revalidation); settled ranges are cached for a day.
  - Page size is 168, so a day is always one page.
- The hourly summary job runs at **:45 past each hour** and covers the previous
  hour. So the row for 2–3 PM appears at about 3:45 PM.

## Decisions (made with the user, 2026-12-08)

1. **Levels from metadata.** Zones, colours, level and guidelines are read from
   `monitors/meta/`.
2. **URL.** `?monitor=<id>&pollutant=<entry type>`, documented in the README.
   The old form `/widget/#/<id>` keeps working and is read as that monitor with
   no pollutant given.
3. **No pollutant given:** use `default_pollutant` if the monitor reports it.
   Otherwise use the first pollutant with a scale that the monitor does report
   (so an O3-only AQLite monitor shows ozone).
4. **Pollutant given but not showable** (no scale, unknown type, or the monitor
   doesn't report it): show a clear message in the widget, for example "This
   monitor doesn't report Ozone." Never fall back silently.
5. **Data: hourly summaries, refreshed once an hour** (timing below).
6. **Processor:** the monitor type's `default_calibration` for the pollutant,
   which is the same number the widget shows today. Where that is `''`, use
   the raw rows.
7. **Stale or missing hour:** show the last hourly reading greyed out with
   "as of 2 PM". A reading is stale after **one missed :45 run** (put to the
   user as "its hour ended more than 2 hours ago"; see "Staleness" below for
   the exact rule). The widget decides this from the row's timestamp; the
   server's `is_active` is not used, because that would need an hourly
   details fetch and it misses a late summary job.
8. **Refresh timing (approach 1, below).**
9. **Level names:** not shown on the gauge or in the overlay (space is tight
   and some names are long). The colour on the dial and the "Activity
   Guidelines" overlay carry the level.
10. **Version 2.1.0.** Embeds don't change; behaviour does (hourly averages,
    2024 breakpoints).

## Approaches considered (refresh timing)

1. **Just after :45, spread over 15 minutes (chosen).** Each page picks one
   random moment in :47:00–:59:59 and fetches then, every hour. If the newest
   row isn't the hour it expects, it retries once 10 minutes later. A new hour
   appears within about 15 minutes of being ready. Several thousand clients
   become a few requests a second over 13 minutes, and the retry costs
   requests only when the job is late.
2. **Spread across the whole hour.** Gentlest on the server, but a screen can
   show an hour up to 2 hours old (about 1h15 on average), and the 2-hour
   stale rule would sometimes grey out a healthy screen.
3. **Every 60 minutes from page load.** Simplest, but school computers start
   at about the same time each morning, so refreshes bunch together, and how
   fresh the data is depends on when the page was opened.

**Assumption to confirm:** approach 1 assumes the :45 job has written the
hour by :47. **Unconfirmed.** At :45 the server only enqueues one
`summarize_monitor_hour` task per (monitor, processor) on its `summaries`
queue. A given monitor's row appears when the worker reaches it, and rows
carry no creation time to measure this afterwards. Until it's measured, the
10-minute retry covers a slow drain for most screens. If the drain often runs
later, the window's start moves later; that's a constant, not a redesign.

## Design

### Startup

1. Read the URL. `monitor` comes from `?monitor=`; if that's absent, from the
   last path segment of the hash (`#/<id>`). The search parameter wins if both
   are present. `pollutant` comes from `?pollutant=`. A missing monitor id
   gives the error view: "No monitor ID was provided."
2. In parallel: `getMonitorsMeta()` and `getMonitorDetails(id)`. An unknown
   monitor gives "Unable to load monitor with ID: <id>" (today's text).
3. Resolve the pollutant (decisions 3 and 4). "The monitor reports it" means
   `latest[<type>]` is present on the monitor's details. "Showable" means
   `entries[<type>].scale` is non-null. The fallback order for decision 3 is
   **`available_pollutants` in server order first, then the monitor type's
   entries in server order** (alphabetical), keeping only types that have a
   scale and that the monitor reports. *(My call: the server gives no priority
   order of its own.)* If nothing qualifies: "This monitor doesn't report a
   pollutant the widget can show."
4. Processor: `monitors[monitor.type].entries[pollutant].default_calibration`.
   If that's `''`, omit `processor`.
5. Fetch the hourly rows (below) and render.

Metadata and monitor details are fetched **once per page load** and not on
the hourly refresh.

### Which day to fetch

At any moment the newest row that should exist is the **expected hour**:

- If the Pacific minute is 45 or later: the hour before the current hour.
- Otherwise: two hours before the current hour.

Fetch that hour's Pacific date. That's one request, and it handles midnight:
at 00:52 the expected hour is 23:00 yesterday, so the widget fetches
yesterday. Compute Pacific dates through `Intl` with `America/Los_Angeles`
(or the SDK's `@sjvair/sdk/datetime/pacific` helpers), never the client's
time zone, so DST and out-of-state clients are right.

If that day has **no rows** (the monitor has been offline since before it
began), fetch the previous day once and use its last row. If that day is
empty as well, show an in-widget message that there are no recent readings,
with the monitor name and the "Powered by" link. *(My call.)*

The newest row (the last element) is what the gauge shows, using its `mean`.

### Refresh schedule

- On page load, pick one random offset in [:47:00, :59:59] and keep it for
  the life of the page.
- Schedule each refresh with `setTimeout` to the next occurrence of that
  offset, computed from the wall clock each time (not `setInterval`). A
  sleeping or throttled computer then fetches once on wake and gets back on
  schedule.
- On each refresh: fetch (as above). If the newest row is **exactly one hour
  older than the expected hour** (the job is probably just late), schedule
  **one** retry 10 minutes later. If the row is older still (the monitor is
  offline), don't retry. After that, wait for the next hourly slot. *(My
  call: this keeps offline monitors from doubling their screens' requests.)*
- A failed request (network or server error) keeps the current reading on
  screen. The error is logged to the console and the widget waits for the
  next slot. It never switches to the error view once a reading has been
  shown.

### Staleness

Staleness is decided against the **expected hour**, not the clock, so every
screen showing the same monitor agrees regardless of its random slot:

- After a refresh (and its retry, if one is scheduled), the reading is
  **stale if the newest row is older than the expected hour**. A fresh
  reading is exactly the expected hour; one missed run leaves the row one
  hour short.
- While a retry is pending, the reading keeps its previous state. It isn't
  greyed for the 10 minutes the retry waits.
- If the request itself fails, compare the row on screen with the expected
  hour at that moment, using the same rule.
- On first load, apply the same rule with a retry pending, if one applies.

*(My call. The user's rule was "one missed :45 run greys it". A clock
threshold checked at each page's random slot would grey some screens in a
school and not others for the same late job; this rule doesn't.)*

### Gauge

Take `../mobile/src/components/DialGauge.svelte`'s geometry only: the 400×400
viewBox, a 150 radius arc with a 32 stroke, 270° of sweep from 135° (bottom
left) clockwise to 405° (bottom right), the needle rotated 225° → 495° for
0–100, the hub, and the blue display element with the centre snippet. Copy it
into this repo as a new component; don't import from mobile.

- **Zones come from the scale:** one arc per level, with equal angular size
  (270° / n levels), coloured with `level.color`. Arc paths are computed from
  the angles, not hardcoded.
- **Needle position:** the level is the one with `min ≤ mean < max` (the last
  level when `max` is `null`), using the **unrounded** `mean`. This matches
  the server's own `get_level` (`camp/apps/entries/levels.py`: highest level
  whose start `value <= value`, with no rounding). Within a level, move linearly from that level's
  start angle to its end angle. For the open-ended last level, treat its span
  as equal to the previous level's width (`max − min`) and clamp at the end.
  Values below the first `min` clamp to the start. *(My call: today's code
  caps PM2.5 at 300; this generalises that to every scale.)*
- **Centre display:** the value, the units from `scale.units`, and the
  pollutant label from `entries[type].label` (e.g. "PM2.5"). Show the value
  **rounded to a whole number**, as today's widget shows whole numbers.
  Most breakpoints end in .5, so a rounded number stays on its colour's
  side of them; the exceptions are PM2.5 9.1–9.49 and ozone x.5 below an
  integer breakpoint. *(Decided in review, 2026-12-09: rounding over cutting the decimals off, which would put 35.5–35.9 on orange as "35".)*
  *(Superseded 2026-12-09 by `2026-12-09-readability-decimals-design.md`: the scale's decimals, truncated.)*
- Under the dial: "as of 2 PM" (Pacific hour start, `h A` style), always shown.
- **Stale:** the zones, needle and value are drawn in grey (a single neutral
  grey for every zone), and the "as of" line stays.
- **Accessibility:** the SVG keeps `role="img"`. Its `aria-label` is built
  from the data, for example "PM2.5 27 µg/m³, Moderate, as of 2 PM". The level
  name appears here only, because it takes no screen space. For a stale
  reading, the label adds "(no recent data)".

### Activity Guidelines overlay

The button and overlay behave as today: it slides up over the widget, uses the
level colour as its background with text from `color2k`'s `readableColor`,
and has a close button.

- **pm25** (it has `school_guidelines`): one block per activity in server
  order: `label`, then `duration` if non-null, then the paragraphs for the
  current level's key.
- **Other pollutants** (`school_guidelines` is `null`): show the current
  level's `description`, and its `guidance` if non-empty. The button keeps its
  label "Activity Guidelines". *(My call; the user can rename it.)*
- **Stale:** the button stays. The overlay shows the guidance for the last
  reading's level, keeps that level's colour, and adds "as of 2 PM" at the
  top so it's clear which reading the guidance is for. *(My call.)*
- The close button is an inline SVG, and the Material Symbols webfont link and
  its preload hack are removed from `index.html`. *(My call: one fewer
  third-party request per page load.)*

### Styling

- Tailwind v4 via `@tailwindcss/vite`, with `@import "tailwindcss"` in
  `src/app.css` and the theme in CSS (`@theme`): widget width and height,
  border radius, the light blue. This is the same setup as mobile.
- Every `<style lang="scss">` block is converted to Tailwind classes, or to
  plain CSS where a utility would be awkward (the frosted backdrop, the loader
  animation). `sass-embedded`, `gaugeJS` and `@types/gaugeJS` are removed.
- Keep the transparent body and the 225×325 content box with 2rem padding,
  so it fits the 290×390 iframe. Check Tailwind's preflight doesn't change
  the box or background.

### Code removed

`src/colors.ts` (after checking nothing else uses it),
`src/lib/air-quality-guidelines/guidelines.ts`, the gaugeJS `PMGauge.svelte`
(replaced), and the 2-minute `Interval`.

## Embed contract

- Same iframe size, same transparent background.
- `/widget/#/<id>` still works (decision 2).
- New documented form in the README:
  `https://www.sjvair.com/widget/?monitor=<id>&pollutant=<type>`, with
  `pollutant` optional. The README lists the pollutants that have a scale,
  and says the number is the hourly average, updated hourly.

## Checking it

- `npm run check` and `npm run build` clean. Report the built bundle size
  before and after.
- Against the local stack (`npm run dev`, `VITE_DEV_URL=http://localhost:8000`):
  scripted screenshots at 290×390 on a light and a dark page background,
  before and after. Cover: readings in several levels (pick monitors from
  `monitors/pm25/current/`), an O3 monitor, an AQLite monitor with no
  pollutant parameter, a pollutant the monitor doesn't report, an unscaled
  type (`pollutant=temperature`), the old `#/<id>` URL, a stale reading
  (a monitor whose last row is old), and the overlay open. Show them on the
  user's screen (`xdg-open`).
- Script the refresh schedule's maths (the expected hour, the Pacific date
  around midnight and across DST, the next slot) as a quick check run by
  hand. It isn't added as test tooling.

## Left to the builder

Component and file structure; whether to keep the `ViewController` and
`WidgetController` singletons or replace them with plain Svelte state;
exact Tailwind classes; the grey value; how the screenshot script is written
(Playwright via `npx`, not added to `package.json`).
