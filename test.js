#!/usr/bin/env node
// Consistency checks for the Remote Labs website. Run with: npm test
//
// site/ is both the editable source and the folder uploaded to the server,
// so these checks run directly against site/. They guard the security and
// robustness invariants:
//   - all JS files parse (node --check)
//   - no inline event handlers (onclick, ...) and no executable inline
//     <script> blocks in the HTML pages (CSP keeps script-src without
//     'unsafe-inline')
//   - CSP script-src never contains 'unsafe-inline'
//   - the email address is a real mailto: link
//   - the render-blocking main stylesheet link (and the absence of the old
//     media="print" async trick) survives HTML comment stripping (guards
//     against an unstyled or layout-shifting ship)
//   - VERSION, site/sw.js and every ?v= asset reference in every text file
//     under site/ all carry the same version (catches "bumped VERSION but
//     forgot to run scripts/sync-version.js")
//
// Adding a new page? Add it to PAGES below, and to FILES_TO_SYNC in
// scripts/sync-version.js.

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const SITE_DIR = path.join(ROOT, 'site');
const PAGES = ['index.html', 'privacy.html'];

let failures = 0;

function fail(file, msg) {
  console.error(`  FAIL ${file}: ${msg}`);
  failures++;
}

function ok(msg) {
  console.log(`  ok   ${msg}`);
}

// ---------------------------------------------------------------------------
// JS syntax
// ---------------------------------------------------------------------------

function assertSyntax(file) {
  try {
    execSync(`node --check ${JSON.stringify(file)}`, { cwd: ROOT, stdio: 'pipe' });
    ok(`${path.relative(ROOT, file)} parses`);
  } catch (e) {
    fail(path.relative(ROOT, file), 'syntax error - ' + (e.stderr || e.message).toString().split('\n')[0]);
  }
}

console.log('\nJS syntax checks:');
const siteJs = ['script.js', 'consent.js', 'sw.js', 'umami-tracker.js'].map((f) => path.join(SITE_DIR, f));
const toolJs = ['test.js', 'check-render.js', ...fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => f.endsWith('.js')).map((f) => path.join('scripts', f))];
[...siteJs, ...toolJs].forEach(assertSyntax);

// ---------------------------------------------------------------------------
// Analytics tracker SRI consistency
// ---------------------------------------------------------------------------

