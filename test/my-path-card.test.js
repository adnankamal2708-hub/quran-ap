#!/usr/bin/env node
/**
 * my-path-card.test.js — The My path card on Home (js/ui/my-path-card.js).
 *
 * Fails if the invitation comes back after Not now, the weekly check-in
 * saves before every step is answered, Excused moves a step, the smaller
 * offer stops swapping the step, any state uses a guilt word, or the
 * dashboard loses the card's host after today's ayah.
 *
 * Run: node test/my-path-card.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

global.window = global;
var _store = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(_store, k) ? _store[k] : null; },
  setItem: function (k, v) { _store[k] = String(v); },
  removeItem: function (k) { delete _store[k]; }
};
global.document = { getElementById: function () { return null; } };
global.escapeHtml = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
global.uiIcon = function (name) { return '<i data-icon="' + name + '"></i>'; };
var _views = [];
global.switchView = function (name) { _views.push(name); };

function load(rel) { (0, eval)(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')); }
load('js/i18n/strings-en.js');
load('js/i18n/strings-en-path.js');
load('js/salah/salah-phrases.js');
load('js/salah/salah-lessons.js');
load('js/data-core/daily-ayah.js');
load('js/data-core/review-schedule.js');
load('js/data-core/salah-track.js');
load('js/path/path-steps.js');
load('js/path/path-rules.js');
load('js/path/path-store.js');
load('js/ui/my-path-check-ui.js');
load('js/ui/my-path-ui.js');
load('js/ui/my-path-card.js');

var host;
var passed = 0;
var failed = 0;
function test(name, fn) {
  _store = {};
  _views = [];
  host = { hidden: false, innerHTML: '', onclick: null };
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
function esc(s) { return escapeHtml(s); }
function click(action, attrs) {
  attrs = attrs || {};
  var el = { getAttribute: function (k) { return k === 'data-action' ? action : attrs[k] || null; } };
  host.onclick({ target: { closest: function () { return el; } } });
}
function daysAgo(n) {
  var d = new Date();
  d.setDate(d.getDate() - n);
  return dailyAyahDateKey(d);
}
/** Save a path (Ramadan answered, so the season never matters) taken n days ago. */
function savePath(answers, n) {
  answers.ramadan = 'all';
  saveMyPath(myPathBuild(answers, daysAgo(n || 0)));
}
function render() { renderMyPathCard(host); return host.innerHTML; }
var GUILT = /missed|failed|behind|!/i;
// p-five (obligation) and q-daily are active.
var TWO_ACTIVE = { five: 'most' };

console.log('my-path-card');

test('invitation before the self-check', function () {
  var html = render();
  assert.strictEqual(host.hidden, false);
  assert.ok(html.indexOf(esc(t('path.card.invite'))) >= 0);
  assert.ok(!GUILT.test(html));
  click('start');
  assert.deepStrictEqual(_views, ['my-path-check']);
});

test('the invitation Start is a secondary button, leaving Home one gold action', function () {
  var html = render();
  assert.ok(/class="btn btn-sm btn-outline" data-action="start"/.test(html), html);
});

test('not now hides it for good', function () {
  render();
  click('not-now');
  assert.strictEqual(host.hidden, true);
  render();
  assert.strictEqual(host.hidden, true);
});

test('this week lists the active steps and the next lesson', function () {
  savePath(TWO_ACTIVE);
  var html = render();
  assert.strictEqual(host.hidden, false);
  assert.ok(html.indexOf(esc(t('path.step.p-five'))) >= 0);
  assert.ok(html.indexOf(esc(t('path.step.q-daily'))) >= 0);
  assert.ok(/data-action="lesson" data-track="salah" data-lesson="s1-1"/.test(html));
  assert.ok(html.indexOf('data-action="open"') >= 0);
  assert.ok(!GUILT.test(html));
  click('open');
  assert.deepStrictEqual(_views, ['my-path']);
});

