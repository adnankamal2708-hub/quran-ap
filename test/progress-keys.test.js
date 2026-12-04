#!/usr/bin/env node
/**
 * progress-keys.test.js — every storage key the app uses is either synced
 * (SYNC_KEY_MAP), kept with the account on this device
 * (ACCOUNT_PROGRESS_LOCAL_KEYS), or listed below as a device setting.
 * A new key fails here until someone decides which it is, so progress can't
 * quietly miss cloud sync or leak to the next person on a shared device.
 *
 * Run: node test/progress-keys.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

global.window = {};
global.localStorage = { getItem: function() { return null; }, setItem: function() {}, removeItem: function() {} };
['js/services/config.js', 'js/services/sync-service.js', 'js/services/account-progress.js'].forEach(function(f) {
  var full = path.join(__dirname, '..', f);
  vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
});

/** Belong to the device or this visit, not to a learner's progress. */
var DEVICE_KEYS = {
  bayan_account_progress_: 'prefix of the per-account stash itself',
  bayan_data_version: 'app data version marker',
  bayan_guest_notice_dismissed: 'banner seen on this device',
  bayan_kbd_hints_seen: 'keyboard hints seen',
  bayan_learn_more_open: 'UI section open state',
  bayan_player_options: 'audio player preference',
  bayan_reader_prefs: 'reader display preference',
  bayan_signin_prompt_shown: 'prompt shown on this device',
  bayan_text_size: 'display preference',
  bayan_theme: 'display preference',
  quran_feedback_pending: 'unsent feedback queue',
  quran_onboarding_done: 'device onboarding state',
  quran_onboarding_step: 'device onboarding state',
  quran_plan_picker_seen: 'prompt shown on this device',
  quran_quiz_length: 'quiz preference',
  quran_review_limit_toast_date: 'toast shown on this device',
  quran_reviews_today: 'daily review limit; stashing it on sign-out would let a sign-out reset the limit',
  quran_tooltip_seen_: 'tooltips seen',
};

function appKeys() {
  var keys = {};
  (function walk(dir) {
    fs.readdirSync(dir).forEach(function(f) {
      var full = path.join(dir, f);
      if (fs.statSync(full).isDirectory()) { if (f !== 'data' && f !== 'quran') walk(full); return; }
      if (!/\.js$/.test(f) || /\.min\.js$/.test(f)) return;
      (fs.readFileSync(full, 'utf8').match(/['"](quran|bayan)_[a-z0-9_]+['"]/g) || []).forEach(function(k) {
        keys[k.slice(1, -1)] = true;
      });
    });
  })(path.join(__dirname, '..', 'js'));
  return Object.keys(keys).sort();
}

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n🔑 Progress keys');

test('every storage key is synced, kept with the account, or a device setting', function() {
  var progress = accountProgressKeys();
  var unlisted = appKeys().filter(function(k) { return progress.indexOf(k) < 0 && !DEVICE_KEYS[k]; });
  assert.deepStrictEqual(unlisted, [], 'decide for each: SYNC_KEY_MAP, ACCOUNT_PROGRESS_LOCAL_KEYS or DEVICE_KEYS');
});

test('no key is both synced and kept local-only', function() {
  var synced = Object.keys(SYNC_KEY_MAP).map(function(k) { return SYNC_KEY_MAP[k]; });
  var both = ACCOUNT_PROGRESS_LOCAL_KEYS.filter(function(k) { return synced.indexOf(k) >= 0; });
  assert.deepStrictEqual(both, []);
});

test('no device setting is also listed as progress', function() {
  var both = accountProgressKeys().filter(function(k) { return DEVICE_KEYS[k]; });
  assert.deepStrictEqual(both, []);
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
