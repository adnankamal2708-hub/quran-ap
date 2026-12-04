#!/usr/bin/env node
/**
 * my-path-rules.test.js — My path rules (js/path/path-rules.js) and the
 * on-device store (js/path/path-store.js).
 *
 * Fails if answers start the learner on the wrong steps, obligations stop
 * coming first, a check-in moves a step the wrong way, the Ramadan season
 * or the check-in and retake timing drift, or the store keeps bad data.
 *
 * Run: node test/my-path-rules.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

global.window = globalThis;
var _store = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(_store, k) ? _store[k] : null; },
  setItem: function (k, v) { _store[k] = String(v); },
  removeItem: function (k) { delete _store[k]; }
};
function load(rel) { (0, eval)(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')); }
load('js/path/path-steps.js');
load('js/path/path-rules.js');
load('js/path/path-store.js');

var passed = 0;
var failed = 0;
function test(name, fn) {
  _store = {};
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

var TODAY = '2026-11-28';
/** Every question answered with its ok option, then the given overrides. */
function answers(overrides) {
  var a = {};
  MY_PATH_QUESTIONS.forEach(function (q) {
    a[q.id] = q.options.filter(function (o) { return o.ok; })[0].id;
  });
  Object.keys(overrides || {}).forEach(function (k) { a[k] = overrides[k]; });
  return a;
}
function checkInTimes(state, id, result, n) {
  for (var i = 0; i < n; i++) { var r = {}; r[id] = result; state = myPathCheckIn(state, r, TODAY); }
  return state;
}

console.log('my-path-rules');

test('build', function () {
  var s = myPathBuild(answers({ five: 'most' }), TODAY);
  assert.deepStrictEqual(myPathActive(s, false), ['p-five']);
  assert.strictEqual(s.version, 1);
  assert.strictEqual(s.takenAt, TODAY);
  assert.strictEqual(s.lastCheckIn, TODAY);
});

test('build small', function () {
  var s = myPathBuild(answers({ five: 'few' }), TODAY);
  assert.deepStrictEqual(myPathActive(s, false), ['p-five-one']);
});

test('obligation first', function () {
  var s = myPathBuild({ five: 'all', ontime: 'rarely', read: 'rarely' }, TODAY);
  assert.deepStrictEqual(myPathActive(s, false), ['p-ontime', 'q-daily-ayah']);
});

test('ramadan in season', function () {
  var s = myPathBuild(answers({ five: 'most', ramadan: 'notYet' }), TODAY);
  assert.deepStrictEqual(myPathActive(s, true), ['p-five', 'f-ramadan']);
  assert.deepStrictEqual(myPathActive(s, false), ['p-five']);
});

test('all satisfied → no active steps', function () {
  var s = myPathBuild(answers(), TODAY);
  assert.deepStrictEqual(myPathActive(s, true), []);
  assert.strictEqual(myPathCurrent(s, 'prayer', true), null);
});

test('skip is gentlest', function () {
  var all = {};
  MY_PATH_QUESTIONS.forEach(function (q) { all[q.id] = 'skip'; });
  var s = myPathBuild(all, TODAY);
  assert.deepStrictEqual(myPathActive(s, false), ['p-five', 'q-daily']);
  assert.strictEqual(myPathCurrent(s, 'fasting', false).id, 'f-mon-thu');
  assert.strictEqual(myPathCurrent(s, 'fasting', true).id, 'f-ramadan');
});

test('two mostly completes a step', function () {
  var s = myPathBuild(answers({ five: 'most' }), TODAY);
  s = checkInTimes(s, 'p-five', 'mostly', 1);
  assert.strictEqual(s.done['p-five'], undefined);
  s = checkInTimes(s, 'p-five', 'mostly', 1);
  assert.strictEqual(s.done['p-five'], true);
  assert.deepStrictEqual(myPathActive(s, false), []);
});

test('small step completes then returns to full step', function () {
  var s = myPathBuild(answers({ read: 'rarely' }), TODAY);
  assert.deepStrictEqual(myPathActive(s, false), ['q-daily-ayah']);
  s = checkInTimes(s, 'q-daily-ayah', 'mostly', 2);
  assert.deepStrictEqual(myPathActive(s, false), ['q-daily']);
  assert.deepStrictEqual(s.steps['q-daily'], { mostly: 0, notYet: 0, small: false });
  assert.strictEqual(s.done['q-daily'], undefined);
});

test('excused changes nothing', function () {
  var s = myPathBuild(answers({ five: 'most' }), '2026-11-01');
  s = checkInTimes(s, 'p-five', 'notYet', 1);
  var before = JSON.parse(JSON.stringify(s));
  var after = myPathCheckIn(s, { 'p-five': 'excused' }, '2026-11-08');
  before.lastCheckIn = '2026-11-08';
  assert.deepStrictEqual(after, before);
});

test('sometimes resets notYet', function () {
  var s = myPathBuild(answers({ five: 'most' }), TODAY);
  s = checkInTimes(s, 'p-five', 'notYet', 2);
  s = checkInTimes(s, 'p-five', 'sometimes', 1);
  assert.strictEqual(s.steps['p-five'].notYet, 0);
});

