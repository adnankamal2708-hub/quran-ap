#!/usr/bin/env node
/**
 * startup-motion.test.js — content shows right away on load. The splash
 * used to hand over to a staggered "morph" that faded the dashboard in from
 * opacity 0 for ~0.65s, on top of the view entrance, so the app took about
 * a second to appear.
 *
 * Run: node test/startup-motion.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
var app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n⚡ Startup motion');

test('no staggered morph fades the app in after the splash', function() {
  assert.ok(css.indexOf('app-morph-entering') < 0, 'styles.css still animates .app-morph-entering');
  assert.ok(app.indexOf('app-morph-entering') < 0, 'app.js still adds .app-morph-entering');
});

test('the view entrance is short (200ms or less)', function() {
  var m = css.match(/\.view-entrance\s*\{[^}]*animation:\s*\w+\s+([\d.]+)s/);
  assert.ok(m, '.view-entrance animation not found');
  assert.ok(parseFloat(m[1]) <= 0.2, '.view-entrance lasts ' + m[1] + 's');
});

test('the word card fades in place, so it never slides over Prev/Next', function() {
  var kf = css.match(/@keyframes cardEntrance\s*\{([\s\S]*?)\n\}/);
  assert.ok(kf, '@keyframes cardEntrance not found');
  assert.ok(!/transform/.test(kf[1]), 'cardEntrance moves the card: ' + kf[1].replace(/\s+/g, ' '));
  var m = css.match(/\.card-entrance\s*\{[^}]*animation:\s*\w+\s+([\d.]+)s/);
  assert.ok(m && parseFloat(m[1]) <= 0.2, '.card-entrance lasts ' + (m && m[1]) + 's');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
