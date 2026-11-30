#!/usr/bin/env node
/**
 * milestones.test.js — js/milestones.js: which milestones a learner has
 * reached, and the next one in each area.
 *
 * Run: node test/milestones.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

var _storage = {};
global.localStorage = {
  getItem: function(k) { return _storage[k] !== undefined ? _storage[k] : null; },
  setItem: function(k, v) { _storage[k] = String(v); },
  removeItem: function(k) { delete _storage[k]; },
};
global.window = {};

var m = {};
function reset() {
  _storage = {};
  m = { lessons: 0, lessonTotal: 10, coverage: 0, mastered: 0, roots: 0, surahs: 0, levels: 0, streak: 0, reviews: 0 };
}
reset();
global.getCompletedFoundationLessonCount = function() { return m.lessons; };
global.getFoundationLessonCount = function() { return m.lessonTotal; };
global.calculateCoverage = function() { return { coveragePercent: m.coverage }; };
global.getRootFamilyMastery = function() { return { fullyMasteredRoots: m.roots, totalRoots: 627 }; };
global.getCompletedSurahCount = function() { return m.surahs; };
global.getCompletedDifficultyLevelCount = function() { return m.levels; };
global.loadStreakData = function() { return { streak: m.streak }; };
global.window.__srs = { getStats: function() { return { mastered: m.mastered, totalReviews: m.reviews }; } };

eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'milestones.js'), 'utf8'));
var api = global.window.__milestones;

var KEY = 'quran_analytics_achievements';
function stored() { return JSON.parse(localStorage.getItem(KEY) || '{}'); }
function ids(list) { return list.map(function(x) { return x.id; }); }
function nextFor(area) { return api.get().next.filter(function(n) { return n.area === area; })[0]; }

var passed = 0, failed = 0;
function test(name, fn) {
  try { reset(); fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('milestones');

test('nothing is reached for a new learner', function() {
  assert.deepStrictEqual(api.check(), []);
  assert.deepStrictEqual(api.get().reached, []);
});

test('check() stores what was reached, with today\'s date', function() {
  m.lessons = 1; m.mastered = 12;
  var got = ids(api.check()).sort();
  assert.deepStrictEqual(got, ['foundation_first', 'mastery_10']);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(stored().mastery_10.date));
  assert.deepStrictEqual(api.check(), [], 'not reached twice');
});

test('titles say the milestone plainly', function() {
  m.lessons = 10; m.streak = 7; m.reviews = 1000; m.coverage = 10; m.roots = 5; m.surahs = 1;
  api.check();
  var titles = api.get().reached.map(function(r) { return r.title; });
  ['Foundation Course finished', '7 days in a row', '1,000 reviews', "10% of the Quran's words",
    '5 root families mastered', 'First surah studied'].forEach(function(t) {
    assert.ok(titles.indexOf(t) >= 0, t + ' in ' + titles.join(' | '));
  });
  titles.forEach(function(t) { assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(t), 'no emoji: ' + t); });
});

test('the next step in each area shows where the learner is', function() {
  m.mastered = 16; m.roots = 3; m.coverage = 3.8; m.reviews = 154; m.lessons = 1;
  api.check();
  assert.deepStrictEqual(
    [nextFor('mastery').current, nextFor('mastery').target, nextFor('mastery').label], [16, 50, 'Words mastered']);
  assert.deepStrictEqual([nextFor('root').current, nextFor('root').target], [3, 5]);
  assert.deepStrictEqual([nextFor('coverage').current, nextFor('coverage').target, nextFor('coverage').unit], [3.8, 10, '%']);
  assert.deepStrictEqual([nextFor('review').current, nextFor('review').target], [154, 500]);
  assert.strictEqual(nextFor('foundation').target, 5);
});

test('an area with every milestone reached has no next step', function() {
  m.surahs = 1;
  api.check();
  assert.strictEqual(nextFor('surah'), undefined);
});

test('the Foundation finish line follows the course length', function() {
  m.lessons = 5; m.lessonTotal = 12;
  api.check();
  assert.strictEqual(nextFor('foundation').target, 12);
});

test('one earned under the old rules that no longer holds is hidden, not deleted', function() {
  localStorage.setItem(KEY, JSON.stringify({ coverage_10: { date: '2026-07-15' }, root_5: { date: '2026-07-15' } }));
  m.coverage = 3.8; m.roots = 3;
  assert.deepStrictEqual(ids(api.get().reached), []);
  assert.ok(stored().coverage_10, 'stays stored, so a cloud merge cannot bring it back as new');
  assert.strictEqual(nextFor('coverage').target, 10, 'shows as the next step instead');
});

test('one earned under the old rules that still holds is kept, even if it lapses later', function() {
  localStorage.setItem(KEY, JSON.stringify({ root_5: { date: '2026-07-15' } }));
  m.roots = 5;
  assert.deepStrictEqual(ids(api.get().reached), ['root_5']);
  m.roots = 4;
  assert.deepStrictEqual(ids(api.get().reached), ['root_5'], 'confirmed once, then permanent');
});

test('one reached after this change stays reached when a word lapses', function() {
  localStorage.setItem(KEY, JSON.stringify({ mastery_10: { date: '2026-12-02' } }));
  m.mastered = 8;
  assert.deepStrictEqual(ids(api.get().reached), ['mastery_10']);
});

test('retired ones (quiz accuracy, the duplicate 7-day one) are not shown', function() {
  localStorage.setItem(KEY, JSON.stringify({
    quiz_perfect: { date: '2026-12-02' }, quiz_10: { date: '2026-12-02' }, consistency_7: { date: '2026-12-02' } }));
  assert.deepStrictEqual(api.get().reached, []);
});

test('reached are listed newest first', function() {
  localStorage.setItem(KEY, JSON.stringify({ foundation_first: { date: '2026-12-02' }, review_100: { date: '2026-12-09' } }));
  assert.deepStrictEqual(ids(api.get().reached), ['review_100', 'foundation_first']);
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
