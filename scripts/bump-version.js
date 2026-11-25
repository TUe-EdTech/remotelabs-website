#!/usr/bin/env node
// Bumps the PATCH number in the root VERSION file (the single source of
// truth for CACHE_NAME / ASSET_VERSION) and then syncs the new version into
// the site files in place (site/sw.js, site/index.html, site/privacy.html,
// site/assets/fonts/fonts.css) via scripts/sync-version.js.
//
// There is no build output folder anymore - site/ is the folder you upload -
// so a version bump can never drift out of sync with anything.
//
// Run with: node scripts/bump-version.js
// (equivalent manual ritual: edit VERSION, then `node scripts/sync-version.js`)

'use strict';

const fs = require('fs');
const path = require('path');
const { syncVersions } = require('./sync-version.js');

const ROOT = path.join(__dirname, '..');
const VERSION_PATH = path.join(ROOT, 'VERSION');

console.log('Bumping PATCH version in VERSION and syncing site/...\n');

let data;
try {
  data = fs.readFileSync(VERSION_PATH, 'utf8');
} catch (error) {
  console.error('✗ Cannot read VERSION file:', error.message);
  process.exit(1);
}

const cacheMatch = data.match(/^CACHE_NAME=(v\d+\.\d+\.\d+)$/m);
const assetMatch = data.match(/^ASSET_VERSION=(v\d+\.\d+\.\d+)$/m);
if (!cacheMatch || !assetMatch) {
  console.error('✗ CACHE_NAME/ASSET_VERSION (vMAJOR.MINOR.PATCH) not found in VERSION');
  process.exit(1);
}
if (cacheMatch[1] !== assetMatch[1]) {
  console.error('✗ CACHE_NAME (' + cacheMatch[1] + ') and ASSET_VERSION (' + assetMatch[1] + ') differ - fix VERSION first');
  process.exit(1);
}

const bumped = 'v' + cacheMatch[1].substring(1).split('.').map((n, i) => (i === 2 ? String(Number(n) + 1) : n)).join('.');
const updated = data
  .replace(/^CACHE_NAME=v\d+\.\d+\.\d+$/m, 'CACHE_NAME=' + bumped)
  .replace(/^ASSET_VERSION=v\d+\.\d+\.\d+$/m, 'ASSET_VERSION=' + bumped);
fs.writeFileSync(VERSION_PATH, updated);
console.log('✓ VERSION: ' + cacheMatch[1] + ' -> ' + bumped + '\n');

try {
  syncVersions();
} catch (error) {
  console.error('\n✗ Version sync failed:', error.message);
  process.exit(1);
}

// Keep the rollback point fresh: the `backup` tag always points at the
// release two versions behind. Best effort - never fails the bump.
try {
  const { updateBackupTag } = require('./update-backup.js');
  const backup = updateBackupTag(ROOT);
  if (backup.ok) {
    console.log('✓ backup tag -> ' + backup.backup + ' (' + backup.sha.slice(0, 7) + ') - two versions behind ' + backup.current);
  } else {
    console.warn('⚠ backup tag not updated: ' + backup.reason);
  }
} catch (error) {
  console.warn('⚠ backup tag not updated: ' + error.message);
}

console.log('\n' + '='.repeat(60));
console.log('Version bumped to ' + bumped + ' and synced into site/.');
console.log('='.repeat(60));
console.log('\nNext steps:');
console.log('  1. Run `npm test` and `node scripts/check-links.js site` from the repo root');
console.log('  2. Commit VERSION + site/ together');
console.log('  3. Upload site/ to the server, then run `node scripts/verify-live.js`');
console.log('     and test in incognito mode to verify cache invalidation');
console.log('  4. Push the backup tag too if you want it on the remote: git push origin backup');
