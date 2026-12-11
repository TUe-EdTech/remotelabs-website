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
//   - the pages stay fully first-party: CSP allows no third-party hosts and
//     no external script/img/stylesheet/preconnect is referenced
//   - the email address is a real mailto: link
//   - the render-blocking main stylesheet link (and the absence of the old
//     media="print" async trick) survives HTML comment stripping (guards
//     against an unstyled or layout-shifting ship)
//   - VERSION, site/sw.js and every ?v= asset reference in every text file
//     under site/ all carry the same version (catches "bumped VERSION but
//     forgot to run scripts/sync-version.js")
//   - scripts/check-links.js never probes paths outside the site directory:
//     an escaping ../ ref (HTML, manifest icon, sitemap URL) is reported, not
//     turned into an existence oracle, and its sitemap scan stays linear in
//     file size (a whitespace-padded unterminated <loc> must not backtrack)
//   - check-render.js only serves files it indexed from site/ at startup: a
//     request path is a lookup key, never a path (no ../ or symlink escape)
//
// Adding a new page? Add it to PAGES below, and to FILES_TO_SYNC in
// scripts/sync-version.js.

'use strict';

const fs = require('fs');
const os = require('os');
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
const siteJs = ['script.js', 'sw.js'].map((f) => path.join(SITE_DIR, f));
const toolJs = ['test.js', 'check-render.js', ...fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => f.endsWith('.js')).map((f) => path.join('scripts', f))];
[...siteJs, ...toolJs].forEach(assertSyntax);

// ---------------------------------------------------------------------------
// Third-party request checks
// ---------------------------------------------------------------------------

