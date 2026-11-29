#!/usr/bin/env node
/**
 * mobile-native.test.js — The phone baseline in index.html and styles.css.
 *
 * Fails if zoom is disabled, the page stops drawing under the notch without
 * padding the header back out, the status bar stops matching the header,
 * taps flash gray or wait for a double-tap, or input text drops under 16px
 * on a touch screen (iOS then zooms the page into the field).
 *
 * Run: node test/mobile-native.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

function src(rel) { return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'); }
var html = src('index.html').slice(0, 6000); // the <head>
var css = src('styles.css');
/** The body of the first rule whose selector list matches re. */
function rule(re) {
  var m = new RegExp(re.source + '[^{}]*\\{([^}]*)\\}').exec(css);
  return m ? m[1] : null;
}

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('mobile-native');

test('viewport covers the notch and never disables zoom', function () {
  var vp = /<meta name="viewport" content="([^"]*)"/.exec(html)[1];
  assert.ok(/viewport-fit=cover/.test(vp), vp);
  assert.ok(!/user-scalable=no|maximum-scale/.test(vp), 'zoom stays on');
});

test('the header pads itself below the notch', function () {
  var body = rule(/\n\.top-bar\s*/);
  assert.ok(body && /env\(safe-area-inset-top/.test(body), 'top-bar padding uses the top inset');
});

test('the status bar follows the theme the app shows', function () {
  assert.ok(/<meta name="theme-color" id="theme-color"/.test(html), 'one tag the theme script can reach');
  var script = /window\.__applyTheme = apply/.test(html) && html.slice(html.indexOf('(function'), html.indexOf('window.__applyTheme = apply'));
  assert.ok(/theme-color/.test(script), 'apply() updates the tag');
  assert.ok(/#0f0e0c/.test(script) && /#f6f1e6/.test(script), 'dark and light header colours');
});

test('taps neither flash nor wait for a double-tap', function () {
  assert.ok(css.indexOf('-webkit-tap-highlight-color: transparent') >= 0);
  assert.ok(/-webkit-text-size-adjust:\s*100%/.test(css), 'no font inflation in landscape');
  assert.ok(/button,[^{]*\[role="button"\][^{]*\{[^}]*touch-action:\s*manipulation/.test(css));
  assert.ok(/button,[^{]*\{[^}]*user-select:\s*none/.test(css), 'long-press does not select button labels');
  assert.ok(!/\nbody\s*\{[^}]*user-select:\s*none/.test(css), 'body text stays selectable');
});

test('inputs are 16px on touch screens', function () {
  var m = /@media \(pointer: coarse\)\s*\{([\s\S]*?)\n\}/g;
  var found = false;
  var block;
  while ((block = m.exec(css))) {
    if (/input[^{]*textarea[^{]*select[^{]*\{[^}]*font-size:\s*max\(16px, 1rem\)/.test(block[1]) &&
        // class rules out-rank a bare input selector, and inline styles out-rank both
        /\.lesson-header-actions \.auth-input[^{]*\{[^}]*16px/.test(block[1]) &&
        /#fb-text[^{]*\{[^}]*max\(16px, 1rem\) !important/.test(block[1])) found = true;
  }
  assert.ok(found, 'a coarse-pointer rule sets input, textarea, select to 16px');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
