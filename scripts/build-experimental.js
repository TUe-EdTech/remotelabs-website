#!/usr/bin/env node
// Build the experimental/ sandbox into experimental_deploy/ (gitignored), so
// a redesign can be previewed as a full site before syncing it into site/
// (see scripts/sync-experimental.js).
//
// Differences from the production site:
//   - inputs come from experimental/ instead of site/
//   - asset URLs get the literal ?v=exp query (no VERSION sync)
//   - shared assets (fonts, images, videos) and icons are taken from site/
//     and merged with experimental/'s own extras (fontawesome)
//   - no minification: the preview serves the same unminified files the
//     production site serves, so what you preview is what ships
//
// Usage: node scripts/build-experimental.js

'use strict';

const fs = require('fs');
const path = require('path');
const { generatePartnerLogosHTML } = require('./partner-logos.js');

const REPO_ROOT = path.join(__dirname, '..');
const EXPERIMENTAL_DIR = path.join(REPO_ROOT, 'experimental');
const EXPERIMENTAL_DEPLOY_DIR = path.join(REPO_ROOT, 'experimental_deploy');
const SITE_DIR = path.join(REPO_ROOT, 'site');

// Files copied verbatim from experimental/ to experimental_deploy/.
const FILES_TO_COPY = [
  'index.html',
  'script.js',
  'styles.css',
  'manifest.json',
  'robots.txt',
  'sitemap.xml'
];

const ICON_FILES = ['icon-192x192.svg', 'icon-512x512.svg'];

// Experimental builds are cache-busted with a fixed literal query.
const EXP_VERSION_QUERY = 'exp';

function log(message, type = 'info') {
  console.log(`[${type.toUpperCase()}] ${message}`);
}

function ensureDirectory(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    log(`Created directory: ${path.relative(REPO_ROOT, dir)}`);
  }
}

function copyFile(src, dest) {
  try {
    ensureDirectory(path.dirname(dest));
    fs.copyFileSync(src, dest);
    log(`Copied: ${path.relative(REPO_ROOT, src)} -> ${path.relative(REPO_ROOT, dest)}`, 'success');
    return true;
  } catch (error) {
    log(`Failed to copy ${src}: ${error.message}`, 'error');
    return false;
  }
}

function copyDirectory(srcDir, destDir) {
  try {
    ensureDirectory(destDir);
    for (const entry of fs.readdirSync(srcDir)) {
      const srcPath = path.join(srcDir, entry);
      const destPath = path.join(destDir, entry);
      if (fs.statSync(srcPath).isDirectory()) {
        copyDirectory(srcPath, destPath);
      } else {
        copyFile(srcPath, destPath);
      }
    }
    log(`Copied directory: ${path.relative(REPO_ROOT, srcDir)} -> ${path.relative(REPO_ROOT, destDir)}`, 'success');
    return true;
  } catch (error) {
    log(`Failed to copy directory ${srcDir}: ${error.message}`, 'error');
    return false;
  }
}

// Point the built index.html at the unminified assets with ?v=exp (the
// experimental sources may reference styles.min.css/script.min.js from the
// old build era; normalize everything to the plain files + ?v=exp).
function updateHtmlReferences() {
  const htmlPath = path.join(EXPERIMENTAL_DEPLOY_DIR, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace(/styles\.min\.css(\?v=[^"']*)?/g, `styles.css?v=${EXP_VERSION_QUERY}`);
  html = html.replace(/styles\.css(\?v=[^"']*)?/g, `styles.css?v=${EXP_VERSION_QUERY}`);
  html = html.replace(/script\.min\.js(\?v=[^"']*)?/g, `script.js?v=${EXP_VERSION_QUERY}`);
  html = html.replace(/script\.js(\?v=[^"']*)?/g, `script.js?v=${EXP_VERSION_QUERY}`);
  fs.writeFileSync(htmlPath, html);
  log('Updated HTML references to styles.css/script.js?v=exp', 'success');
}

// Inject partner-logo markup into the built page (logos live in site/assets,
// versioned with the same ?v=exp query).
function generatePartnerLogos() {
  const logosDir = path.join(SITE_DIR, 'assets', 'images', 'logos', 'partner-logos');
  const htmlPath = path.join(EXPERIMENTAL_DEPLOY_DIR, 'index.html');
  generatePartnerLogosHTML(logosDir, htmlPath, log, EXP_VERSION_QUERY);
}

function main() {
  log('Building experimental layout...');

  if (!fs.existsSync(EXPERIMENTAL_DIR)) {
    log(`Experimental directory not found: ${EXPERIMENTAL_DIR}`, 'error');
    process.exit(1);
  }

  // Start from a clean output directory.
  if (fs.existsSync(EXPERIMENTAL_DEPLOY_DIR)) {
    fs.rmSync(EXPERIMENTAL_DEPLOY_DIR, { recursive: true, force: true });
    log('Cleaned experimental_deploy directory');
  }
  ensureDirectory(EXPERIMENTAL_DEPLOY_DIR);

  // Copy the experimental source files.
  for (const file of FILES_TO_COPY) {
    const src = path.join(EXPERIMENTAL_DIR, file);
    if (fs.existsSync(src)) {
      copyFile(src, path.join(EXPERIMENTAL_DEPLOY_DIR, file));
    } else {
      log(`File not found: ${path.relative(REPO_ROOT, src)}`, 'warning');
    }
  }

  // Shared assets live only in site/; experimental/ keeps just its extra
  // fontawesome folder. Copy site assets first, then overlay.
  copyDirectory(path.join(SITE_DIR, 'assets'), path.join(EXPERIMENTAL_DEPLOY_DIR, 'assets'));
  const fontawesomeSrc = path.join(EXPERIMENTAL_DIR, 'assets', 'fontawesome');
  if (fs.existsSync(fontawesomeSrc)) {
    copyDirectory(fontawesomeSrc, path.join(EXPERIMENTAL_DEPLOY_DIR, 'assets', 'fontawesome'));
  }

  // Icons live in site/.
  for (const icon of ICON_FILES) {
    const src = path.join(SITE_DIR, icon);
    if (fs.existsSync(src)) {
      copyFile(src, path.join(EXPERIMENTAL_DEPLOY_DIR, icon));
    }
  }

  // Optional per-sandbox server config.
  const htaccessSrc = path.join(EXPERIMENTAL_DIR, '.htaccess');
  if (fs.existsSync(htaccessSrc)) {
    copyFile(htaccessSrc, path.join(EXPERIMENTAL_DEPLOY_DIR, '.htaccess'));
  }

  generatePartnerLogos();
  updateHtmlReferences();

  log('Build complete!', 'success');
  log(`Preview in: ${path.relative(REPO_ROOT, EXPERIMENTAL_DEPLOY_DIR)}/index.html`, 'info');
}

try {
  main();
} catch (error) {
  log(`Build failed: ${error.message}`, 'error');
  process.exit(1);
}
