# Remote Labs Website Development Guide

**Comprehensive documentation for developers working on the Remote Labs website project.**

> **Note for agents**: read the root `TODO.md` before planning any work —
> it tracks completed and pending improvements with commit references and
> lists current priorities. Keep it up to date as work completes. The root
> `AGENTS.md` summarizes the essential workflow rules.

## 📋 Table of Contents

1. [Project Overview](#-project-overview)
2. [Getting Started](#-getting-started)
3. [Project Structure](#-project-structure)
4. [Development Workflow](#-development-workflow)
5. [Development Guidelines](#-development-guidelines)
6. [Code Standards](#-code-standards)
7. [Common Tasks](#-common-tasks)
8. [Caching & Version Management](#-caching--version-management)
9. [Testing & Quality Assurance](#-testing--quality-assurance)
10. [Deployment](#-deployment)
11. [Maintenance](#-maintenance)
12. [Security](#-security)

---

## 🎯 Project Overview

This guide provides comprehensive documentation for the Remote Labs website at Eindhoven University of Technology. The website has been optimized for performance, accessibility, and user experience with modern features including responsive design and security headers.

**Key Features**:
- \"How it works\" is a static three-step section (styles.css section 15,
  markup in index.html; no JS involved).
- Optimized mobile experience
- Performance-focused design
- Accessible components
- Loading placeholders for lazy media: shimmer behind images (script.js
  `setupMediaPlaceholders`, styles.css section 13)
- Security headers (CSP, X-Frame-Options, HSTS, etc.)
- No analytics and no tracking at all: no cookies, no localStorage, no
  third-party requests (analytics was removed in v2.2.3). `npm test` fails if
  the CSP allows a third-party host or a page references an external
  script/img/stylesheet/preconnect
- Service worker for offline support (registered by script.js on page load over http/https)

**Domain**: remote-labs.eu (site; the Remote Labs platform app lives at remotelabs.tue.nl)

---

## 🚀 Getting Started

### Prerequisites
- Basic knowledge of HTML, CSS, and JavaScript
- Text editor (VS Code recommended)
- Node.js 22.19+ (for the test and tooling scripts; `@lhci/cli` 0.17.0
  requires it, CI uses Node 24)
- Git (for version control)

### Setup Instructions

```bash
# Clone the repository
git clone https://github.com/TUe-EdTech/remotelabs-website.git
cd remotelabs-website

# Install dependencies
npm install
```

### Development Workflow

**For development and deployment**: Edit files in `site/` — that folder is
both the editable source and the folder you upload to the web server. There
is no build step.

---

## 📁 Project Structure

```
remotelabs-website/
├── .git/                          # Git repository (do not upload)
├── .gitattributes                 # Git configuration
├── README.md                      # Project README (overview, structure, workflows)
├── DEVELOPMENT.md                 # This detailed development guide
├── AGENTS.md                      # Agent/contributor guide (read before planning work)
├── TODO.md                        # Open improvement items
├── VERSION                        # Single source of truth for asset/cache versions
├── site/                          # ✅ THE WEBSITE - upload this folder to the server
│   ├── index.html                 # Main landing page
│   ├── privacy.html               # Privacy policy page
│   ├── manifest.json              # Web app manifest
│   ├── script.js                  # Site JavaScript (served as-is)
│   ├── styles.css                 # Stylesheet (served as-is, compressed by mod_deflate)
│   ├── sw.js                      # Service worker (registered by script.js)
│   ├── .htaccess                  # Apache config: security headers, cache policy, compression
│   ├── assets/                    # Static assets (logos, publications, videos, fonts)
│   ├── 400-500.shtml              # Custom error pages (at site root, not a subfolder)
│   └── icon-*.svg                 # PWA icons
├── test.js / check-render.js      # Consistency + render tests (npm test / npm run test:render)
├── package.json                   # Node.js tooling (repo root; node_modules/ is gitignored)
└── scripts/                       # bump-version, sync-version, check-links, verify-live, update-backup, partner-logos
```

### Color Scheme
The design is monochrome: black, white, and a gray scale. There is no
branded accent color — `--highlight-color` resolves to `#000`, so buttons,
borders, icons, and active states are all black.
- **Accent** (`--accent`): `#BE0000` (signal scarlet, from the TU/e scarlet
  logo) — approved exception to the monochrome rule (2026-11 design pass),
  spent only on focus rings and a live/status dot; never on buttons,
  headings or text.
- **Highlight** (`--highlight-color`): `#000` (black)
- **Black**: `#000`
- **White**: `#fff`
- **Gray 50**: `#f9fafb`
- **Gray 100**: `#f3f4f6`
- **Gray 600**: `#4b5563` (body secondary text)
- **Gray 900**: `#111827` (footer background)
- **Dark**: `#111827`

---

## 🔄 Development Workflow

### Making Changes

1. **Edit** files in `site/` — there is no build step, so what you edit is
   exactly what ships
2. **Test** locally by opening `site/index.html` in a browser
3. **Sync versions** when assets change: `node scripts/bump-version.js`
   (bumps the root `VERSION` and rewrites `CACHE_NAME` in sw.js plus every
   `?v=` in the HTML pages and fonts.css, in place)
4. **Verify**: `npm test` and `node scripts/check-links.js site` from the repo root
5. Commit, upload `site/` to the server, then run `node scripts/verify-live.js`

---

## 🛠️ Development Guidelines

### File Naming Conventions
- **HTML/CSS/JS**: `lowercase-with-hyphens.ext`
- **Backup files**: `original_backup.ext`
- **Images**: `descriptive-name.jpg/png`
- **Folders**: `lowercase_with_underscores/`

### HTML Standards
- Use semantic HTML5 elements (`<header>`, `<main>`, `<footer>`, `<section>`, `<article>`)
- Include ARIA labels for accessibility
- Add alt text for all images
- Maintain proper heading hierarchy (h1 → h2 → h3 → h4)
- Use meta tags for SEO and social media
- Indentation: 2 spaces

### CSS Architecture
- **Methodology**: Consistent class naming (not strict BEM, but predictable and component-scoped)
- **Organization**: Group styles by component/functionality
- **Variables**: Use CSS variables for colors and common values. The `:root`
  token block sits at the top of `styles.css`. Design tokens: `--radius` (3px,
  all rectangular elements - buttons, cards, banner, .fab), `--shadow-sm/md/lg`,
  `--shadow-banner`, `--focus-ring`, `--font-body`, `--font-display`, plus the
  gray scale. `border-radius: 50%` only for icon-only circles (step number,
  video placeholder icon). Monochrome only - no gradients, no non-palette hex
  values (use the gray tokens instead of raw #333/#666/...)
- **Responsive**: Mobile-first approach
- **Breakpoints**: 480px (mobile), 768px (tablet), 1024px (desktop)
- **Specificity**: Keep low, avoid `!important` (exception: `.video-wrapper.hero-video-wrapper` uses `!important` on padding-bottom to override the base aspect-ratio rule — this is the only justified use)

### JavaScript Practices
- Use ES6+ features (arrow functions, template literals, etc.)
- Keep functions small and focused (single responsibility)
- Implement proper error handling with try/catch
- Ensure DOM is ready before manipulation
- Document complex logic with comments
- Use event delegation for dynamic elements
- Optimize scroll events with throttling/debouncing

---

## 🎯 Common Tasks

### Adding/Updating Content

**Text changes**:
- Edit `site/index.html` (or `site/privacy.html`)
- Update headings, paragraphs, button text

**Image updates**:
- Replace files in `site/assets/`
- Update image references in the HTML if names change
- Optimize images before adding (compress, proper format)

**Video updates**:
- Replace files in `site/assets/videos/`
- Update video sources in HTML
- Ensure proper video formats (MP4 for compatibility)

### Adding Partner Logos
1. Add the logo file to `site/assets/images/logos/partner-logos/`
2. Regenerate the logo markup in `site/index.html` in place:
   `node scripts/partner-logos.js` (the generated markup is committed)
3. Bump the version (`node scripts/bump-version.js`) so the logo URLs are
   cache-busted, then test on all devices

### Updating Styles
- `site/styles.css` is the stylesheet, served directly (the server compresses
  it via mod_deflate, see `.htaccess`). Edit only this file
- The pages load `styles.css` as a plain render-blocking `<link
  id="main-stylesheet">` (preloaded in `<head>`). Do NOT reintroduce the
  old async pattern (`media="print"` + JS swap): whenever the swap landed
  after first paint it caused a large layout shift (CLS ~0.37, fixed in
  v2.1.33). There is no separate inline critical block anymore - the
  blocking stylesheet is the single source of styles. test.js guards the
  blocking link; check-render.js guards that styles apply at first paint
- Test responsiveness on mobile, tablet, desktop

### Updating JavaScript
- Edit `site/script.js` — it is served directly, no minification step
- Test all interactive elements

### Adding New Page
1. Create the HTML file in `site/`
2. Add corresponding styles to `site/styles.css` (or an inline
   `<style>` block for self-contained pages - CSP allows inline styles, but
   never inline scripts)
3. Add functionality to `site/script.js` (if needed)
4. Register the page in two places: `FILES_TO_SYNC` in
   `scripts/sync-version.js` and `PAGES` in `test.js` (keeps `?v=` sync and
   the CSP/inline-script checks working for the new page)
5. Add to navigation (if applicable)
6. Test across browsers and devices

---

## 🚀 Caching & Version Management

### ⚠️ IMPORTANT: The Caching Problem

**Issue**: Visitors see outdated content after deployment due to multiple caching layers:
1. **Service Worker** - Caches assets locally (most common issue)
2. **Browser Cache** - Aggressively caches static files
3. **CDN/Proxy Cache** - TU/e hosting may cache responses

### ✅ Automated Version Management

To prevent caching issues, **ALL deployments MUST include version bumps**:

#### 1. Version Tracking File (NEW)

Create a `VERSION` file in the project root to track the current version:

```
# VERSION
CACHE_NAME=v2.1.1
ASSET_VERSION=v2.1.1
```

#### 2. Version Sync (in place; the only "build" that exists)

**`VERSION` is the single source of truth.** `scripts/sync-version.js` never
changes it.

To release (or whenever assets change and clients must get fresh copies):

1. Edit the root `VERSION` file and bump `CACHE_NAME` / `ASSET_VERSION`
   (normally the PATCH number; MAJOR/MINOR deliberately) — or run
   `node scripts/bump-version.js`, which bumps PATCH and syncs in one step.
2. The sync rewrites the VERSION value into `site/sw.js` (`CACHE_NAME` /
   `ASSET_VERSION`), `site/index.html`, `site/privacy.html` and
   `site/assets/fonts/fonts.css` — in place. Since `site/` is both the
   source and the served output, the version can never drift out of sync.
3. Commit `VERSION` and `site/` together.

`npm test` fails if `VERSION` and the `site/` files disagree, with a message
telling you to run `node scripts/bump-version.js`.

#### 2b. Rollback: the `backup` tag

Every release keeps a git tag **`backup`** pointing at the release commit
**two versions behind** the newest release commit (release commits are
recognised by their `vX.Y.Z:` subject). `scripts/bump-version.js` re-points
the tag automatically on every bump via `scripts/update-backup.js`; run
`node scripts/update-backup.js` standalone to repair it manually.

If a deployed release turns out bad:

1. `git checkout backup` (detached HEAD at the known-good release)
2. Upload that `site/` folder to the server
3. `node scripts/verify-live.js`, then `git checkout main` and fix forward

Push the tag once (`git push origin backup`) so the backup also survives a
lost clone.

#### 3. Why there is no build/minification step

The site used to be built from `production_source/` into `deploy/` (minified
CSS/JS, generated partner logos, CI auto-committing `deploy/`). That split
was removed: the build's real value was ~26 KB of minification on a site
that ships a 9 MB hero video, and the server already compresses text via
`mod_deflate` (see `site/.htaccess`). Now `site/` is edited and uploaded
directly; partner-logo markup is generated in place by
`node scripts/partner-logos.js` and committed.

### Manual Version Update Steps

If not using the build (not recommended):

1. **Update the root `VERSION` file** (both lines) — the source of truth
2. **Update Service Worker version** in `site/sw.js`:
   ```javascript
   const CACHE_NAME = 'remotelabs-v2.1.1';  // must match VERSION
   ```
3. **Update asset query strings** in `site/index.html`,
   `site/privacy.html` and `site/assets/fonts/fonts.css` (all
   `?v=` references — every local asset URL is versioned: images, videos,
   posters, fonts, partner logos)
4. **Or just run `node scripts/sync-version.js`**, which does all of the
   above automatically, in place
5. **Verify**: `npm test` passes (it checks `site/` against
   VERSION), then test in incognito mode before deploying

### Version History

| Version | Date | Changes |
|---------|------|---------|
| v1 | Initial | Original service worker |
| v2 | 2024 | Network-first strategy, cache-control meta tags |
| v2.1.x | 2025-2026 | Semver versioning, runtime cache-as-you-go SW, a11y/perf improvements, privacy.html alignment |

---

## 🧪 Testing & Quality Assurance

### Automated CI Checks (every push/PR to main)

The GitHub Actions workflow (`.github/workflows/ci.yml`) runs these gates against `site/` on every push/PR to `main`:

1. `npm audit --audit-level=high` — known vulnerabilities in the dev
   dependency tree must be gone (`@lhci/cli` 0.17.0 removed the
   `chrome-launcher` 0.13 -> `rimraf` 3 -> `glob` 7 chain)
2. `npm test` (repo root) — JS syntax, CSP without `unsafe-inline`, version consistency between VERSION and site/, render-blocking stylesheet link guards
3. `npm run test:render` — `check-render.js` serves `site/` and loads each page in headless Chrome, asserting the stylesheet applies at first paint and after load (catches an unstyled ship like v2.1.20, where the page's inline CSS was swallowed by an HTML comment while all static checks passed)
4. `node scripts/check-links.js site` — every local link, asset, manifest icon and sitemap URL must resolve to a real file; every in-page anchor (including SVG `<use>` icon refs) must have a matching id
5. Lighthouse CI (`lighthouserc.json`, `staticDistDir: ./site`) — minimum scores: performance >= 0.7 (median of 3 runs via `numberOfRuns`, to absorb shared-runner variance; dragged down by the 8.9 MB hero video), accessibility >= 0.9, best-practices >= 0.9, SEO >= 0.9

   **Standing decision (commit `5d785a50`): the original hero video stays — do not
   re-propose re-encoding or trimming it.** The 8.9 MB `hero-loop.mp4` is already
   efficiently encoded (1280x720, ~500 kbps, 145 s loop); CRF re-encodes gave no
   meaningful win (8.45 MB at crf 26, 7.02 MB at crf 28), and shortening the
   145 s loop (60 s -> 4.1 MB, 30 s -> 2.5 MB) was declined to keep the full
   footage. The performance budget therefore stays at 0.7.

`scripts/check-links.js` takes the site directory as an optional argument (defaults to `site`).

Reference values come from the files under test (the HTML pages,
`manifest.json`, `sitemap.xml`), so on a pull request the PR author controls
them. Every reference must therefore resolve *inside* the scanned directory: a
`..` (or a symlink) that escapes it is reported as "resolves outside the site
directory" and is never probed. Otherwise the `FAIL` lines become a
file-existence oracle for arbitrary paths on the machine running the check (the
CI runner, CWE-22). The same rule applies to the local static server in
`check-render.js`, and there it is enforced more strictly: the server indexes
the files that exist in `site/` at startup (skipping symlinks) and a request
path is only ever a lookup key into that index, never turned into a filesystem
path. `npm test` guards both the rejection and the in-site behaviour for
`check-links.js`, and the index plus a real HTTP round-trip for
`check-render.js` (see "check-links containment checks" and "check-render
server containment checks").

The scanning itself must stay linear in file size, for the same reason: no adjacent quantifiers over overlapping character classes, and no lazy `[\s\S]*?` scan restarting from every opener (CWE-1333). `sitemap.xml` is therefore parsed with `<loc>([^<]*)<\/loc>` plus `trim()` instead of `<loc>\s*([^<]+?)\s*<\/loc>`, and `test.js` strips HTML comments with `indexOf` instead of `/<!--[\s\S]*?-->/g`. Both old forms took quadratic time on a single PR-controlled file (8 kB of spaces in a `<loc>` cost ~50 s; 640 kB of unclosed `<!--` cost ~20 s). `npm test` fails if the sitemap pattern becomes ambiguous again.

### Testing Checklist (Before Deployment)
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)
- [ ] Mobile (iOS Safari)
- [ ] Mobile (Android Chrome)
- [ ] Tablet (iPad)
- [ ] Console error-free
- [ ] Responsive design (320px to 1920px+)
- [ ] All links work
- [ ] All images load
- [ ] Videos play correctly (hero autoplays on normal connections; on Save-Data/2G the hero video shows the poster until Play)
- [ ] Forms submit (if any)
- [ ] Accessibility (keyboard navigation, screen readers)
- [ ] **Incognito mode test** (verifies no caching issues)

### Cache-Specific Testing
- [ ] Chrome DevTools > Application > Service Workers shows current version (e.g. `remotelabs-v2.1.1`)
- [ ] Chrome DevTools > Network tab shows CSS/JS with `?v=2.1.1` in URL
- [ ] Hard refresh (Ctrl+F5) loads fresh content
- [ ] Offline mode works (service worker fallback)

### Validation Tools
- **HTML**: https://validator.w3.org/
- **CSS**: https://jigsaw.w3.org/css-validator/
- **Accessibility**: https://wave.webaim.org/
- **Performance**: Chrome DevTools Lighthouse

### Performance Targets
- Lighthouse Score: 90+ (Performance, Accessibility, SEO)
- Load Time: < 2 seconds (3G connection)
- Page Size: < 1MB (including images)
- Requests: < 20 HTTP requests

---

## 🚀 Deployment

### Preparation
1. Ensure all changes are tested locally (`npm test`, `node scripts/check-links.js site`)
2. Sync versions if assets changed: `node scripts/bump-version.js`
3. Test `site/index.html` locally in a browser

### Deployment Steps
1. **Upload** all files from the `site/` folder to the server root
2. **Verify the upload landed intact** — from the repo root run
   `node scripts/verify-live.js` (defaults to `https://remote-labs.eu` and
   `site/`). It re-downloads every file from the live server and fails on
   any non-200 response or byte-count mismatch. This step is mandatory:
   the v2.1.33 upload wrote 0-byte `styles.min.css`/`script.min.js` to the
   server, leaving the live site unstyled while every local check stayed
   green. Local tests cannot catch a truncated upload — only comparing
   served bytes can. Never skip this step.
3. **Verify** file permissions (readable by web server)
4. **Test** live site:
   - Open in incognito mode
   - Check DevTools > Application > Service Workers
   - Verify CSS/JS URLs have version query strings
5. **Check** all links and functionality

### Server Configuration
- **HTTPS**: Required (HSTS header enforced)
- **MIME Types**: Ensure proper types for .mp4, .webmanifest, etc.
- **Caching Headers** (recommended):
  ```
  # For HTML files
  Cache-Control: no-cache, no-store, must-revalidate
  
  # For static assets (CSS, JS, images)
  Cache-Control: public, max-age=31536000, immutable
  
  # For service worker
  Cache-Control: no-cache
  ```
- **Root Directory**: `/` or `/public_html/` depending on hosting

### Post-Deployment
- Run `node scripts/verify-live.js` after every upload and require a clean
  pass before calling the deploy done (see Deployment Steps)
- Verify all pages load correctly (a page that loads unstyled means a
  truncated CSS upload — check `verify-live.js` output first)
- Test all interactive elements
- Check video playback
- Monitor for errors in console
- Test on mobile devices
- Ask a colleague to verify (they won't have cached version)

---

## 🔧 Maintenance

### Regular Tasks (Monthly)
- Content review and updates
- Check for broken links
- Test on latest browser versions

### As Needed
- Update partner logos
- Update video content
- Update team information
- Update publications list
- Review and update privacy policy
- Update contact information

### Version Control
- Commit messages: Descriptive and concise
- Branching: Use feature branches for new development
- Tags: the `backup` tag always points at the release two versions behind (auto-maintained by `bump-version.js` via `update-backup.js`); use it to roll back a bad deploy. Optional version tags for major releases
- Issues: Track bugs and feature requests

### Before Each Deployment
- [ ] Run `node scripts/bump-version.js` (bumps VERSION and syncs `site/` in place) OR manually bump the root `VERSION` and run `node scripts/sync-version.js`
- [ ] Test in incognito mode
- [ ] Verify service worker version in DevTools

---

## 🔒 Security

### Security Headers Implemented
Security headers are delivered as real HTTP response headers via
`site/.htaccess` (Apache). CSP is also set via `<meta>` in the HTML as a
fallback. The headers include:
- **Content-Security-Policy**: Restricts resource loading to prevent XSS
- **X-Frame-Options**: SAMEORIGIN (prevents clickjacking)
- **X-Content-Type-Options**: nosniff (prevents MIME sniffing)
- **Strict-Transport-Security**: max-age=63072000; includeSubDomains; preload
- **Permissions-Policy**: Restricts browser features (geolocation, microphone, camera, payment)
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Cross-Origin-Opener-Policy**: same-origin

Note: the deprecated `X-XSS-Protection` and `Expect-CT` headers are not used.

### Security Best Practices
- No cookies are ever set and nothing is stored on the visitor's device:
  the site runs no analytics (Umami was removed in v2.2.3), so there is no
  consent banner and no stored consent choice
- No eval() or dynamic code evaluation
- DOM manipulation instead of document.write()
- Icons use an inline SVG sprite (no external CDN dependency, no SRI needed)
- HTTPS enforced via HSTS
- Clickjacking protection via X-Frame-Options
- XSS protection via CSP (no `unsafe-inline` in script-src)

### Security Considerations
- No external resources are loaded at all: fonts, images, videos and scripts are first-party
- Service worker only registers on HTTP/HTTPS (not file://)
- Decision: no analytics, and no third-party subresource of any kind.
  Umami (plus the consent banner, shields.io status badge and the
  `consent.js`/`umami-tracker.js` pair) was removed in v2.2.3 because the
  consent gate and the tracker maintenance cost outweighed the value of the
  stats. Do not re-propose re-adding analytics, a cookie banner, or a
  third-party badge; `npm test` now fails if the CSP allows a third-party
  host or a page references an external script/img/stylesheet/preconnect.
  Server-side visitor counting (Apache `mod_log_config` / rotation stats)
  stays the supported way to get traffic numbers.
- No user input processed on client side
- No forms that could be vulnerable to CSRF

---

## 📚 Additional Resources

### Learning Materials
- **HTML/CSS**: MDN Web Docs (https://developer.mozilla.org/)
- **JavaScript**: JavaScript.info (https://javascript.info/)
- **Accessibility**: WebAIM (https://webaim.org/)
- **Performance**: Google Web Fundamentals
- **Service Workers**: https://developers.google.com/web/fundamentals/primers/service-workers

### Tools
- **Code Editor**: VS Code with ESLint, Prettier
- **Browser Testing**: Chrome DevTools
- **Performance**: WebPageTest (https://www.webpagetest.org/)
- **Design**: Figma, Adobe XD
- **Image Optimization**: TinyPNG, ImageOptim

---

## 🤝 Handover Information

### Documentation Maintenance

Review and update `README.md` (root project README), this file, the root
`AGENTS.md` and `TODO.md` in the same commit as any major change — and
periodically otherwise. If a command, version ritual, file list or
behaviour description here no longer matches reality, the doc is stale and
must be fixed. See the root `AGENTS.md` for the full rule.

### For New Developers
- **Repository**: https://github.com/TUe-EdTech/remotelabs-website
- **Hosting**: TU/e web servers
- **Domain**: remote-labs.eu (site; the Remote Labs platform app lives at remotelabs.tue.nl)
- **Primary Contact**: Karel Aarts (k.m.a.aarts@tue.nl)
- **Technical Support**: TU/e IT Department

### Transition Checklist
- [ ] Provide GitHub repository access
- [ ] Provide hosting access credentials
- [ ] Explain deployment process
- [ ] Review current file structure
- [ ] Demonstrate common update procedures
- [ ] Answer questions about the codebase
- [ ] Provide contact information for follow-up

---

## 📋 Quick Reference: Commands

```bash
# === DEVELOPMENT ===

# Install dependencies
npm install

# Sync VERSION into site/sw.js, site HTML and fonts.css (in place) - the
# sync never bumps the version itself
node scripts/sync-version.js

# Bump PATCH version and sync site/ in one step (also re-points the `backup` tag)
node scripts/bump-version.js

# Re-point the `backup` tag (release two versions behind) without bumping
node scripts/update-backup.js

# === DEPLOYMENT ===

# Upload the site/ folder to the server root (no build step)

# Verify deployment
node scripts/verify-live.js            # every site/ file must match the live server byte-for-byte (catches truncated uploads)
curl -I https://remote-labs.eu/sw.js  # Check service worker header
curl -I https://remote-labs.eu/      # Check HTML cache headers

# === TROUBLESHOOTING ===

# Force cache clear in browser
Ctrl+Shift+R  # Windows/Linux hard refresh
Cmd+Shift+R   # Mac hard refresh

# Check service worker in Chrome
chrome://serviceworker-internals/  # View registered service workers

# Unregister service worker manually
navigator.serviceWorker.getRegistrations().then(r => r.forEach(f => f.unregister()))
```

---

**Last Updated**: 2026
**Maintainer**: Development Team
**Repository**: https://github.com/TUe-EdTech/remotelabs-website (public)