// The self-hosted Umami tracker (site/umami-tracker.js, a byte-exact copy of
// https://cloud.umami.is/script.js) is pinned by sha384 in consent.js
// (UMAMI_INTEGRITY) - a drifted tracker would fail SRI at runtime and
// silently disable analytics.
console.log('\nAnalytics tracker SRI checks:');
{
  const crypto = require('crypto');
  const consentSrc = fs.readFileSync(path.join(SITE_DIR, 'consent.js'), 'utf8');
  const integrityMatch = consentSrc.match(/UMAMI_INTEGRITY = '(sha384-[^']+)'/);
  if (!integrityMatch) {
    fail('site/consent.js', 'UMAMI_INTEGRITY not found');
  } else {
    const trackerPath = path.join(SITE_DIR, 'umami-tracker.js');
    if (!fs.existsSync(trackerPath)) {
      fail('site/umami-tracker.js', 'missing');
    } else {
      const hash = 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(trackerPath)).digest('base64');
      if (hash === integrityMatch[1]) {
        ok('site/umami-tracker.js sha384 matches UMAMI_INTEGRITY');
      } else {
        fail('site/umami-tracker.js', `sha384 ${hash} != UMAMI_INTEGRITY ${integrityMatch[1]}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// HTML page checks
// ---------------------------------------------------------------------------

function checkPage(page) {
  const file = path.join(SITE_DIR, page);
  if (!fs.existsSync(file)) { fail(page, 'missing'); return; }
  const html = fs.readFileSync(file, 'utf8');

  // No inline event handler attributes (onclick, onload, onerror, etc.)
  const handlers = html.match(/\son[a-z]+="/gi);
  if (handlers) fail(page, `${handlers.length} inline event handler(s) found (e.g. onclick)`);

  // No executable inline <script> blocks. Allowed: external src, and
  // type=\"application/ld+json\" structured data (not executed as JS).
  const scriptTags = html.match(/<script\b[^>]*>/gi) || [];
  for (const tag of scriptTags) {
    if (/src=/.test(tag)) continue;
    if (/type="application\/ld\+json"/i.test(tag)) continue;
    fail(page, 'executable inline <script> block found: ' + tag.trim());
  }

  // CSP must not allow 'unsafe-inline' for script-src
  const csp = html.match(/Content-Security-Policy"[^>]*content="([^"]*)"/i);
  if (csp) {
    const scriptSrc = (csp[1].match(/script-src\s+([^;]+)/i) || [])[1] || '';
    if (/unsafe-inline/i.test(scriptSrc)) {
      fail(page, "CSP script-src still contains 'unsafe-inline'");
    } else {
      ok(`${page} script-src has no unsafe-inline`);
    }
  }

  // Email links must be real mailto: (not href="#")
  const emailLinks = html.match(/k\.m\.a\.aarts@tue\.nl/g) || [];
  const mailtoLinks = html.match(/mailto:k\.m\.a\.aarts@tue\.nl/g) || [];
  if (emailLinks.length && mailtoLinks.length === 0) {
    fail(page, 'email address present but no mailto: link');
  }
}

console.log('\nHTML consistency checks:');
for (const page of PAGES) checkPage(page);

// ---------------------------------------------------------------------------
// Version consistency
// ---------------------------------------------------------------------------

function readVersionFile() {
  const versionPath = path.join(ROOT, 'VERSION');
  if (!fs.existsSync(versionPath)) return null;
  const versionData = fs.readFileSync(versionPath, 'utf8');
  const cacheMatch = versionData.match(/CACHE_NAME=(v\d+\.\d+\.\d+)/);
  const assetMatch = versionData.match(/ASSET_VERSION=(v\d+\.\d+\.\d+)/);
  if (!cacheMatch || !assetMatch) return null;
  return { cacheVersion: cacheMatch[1], assetVersion: assetMatch[1] };
}

// Every ?v= reference in `file` must equal `expected`; reports the first
// mismatch with a hint about which command fixes it. `label` is the name
// shown in the output.
function checkAssetRefs(label, file, expected, hint) {
  const refs = fs.readFileSync(file, 'utf8').match(/\?v=[\d.]+/g) || [];
  const bad = refs.filter((r) => r !== expected);
  if (refs.length === 0) {
    fail(label, 'no ?v= asset references found');
  } else if (bad.length) {
    fail(label, `asset references ${bad[0]} != VERSION (${expected}) - ${hint}`);
  } else {
    ok(`${label} asset references match VERSION (${refs.length} refs)`);
  }
}

console.log('\nVersion consistency checks:');
const versions = readVersionFile();
if (!versions) {
  console.log('  --   VERSION file not found or unparsable, skipping version checks');
} else {
  const { cacheVersion, assetVersion } = versions;
  const expectedAssetRef = '?v=' + assetVersion.substring(1);

  // sw.js must carry the same versions as the VERSION file. The literal
  // declaration shape matters: scripts/sync-version.js rewrites these exact
  // patterns.
  const sw = fs.readFileSync(path.join(SITE_DIR, 'sw.js'), 'utf8');
  const swCache = sw.match(/const CACHE_NAME = 'remotelabs-v(\d+\.\d+\.\d+)'/);
  const swAsset = sw.match(/const ASSET_VERSION = '(\d+\.\d+\.\d+)'/);
  if (swCache && cacheVersion.substring(1) !== swCache[1]) {
    fail('site/sw.js', `CACHE_NAME (${swCache[1]}) != VERSION (${cacheVersion})`);
  }
  if (swAsset && assetVersion.substring(1) !== swAsset[1]) {
    fail('site/sw.js', `ASSET_VERSION (${swAsset[1]}) != VERSION (${assetVersion})`);
  }
  if (swCache && swAsset) {
    ok(`VERSION/sw.js cache (${swCache[1]}) and asset (${swAsset[1]}) versions match`);
  }

  // Every text file under site/ that carries ?v= asset references (HTML
  // pages, fonts.css, ...) must match VERSION. Committed drift means someone
  // bumped VERSION (or edited asset URLs) without running
  // scripts/sync-version.js. This also guards the server upload: a stale
  // fonts.css makes the font preload URLs miss and downloads fonts twice.
  const textExts = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.svg']);
  const walkTextFiles = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walkTextFiles(p, out);
      else if (textExts.has(path.extname(e.name).toLowerCase())) out.push(p);
    }
    return out;
  };
  for (const f of walkTextFiles(SITE_DIR)) {
    // ?v= followed by a digit is a real asset reference; bare "?v=" in
    // comments/docs (?v=<ASSET_VERSION>, ?v=...) is not.
    if (!/\?v=\d/.test(fs.readFileSync(f, 'utf8'))) continue;
    checkAssetRefs(path.relative(ROOT, f), f, expectedAssetRef, 'run node scripts/bump-version.js (or scripts/sync-version.js)');
  }
}

// ---------------------------------------------------------------------------
// Render-blocking stylesheet checks
// ---------------------------------------------------------------------------
// The pages load styles.css via a plain render-blocking <link>. If that tag
// ever ends up inside an HTML comment, the page renders unstyled; and the
// old media="print" async-swap pattern must not come back (it caused layout
// shifts whenever the swap landed after first paint). With HTML comments
// stripped, the page must still carry the blocking link.

function stripHtmlComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

console.log('\nRender-blocking stylesheet checks:');
for (const page of PAGES) {
  const pagePath = path.join(SITE_DIR, page);
  if (!fs.existsSync(pagePath)) continue;
  const visible = stripHtmlComments(fs.readFileSync(pagePath, 'utf8'));
  if (/id="main-stylesheet"/.test(visible)) {
    const linkOk = /<link[^>]*rel="stylesheet"[^>]*id="main-stylesheet"[^>]*>|<link[^>]*id="main-stylesheet"[^>]*rel="stylesheet"[^>]*>/.test(visible);
    if (!linkOk) {
      fail(`site/${page}`, 'render-blocking main stylesheet link missing outside HTML comments');
    } else if (/media="print"/.test(visible)) {
      fail(`site/${page}`, 'stylesheet must be render-blocking - media="print" async swap causes layout shifts');
    } else {
      ok(`site/${page} render-blocking stylesheet link present outside comments`);
    }
  }
}

console.log('\n' + (failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`));
process.exit(failures === 0 ? 0 : 1);