test('three notYet → offer, accept → small active, keep → notYet 0', function () {
  var s = myPathBuild(answers({ rawatib: 'sometimes' }), TODAY);
  s = checkInTimes(s, 'p-rawatib', 'notYet', 2);
  assert.strictEqual(myPathSmallerOffer(s, false), null);
  s = checkInTimes(s, 'p-rawatib', 'notYet', 1);
  assert.strictEqual(myPathSmallerOffer(s, false), 'p-rawatib');
  var accepted = myPathAcceptSmaller(s, 'p-rawatib');
  assert.deepStrictEqual(myPathActive(accepted, false), ['p-rawatib-one']);
  assert.deepStrictEqual(accepted.steps['p-rawatib'], { mostly: 0, notYet: 0, small: true });
  assert.strictEqual(myPathSmallerOffer(accepted, false), null);
  var kept = myPathKeepStep(s, 'p-rawatib');
  assert.strictEqual(kept.steps['p-rawatib'].notYet, 0);
  assert.strictEqual(myPathSmallerOffer(kept, false), null);
});

test('no smaller → no offer', function () {
  var s = myPathBuild(answers({ fajrSunnah: 'no' }), TODAY);
  s = checkInTimes(s, 'p-fajr-sunnah', 'notYet', 3);
  assert.strictEqual(myPathSmallerOffer(s, false), null);
});

test('check-in due', function () {
  var s = myPathBuild(answers({ five: 'most' }), '2026-11-01');
  assert.strictEqual(myPathCheckInDue(s, '2026-11-07'), false);
  assert.strictEqual(myPathCheckInDue(s, '2026-11-08'), true);
});

test('check-in after 5 weeks is one check-in', function () {
  var s = myPathBuild(answers({ five: 'most' }), '2026-10-01');
  s = myPathCheckIn(s, { 'p-five': 'mostly' }, '2026-11-05');
  assert.strictEqual(s.lastCheckIn, '2026-11-05');
  assert.strictEqual(s.steps['p-five'].mostly, 1);
  assert.strictEqual(myPathCheckInDue(s, '2026-11-05'), false);
});

test('retake due at 45 days; dismissing pushes it out 45 more', function () {
  var s = myPathBuild(answers(), '2026-01-01');
  assert.strictEqual(myPathRetakeDue(s, '2026-02-14'), false);
  assert.strictEqual(myPathRetakeDue(s, '2026-02-15'), true);
  s.retakeDismissedAt = '2026-02-15';
  assert.strictEqual(myPathRetakeDue(s, '2026-03-31'), false);
  assert.strictEqual(myPathRetakeDue(s, '2026-04-01'), true);
});

test('hijri unavailable → not in season', function () {
  var real = Intl.DateTimeFormat;
  Intl.DateTimeFormat = function () { throw new Error('no calendar'); };
  try {
    assert.strictEqual(myPathHijri(new Date(2026, 1, 20)), null);
  } finally { Intl.DateTimeFormat = real; }
  assert.strictEqual(myPathInSeason(null), false);
});

test('hijri reads the Islamic calendar', function () {
  // 1 Ramadan 1447 is 18 February 2026 (Umm al-Qura).
  assert.deepStrictEqual(myPathHijri(new Date(2026, 1, 18, 12)), { month: 9, day: 1 });
});

test('in season boundaries', function () {
  assert.strictEqual(myPathInSeason({ month: 8, day: 14 }), false);
  assert.strictEqual(myPathInSeason({ month: 8, day: 15 }), true);
  assert.strictEqual(myPathInSeason({ month: 9, day: 30 }), true);
  assert.strictEqual(myPathInSeason({ month: 10, day: 1 }), false);
});

test('store round-trip', function () {
  assert.strictEqual(loadMyPath(), null);
  var s = myPathBuild(answers({ five: 'most' }), TODAY);
  saveMyPath(s);
  var loaded = loadMyPath();
  assert.strictEqual(typeof loaded.savedAt, 'number', 'saving stamps savedAt for sync');
  delete loaded.savedAt;
  assert.deepStrictEqual(loaded, s);
  assert.strictEqual(s.savedAt, undefined, 'the caller state is not changed');
  clearMyPath();
  assert.strictEqual(loadMyPath(), null);
});

test('store ignores bad JSON and other versions', function () {
  localStorage.setItem(MY_PATH_KEY, '{not json');
  assert.strictEqual(loadMyPath(), null);
  localStorage.setItem(MY_PATH_KEY, JSON.stringify({ version: 2, takenAt: TODAY }));
  assert.strictEqual(loadMyPath(), null);
  localStorage.setItem(MY_PATH_KEY, JSON.stringify({ version: 1 }));
  assert.strictEqual(loadMyPath(), null);
});

test('dismissed invite is not a path', function () {
  assert.strictEqual(myPathDismissed(), false);
  dismissMyPathInvite();
  assert.strictEqual(loadMyPath(), null);
  assert.strictEqual(myPathDismissed(), true);
});

test('checkIn does not mutate input', function () {
  var s = myPathBuild(answers({ five: 'most' }), TODAY);
  var copy = JSON.stringify(s);
  myPathCheckIn(s, { 'p-five': 'mostly' }, '2026-12-05');
  myPathAcceptSmaller(s, 'p-five');
  myPathKeepStep(s, 'p-five');
  assert.strictEqual(JSON.stringify(s), copy);
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
