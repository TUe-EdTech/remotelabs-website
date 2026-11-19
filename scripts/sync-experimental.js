#!/usr/bin/env node
// Sync changes from experimental/ into site/ (the folder that is uploaded to
// the web server). Use this after a redesign is approved in the experimental
// sandbox (built with scripts/build-experimental.js).
//
// Usage:
//   node scripts/sync-experimental.js [options]
//
// Options:
//   --dry-run       Show what would be copied without actually copying
//   --exp-build     Also build experimental/ to experimental_deploy/
//   --force         Overwrite without confirmation
//   --all           (accepted for compatibility; all eligible files sync)
//   --interactive   Ask for confirmation for each file
//
// Examples:
//   node scripts/sync-experimental.js --dry-run
//   node scripts/sync-experimental.js --exp-build
//   node scripts/sync-experimental.js --force

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { execSync } = require('child_process');

const REPO_ROOT = path.join(__dirname, '..');
const EXPERIMENTAL_DIR = path.join(REPO_ROOT, 'experimental');
const SITE_DIR = path.join(REPO_ROOT, 'site');

// Junk files that are never synced.
const EXCLUDED_FILES = [
  '.DS_Store',
  'Thumbs.db',
  'node_modules',
  '.git',
  '*.log',
  '*.tmp'
];

// Files whose version strings are synced from the VERSION file by
// scripts/sync-version.js; after syncing them, bump the version.
const VERSIONED_FILES = ['sw.js', 'index.html', 'privacy.html'];

// Only these file types are eligible for syncing.
const SYNCABLE_EXTENSIONS = ['.html', '.css', '.js', '.json', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.txt', '.xml', '.htaccess'];

function log(message, type = 'info') {
  console.log(`[${type.toUpperCase()}] ${message}`);
}

function parseArgs(argv) {
  return {
    dryRun: argv.includes('--dry-run'),
    expBuild: argv.includes('--exp-build'),
    force: argv.includes('--force'),
    all: argv.includes('--all'),
    interactive: argv.includes('--interactive')
  };
}

function isExcluded(relativePath) {
  return EXCLUDED_FILES.some((excluded) => {
    if (excluded.startsWith('*.')) {
      return relativePath.endsWith(excluded.substring(1));
    }
    return relativePath.includes(excluded);
  });
}

function getFileHash(filePath) {
  return crypto.createHash('sha1').update(fs.readFileSync(filePath)).digest('hex');
}

function getAllFiles(dir, baseDir = dir, fileList = []) {
  for (const entry of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const relativePath = path.relative(baseDir, fullPath);
    if (isExcluded(relativePath)) continue;
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, baseDir, fileList);
    } else {
      fileList.push(relativePath);
    }
  }
  return fileList;
}

function isSyncable(file) {
  return SYNCABLE_EXTENSIONS.some((ext) => file.endsWith(ext));
}

// Diff experimental/ against site/ by content hash and return the files that
// are new or modified.
function getFilesToSync(experimentalFiles, siteFiles) {
  const toSync = [];
  for (const file of experimentalFiles) {
    if (!isSyncable(file)) continue;
    const experimentalPath = path.join(EXPERIMENTAL_DIR, file);
    const sitePath = path.join(SITE_DIR, file);
    if (!siteFiles.has(file)) {
      toSync.push({ file, status: 'new', experimentalPath, sitePath });
    } else if (getFileHash(experimentalPath) !== getFileHash(sitePath)) {
      toSync.push({ file, status: 'modified', experimentalPath, sitePath });
    }
  }
  return toSync;
}

function copyFile(src, dest, dryRun = false) {
  if (dryRun) {
    log(`[DRY RUN] Would copy: ${path.relative(REPO_ROOT, src)} -> ${path.relative(REPO_ROOT, dest)}`);
    return true;
  }
  try {
    const destDir = path.dirname(dest);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    fs.copyFileSync(src, dest);
    log(`Copied: ${path.relative(REPO_ROOT, src)} -> ${path.relative(REPO_ROOT, dest)}`, 'success');
    return true;
  } catch (error) {
    log(`Failed to copy ${src}: ${error.message}`, 'error');
    return false;
  }
}

