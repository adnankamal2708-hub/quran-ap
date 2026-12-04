#!/usr/bin/env node
/**
 * adaptive-exports.test.js — window.__adaptive is shared: quiz-history.js
 * (data bundle) adds the learner-profile functions, adaptive-engine.js (app
 * bundle) adds the daily-plan ones. The engine used to replace the object,
 * dropping invalidateProfile, so app.js never refreshed the learner profile
 * after a review.
 *
 * Run: node test/adaptive-exports.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var store = {};
var invalidate = function() {};
var sandbox = {
  console: { log: function() {}, warn: function() {}, error: function() {} },
  localStorage: {
    getItem: function(k) { return store[k] === undefined ? null : store[k]; },
    setItem: function(k, v) { store[k] = String(v); },
    removeItem: function(k) { delete store[k]; },
  },
  Date: Date, Math: Math, JSON: JSON, Object: Object,
};
sandbox.window = sandbox;
// What quiz-history.js leaves on window.__adaptive in the data bundle
sandbox.__adaptive = { invalidateProfile: invalidate, getProfile: function() {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'adaptive-engine.js'), 'utf8'), sandbox);

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n🧠 window.__adaptive');

test('the engine keeps the learner-profile functions quiz-history.js exported', function() {
  assert.strictEqual(sandbox.__adaptive.invalidateProfile, invalidate);
  assert.strictEqual(typeof sandbox.__adaptive.getProfile, 'function');
});

test('the engine adds its own functions', function() {
  ['getDashboardData', 'getSmartRecommendation', 'getWeaknessDetection', 'setUserGoal'].forEach(function(k) {
    assert.strictEqual(typeof sandbox.__adaptive[k], 'function', k);
  });
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
