#!/usr/bin/env node
// Maintains the `backup` git tag: it always points at the release commit two
// versions behind the newest release commit (release commits are recognised by
// their "vX.Y.Z: ..." subject, e.g. "v2.2.2: ...").
//
// The tag is the repo's rollback point: if a deployed release turns out bad,
// `git checkout backup`, upload that site/ folder and run verify-live.js.
//
// scripts/bump-version.js calls updateBackupTag() automatically on every
// release, so the backup never goes stale. Run standalone with:
//   node scripts/update-backup.js

'use strict';

const { execSync } = require('child_process');
const path = require('path');

function findVersionCommits(cwd) {
  const out = execSync('git log --format=%H%x09%s', { cwd, encoding: 'utf8' });
  return out
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf('\t');
      return { sha: line.slice(0, tab), subject: line.slice(tab + 1) };
    })
    .filter((entry) => /^v\d+\.\d+\.\d+:/.test(entry.subject));
}

/**
 * Force-move the `backup` tag to the release commit two versions behind the
 * newest one. Returns { ok, current, backup, sha } or { ok: false, reason }.
 * Never throws for a missing tag history - callers decide whether to fail.
 */
function updateBackupTag(cwd) {
  const commits = findVersionCommits(cwd);
  if (commits.length < 3) {
    return {
      ok: false,
      reason: 'only ' + commits.length + ' version commit(s) found on this branch; need at least 3 (current, previous, backup)',
    };
  }
  const current = commits[0];
  const backup = commits[2]; // two releases behind the newest
  execSync('git tag -f backup ' + backup.sha, { cwd });
  return { ok: true, current: current.subject, backup: backup.subject, sha: backup.sha };
}

if (require.main === module) {
  const ROOT = path.join(__dirname, '..');
  try {
    const result = updateBackupTag(ROOT);
    if (result.ok) {
      console.log('✓ backup tag -> ' + result.backup + ' (' + result.sha.slice(0, 7) + '); current release: ' + result.current);
    } else {
      console.warn('⚠ backup tag not updated: ' + result.reason);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('✗ Could not update backup tag:', error.message);
    process.exit(1);
  }
}

module.exports = { updateBackupTag, findVersionCommits };