function runCommand(command, cwd, dryRun, dryRunMessage) {
  if (dryRun) {
    log(`[DRY RUN] Would run: ${dryRunMessage}`);
    return true;
  }
  try {
    execSync(command, { cwd, stdio: 'inherit' });
    return true;
  } catch (error) {
    log(`Command failed (${command}): ${error.message}`, 'error');
    return false;
  }
}

function buildExperimentalDeploy(dryRun) {
  log('Building experimental to experimental_deploy/...');
  const okRun = runCommand('node scripts/build-experimental.js', REPO_ROOT, dryRun, 'node scripts/build-experimental.js');
  if (okRun && !dryRun) log('Experimental build complete!', 'success');
  return okRun;
}

function warnAboutVersionedFiles(filesToSync) {
  const versioned = filesToSync.filter((f) =>
    VERSIONED_FILES.includes(f.file) || VERSIONED_FILES.includes(path.basename(f.file))
  );
  if (versioned.length === 0) return;
  log('VERSION UPDATE REMINDER', 'warning');
  log('The following files are being synced and their version strings are managed by scripts/sync-version.js:', 'warning');
  versioned.forEach((f) => log(`  - ${f.file}`, 'warning'));
  log('Remember: after syncing, run `node scripts/bump-version.js` to bump VERSION and sync CACHE_NAME in sw.js and the ?v= query strings in the HTML files.\n', 'warning');
}

function promptConfirmation(message) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(`${message} (y/N): `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  log('Starting experimental sync...');
  log(`Options: dry-run=${options.dryRun}, exp-build=${options.expBuild}, force=${options.force}`);

  if (!fs.existsSync(EXPERIMENTAL_DIR)) {
    log(`Experimental directory not found: ${EXPERIMENTAL_DIR}`, 'error');
    process.exit(1);
  }
  if (!fs.existsSync(SITE_DIR)) {
    log(`Site directory not found: ${SITE_DIR}`, 'error');
    process.exit(1);
  }

  log('Scanning experimental directory...');
  const experimentalFiles = getAllFiles(EXPERIMENTAL_DIR);
  const siteFiles = getAllFiles(SITE_DIR);
  log(`Found ${experimentalFiles.length} files in experimental/, ${siteFiles.length} in site/`);
  const filesToSync = getFilesToSync(experimentalFiles, new Set(siteFiles));

  if (filesToSync.length === 0) {
    log('No files need to be synced. Everything is up to date!', 'success');
    if (options.expBuild) await buildExperimentalDeploy(options.dryRun);
    process.exit(0);
  }

  log(`\n${filesToSync.length} file(s) to sync:`);
  filesToSync.forEach((f) => log(`  [${f.status}] ${f.file}`));

  warnAboutVersionedFiles(filesToSync);

  if (!options.force && !options.dryRun) {
    const confirmed = await promptConfirmation('\nDo you want to sync these files to site/?');
    if (!confirmed) {
      log('Sync cancelled.', 'warning');
      process.exit(0);
    }
  }

  log('\nSyncing files...');
  let allSuccess = true;
  for (const { experimentalPath, sitePath, file } of filesToSync) {
    if (options.interactive && !options.force) {
      const confirmed = await promptConfirmation(`Copy ${file}?`);
      if (!confirmed) {
        log(`Skipped: ${file}`, 'warning');
        continue;
      }
    }
    if (!copyFile(experimentalPath, sitePath, options.dryRun)) {
      allSuccess = false;
    }
  }
  if (!allSuccess) {
    log('\nSome files failed to sync.', 'error');
    process.exit(1);
  }
  log('\nFiles synced successfully!', 'success');

  if (options.expBuild && !await buildExperimentalDeploy(options.dryRun)) {
    process.exit(1);
  }

  log('\nSync complete!', 'success');
  if (!options.dryRun) {
    log('\nNext steps:');
    log('  Run: node scripts/bump-version.js   (bumps VERSION, syncs ?v= and CACHE_NAME into site/)');
    log('  Run: npm test && node scripts/check-links.js site');
    log('  Commit site/ + VERSION together, then upload site/ to the server');
  }
}

main().catch((error) => {
  log(`Fatal error: ${error.message}`, 'error');
  process.exit(1);
});
