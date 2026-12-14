# Deferred work

web-widget's register of work that was deferred or ruled out on purpose. Add an entry in the same change that defers something. Each entry has a date, why it was deferred, and what should trigger revisiting it. Entries leave only by being done, or dropped by the user. Search this file for due triggers before starting work.

## On hold

- **How to show a reading's age.** _On hold 2026-12-09 (the user)._ 2.2.0 removed the "as of" time and the grey look of an old reading, so a monitor that went offline yesterday looks the same as a current one. The widget still works out whether a reading is old (`stale` in `src/lib/widget.svelte.ts`), and `formatAsOf` in `src/lib/schedule.ts` is kept for this, but nothing shows either. **Revisit only when the user raises it.**

## Open

- **Checks on pull requests.** _Found 2026-12-09._ PRs have no CI, and the publish workflow only builds. The type check, the 33 logic checks and the build need no server, so a small workflow could run them on PRs and before publishing. **Why deferred:** not asked for yet. **Revisit with** the next change to the workflow, or if a broken change gets merged.
- **Dependency updates.** _Noted 2026-12-09._ Several development packages are behind, Svelte and Vite included. Svelte's code ends up in the built widget, so start there. **Why deferred:** not reviewed yet. **Revisit before** the next release.
- **A license.** _Found 2026-12-14._ There's no `LICENSE` file and no license in `package.json`, which by default means others may not reuse the code. **Why deferred:** the user decides which one. **Revisit with** the next release.
- **Whether the new hour is ready by :47.** _Open since 2026-12-08 (the 2.1.0 spec)._ The server starts each hour's averages at :45, and a monitor's row appears when its turn comes. Nobody has measured how long that takes on the live site. The retry 10 minutes later covers a slow run. **Revisit if** widgets are often an hour behind: the start of the window is one constant, in `randomOffset` in `src/lib/schedule.ts`.
- **`VITE_PROD_URL` in the publish workflow is unused.** _Found 2026-12-14._ The widget calls the page's own origin. **Revisit with** the next change to the workflow.

## Decided against

All on 2026-12-09 by the user, when the light card was chosen.

- **A `theme` setting in the URL.** Every existing embed had to become readable without changing its code. **Reopen if** a dark website wants the card to blend in.
- **A dark card, or white text with an outline.** The light card with dark text reads on every background.
