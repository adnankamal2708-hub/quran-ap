#!/usr/bin/env node
/**
 * sync-pending.test.js — a background upload that fails marks the sync as
 * pending, so going back online (navigation.js setupOnlineSync) retries it;
 * a successful upload or full sync clears the mark.
 *
 * Run: node test/sync-pending.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var _storage = {};
global.localStorage = {
  getItem: function(k) { return Object.prototype.hasOwnProperty.call(_storage, k) ? _storage[k] : null; },
  setItem: function(k, v) { _storage[k] = String(v); },
  removeItem: function(k) { delete _storage[k]; },
};
var _log = console.log;
global.console = { log: function() {}, warn: function() {}, error: function() {}, info: _log };

var uploadFails = false;
global.window = {
  __premium: { FEATURES: { CLOUD_SYNC: 'sync' }, hasFeature: function() { return true; } },
  __firebaseCore: {
    initCore: function() { return true; },
    getDb: function() { return {}; },
    doc: function() { return {}; },
    getDoc: function() { return Promise.resolve({ exists: function() { return false; } }); },
    setDoc: function() { return uploadFails ? Promise.reject({ code: 'permission-denied', message: 'denied' }) : Promise.resolve(); },
    deleteDoc: function() { return Promise.resolve(); },
    serverTimestamp: function() { return 0; },
  },
};
// The debounce fires at once
global.setTimeout = function(fn) { fn(); return 1; };
global.clearTimeout = function() {};

['js/services/config.js', 'js/services/sync-service.js'].forEach(function(f) {
  var full = path.join(__dirname, '..', f);
  vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
});
initSync();

var passed = 0;
var failed = 0;
async function test(name, fn) {
  _storage = {};
  uploadFails = false;
  try {
    await fn();
    passed++;
    console.info('  ✓ ' + name);
  } catch (e) {
    failed++;
    console.info('  ✗ ' + name + '\n    ' + e.message);
  }
}
function flush() { return new Promise(function(r) { setImmediate(r); }); }

(async function() {
  console.info('\n☁️  Sync pending flag');

  await test('a failed background upload marks the sync as pending', async function() {
    uploadFails = true;
    queueSync('u1');
    await flush();
    assert.strictEqual(hasPendingSync(), true);
  });

  await test('a successful background upload clears the pending mark', async function() {
    localStorage.setItem(PENDING_SYNC_KEY, 'true');
    queueSync('u1');
    await flush();
    assert.strictEqual(hasPendingSync(), false);
  });

  await test('a successful full sync clears the pending mark', async function() {
    localStorage.setItem(PENDING_SYNC_KEY, 'true');
    assert.strictEqual(await fullSync('u1'), true);
    assert.strictEqual(hasPendingSync(), false);
  });

  await test('a failed full sync keeps the pending mark', async function() {
    localStorage.setItem(PENDING_SYNC_KEY, 'true');
    uploadFails = true;
    assert.strictEqual(await fullSync('u1'), false);
    assert.strictEqual(hasPendingSync(), true);
  });

  console.info('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
  if (failed > 0) process.exit(1);
})();
