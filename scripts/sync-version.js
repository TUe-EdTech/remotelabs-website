#!/usr/bin/env node
// Sync the version strings from the root VERSION file (the single source of
// truth) into the site files, in place: site/sw.js (CACHE_NAME /
// ASSET_VERSION literals), and every ?v= asset reference in site/index.html,
// site/privacy.html and site/assets/fonts/fonts.css.
//
// There is no build step anymore - site/ is both the editable source and the
// folder you upload - so this is the only "build" that exists. It never bumps
// the version; run scripts/bump-version.js to bump PATCH and sync in one step.
//
// Run with: node scripts/sync-version.js
// (or just: node scripts/bump-version.js)

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE_DIR = path.join(ROOT, 'site');
const VERSION_PATH = path.join(ROOT, 'VERSION');

// Files whose ?v= asset references are synced from the VERSION file.
const FILES_TO_SYNC = ['index.html', 'privacy.html', 'assets/fonts/fonts.css'];

function readVersions() {
  const versionData = fs.readFileSync(VERSION_PATH, 'utf8');
  const cacheMatch = versionData.match(/CACHE_NAME=(v\d+\.\d+\.\d+)/);
  const assetMatch = versionData.match(/ASSET_VERSION=(v\d+\.\d+\.\d+)/);
  if (!cacheMatch || !assetMatch) {
    throw new Error('CACHE_NAME/ASSET_VERSION (vMAJOR.MINOR.PATCH) not found in VERSION file');
  }
  return { cacheVersion: cacheMatch[1], assetVersion: assetMatch[1] };
}

function syncVersions() {
  const { cacheVersion, assetVersion } = readVersions();

  // Service worker: the cache name and asset version literals must keep the
  // exact `const ... = '...'` shape - test.js and this script match on them.
  const swPath = path.join(SITE_DIR, 'sw.js');
  let swContent = fs.readFileSync(swPath, 'utf8');
  swContent = swContent.replace(/const CACHE_NAME = 'remotelabs-v[\d.]+'/g, `const CACHE_NAME = 'remotelabs-${cacheVersion}'`);
  swContent = swContent.replace(/const ASSET_VERSION = '[\d.]+'/g, `const ASSET_VERSION = '${assetVersion.substring(1)}'`);
  fs.writeFileSync(swPath, swContent);

  // HTML pages and the fonts stylesheet: every ?v=x.y.z becomes the current
  // ASSET_VERSION so all local asset URLs are cache-busted together.
  for (const file of FILES_TO_SYNC) {
    const filePath = path.join(SITE_DIR, file);
    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(/\?v=[\d.]+/g, `?v=${assetVersion.substring(1)}`);
    fs.writeFileSync(filePath, content);
  }

  console.log(`synced ${cacheVersion} (cache) / ${assetVersion} (assets) into site/`);
}

if (require.main === module) {
  try {
    syncVersions();
  } catch (error) {
    console.error(`sync-version failed: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { syncVersions, readVersions };
