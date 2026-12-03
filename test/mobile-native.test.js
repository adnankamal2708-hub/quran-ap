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

test('hover styles only apply to a mouse, so a tap leaves nothing stuck', function () {
  // Every rule naming :hover must sit inside an @media block (the hover gate,
  // or prefers-reduced-motion resets that only take effects away).
  var depth = [];
  var loose = [];
  var re = /([^{}]*)\{|\}/g;
  var m;
  while ((m = re.exec(css))) {
    if (m[0] === '}') { depth.pop(); continue; }
    var sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    depth.push(sel.charAt(0) === '@' ? sel : '');
    if (/:hover/.test(sel) && sel.charAt(0) !== '@' &&
        !depth.some(function (d) { return /^@media/.test(d); })) loose.push(sel.split('\n').pop());
  }
  assert.deepStrictEqual(loose, [], 'ungated :hover rules');
  assert.ok(css.indexOf('@media (hover: hover) and (pointer: fine)') >= 0);
});

test('small controls found at 375px get a finger-sized target on touch screens', function () {
  var coarse = '';
  var re = /@media \(pointer: coarse\)\s*\{([\s\S]*?)\n\}/g;
  var m;
  while ((m = re.exec(css))) coarse += m[1];
  ['.explorer-back-btn', '.explorer-surah-chip', '.rc-text-btn', '.advanced-filter-toggle', '.auth-checkbox-label',
    '.lesson-nav-btn', '.lesson-header-actions .auth-input', '.continue-lesson-btn']
    .forEach(function (sel) {
      assert.ok(new RegExp(sel.replace(/\./g, '\\.') + '[^{]*\\{[^}]*min-height:\\s*44px').test(coarse), sel);
    });
  assert.ok(/\.auth-link::after\s*\{[^}]*inset:/.test(coarse), 'auth links grow an invisible tap area');
  // The reader's 36px verse buttons sit 8px apart: -4px on each side makes 44px without overlap.
  ['.quran-ayah-save', '.quran-ayah-play', '.quran-ayah-wbw'].forEach(function (sel) {
    var esc = sel.replace(/\./g, '\\.');
    assert.ok(new RegExp(esc + '::after[^{]*\\{[^}]*inset:\\s*-4px').test(coarse), sel + ' grows a 44px tap area');
    assert.ok(new RegExp(esc + '[^{]*\\{[^}]*position:\\s*relative').test(coarse), sel + ' anchors its tap area');
  });
});

test('the header fits 320px at the largest text size', function () {
  // The two words of the bismillah stacked when squeezed, and Beta spilled over the Aa button.
  assert.ok(/white-space:\s*nowrap/.test(rule(/\n\.bismillah\s*/) || ''), 'the bismillah stays on one line');
  var narrow = /@media \(max-width: 360px\)\s*\{[^@]*?\.beta-badge\s*\{[^}]*display:\s*none\s*!important/.test(css);
  assert.ok(narrow, 'Beta is hidden at 360px and narrower (its inline display needs !important)');
});

test('the smallest text is 13px on every screen; no touch override shrinks it', function () {
  assert.ok(/--text-xs:\s*0\.8125rem/.test(css), '--text-xs is 13px');
  assert.ok(!/--text-xs:\s*0\.(6875|75)rem/.test(css), 'no 11px or 12px override');
});

test('header controls are at least 44px', function () {
  ['theme-btn', 'user-avatar-small'].forEach(function (cls) {
    var r = rule(new RegExp('\\n\\.' + cls + '(?=\\s*\\{)')) || '';
    assert.ok(/width:\s*44px/.test(r) && /height:\s*44px/.test(r), cls + ' is 44x44');
  });
  assert.ok(/min-height:\s*44px/.test(rule(/\n\.header-signin-link\s*/) || ''), 'Sign in link is 44px tall');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
