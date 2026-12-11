# Remote Labs Website - Agent Guide

**Before planning any work in this repository, read `TODO.md` at the repo
root.** It tracks completed and pending website improvements (performance,
accessibility, versioning, CI) with commit references and lists the current
priorities. Take it into consideration during chats and when planning
changes.

Keep `TODO.md` accurate as you work:

- `TODO.md` lists open items only; close an item by removing it in the
  same commit that finishes it. The commit history is the record of
  completed work - do not duplicate it in the file.
- When you discover a new issue or follow-up, add it to `TODO.md`.
- Record decisions that should not be re-litigated (e.g. "keep the
  original hero video, do not re-propose re-encoding") in the commit
  message and, where long-lived, in `README.md` or `DEVELOPMENT.md`.

## Keep documentation current

These documents must be reviewed and updated in the same change whenever
you make a major change (new feature, workflow or repo structure change),
and periodically otherwise:

- `README.md` — project README (overview, folder structure, workflows, commands)
- `DEVELOPMENT.md` — detailed development guide
- `TODO.md` — improvement tracker
- This file

Stale documentation is a defect: if a command, version ritual, file list,
or behaviour description in the docs no longer matches reality, update the
docs in the same commit as the change.

Essential context for any change:

- `DEVELOPMENT.md` is the detailed development guide (structure, standards,
  caching, testing, deployment).
- The site lives in `site/` — edit there and upload that folder to the web
  server. There is no build step and no `deploy/` output folder; the server
  compresses text via `mod_deflate` (see `site/.htaccess`).
- The root `VERSION` file is the single source of truth for asset/cache
  versions. Release ritual: bump `VERSION` (or run
  `node scripts/bump-version.js`, which bumps PATCH and syncs in one
  step), commit `VERSION` and `site/` together. The sync
  (`scripts/sync-version.js`) rewrites version strings in place; it never
  bumps. `npm test` (repo root) fails if `site/` drifts from `VERSION`.
- **Backup/rollback:** every release keeps a `backup` git tag pointing at
  the release commit two versions behind. `scripts/bump-version.js`
  re-points it automatically (via `scripts/update-backup.js`, which you can
  also run standalone). To roll back a bad deploy: `git checkout backup`,
  upload that `site/`, run `node scripts/verify-live.js`, then return to
  `main` and fix forward. Push the tag once with `git push origin backup` so
  the backup also survives a lost clone.
- There is no experimental/preview workflow anymore - `site/` is the only
  served tree; edit it directly (there is no build step).
- **No analytics, no cookies, no third-party requests** (v2.2.3): Umami, the
  consent banner, the shields.io status badge and `consent.js` /
  `umami-tracker.js` are gone and must not come back. `npm test` fails if a
  page's CSP allows a third-party host or references an external
  script/img/stylesheet/preconnect. For traffic numbers, use the Apache
  access logs.
- CI (`.github/workflows/ci.yml`) runs `npm audit --audit-level=high`,
  `npm test`,
  `node scripts/check-links.js site`, `npm run test:render` (headless-Chrome
  first-paint check) and Lighthouse budgets (`lighthouserc.json`, served
  from `site/`) on every push/PR to main. Note: `test:render` currently
  fails on `privacy.html` (see `TODO.md`), which predates v2.2.3.
