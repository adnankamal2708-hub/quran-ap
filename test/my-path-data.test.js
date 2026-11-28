#!/usr/bin/env node
/**
 * my-path-data.test.js — My path habit steps, questions and their text
 * (js/path/path-steps.js, js/i18n/strings-en-path.js).
 *
 * Fails if a step or question loses its text or source, the areas change
 * order, a smaller step does not point back, a lesson link names a missing
 * track or Salah lesson, or any path text names a level or shouts.
 *
 * Run: node test/my-path-data.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

global.window = globalThis;
function load(rel) { (0, eval)(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')); }
load('js/i18n/strings-en.js');
load('js/i18n/strings-en-path.js');
load('js/salah/salah-phrases.js');
load('js/salah/salah-lessons.js');
load('js/data-core/tracks.js');
load('js/path/path-steps.js');

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}
function allSteps() {
  var out = [];
  MY_PATH_AREAS.forEach(function (a) { out = out.concat(a.steps); });
  return out;
}
function has(key) { return t(key) !== key; }

console.log('my-path-data');

test('areas and order', function () {
  assert.deepStrictEqual(MY_PATH_AREAS.map(function (a) { return a.id; }), ['prayer', 'quran', 'dhikr', 'fasting']);
  assert.strictEqual(allSteps().length, 14);
  assert.strictEqual(Object.keys(MY_PATH_SMALLER).length, 7);
  assert.strictEqual(MY_PATH_QUESTIONS.length, 14);
});

test('every step and smaller step has its strings', function () {
  var ids = allSteps().map(function (s) { return s.id; }).concat(Object.keys(MY_PATH_SMALLER));
  ids.forEach(function (id) {
    ['', '.why', '.src'].forEach(function (k) { assert.ok(has('path.step.' + id + k), 'path.step.' + id + k); });
    assert.ok(/\d/.test(t('path.step.' + id + '.src')), id + ' source has a reference number');
  });
});

test('every step.q is a question and every question is used once', function () {
  var qids = MY_PATH_QUESTIONS.map(function (q) { return q.id; });
  var used = allSteps().map(function (s) { return s.q; });
  used.forEach(function (q) { assert.ok(qids.indexOf(q) >= 0, q); });
  assert.deepStrictEqual(used.slice().sort(), qids.slice().sort());
});

test('every smaller id exists and points back', function () {
  var withSmaller = allSteps().filter(function (s) { return s.smaller; });
  assert.strictEqual(withSmaller.length, 7);
  withSmaller.forEach(function (s) {
    assert.ok(MY_PATH_SMALLER[s.smaller], s.smaller);
    assert.strictEqual(MY_PATH_SMALLER[s.smaller].of, s.id);
  });
});

test('every question ends with skip, has exactly one ok option, and has its strings', function () {
  MY_PATH_QUESTIONS.forEach(function (q) {
    var last = q.options[q.options.length - 1];
    assert.deepStrictEqual(last, { id: 'skip', ok: false, small: false }, q.id);
    assert.strictEqual(q.options.filter(function (o) { return o.ok; }).length, 1, q.id);
    assert.ok(has('path.q.' + q.id), 'path.q.' + q.id);
    q.options.forEach(function (o) { assert.ok(has('path.q.' + q.id + '.' + o.id), 'path.q.' + q.id + '.' + o.id); });
  });
});

test('lesson links name real tracks and real Salah lessons', function () {
  allSteps().forEach(function (s) {
    s.lessons.forEach(function (l) {
      assert.ok(TRACK_IDS.indexOf(l.track) >= 0, s.id + ' ' + l.track);
      if (l.track === 'salah' && l.lesson) assert.ok(getSalahLesson(l.lesson), s.id + ' ' + l.lesson);
    });
  });
});

test('obligations and the Ramadan season are where the design puts them', function () {
  var ob = allSteps().filter(function (s) { return s.obligation; }).map(function (s) { return s.id; });
  assert.deepStrictEqual(ob, ['p-five', 'p-ontime', 'f-ramadan']);
  var season = allSteps().filter(function (s) { return s.season; });
  assert.deepStrictEqual(season.map(function (s) { return s.id + ':' + s.season; }), ['f-ramadan:ramadan']);
  assert.strictEqual(MY_PATH_SCHOLAR_REVIEWED, false);
});

test('no level words', function () {
  Object.keys(STRINGS.en).filter(function (k) { return k.indexOf('path.') === 0; }).forEach(function (k) {
    assert.ok(!/\b(level|beginner|advanced|score|rank)\b|!/i.test(STRINGS.en[k]), k + ': ' + STRINGS.en[k]);
  });
});

test('small answers only where the step has a smaller version', function () {
  allSteps().forEach(function (s) {
    var q = MY_PATH_QUESTIONS.filter(function (x) { return x.id === s.q; })[0];
    var hasSmall = q.options.some(function (o) { return o.small; });
    assert.strictEqual(hasSmall, !!s.smaller, s.id);
  });
});

test('p-witr has a madhab note', function () {
  assert.ok(has('path.step.p-witr.madhab'));
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