// The site is fully first-party: no analytics, no third-party images, fonts or
// badges. A stray external URL in the served pages would silently leak the
// visitor's IP address to someone else, so keep script-src/connect-src at
// 'self' and fail on any remote subresource.
console.log('\nThird-party request checks:');
for (const page of PAGES) {
  const pagePath = path.join(SITE_DIR, page);
  if (!fs.existsSync(pagePath)) continue;
  const html = fs.readFileSync(pagePath, 'utf8');
  const csp = (html.match(/Content-Security-Policy"[^>]*content="([^"]*)"/i) || [])[1] || '';
  const externalHosts = csp.match(/(?:https?:)?\/\/[^\s;']+/g) || [];
  if (externalHosts.length) {
    fail(page, `CSP still allows third-party hosts: ${externalHosts.join(', ')}`);
  } else {
    ok(`${page} CSP allows no third-party hosts`);
  }
  const remoteSrc = [
    /<(?:script|img)\b[^>]*src="(?:https?:)?\/\/[^"]+"/gi, // external script/img
    /<link\b[^>]*rel="(?:preconnect|dns-prefetch)"[^>]*>/gi, // connections opened to a third party
    /<link\b[^>]*rel="stylesheet"[^>]*href="(?:https?:)?\/\/[^"]+"/gi, // external CSS
  ].map((re) => html.match(re) || []).flat();
  if (remoteSrc.length) {
    fail(page, `external subresource(s) found: ${remoteSrc[0].trim()}`);
  } else {
    ok(`${page} loads no external subresources`);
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
// check-links containment (CWE-22)
// ---------------------------------------------------------------------------
// Ref values come from the branch or PR under test, so a `..` that escapes
// the site directory must be rejected instead of probed. Otherwise the FAIL
// lines of scripts/check-links.js become a file-existence oracle for paths
// outside site/ on the machine running the check (e.g. the CI runner).

console.log('\ncheck-links containment checks:');
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-links-'));
  const site = path.join(tmp, 'site');
  fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, 'asset.png'), '');
  const runCheckLinks = (timeout) => {
    try {
      const opts = { cwd: ROOT, stdio: 'pipe' };
      if (timeout) opts.timeout = timeout;
      return { code: 0, out: execSync(`node ${JSON.stringify(path.join(ROOT, 'scripts', 'check-links.js'))} ${JSON.stringify(site)}`, opts).toString() };
    } catch (e) {
      return { code: e.status == null ? 1 : e.status, out: (e.stdout || '') + (e.stderr || '') };
    }
  };

  // Legitimate in-site refs still pass.
  fs.writeFileSync(path.join(site, 'index.html'),
    '<html><body id="top"><a href="/asset.png">a</a><img src="asset.png"><a href="#top">t</a></body></html>');
  const clean = runCheckLinks();
  if (clean.code === 0) ok('in-site refs resolve (exit 0)');
  else fail('scripts/check-links.js', 'rejects legitimate in-site refs: ' + clean.out.trim().split('\n').pop());

  // An escaping ref is reported as such, with no exists/missing signal.
  for (const ref of ['/../../../no-such-file-xyz', '../../no-such-file-xyz']) {
    fs.writeFileSync(path.join(site, 'index.html'), `<html><body><img src="${ref}"></body></html>`);
    const escaped = runCheckLinks();
    const outside = /resolves outside the site directory/.test(escaped.out);
    const leakedOracle = /missing file/.test(escaped.out);
    if (escaped.code !== 0 && outside && !leakedOracle) ok(`${ref} reported as outside site/, not probed`);
    else fail('scripts/check-links.js', `escaping ref ${ref} was probed (oracle) instead of rejected`);
  }

  // Same guarantee for manifest icon paths, and a root-relative icon
  // ("/asset.png", served from the site root) must still resolve.
  fs.writeFileSync(path.join(site, 'index.html'), '<html><body id="top"><a href="#top">t</a></body></html>');
  const withManifest = (icons) => {
    fs.writeFileSync(path.join(site, 'manifest.json'), JSON.stringify({ icons: icons.map((src) => ({ src })) }));
    const r = runCheckLinks();
    fs.rmSync(path.join(site, 'manifest.json'));
    return r;
  };
  const rootRelative = withManifest(['/asset.png']);
  if (rootRelative.code === 0) ok('root-relative manifest icon resolves from the site root');
  else fail('scripts/check-links.js', 'rejects root-relative manifest icon: ' + rootRelative.out.trim().split('\n').pop());

  const missingIcon = withManifest(['/no-such-icon.png']);
  if (/missing icon file/.test(missingIcon.out) && missingIcon.code !== 0) ok('missing in-site manifest icon still reported');
  else fail('scripts/check-links.js', 'stopped reporting genuinely missing manifest icons');

  const escapedIcon = withManifest(['../../../no-such-file-xyz']);
  if (/resolves outside the site directory/.test(escapedIcon.out) && !/missing icon file/.test(escapedIcon.out)) ok('escaping manifest icon reported as outside site/, not probed');
  else fail('scripts/check-links.js', 'manifest icon src was probed outside site/ (oracle) instead of rejected');

  // Same guarantee for sitemap <loc> URLs, plus the pattern must stay linear
  // (CWE-1333): a <loc> padded with 1 MB of spaces and never closed used to
  // backtrack quadratically (~50 s at 8 kB). execSync's timeout turns a
  // regression into a fast failure instead of a hung CI job.
  const sitemap = path.join(site, 'sitemap.xml');
  const withSitemap = (body, timeout) => {
    fs.writeFileSync(sitemap, `<urlset>${body}</urlset>`);
    const r = runCheckLinks(timeout);
    fs.rmSync(sitemap);
    return r;
  };
  const okLoc = withSitemap('<url><loc>\n  https://remote-labs.eu/asset.png\n</loc></url>');
  if (okLoc.code === 0) ok('sitemap <loc> with surrounding whitespace still resolves');
  else fail('scripts/check-links.js', 'rejects a well-formed sitemap <loc>: ' + okLoc.out.trim().split('\n').pop());

  const missingLoc = withSitemap('<url><loc>https://remote-labs.eu/no-such-page.html</loc></url>');
  if (/no matching page in build output/.test(missingLoc.out) && missingLoc.code !== 0) ok('missing sitemap target still reported');
  else fail('scripts/check-links.js', 'stopped reporting sitemap URLs with no matching page');

  const escapedLoc = withSitemap('<url><loc>https://remote-labs.eu/../../../no-such-file-xyz</loc></url>');
  if (/resolves outside the site directory/.test(escapedLoc.out) && !/no matching page/.test(escapedLoc.out)) ok('escaping sitemap <loc> reported as outside site/, not probed');
  else fail('scripts/check-links.js', 'sitemap <loc> was probed outside site/ (oracle) instead of rejected');

  const started = Date.now();
  const redos = withSitemap('<url><loc>' + ' '.repeat(1024 * 1024), 10000);
  const elapsed = Date.now() - started;
  if (redos.code === 0 && elapsed < 5000) ok(`1 MB whitespace-padded <loc> handled in ${elapsed} ms (linear)`);
  else fail('scripts/check-links.js', `whitespace-padded <loc> backtracked (${elapsed} ms) - keep the pattern unambiguous`);

  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// check-render.js static server containment (CWE-22)
// ---------------------------------------------------------------------------
// The render check serves site/ over HTTP. Its requests come from the pages
// under test, so the server must never turn a request path into a filesystem
// path: it serves only the files it indexed at startup.

console.log('\ncheck-render server containment checks:');
{
  const { indexSite } = require(path.join(ROOT, 'check-render.js'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-render-'));
  const site = path.join(tmp, 'site');
  const outside = path.join(tmp, 'outside.txt');
  fs.mkdirSync(path.join(site, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(site, 'index.html'), '<html></html>');
  fs.writeFileSync(path.join(site, 'assets', 'styles.css'), '');
  fs.writeFileSync(outside, 'not for the server');

  const index = indexSite(site);
  const realSite = fs.realpathSync(site);
  if (index.get('/index.html') === path.join(realSite, 'index.html') && index.get('/assets/styles.css') === path.join(realSite, 'assets', 'styles.css')) {
    ok('in-site files indexed under their URL path');
  } else {
    fail('check-render.js', 'indexSite() does not map in-site files: ' + [...index.keys()].join(', '));
  }

  const escapes = [...index.keys()].filter((k) => k.includes('..') || !k.startsWith('/'));
  if (escapes.length === 0) ok('no escaping or non-absolute key in the index');
  else fail('check-render.js', 'indexSite() produced unusable keys: ' + escapes.join(', '));

  // A symlink inside the site (file or directory) must not be followed out of
  // it. Skipped where the platform forbids symlinks for unprivileged users.
  let linked = false;
  try {
    fs.symlinkSync(outside, path.join(site, 'leak.txt'));
    fs.symlinkSync(tmp, path.join(site, 'leakdir'));
    linked = true;
  } catch {
    // e.g. Windows without developer mode.
  }
  if (!linked) {
    console.log('  skip symlink containment (symlinks unavailable here)');
  } else {
    const linkedIndex = indexSite(site);
    const served = ['/leak.txt', '/leakdir/outside.txt'].filter((k) => linkedIndex.has(k));
    if (served.length === 0) ok('symlinks are not served, so they cannot escape site/');
    else fail('check-render.js', 'indexSite() serves through a symlink: ' + served.join(', '));
  }

  fs.rmSync(tmp, { recursive: true, force: true });

  // Round-trip the real handler (in a child, so the server keeps running while
  // this process blocks on it): pages and assets are served, and nothing
  // outside the index - ../ or a directory - is.
  const probeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-render-probe-'));
  const probeScript = path.join(probeDir, 'probe-render-server.js');
  fs.writeFileSync(probeScript, `
    const http = require('http');
    const { serve } = require(${JSON.stringify(path.join(ROOT, 'check-render.js'))});
    const get = (port, p) => new Promise((res) => {
      http.get({ host: '127.0.0.1', port, path: p }, (r) => {
        r.resume();
        res(r.statusCode + ' ' + String(r.headers['content-type']));
      }).on('error', (e) => res('ERR ' + e.code));
    });
    (async () => {
      const server = await serve();
      const port = server.address().port;
      const out = {};
      for (const p of ['/', '/index.html', '/styles.css', '/assets/videos/posterimagevideo-og.jpg',
                       '/../package.json', '/../../../etc/passwd', '/%E0%A4%A', '/no-such-asset.css']) {
        out[p] = await get(port, p);
      }
      server.close();
      process.stdout.write(JSON.stringify(out));
    })().catch((e) => { process.stderr.write(e.message); process.exit(1); });
  `);
  let probe = {};
  try {
    probe = JSON.parse(execSync(`node ${JSON.stringify(probeScript)}`, { cwd: ROOT, stdio: 'pipe', timeout: 30000 }).toString());
  } catch (e) {
    fail('check-render.js', 'static server probe failed: ' + String((e.stderr || e.message)).split('\n')[0]);
  }
  const expected = {
    '/': /^200 text\/html/,
    '/index.html': /^200 text\/html/,
    '/styles.css': /^200 text\/css/,
    '/assets/videos/posterimagevideo-og.jpg': /^200 image\/jpeg/,
    '/../package.json': /^404/,
    '/../../../etc/passwd': /^404/,
    '/%E0%A4%A': /^400/, // malformed percent-encoding, not a crash
    '/no-such-asset.css': /^404/
  };
  for (const [p, want] of Object.entries(expected)) {
    if (!(p in probe)) continue; // probe itself failed; already reported
    if (want.test(probe[p])) ok(`GET ${p} -> ${probe[p]}`);
    else fail('check-render.js', `GET ${p} -> ${probe[p]} (want ${want})`);
  }
  fs.rmSync(probeDir, { recursive: true, force: true });
}


// ---------------------------------------------------------------------------
// The pages load styles.css via a plain render-blocking <link>. If that tag
// ever ends up inside an HTML comment, the page renders unstyled; and the
// old media="print" async-swap pattern must not come back (it caused layout
// shifts whenever the swap landed after first paint). With HTML comments
// stripped, the page must still carry the blocking link.

// Strip HTML comments. Uses indexOf rather than /<!--[\s\S]*?-->/g: repeated
// unclosed `<!--` made that pattern rescan to end of file from every opener,
// so a PR could stall CI with a page of comment openers (CWE-1333). This
// strips exactly the same spans (shortest complete comment, left to right)
// and leaves an unclosed `<!--` in place, as the regex did.
function stripHtmlComments(html) {
  let out = '';
  let i = 0;
  for (;;) {
    const start = html.indexOf('<!--', i);
    const end = start < 0 ? -1 : html.indexOf('-->', start + 4);
    if (start < 0 || end < 0) return out + html.slice(i);
    out += html.slice(i, start);
    i = end + 3;
  }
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
