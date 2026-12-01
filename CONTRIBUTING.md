# Contributing

Thanks for your interest in improving the Remote Labs website. This is a
static site; most changes are small. Please read `README.md` (handover guide)
and `AGENTS.md` (workflow rules) first.

## How to contribute

1. **Open an issue first** for anything beyond a trivial fix — describe the
   problem or proposal so it can be discussed.
2. **Fork** the repository and create a branch from `main`
   (`git checkout -b fix/short-description`).
3. Make your changes and verify locally (see below).
4. **Open a pull request** against `main` with a clear description. CI must
   pass (tests, link check, Lighthouse budgets, secret scan).

## Test and deploy locally

```bash
npm install          # once (test tooling, at the repo root)
npm test             # consistency tests (CSP, no third-party requests, VERSION sync, stylesheet guards)
node scripts/check-links.js site   # link/asset integrity
```

Release ritual (required whenever `site/` changes):

1. Bump `VERSION` at the repo root — `node scripts/bump-version.js` bumps
   PATCH and syncs the version into `site/` in place, in one step.
2. Commit **`VERSION` and `site/` together**, then upload `site/` to the web
   server and run `node scripts/verify-live.js`.

## Style

- Match the existing style of the file you edit (`site/` uses 2-space
  indentation, lowercase-with-hyphens file names).
- Keep diffs minimal; don't reformat unrelated code.
- Update the docs (`README.md`, `AGENTS.md`, `DEVELOPMENT.md`,
  `TODO.md`) in the same commit when a change affects them.

## Commit messages

Short imperative subject (e.g. `Fix CSP for status badge`), body explaining
why when not obvious. Don't include secrets or personal data in commits —
the history is public.

## License

By contributing, you agree that your contributions are licensed under the
MIT License (`LICENSE`) for code and CC BY-SA 4.0 (`CONTENT-LICENSE.md`) for
content, and that you have the right to submit them under those terms.
