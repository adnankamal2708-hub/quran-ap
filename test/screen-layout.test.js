#!/usr/bin/env node
/**
 * screen-layout.test.js — fixes from the design audit:
 *  - one way to sign in per screen (header link, guest notice, sign-in form
 *    used to show together);
 *  - in a lesson the word comes first: the guest notice and the review
 *    banner no longer sit above the word card;
 *  - card buttons (Start / Not now, Join) fill their row instead of sitting
 *    as small boxes at the edge.
 *
 * Run: node test/screen-layout.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');
var css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

/** The declarations of the first rule whose selector list includes `sel`. */
function rule(sel) {
  var at = 0;
  while ((at = css.indexOf(sel, at)) >= 0) {
    var open = css.indexOf('{', at);
    var selectors = css.slice(css.lastIndexOf('}', at) + 1, open).split(',').map(function(s) { return s.trim(); });
    if (selectors.indexOf(sel) >= 0) return css.slice(open + 1, css.indexOf('}', open));
    at = open;
  }
  return null;
}

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n📐 Screen layout');

test('switching views marks the current view on <html>', function() {
  var root_ = { dataset: {} };
  var ctx = {
    window: {},
    document: {
      documentElement: root_,
      getElementById: function() { return null; },
      querySelector: function() { return null; },
      querySelectorAll: function() { return []; },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'ui', 'dom-helpers.js'), 'utf8'), ctx);
  ctx.setView('auth');
  assert.strictEqual(root_.dataset.view, 'auth');
  ctx.setView('learn');
  assert.strictEqual(root_.dataset.view, 'learn');
});

test('the sign-in screen shows only its form', function() {
  ['html[data-view="auth"] #header-signin-link', 'html[data-view="auth"] #guest-notice'].forEach(function(sel) {
    assert.ok(/display: none !important/.test(rule(sel) || ''), sel + ' is not hidden');
  });
});

test('while the guest notice offers Sign up, the header link steps aside', function() {
  var sel = 'html:not([data-view="learn"]):not([data-view="quiz"]):has(#guest-notice:not([hidden])) #header-signin-link';
  assert.ok(/display: none !important/.test(rule(sel) || ''), 'no rule hides the header link next to the notice');
});

test('lessons keep the guest notice out of the way of the word', function() {
  ['html[data-view="learn"] #guest-notice', 'html[data-view="quiz"] #guest-notice'].forEach(function(sel) {
    assert.ok(/display: none !important/.test(rule(sel) || ''), sel + ' is not hidden');
  });
});

test('the review banner comes after the word card and Prev/Next', function() {
  var card = html.indexOf('id="word-card"');
  var nav = html.indexOf('id="nav-row"');
  var banner = html.indexOf('id="review-banner"');
  assert.ok(card > 0 && nav > card, 'word card and nav row found');
  assert.ok(banner > nav, 'review banner sits above the word');
});

test('card buttons fill their row', function() {
  assert.ok(/flex: 1 1/.test(rule('.qaida-finish-actions .btn') || ''), 'Start / Not now keep their content width');
  assert.ok(/align-self: stretch/.test(rule('.track-card.is-open .track-card-join') || ''), 'Join keeps its content width');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
