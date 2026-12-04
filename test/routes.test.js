#!/usr/bin/env node
/**
 * routes.test.js — the route list in validation.js matches the screens that
 * exist: every <section id="view-…"> in index.html and every
 * switchView('…') call is a known route, and every route has its section.
 *
 * Run: node test/routes.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');
global.window = {};
global.document = { getElementById: function() { return null; }, querySelectorAll: function() { return []; } };
vm.runInThisContext(fs.readFileSync(path.join(root, 'js', 'validation.js'), 'utf8'));
var ROUTES = window.__validation.VALID_ROUTES.slice().sort();

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var SECTIONS = (html.match(/<section[^>]*\sid="view-[a-z-]+"/g) || [])
  .map(function(m) { return m.match(/id="view-([a-z-]+)"/)[1]; }).sort();

var calls = {};
(function walk(dir) {
  fs.readdirSync(dir).forEach(function(f) {
    var full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) { if (f !== 'data' && f !== 'quran') walk(full); return; }
    if (!/\.js$/.test(f) || /\.min\.js$/.test(f)) return;
    (fs.readFileSync(full, 'utf8').match(/switchView\('([a-z-]+)'/g) || []).forEach(function(m) {
      calls[m.slice(12, -1)] = true;
    });
  });
})(path.join(root, 'js'));

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n🧭 Routes');

test('every screen section in index.html is a known route, and every route has a section', function() {
  assert.deepStrictEqual(ROUTES, SECTIONS);
});

test('every switchView() target is a known route', function() {
  var unknown = Object.keys(calls).filter(function(v) { return ROUTES.indexOf(v) < 0; });
  assert.deepStrictEqual(unknown, []);
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
