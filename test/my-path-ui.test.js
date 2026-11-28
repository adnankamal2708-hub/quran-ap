#!/usr/bin/env node
/**
 * my-path-ui.test.js — The My path self-check (js/ui/my-path-check-ui.js).
 *
 * Fails if a question loses an option or its count, Back forgets an answer,
 * finishing names a level or saves no path, leaving midway saves anything,
 * or the intro stops saying the answers stay on this phone.
 *
 * Run: node test/my-path-ui.test.js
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
var _view = { innerHTML: '', onclick: null };
var _pathView = { innerHTML: '', onclick: null };
global.document = { getElementById: function (id) {
  return id === 'view-my-path-check' ? _view : id === 'view-my-path' ? _pathView : null;
} };
global.escapeHtml = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
global.uiIcon = function (name) { return '<i data-icon="' + name + '"></i>'; };
var _views = [];
var _calls = [];
global.switchView = function (name) {
  _views.push(name);
  if (name === 'my-path-check') renderMyPathCheck();
  if (name === 'my-path') renderMyPath();
};
global.startSalahLesson = function (id) { _calls.push('salah:' + id); };
global.startQaidaLesson = function (id) { _calls.push('qaida:' + id); };
global.startTajweedLesson = function (id) { _calls.push('tajweed:' + id); };
global._openTrackPath = function (track) { _calls.push('track:' + track); };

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

var passed = 0;
var failed = 0;
function test(name, fn) {
  _store = {};
  _views = [];
  _calls = [];
  _view.innerHTML = '';
  _pathView.innerHTML = '';
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
function esc(s) { return escapeHtml(s); }
function click(action, attrs, view) {
  attrs = attrs || {};
  var el = { getAttribute: function (k) { return k === 'data-action' ? action : attrs[k] || null; } };
  (view || _view).onclick({ target: { closest: function () { return el; } } });
}
/** Save a path from these answers (Ramadan answered, so the season never matters) and open it. */
function openPathWith(answers) {
  answers.ramadan = 'all';
  saveMyPath(myPathBuild(answers, '2026-11-28'));
  openMyPath();
  return _pathView.innerHTML;
}
var WITR_NEXT = { five: 'all', ontime: 'usually', fajrSunnah: 'usually', rawatib: 'usually', witr: 'no' };
function answer(option) { click('answer', { 'data-option': option }); }
var TOTAL = MY_PATH_QUESTIONS.length;

console.log('my-path-ui');

test('intro says answers stay on this phone', function () {
  startMyPathCheck();
  assert.deepStrictEqual(_views, ['my-path-check']);
  assert.ok(_view.innerHTML.indexOf(esc(t('path.check.intro'))) >= 0);
  assert.ok(/this phone/.test(t('path.check.intro')));
  assert.ok(_view.innerHTML.indexOf('data-action="start"') >= 0);
});

test('shows one question with all its options and a count', function () {
  startMyPathCheck();
  click('start');
  var q = MY_PATH_QUESTIONS[0];
  assert.ok(_view.innerHTML.indexOf(esc(t('path.q.' + q.id))) >= 0);
  assert.ok(_view.innerHTML.indexOf(esc(t('path.q.' + MY_PATH_QUESTIONS[1].id))) < 0, 'only one question');
  q.options.forEach(function (o) {
    assert.ok(_view.innerHTML.indexOf('data-option="' + o.id + '"') >= 0, o.id);
    assert.ok(_view.innerHTML.indexOf(esc(t('path.q.' + q.id + '.' + o.id))) >= 0, o.id + ' text');
  });
  assert.ok(_view.innerHTML.indexOf(esc(t('path.check.count', { n: 1, total: TOTAL }))) >= 0);
  assert.ok(_view.innerHTML.indexOf('data-action="prev"') < 0, 'no Back on the first question');
});

test('back returns to the previous question and keeps the answer', function () {
  startMyPathCheck();
  click('start');
  answer('most');
  assert.ok(_view.innerHTML.indexOf(esc(t('path.check.count', { n: 2, total: TOTAL }))) >= 0);
  click('prev');
  assert.ok(_view.innerHTML.indexOf(esc(t('path.q.five'))) >= 0);
  assert.ok(/data-option="most"[^>]*aria-pressed="true"/.test(_view.innerHTML), 'the earlier answer is marked');
});

