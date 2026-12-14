# Working notes

Things that cost time and that the code doesn't say on its own. `CLAUDE.md` has the rules. Add a note here when something would catch the next person too.

## Publishing

Every publish needs the user's own yes (`CLAUDE.md`). Bump `version` in `package.json` in the PR with the changes, merge it, then create the GitHub Release `v<version>`.

- **npm trusts the GitHub workflow,** so there's no token. That needs npm 11.5.1 or newer, which is why the workflow uses Node 24, and a `repository.url` in `package.json` that matches this repo.
- **What the errors meant:** `E422` was a missing or wrong `repository.url`. A 404 while uploading was a bad or expired token, before trusted publishing.
- **Rerunning a failed release doesn't pick up a fix to the workflow,** because it uses the workflow from the release's tag. Fix it on `main`, then start the workflow by hand from `main`. It publishes whatever `main` holds, so merge nothing else first. That start needs its own yes.
- **The live widget doesn't change until sjvair.com updates its locked version.** Say so when reporting a release.

## Installing

- **npm 12 needs `allow-remote=root` in `.npmrc`,** because `@sjvair/sdk` comes from JSR's npm mirror.

## Screenshots

`scripts/screenshots.mjs` photographs the widget in its iframe on white, light grey, dark and black pages. Its header explains the options.

- **The monitor ids in it are from a local database.** Pass your own cases if yours lacks them.
- **Include the wide values** (such as 225.4 with its units), an error and a long monitor id. Those are what overflowed before.
- **`window.__widget` exists only in the dev server.** The script uses it to show a value the monitor doesn't have.
- **To compare with another version,** run a second dev server from a worktree of it, and set `BEFORE`.
- **Stop the dev servers when you're done.**