test('check-in appears after 7 days and saves once every step is answered', function () {
  savePath(TWO_ACTIVE, 6);
  assert.ok(render().indexOf('data-action="checkin"') < 0, 'not yet at 6 days');
  savePath(TWO_ACTIVE, 7);
  var html = render();
  assert.ok(html.indexOf('data-step="p-five" data-result="mostly"') >= 0);
  assert.ok(!GUILT.test(html));
  click('checkin', { 'data-step': 'p-five', 'data-result': 'mostly' });
  assert.strictEqual(loadMyPath().lastCheckIn, daysAgo(7), 'nothing saved after one answer');
  click('checkin', { 'data-step': 'q-daily', 'data-result': 'sometimes' });
  var saved = loadMyPath();
  assert.strictEqual(saved.lastCheckIn, daysAgo(0));
  assert.strictEqual(saved.steps['p-five'].mostly, 1);
  assert.ok(host.innerHTML.indexOf('data-action="checkin"') < 0, 'back to this week');
});

test('check-in answers sit in an even grid, so none wraps alone at phone width', function () {
  savePath(TWO_ACTIVE, 7);
  var rows = render().match(/<div class="my-path-checkin-actions">/g) || [];
  assert.strictEqual(rows.length, 2, 'one grid row per active step');
  var css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.ok(/\.my-path-checkin-actions\s*\{[^}]*display:\s*grid[^}]*minmax\(/.test(css), 'the grid fills columns evenly');
});

test('excused keeps the step', function () {
  savePath(TWO_ACTIVE, 7);
  render();
  click('checkin', { 'data-step': 'p-five', 'data-result': 'excused' });
  click('checkin', { 'data-step': 'q-daily', 'data-result': 'excused' });
  var saved = loadMyPath();
  assert.ok(!saved.steps['p-five'], 'no counters moved');
  assert.deepStrictEqual(myPathActive(saved, false), ['p-five', 'q-daily']);
});

test('three not-yets show the smaller offer; accepting swaps the active step', function () {
  savePath(TWO_ACTIVE);
  var state = loadMyPath();
  state.steps['p-five'] = { mostly: 0, notYet: 3, small: false };
  saveMyPath(state);
  var html = render();
  assert.ok(html.indexOf(esc(t('path.step.p-five-one'))) >= 0);
  assert.ok(html.indexOf('data-action="accept-smaller"') >= 0 && html.indexOf('data-action="keep-step"') >= 0);
  assert.ok(!GUILT.test(html));
  click('accept-smaller');
  assert.deepStrictEqual(myPathActive(loadMyPath(), false), ['p-five-one', 'q-daily']);
});

test('keeping the step clears the offer', function () {
  savePath(TWO_ACTIVE);
  var state = loadMyPath();
  state.steps['p-five'] = { mostly: 0, notYet: 3, small: false };
  saveMyPath(state);
  render();
  click('keep-step');
  assert.ok(host.innerHTML.indexOf('data-action="accept-smaller"') < 0);
});

test('card with nothing active', function () {
  var all = {};
  MY_PATH_QUESTIONS.forEach(function (q) { all[q.id] = q.options[0].id; });
  savePath(all);
  var html = render();
  assert.ok(html.indexOf(esc(t('path.allDone'))) >= 0);
  assert.ok(html.indexOf('data-action="open"') >= 0);
  assert.ok(!GUILT.test(html));
});

test('retake line after 45 days, and later hides it', function () {
  savePath(TWO_ACTIVE, 45);
  var state = loadMyPath();
  state.lastCheckIn = daysAgo(0);
  saveMyPath(state);
  var html = render();
  assert.ok(html.indexOf(esc(t('path.card.retake'))) >= 0);
  assert.ok(!GUILT.test(html));
  click('retake-later');
  assert.ok(host.innerHTML.indexOf(esc(t('path.card.retake'))) < 0);
});

test('dashboard has the host after today’s ayah', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'js/ui/dashboard.js'), 'utf8');
  var ayah = src.indexOf('<div id="db-daily-ayah" hidden></div>');
  var host = src.indexOf('<div id="db-my-path" hidden></div>');
  assert.ok(ayah >= 0 && host > ayah, 'host follows the ayah card');
  assert.ok(src.indexOf("renderMyPathCard(document.getElementById('db-my-path'))") > src.indexOf('renderDailyAyahCard('));
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