test('finishing saves a path and shows the start-together title, never a level', function () {
  startMyPathCheck();
  click('start');
  answer('few');
  for (var i = 1; i < TOTAL; i++) answer(MY_PATH_QUESTIONS[i].options[0].id);
  var saved = loadMyPath();
  assert.ok(saved, 'a path is saved');
  assert.strictEqual(saved.answers.five, 'few');
  assert.ok(_view.innerHTML.indexOf(esc(t('path.finish.title'))) >= 0);
  assert.ok(_view.innerHTML.indexOf(esc(t('path.step.p-five-one'))) >= 0, 'the active step is shown');
  assert.ok(_view.innerHTML.indexOf('data-track="salah"') >= 0, 'the next lesson is offered');
  assert.ok(!/level|score/i.test(_view.innerHTML));
  click('home');
  assert.strictEqual(_views[_views.length - 1], 'dashboard');
});

test('leaving midway saves nothing', function () {
  startMyPathCheck();
  click('start');
  answer('all'); answer('usually'); answer('usually');
  switchView('dashboard');
  assert.strictEqual(loadMyPath(), null);
});

test('current step shows why, sources and lesson buttons', function () {
  var html = openPathWith({ five: 'few' });
  assert.deepStrictEqual(_views, ['my-path']);
  assert.ok(html.indexOf(esc(t('path.step.p-five-one'))) >= 0);
  assert.ok(html.indexOf(esc(t('path.step.p-five-one.why'))) >= 0);
  assert.ok(html.indexOf(esc(t('path.step.p-five-one.src'))) >= 0);
  assert.ok(/data-action="lesson" data-track="salah" data-lesson="s1-1"/.test(html));
  assert.ok(html.indexOf(esc(t('path.area.prayer'))) >= 0, 'area heading');
});

test('witr shows its madhab note', function () {
  var html = openPathWith(WITR_NEXT);
  assert.ok(html.indexOf(esc(t('path.step.p-witr.madhab'))) >= 0);
  assert.ok(html.indexOf(esc(t('path.step.p-five'))) >= 0, 'done steps are listed');
});

test('review note shows until reviewed', function () {
  assert.ok(openPathWith({ five: 'few' }).indexOf(esc(t('path.review'))) >= 0);
  MY_PATH_SCHOLAR_REVIEWED = true;
  try { assert.ok(openPathWith({ five: 'few' }).indexOf(esc(t('path.review'))) < 0); }
  finally { MY_PATH_SCHOLAR_REVIEWED = false; }
});

test('lesson button opens the salah lesson', function () {
  openPathWith({ five: 'few' });
  click('lesson', { 'data-track': 'salah', 'data-lesson': 's1-1' }, _pathView);
  assert.deepStrictEqual(_calls, ['salah:s1-1']);
});

test('track-only link opens the track path', function () {
  openMyPathLink({ track: 'words' });
  openMyPathLink({ track: 'qaida', lesson: 'q1' });
  assert.deepStrictEqual(_calls, ['track:words', 'qaida:q1']);
});

test('no padlocks', function () {
  var html = openPathWith({ five: 'few' });
  assert.ok(html.indexOf('data-icon="lock"') < 0);
  assert.ok(!/level|score/i.test(html.replace(/<[^>]*>/g, ' ')), 'no level in the visible text');
});

test('retake starts the self-check', function () {
  openPathWith({ five: 'few' });
  click('retake', {}, _pathView);
  assert.strictEqual(_views[_views.length - 1], 'my-path-check');
});

test('all done says keep going', function () {
  var all = {};
  MY_PATH_QUESTIONS.forEach(function (q) { all[q.id] = q.options[0].id; });
  var html = openPathWith(all);
  assert.ok(html.indexOf(esc(t('path.allDone'))) >= 0);
});

test('only finished salah lessons count as done', function () {
  assert.strictEqual(myPathLessonDone({ track: 'words' }), false);
  assert.strictEqual(myPathLessonDone({ track: 'salah', lesson: 's1-1' }), false);
});

test('both views are registered so they can show', function () {
  function src(rel) { return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'); }
  var setViewList = /var views = \[([^\]]*)\]/.exec(src('js/ui/dom-helpers.js'))[1];
  var validation = src('js/validation.js');
  var routes = /VALID_ROUTES = \[([^\]]*)\]/.exec(validation)[1];
  ['my-path-check', 'my-path'].forEach(function (name) {
    assert.ok(setViewList.indexOf("'" + name + "'") >= 0, 'setView shows ' + name);
    assert.ok(routes.indexOf("'" + name + "'") >= 0, 'valid route ' + name);
    assert.ok(validation.indexOf("'" + name + "': 'view-" + name + "'") >= 0, 'route view ' + name);
  });
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
