# Remote Labs Website

[![CI](https://github.com/TUe-EdTech/remotelabs-website/actions/workflows/ci.yml/badge.svg)](https://github.com/TUe-EdTech/remotelabs-website/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Content: CC BY-SA 4.0](https://img.shields.io/badge/content-CC%20BY--SA%204.0-lightgrey.svg)](CONTENT-LICENSE.md)

The official website of **Remote Labs** at Eindhoven University of Technology
(TU/e) — a static site presenting our 24/7 remote access to physical lab
experiments.

- **Live site**: <https://remote-labs.eu>
- **Remote Labs platform** (the app students log into): <https://remotelabs.tue.nl>

## Features

- Pure static site: HTML/CSS/JS, no build step, no server-side code, no
  database, no cookies, no tracking without your consent — `site/` is edited
  and uploaded as-is (the server compresses text via `mod_deflate`)
- Progressive Web App: service worker with network-first HTML, cache-first
  versioned assets, offline support
- Loading placeholders for lazy media (shimmer behind images, poster panel
  on the workflow video) so below-the-fold content never shows as a blank box
- Accessibility and performance budgets enforced in CI (Lighthouse)
- Strict Content-Security-Policy (no inline scripts), SRI-pinned self-hosted
  analytics tracker (ad-blocker resistant) loaded only after consent, full
  security header set via `.htaccess`
- Privacy policy page (GDPR); cookieless Umami analytics is consent-gated
  (banner in `consent.js`), never loaded before consent, DNT honoured
- Custom error pages, sitemap, robots.txt, web app manifest

## Quick start

No build step is required — `site/` is ready to upload:

```bash
# View locally: just open site/index.html in a browser

# Deploy your own copy: upload the contents of site/ to any static web host
```

To work on the site itself:

```bash
git clone https://github.com/TUe-EdTech/remotelabs-website.git
cd remotelabs-website
npm install            # once (test tooling only)
npm test               # consistency tests (CSP, VERSION sync, SRI, stylesheet guards)
npm run test:render    # headless-Chrome check that site/ actually renders styled
node scripts/check-links.js site   # link/asset integrity
```

## Repository structure

```
remotelabs-website/
├── README.md                     # This file
├── AGENTS.md                     # Agent/contributor guide (read before planning work)
├── DEVELOPMENT.md                # Detailed development guide (caching, testing, deployment)
├── TODO.md                       # Open improvement items
├── LICENSE                       # MIT license for code
├── CONTENT-LICENSE.md            # CC BY-SA 4.0 for website content
├── THIRD-PARTY-NOTICES.md        # Fonts, logos, media credits and terms
├── CONTRIBUTING.md               # How to contribute (issues, PRs, tests)
├── SECURITY.md                   # Vulnerability reporting policy
├── CODE_OF_CONDUCT.md            # Contributor Covenant 2.1
├── VERSION                       # Single source of truth for asset/cache versions
├── .github/                      # CI + repo config (workflows, CODEOWNERS, Dependabot)
├── site/                         # THE WEBSITE - edit here, upload this to the web server
│   ├── index.html                # Main page
│   ├── privacy.html              # Privacy policy
│   ├── styles.css / script.js / consent.js   # Served as-is (?v= versioned from VERSION)
│   ├── sw.js                     # Service worker (cache name from VERSION)
│   ├── manifest.json / robots.txt / sitemap.xml / .htaccess / icons
│   ├── assets/                   # Images, videos, logos, fonts, publications
│   └── 400-500.shtml             # Custom error pages
├── test.js / check-render.js     # Consistency + render tests (npm test / npm run test:render)
├── package.json                  # Test tooling (root; node_modules/ is gitignored)
├── scripts/                      # Utility scripts (bump-version, sync-version, check-links, verify-live, update-backup, ...)
└── lighthouserc.json             # CI Lighthouse budgets
```

## Development workflow

1. Edit files in `site/` — there is no build step, so what you edit is what
   ships. (Server compression via `mod_deflate` in `site/.htaccess` replaces
   the old minification.)
2. Bump the root `VERSION` file when assets change and visitors must get fresh
   copies — `node scripts/bump-version.js` bumps PATCH and syncs in one step.
   The sync rewrites the version into `site/sw.js`, the HTML files and
   `fonts.css`, in place; never hand-edit `?v=` strings or `CACHE_NAME`.
3. Verify from the repo root: `npm test` and `node scripts/check-links.js site`
4. Commit **`VERSION` and `site/` together**.
5. Upload `site/` to the web server, then run `node scripts/verify-live.js`
   from the repo root: it re-downloads every file from the live server and
   fails on any non-200 or byte-count mismatch. A truncated upload once
   shipped 0-byte `styles.min.css`/`script.min.js` (v2.1.33) — an unstyled
   site — while all local checks stayed green, so never skip this step.

`npm test` fails if `VERSION` and `site/` disagree, so version drift cannot
ship. The versioning model (service-worker cache name + immutable `?v=` asset
URLs) is what makes deployments cache-safe; the details and the caching
troubleshooting guide live in `DEVELOPMENT.md`.

### Backup / rollback

Every release keeps a `backup` git tag pointing at the release **two versions
behind** the current one (`node scripts/bump-version.js` re-points it
automatically via `scripts/update-backup.js`). If a deploy turns out bad:

```bash
git checkout backup        # known-good release, two versions behind
# upload that site/ folder to the server
node scripts/verify-live.js
git checkout main          # then fix forward on main
```

Push the tag once (`git push origin backup`) so the backup also survives a
lost clone.

### CI gates (every push/PR to `main`)

1. `npm test` — syntax, CSP (no inline scripts), version consistency
2. `npm run test:render` — headless Chrome loads the pages from `site/` and
   asserts the render-blocking CSS applies at first paint (catches e.g. the
   stylesheet link being swallowed by an HTML comment, which shipped an
   unstyled page in v2.1.20 despite passing all static checks)
3. `scripts/check-links.js site` — every local link/asset/anchor resolves
4. Lighthouse budgets (`lighthouserc.json`, served from `site/`) —
   accessibility / best-practices / SEO >= 0.9, performance >= 0.7
5. gitleaks secret scan (`.github/workflows/secrets-scan.yml`, plus a weekly
   full-history scan)

## Security

Security headers (CSP via `<meta>`, the rest via `site/.htaccess`), SRI on
the consent-gated analytics script, and a strict no-inline-script policy are
enforced by `npm test` and CI. To report a vulnerability, see [SECURITY.md](SECURITY.md) —
please do not open public issues for security reports.

## Contributing

Contributions are welcome — please read [CONTRIBUTING.md](CONTRIBUTING.md) and
our [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first. Open an issue to discuss
bigger changes before opening a PR.

## License

- **Code** (HTML/CSS/JS sources, build and CI scripts): [MIT](LICENSE)
- **Website content** (text, images, videos): [CC BY-SA 4.0](CONTENT-LICENSE.md)
- **Third-party assets** (fonts, logos, magazine PDF): see
  [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) — they remain the property
  of their owners and are used with permission

## Contact

Maintained by **Karel Aarts** (DRIVE, Eindhoven University of Technology) —
k.m.a.aarts@tue.nl. Issues and pull requests via GitHub.
