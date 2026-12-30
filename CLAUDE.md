# CLAUDE.md

Guidance for agents working in this repository.

## What this is

`@sjvair/web-widget` is a small page that shows one air monitor's current reading: a dial, the number, and an "Activity Guidelines" button. Other websites embed it in an iframe from `https://www.sjvair.com/widget/`. People copy that code from the map's "Get the widget!" button, so **it's on sites SJVAir doesn't control.**

It's a **Svelte 5 + Vite + Tailwind v4** app with no router and no runtime dependencies. The data comes from sjvair.com through `@sjvair/sdk`.

**How a change reaches people:**

1. A GitHub Release publishes the built `dist` to npm.
2. sjvair.com locks the widget's version. The live widget changes only when sjvair.com updates that version and deploys.

So a merge to `main` here changes nothing on the live site by itself.

## Rules

- **Never publish without the user's explicit yes for that specific release.** Creating a GitHub release, running `npm publish` and starting `release-package.yml` by hand all publish to npm. One yes never carries over to the next release, even later in the same session or as the natural next step of a task. Stop, ask, and wait.
- **Work on a branch, and merge only through a GitHub PR with the user's explicit yes.** PRs have no CI, so run the checks below first and say what you ran.
- **Docs-only changes don't need a PR** (the user, 2026-12-29): commit them straight to an up-to-date `main` and push. Code still goes through a PR.
- **Existing embeds must keep working, without any change to their code:**
  - the size: a 290 by 390 iframe, with a 225 by 325 widget and its padding inside
  - `?monitor=<id>` and `?pollutant=<name>`
  - the old `#/<id>` links, which the map's button still gives out
- **Leave the branches `testing-ai`, `refactor/svelte` and `update/sdk` alone.**

## Deferred work and notes

- **`DEFERRED.md`** holds everything deferred or ruled out here. When something is deferred, in a spec, a review or the code, add it in the same change, with why and what should trigger revisiting it. Entries leave only by being done, or dropped by the user. Search it for due triggers before starting work.
- **`docs/working-notes.md`** has the publishing and screenshot lessons. Read it before a release.
- **`docs/superpowers/`** holds past specs and plans. They explain why things are the way they are, but later decisions win: check "Display rules" below first.

## Commands and checks

```sh
npm run dev                              # Dev server, at /static/widget/
npm run check                            # Type check
node --test 'scripts/checks/*.test.ts'   # Logic checks: no server, no packages needed
npm run build                            # Build into dist/
```

- **Run all three checks before a PR:** the type check, the logic checks and the build.
- **Keep the quotes and the pattern** in the logic checks' command. Giving Node the folder fails on Node 26.
- **The dev server needs a local sjvair.com** at `VITE_DEV_URL` (copy `.env.template` to `.env`). Open `http://localhost:5173/static/widget/?monitor=<id>`. A production build calls the page's own origin.
- **Check the look on light and dark websites** after any visual change, with `scripts/screenshots.mjs` (see `docs/working-notes.md`).

## How it works

`src/App.svelte` creates one `Widget` (`src/lib/widget.svelte.ts`) and shows one of its four states:

| State | Shows |
| --- | --- |
| `loading` | A spinner |
| `ready` | The dial (`Gauge.svelte`) |
| `no-data` | The monitor's name and "No recent readings" |
| `error` | A message, such as an unknown monitor |

**Loading:** it reads the monitor and pollutant from the URL, fetches the metadata and the monitor once, picks the pollutant, then fetches the newest hourly average.

**Choosing the pollutant** (`pollutant.ts`): one asked for in the URL is shown, or the widget explains why it can't be. Otherwise it's the server's default, then the first one the monitor reports that has a scale.

**Updating** (`schedule.ts`):

- Each page picks a random moment between :47 and :59 and updates then, every hour. That spreads out the requests, because the server works out each hour's averages from :45.
- If the newest hour is one behind, it tries once more 10 minutes later.
- If the first load fails, it tries again at the next hourly update, except for an unknown monitor.
- A failed or empty update keeps the reading that's already shown.
- Days and hours are always Pacific time, never the visitor's.

**Levels, colors, units and guidelines come from the server's metadata.** Never hardcode them. PM2.5's school guidelines show each activity's text, and other pollutants show the level's description.

## Display rules

The user decided these on 2026-12-09. Ask before changing one.

- **The number is cut to the scale's decimals, never rounded,** and the level comes from the raw value. Rounding could show a number from the next level (`formatValue` in `scale.ts`).
- **Negative values show as zero.**
- **Every state sits on a light card with dark text,** so it can be read on any website.
- **Nothing shows how old a reading is:** no "as of" time, and no grey for an old one. See `DEFERRED.md`.
- **The guidelines text is 14px and left-aligned.**

## Code style

- Two-space indents. No formatter or linter is set up, so match the file you're in.
- **Svelte 5 runes,** and Tailwind classes instead of `<style>` blocks. The widget's size and colors are theme values in `src/app.css`.
- **Keep logic in plain `.ts` files** (`pollutant.ts`, `scale.ts`, `schedule.ts`, `status.ts`, `url.ts`), with type-only imports from the SDK, so Node can run the checks on them directly. Add a check when you change that logic.
- **Never give a component and a rune module the same base name in one folder** (`Foo.svelte` and `foo.svelte.ts`). They clash on macOS.
