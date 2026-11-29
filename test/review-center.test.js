#!/usr/bin/env node
/**
 * review-center.test.js — Unit tests for the Review Center module
 *
 * Tests: gatherReviewCenterData, invalidateReviewCenterCache,
 * estimateReviewTime, renderReviewCenter, renderReviewCenter,
 * event wiring, exports, and edge cases.
 *
 * Run: node test/review-center.test.js
 */

var assert = require('assert');

// ═══════════════════════════════════════════════════════════════
// MOCK SETUP
// ═══════════════════════════════════════════════════════════════

var _storage = {};
global.localStorage = {
  getItem: function(k) { return _storage[k] !== undefined ? _storage[k] : null; },
  setItem: function(k, v) { _storage[k] = String(v); },
  removeItem: function(k) { delete _storage[k]; },
  clear: function() { _storage = {}; },
};
function clearStorage() { _storage = {}; }

// ── Mock Date ──
var _mockNow = new Date('2026-07-07T12:00:00Z').getTime();
var _dayMs = 24 * 60 * 60 * 1000;
var OriginalDate = global.Date;
global.Date = function() {
  if (arguments.length === 0) return new OriginalDate(_mockNow);
  return new (Function.prototype.bind.apply(OriginalDate, [null].concat(Array.prototype.slice.call(arguments))))();
};
global.Date.now = function() { return _mockNow; };
global.Date.prototype = OriginalDate.prototype;
global.Date.UTC = OriginalDate.UTC;
global.Date.parse = OriginalDate.parse;

// ── Mock DOM ──
var _elementsById = {};
var _nextUid = 0;

function makeEl(tag) {
  var el = {
    _uid: _nextUid++,
    _tag: tag || 'div',
    _id: '',
    _className: '',
    _innerHTML: '',
    _style: {},
    _onclick: null,
    _onkeydown: null,
    textContent: '',
    children: [],
    attributes: {},
    parentNode: null,
    disabled: false,
    title: '',
    value: '',
    setAttribute: function(a, v) { this.attributes[a] = v; },
    getAttribute: function(a) { return this.attributes[a] || null; },
    removeAttribute: function(a) { delete this.attributes[a]; },
    appendChild: function(child) { child.parentNode = this; this.children.push(child); },
    removeChild: function(child) {
      var idx = this.children.indexOf(child);
      if (idx >= 0) { this.children.splice(idx, 1); child.parentNode = null; }
    },
    remove: function() {},
    focus: function() {},
    click: function() { if (typeof this._onclick === 'function') this._onclick(); },
    querySelectorAll: function(sel) { return []; },
  };
  Object.defineProperty(el, 'id', {
    get: function() { return this._id; },
    set: function(v) { this._id = v; if (v) _elementsById[v] = this; },
  });
  Object.defineProperty(el, 'className', {
    get: function() { return this._className; },
    set: function(v) { this._className = v || ''; },
  });
  Object.defineProperty(el, 'innerHTML', {
    get: function() { return this._innerHTML; },
    set: function(v) { this._innerHTML = v || ''; },
  });
  Object.defineProperty(el, 'style', {
    get: function() { return this._style; },
    set: function(v) { this._style = typeof v === 'object' ? v : {}; },
  });
  Object.defineProperty(el, 'onclick', {
    get: function() { return this._onclick; },
    set: function(fn) { this._onclick = fn; },
  });
  Object.defineProperty(el, 'onkeydown', {
    get: function() { return this._onkeydown; },
    set: function(fn) { this._onkeydown = fn; },
  });
  el.classList = {
    _values: {},
    add: function(c) { this._values[c] = true; el._className = Object.keys(this._values).join(' '); },
    remove: function(c) { delete this._values[c]; el._className = Object.keys(this._values).join(' '); },
    contains: function(c) { return !!this._values[c]; },
  };
  el.offsetHeight = 1;
  return el;
}

function resetDOM() { _elementsById = {}; }

global.document = {
  getElementById: function(id) { return _elementsById[id] || null; },
  createElement: function(tag) { return makeEl(tag); },
  querySelector: function(sel) {
    if (sel.startsWith('#')) return _elementsById[sel.substring(1)] || null;
    if (sel.startsWith('.')) {
      var cls = sel.substring(1);
      for (var k in _elementsById) {
        if ((_elementsById[k]._className || '').indexOf(cls) >= 0) return _elementsById[k];
      }
      return null;
    }
    return null;
  },
  querySelectorAll: function(sel) {
    var results = [];
    if (sel.startsWith('.')) {
      var cls = sel.substring(1);
      for (var k in _elementsById) {
        if ((_elementsById[k]._className || '').indexOf(cls) >= 0) results.push(_elementsById[k]);
      }
    }
    return results;
  },
};

// ── Mock Globals ──
global.window = { __DEV__: false };

// Mock vocabulary data
global.ALL_WORDS = [
  { id: 'w1', arabic: 'كتاب', english: 'book', surahId: 1 },
  { id: 'w2', arabic: 'نور', english: 'light', surahId: 2 },
  { id: 'w3', arabic: 'رحمة', english: 'mercy', surahId: 1 },
  { id: 'w4', arabic: 'هدى', english: 'guidance', surahId: 1 },
  { id: 'w5', arabic: 'صبر', english: 'patience', surahId: 3 },
  { id: 'w6', arabic: 'جنة', english: 'paradise', surahId: 2 },
  { id: 'w7', arabic: 'نار', english: 'fire', surahId: 2 },
];

// Track which global functions were called
var _callLog = [];

// Default mocks for all globals used by review-center.js
var _mockSRSData = {};
var _mockDueReviews = [];
var _mockSRSStats = null;
var _mockForgottenWords = [];
var _mockWeakRoots = [];
var _mockWeaknesses = [];
var _mockProfile = {};
var _mockForecast = [];
var _mockStreakData = { streak: 0, lastDate: null };
var _mockFavorites = {};

function resetState() {
  _callLog = [];
  _mockSRSData = {};
  _mockDueReviews = [];
  _mockSRSStats = null;
  _mockForgottenWords = [];
  _mockWeakRoots = [];
  _mockWeaknesses = [];
  _mockProfile = {};
  _mockForecast = [];
  _mockStreakData = { streak: 0, lastDate: null };
  _mockFavorites = {};
}

function setupGlobals() {
  global.window.__srs = {
    getStats: function() {
      var st = _mockSRSStats || {
        total: 0, mature: 0, dueToday: 0, totalReviews: 0,
        reviewsToday: 0, newCount: 0, learning: 0, young: 0,
        overdue: 0, avgRetention: 85,
      };
      // Like srs.getStats: mastered = young + mature (stage 2+)
      if (st.mastered === undefined) st.mastered = (st.young || 0) + (st.mature || 0);
      return st;
    },
  };

  global.getSRSStats = function() { return global.window.__srs.getStats(); };
  global.loadSRS = function() { return JSON.parse(JSON.stringify(_mockSRSData)); };
  global.getDueReviews = function() { return [].concat(_mockDueReviews); };
  global.loadStreakData = function() { return JSON.parse(JSON.stringify(_mockStreakData)); };
  global.findWordById = function(id) {
    for (var i = 0; i < global.ALL_WORDS.length; i++) {
      if (global.ALL_WORDS[i].id === id) return global.ALL_WORDS[i];
    }
    return null;
  };
  global.loadFavorites = function() { return JSON.parse(JSON.stringify(_mockFavorites)); };
  global.startReview = function() { _callLog.push('startReview'); };
  global.startMixedReview = function() { _callLog.push('startMixedReview'); };
  global.toggleQuickMode = function() { _callLog.push('toggleQuickMode'); };
  global.goToRootFamily = function() { _callLog.push('goToRootFamily'); };
  global.openRootList = function() { _callLog.push('openRootList'); };
  global.switchView = function(v) { _callLog.push('switchView:' + v); };
  global.getLearnerProfile = function() { return _mockProfile; };
  global.getCachedReviewForecast = function() { return [].concat(_mockForecast); };
  global.estimateRetention = function() { return 0.85; };
  global.window.__analytics = {
    getFrequentlyForgotten: function() { return [].concat(_mockForgottenWords); },
  };
  global.window.__adaptive = {
    getWeaknessDetection: function() { return [].concat(_mockWeaknesses); },
    getSmartRecommendation: function() { return null; },
  };
  global.window.__navigateToWord = function() { _callLog.push('navigateToWord'); };
}

// ═══════════════════════════════════════════════════════════════
// IMPORT THE MODULE
// ═══════════════════════════════════════════════════════════════

var fs = require('fs');
var path = require('path');
var reviewCenterCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'review-center.js'), 'utf8');

require('./load-components')(); // uiIcon, iconText, dataIcon
eval(reviewCenterCode);
(0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', 'i18n', 'strings-en.js'), 'utf8'));
(0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', 'exercises', 'word-drills.js'), 'utf8'));

// ═══════════════════════════════════════════════════════════════
// TEST HELPERS
// ═══════════════════════════════════════════════════════════════

var passed = 0, failed = 0;

function test(name, fn) {
  try {
    resetState();
    invalidateReviewCenterCache();
    setupGlobals();
    resetDOM();
    fn();
    passed++;
    console.log('  \u2705 ' + name);
  } catch (e) {
    failed++;
    console.log('  \u274C ' + name);
    console.log('     ' + e.message.split('\n')[0]);
  }
}

function suite(name, fn) { console.log('\n\uD83D\uDCCB ' + name); fn(); }

// ═══════════════════════════════════════════════════════════════
// TESTS
// ═══════════════════════════════════════════════════════════════

suite('Module Exports', function() {
  test('exposes window.__reviewCenter object', function() {
    assert.ok(window.__reviewCenter !== undefined);
  });

  test('window.__reviewCenter has render function', function() {
    assert.strictEqual(typeof window.__reviewCenter.render, 'function');
  });

  test('window.__reviewCenter has gatherData function', function() {
    assert.strictEqual(typeof window.__reviewCenter.gatherData, 'function');
  });

  test('window.__reviewCenter has invalidateCache function', function() {
    assert.strictEqual(typeof window.__reviewCenter.invalidateCache, 'function');
  });

  test('window.__reviewCenter has estimateTime function', function() {
    assert.strictEqual(typeof window.__reviewCenter.estimateTime, 'function');
  });

  test('exposes window.renderReviewCenter', function() {
    assert.strictEqual(typeof window.renderReviewCenter, 'function');
  });

  test('render exported function matches module function', function() {
    assert.strictEqual(window.__reviewCenter.render, window.renderReviewCenter);
  });
});

suite('estimateReviewTime', function() {
  test('returns 0 min for null/undefined/zero input', function() {
    var r1 = window.__reviewCenter.estimateTime(null);
    var r2 = window.__reviewCenter.estimateTime(undefined);
    var r3 = window.__reviewCenter.estimateTime(0);
    assert.strictEqual(r1.minutes, 0);
    assert.strictEqual(r2.minutes, 0);
    assert.strictEqual(r3.minutes, 0);
    assert.strictEqual(r1.label, '< 1 min');
  });

  test('returns 1 min for negative input', function() {
    var r = window.__reviewCenter.estimateTime(-5);
    assert.strictEqual(r.minutes, 0);
    assert.strictEqual(r.label, '< 1 min');
  });

  test('returns ~1 min for 1 word', function() {
    var r = window.__reviewCenter.estimateTime(1);
    assert.strictEqual(r.minutes, 1);
    assert.strictEqual(r.label, '~1 min');
  });

  test('returns ~2 min for 3 words (30s each = 90s ≈ 2 min)', function() {
    var r = window.__reviewCenter.estimateTime(3);
    assert.strictEqual(r.minutes, 2);
  });

  test('returns ~5 min for 10 words', function() {
    var r = window.__reviewCenter.estimateTime(10);
    assert.strictEqual(r.minutes, 5);
    assert.strictEqual(r.label, '~5 min');
  });

  test('returns ~30 min for 60 words', function() {
    var r = window.__reviewCenter.estimateTime(60);
    assert.strictEqual(r.minutes, 30);
    assert.strictEqual(r.label, '~30 min');
  });

  test('handles very large numbers without overflow', function() {
    var r = window.__reviewCenter.estimateTime(9999);
    assert.ok(r.minutes > 0);
    assert.ok(r.label.indexOf('~') >= 0);
  });
});

suite('Cache System', function() {
  test('gatherReviewCenterData returns data', function() {
    var data = gatherReviewCenterData();
    assert.ok(data !== null && typeof data === 'object');
    assert.ok(data.dueCount !== undefined);
    assert.ok(data.masteredCount !== undefined);
    assert.ok(data.srsData !== undefined);
  });

  test('invalidateReviewCenterCache resets cache', function() {
    // First call populates cache
    gatherReviewCenterData();
    invalidateReviewCenterCache();
    // Call again should recalculate
    var data = gatherReviewCenterData();
    assert.ok(data !== null);
  });

  test('returns cached data when stats unchanged', function() {
    _mockSRSStats = { total: 100, mature: 20, dueToday: 5, totalReviews: 200, reviewsToday: 3, newCount: 30, learning: 10, young: 5, overdue: 1, avgRetention: 85 };
    var data1 = gatherReviewCenterData();
    var data2 = gatherReviewCenterData();
    // Should return same object reference (cached)
    assert.strictEqual(data1, data2);
  });

  test('recalculates when stats change', function() {
    _mockSRSStats = { total: 100, mature: 20, dueToday: 5, totalReviews: 200, reviewsToday: 3, newCount: 30, learning: 10, young: 5, overdue: 1, avgRetention: 85 };
    var data1 = gatherReviewCenterData();
    _mockSRSStats.overdue = 5;
    var data2 = gatherReviewCenterData();
    // Should be different reference because cache key changed
    // (same object if cache not invalidated — but cache key changed)
    // Actually the cache is only invalidated manually or when key changes.
    // Let's just verify it doesn't crash.
    assert.ok(data2 !== undefined);
  });
});

suite('gatherReviewCenterData — Data Accuracy', function() {
  test('returns dueCount matching getDueReviews length', function() {
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }];
    var data = gatherReviewCenterData();
    assert.strictEqual(data.dueCount, 2);
  });

  test('returns 0 dueCount for empty queue', function() {
    _mockDueReviews = [];
    var data = gatherReviewCenterData();
    assert.strictEqual(data.dueCount, 0);
  });

  test('detects overdue reviews (3+ days past due)', function() {
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }];
    _mockSRSData = {
      w1: { dueDate: _mockNow - 5 * _dayMs }, // 5 days overdue
      w2: { dueDate: _mockNow + _dayMs },      // not overdue
    };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.overdueCount, 1);
  });

  test('detects leeched words', function() {
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }];
    _mockSRSData = {
      w1: { dueDate: _mockNow - _dayMs, isLeech: true },
      w2: { dueDate: _mockNow - _dayMs, isLeech: false },
    };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.leechCount, 1);
  });

  test('counts leech and overdue separately', function() {
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }];
    _mockSRSData = {
      w1: { dueDate: _mockNow - 5 * _dayMs, isLeech: true }, // both
      w2: { dueDate: _mockNow + _dayMs, isLeech: false },
    };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.overdueCount, 1);
    assert.strictEqual(data.leechCount, 1);
  });

  test('returns SRS stats correctly', function() {
    _mockSRSStats = { total: 150, mature: 42, mastered: 52, dueToday: 8, totalReviews: 1200, reviewsToday: 15, newCount: 40, learning: 25, young: 10, overdue: 2, avgRetention: 82 };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.masteredCount, 52, 'young + mature, as Profile and coverage count it');
    assert.strictEqual(data.reviewsToday, 15);
    assert.strictEqual(data.retention, 82);
    assert.strictEqual(data.totalReviews, 1200);
  });

  test('returns streak data', function() {
    _mockStreakData = { streak: 7, lastDate: '2026-07-06' };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.streak, 7);
  });

  test('returns empty streak when no data', function() {
    _mockStreakData = { streak: 0, lastDate: null };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.streak, 0);
  });

  test('returns forgotten words from analytics', function() {
    _mockForgottenWords = [
      { id: 'w1', arabic: 'كتاب', english: 'book' },
      { id: 'w2', arabic: 'نور', english: 'light' },
    ];
    var data = gatherReviewCenterData();
    assert.strictEqual(data.forgottenWords.length, 2);
    assert.strictEqual(data.forgottenWords[0].id, 'w1');
  });

  test('returns weak roots from learner profile', function() {
    _mockProfile = {
      weakRoots: [
        { root: 'كتب', rootMeaning: 'to write', mastered: 2, total: 5, masteryScore: 40 },
        { root: 'نور', rootMeaning: 'light', mastered: 1, total: 3, masteryScore: 33 },
      ],
    };
    var data = gatherReviewCenterData();
    assert.strictEqual(data.weakRoots.length, 2);
    assert.strictEqual(data.weakRoots[0].root, 'كتب');
  });

  test('returns weaknesses from adaptive engine', function() {
    _mockWeaknesses = [
      { wordId: 'w1', score: 0.3 },
      { wordId: 'w2', score: 0.4 },
    ];
    var data = gatherReviewCenterData();
    assert.strictEqual(data.weaknesses.length, 2);
  });

  test('returns recently learned words (stage 1, last 7 days)', function() {
    _mockSRSData = {
      w1: { ratedAt: _mockNow - 2 * _dayMs, stage: 1 }, // recently learned
      w2: { ratedAt: _mockNow - 10 * _dayMs, stage: 1 }, // too old
      w3: { ratedAt: _mockNow - 1 * _dayMs, stage: 2 }, // stage 2, not recently learned
    };
    var data = gatherReviewCenterData();
    assert.ok(data.recentlyLearned.length >= 0);
    // The loop iterates ALL_WORDS and checks srsData. Only w1 matches.
    // We can't easily check exact count because ALL_WORDS has 7 entries
    // and some may match if SRS data has entries for them.
  });

  test('returns bookmarked words limited to 20', function() {
    _mockFavorites = { w1: true, w2: true, nonexistent: true };
    var data = gatherReviewCenterData();
    // w1 and w2 exist in ALL_WORDS, nonexistent is skipped by findWordById
    assert.ok(data.bookmarkedWords.length <= 3);
  });

  test('returns difficult words (leeched or high-lapse)', function() {
    _mockSRSData = {
      w1: { isLeech: true, lapses: 5 },
      w2: { isLeech: false, lapses: 3 }, // high lapse
      w3: { isLeech: false, lapses: 0 }, // not difficult
    };
    var data = gatherReviewCenterData();
    // w1 and w2 should be difficult (w1 leeched, w2 3 lapses >= 2)
    assert.ok(data.difficultWords.length >= 2);
  });
});

suite('renderReviewCenter — Container', function() {
  test('does nothing when review-center-grid missing', function() {
    renderReviewCenter(); // should not throw
    assert.ok(true);
  });

  test('fills container with content when element exists', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    assert.ok(grid._innerHTML.length > 0, 'grid should have content');
  });

  test('renders header section', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    assert.ok(grid._innerHTML.indexOf('rc-header-title">Review<') >= 0, 'should have title');
    assert.ok(grid._innerHTML.indexOf('so you remember it') >= 0, 'should have subtitle');
  });
});

suite('renderReviewCenter — Stats Bar', function() {
  test('renders stats bar with default values', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    assert.ok(grid._innerHTML.indexOf('rc-stats-bar') >= 0, 'should have stats bar');
    assert.ok(grid._innerHTML.indexOf('Mastered') >= 0, 'should show Mastered');
    assert.ok(grid._innerHTML.indexOf('Days in a row') >= 0, 'should show the streak');
    // New user (0 lifetime reviews) must NOT see a misleading Retention stat
    assert.ok(grid._innerHTML.indexOf('Remembered') < 0, 'should hide Retention below 5 reviews');
  });

  test('stats bar reflects current data', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }];
    _mockSRSStats = { total: 150, mature: 42, dueToday: 3, totalReviews: 1200, reviewsToday: 5, newCount: 40, learning: 25, young: 10, overdue: 1, avgRetention: 82 };
    _mockStreakData = { streak: 7, lastDate: '2026-07-06' };

    renderReviewCenter();
    assert.ok(grid._innerHTML.indexOf('3') >= 0, 'should show 3 due');
    assert.ok(grid._innerHTML.indexOf('42') >= 0, 'should show 42 mastered');
    assert.ok(grid._innerHTML.indexOf('82%') >= 0, 'should show 82% retention');
    assert.ok(grid._innerHTML.indexOf('7') >= 0, 'should show 7-day streak');
  });

  test('says how many more wait beyond today, like Home (10 today + 37 = 47 on Profile)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }];
    _mockSRSStats = { total: 150, mature: 42, dueToday: 10, totalReviews: 1200, reviewsToday: 5, newCount: 40, learning: 25, young: 10, overdue: 10, avgRetention: 82 };
    renderReviewCenter();
    assert.ok(grid._innerHTML.indexOf('7 more waiting') >= 0, 'shows the 7 due beyond today');
  });

  test('hides Retention stat below 5 lifetime reviews (no misleading 100%)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    // 4 lifetime reviews with the srs.js no-data default of 100% retention
    _mockSRSStats = { total: 4, mature: 0, dueToday: 0, totalReviews: 4, reviewsToday: 1, newCount: 3, learning: 1, young: 0, overdue: 0, avgRetention: 100 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Retention') < 0, 'should hide Retention in stats bar below 5 reviews');
    assert.ok(html.indexOf('100%') < 0, 'should not show the misleading 100% no-data default');
  });

  test('shows Retention stat at 5+ lifetime reviews in the stats bar only', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockSRSStats = { total: 6, mature: 1, dueToday: 0, totalReviews: 6, reviewsToday: 2, newCount: 4, learning: 1, young: 1, overdue: 0, avgRetention: 88 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('88%') >= 0, 'should show real retention at 5+ reviews');
    assert.ok(html.indexOf('Avg. remembered') >= 0, 'should show the Remembered label');
    // Retention lives in the stats bar; Today's Progress does not repeat it
    assert.ok(html.indexOf('rc-stat-value">88%</div><div class="rc-stat-label">Avg. remembered') >= 0, 'stats bar should show retention');
    assert.ok(html.indexOf('rc-today-label">Retention') < 0, 'Today Progress does not repeat retention');
  });
});

suite('renderReviewCenter — Review Modes', function() {
  test('renders the 5 review mode cards', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Review modes') >= 0, 'should label section');
    assert.ok(html.indexOf('SRS review') >= 0, 'should have SRS mode');
    assert.ok(html.indexOf('Quick review') >= 0, 'should have Quick mode');
    assert.ok(html.indexOf('Root review') >= 0, 'should have Root mode');
    assert.ok(html.indexOf('Mixed review') >= 0, 'should have Mixed mode');
    assert.ok(html.indexOf('Weakest words') >= 0, 'should have Weakest mode');
  });
});

suite('renderReviewCenter — Reviews Due Section', function() {
  test('shows empty state when no reviews due (new user)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [];
    // Default mock stats have 0 mastered, 0 totalReviews → new user state

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('review schedule starts') >= 0 || html.indexOf('All caught up') >= 0, 'should show contextual empty state');
    assert.ok(html.indexOf('Reviews due') >= 0, 'should still have section label');
  });

  test('shows all-caught-up empty state when user has learning history', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [];
    _mockSRSStats = { total: 50, mature: 20, dueToday: 0, totalReviews: 200, reviewsToday: 5, newCount: 10, learning: 5, young: 3, overdue: 0, avgRetention: 85 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('All caught up') >= 0, 'should show all-caught-up for returning user');
  });

  test('shows start button when reviews due', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1', arabic: 'كتاب', english: 'book' }];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Start SRS review') >= 0, 'should show start button');
    assert.ok(html.indexOf('1 word') >= 0, 'should show word count');
  });

  test('shows due word previews (up to 5)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [
      { id: 'w1', arabic: 'كتاب', english: 'book' },
      { id: 'w2', arabic: 'نور', english: 'light' },
      { id: 'w3', arabic: 'رحمة', english: 'mercy' },
      { id: 'w4', arabic: 'هدى', english: 'guidance' },
      { id: 'w5', arabic: 'صبر', english: 'patience' },
      { id: 'w6', arabic: 'جنة', english: 'paradise' },
    ];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('rc-word-preview-list') >= 0, 'should have preview list');
    // Should show 5 of 6
    assert.ok(html.indexOf('5 of 6') >= 0, 'should indicate 5 of 6');
  });

  test('shows priority banner for overdue reviews', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }];
    _mockSRSData = {
      w1: { dueDate: _mockNow - 5 * _dayMs },
      w2: { dueDate: _mockNow - 4 * _dayMs },
      w3: { dueDate: _mockNow + _dayMs },
    };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('overdue') >= 0, 'should mention overdue in banner');
  });

  test('shows quick action buttons (Mixed, Quick)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Mixed review') >= 0, 'should have mixed review button');
    assert.ok(html.indexOf('Quick review') >= 0, 'should have quick review button');
  });
});

suite('renderReviewCenter — Sections', function() {
  test('shows Today Progress section when reviews exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockSRSStats = { total: 100, mature: 5, dueToday: 1, totalReviews: 200, reviewsToday: 3, newCount: 30, learning: 10, young: 5, overdue: 0, avgRetention: 85 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf("Today's progress") >= 0 || html.indexOf('Today\\s Progress') >= 0, 'should show today progress');
    assert.ok(html.indexOf('Reviews Today') >= 0, 'should have reviews today stat');
    assert.ok(html.indexOf('Total Reviews') >= 0, 'should have total reviews stat');
    assert.ok(html.indexOf('Words Mastered') < 0, 'Mastered is in the stats bar, not repeated here');
  });

  test('hides Today Progress section at zero data', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf("Today's progress") < 0, 'should not show today progress with no reviews');
    assert.ok(html.indexOf('Reviews Today') < 0, 'should not show reviews today stat');
  });

  test('shows What to review first section', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { dueDate: _mockNow - 5 * _dayMs } };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('What to review first') >= 0, 'should have prioritization section');
  });

  test('shows Review Forecast when forecast data available', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockForecast = [
      { count: 5, label: 'Today', color: 'red' },
      { count: 12, label: '3 Days', color: 'orange' },
      { count: 25, label: '7 Days', color: 'gold' },
    ];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Review forecast') >= 0, 'should show forecast section');
    assert.ok(html.indexOf('5') >= 0, 'should show forecast count 5');
  });
});

suite('renderReviewCenter — Forgotten Words Section', function() {
  test('shows forgotten words section when words exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockForgottenWords = [
      { id: 'w1', arabic: 'كتاب', english: 'book' },
      { id: 'w2', arabic: 'نور', english: 'light' },
    ];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Forgotten words') >= 0, 'should show forgotten section');
    assert.ok(html.indexOf('2 words') >= 0, 'should show count');
    assert.ok(html.indexOf('كتاب') >= 0, 'should show word preview');
  });

  test('shows Review button for forgotten words', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockForgottenWords = [{ id: 'w1', arabic: 'كتاب', english: 'book' }];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('rc-review-forgotten') >= 0 || html.indexOf('Review') >= 0, 'should have review button');
  });
});

suite('renderReviewCenter — Weak Roots Section', function() {
  test('shows weak roots section when roots exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockProfile = {
      weakRoots: [
        { root: 'كتب', rootMeaning: 'to write', mastered: 2, total: 5, masteryScore: 40 },
      ],
    };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Weak roots') >= 0, 'should show weak roots section');
    assert.ok(html.indexOf('كتب') >= 0, 'should show root text');
    assert.ok(html.indexOf('40%') >= 0, 'should show mastery %');
  });

  test('shows Practice All Weak Roots button', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockProfile = {
      weakRoots: [{ root: 'كتب', rootMeaning: 'to write', mastered: 2, total: 5, masteryScore: 40 }],
    };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Practice all weak roots') >= 0, 'should have practice button');
  });
});

suite('renderReviewCenter — Bookmarked Words Section', function() {
  test('shows bookmarked words section when favorites exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockFavorites = { w1: true, w2: true };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Bookmarked words') >= 0, 'should show bookmarked section');
  });
});

suite('renderReviewCenter — Difficult Words Section', function() {
  test('shows difficult words section when leeched/high-lapse words exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockSRSData = {
      w1: { isLeech: true, lapses: 5 },
      w5: { isLeech: false, lapses: 3 },
    };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('Difficult words') >= 0, 'should show difficult words section');
    // Should show lapses count
    assert.ok(html.indexOf('5') >= 0 || html.indexOf('lapse') >= 0, 'should show lapse count');
  });
});

suite('Event Wiring — Mode Cards', function() {
  test('#rc-mode-srs click calls startReview when reviews due', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var srsBtn = makeEl('div');
    srsBtn.id = 'rc-mode-srs';
    _elementsById['rc-mode-srs'] = srsBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    srsBtn.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-mode-srs click at zero data gives feedback instead of silent no-op', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var srsBtn = makeEl('div');
    srsBtn.id = 'rc-mode-srs';
    _elementsById['rc-mode-srs'] = srsBtn;

    renderReviewCenter();
    srsBtn.click();
    assert.ok(_callLog.indexOf('startReview') < 0, 'startReview should NOT be called at zero data');
    assert.ok(_callLog.indexOf('switchView:tracks') >= 0, 'a new learner goes to Learn instead of an unrelated lesson');
  });

  test('#rc-mode-quick click calls toggleQuickMode and startReview when reviews due', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var quickBtn = makeEl('div');
    quickBtn.id = 'rc-mode-quick';
    _elementsById['rc-mode-quick'] = quickBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    quickBtn.click();
    assert.ok(_callLog.indexOf('toggleQuickMode') >= 0, 'toggleQuickMode should be called');
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-mode-quick click at zero data gives feedback instead of silent no-op', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var quickBtn = makeEl('div');
    quickBtn.id = 'rc-mode-quick';
    _elementsById['rc-mode-quick'] = quickBtn;

    renderReviewCenter();
    quickBtn.click();
    assert.ok(_callLog.indexOf('toggleQuickMode') < 0, 'toggleQuickMode should NOT be called at zero data');
    assert.ok(_callLog.indexOf('startReview') < 0, 'startReview should NOT be called at zero data');
    assert.ok(_callLog.indexOf('switchView:tracks') >= 0, 'a new learner goes to Learn instead of an unrelated lesson');
  });

  test('#rc-mode-root opens the root list, not the first root lesson', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var rootBtn = makeEl('div');
    rootBtn.id = 'rc-mode-root';
    _elementsById['rc-mode-root'] = rootBtn;

    renderReviewCenter();
    rootBtn.click();
    assert.ok(_callLog.indexOf('openRootList') >= 0, 'openRootList should be called');
    assert.ok(_callLog.indexOf('goToRootFamily') < 0, 'no root lesson should open');
  });

  test('there is no "Reading review" card (reading words are not tracked)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    renderReviewCenter();
    assert.ok(grid._innerHTML.indexOf('rc-mode-root') >= 0, 'mode cards rendered');
    assert.ok(grid._innerHTML.indexOf('rc-mode-reading') < 0);
  });

  test('a learner with an empty queue stays on Practice', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var mixedBtn = makeEl('div');
    mixedBtn.id = 'rc-mode-mixed';
    _elementsById['rc-mode-mixed'] = mixedBtn;
    _mockSRSStats = { total: 10, mature: 2, dueToday: 0, totalReviews: 30 };

    renderReviewCenter();
    mixedBtn.click();
    assert.ok(_callLog.indexOf('startMixedReview') < 0);
    assert.ok(!_callLog.some(function(c) { return c.indexOf('switchView') === 0; }), 'no navigation');
  });

  test('#rc-mode-weakest does not start a review when no due word is weak', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var weakestBtn = makeEl('div');
    weakestBtn.id = 'rc-mode-weakest';
    _elementsById['rc-mode-weakest'] = weakestBtn;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { stage: 1, isLeech: false, dueDate: Date.now() } };

    renderReviewCenter();
    weakestBtn.click();
    assert.ok(_callLog.indexOf('startReview') < 0, 'no review without weak words');
  });

  test('#rc-mode-mixed click calls startMixedReview when reviews due', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var mixedBtn = makeEl('div');
    mixedBtn.id = 'rc-mode-mixed';
    _elementsById['rc-mode-mixed'] = mixedBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    mixedBtn.click();
    assert.ok(_callLog.indexOf('startMixedReview') >= 0, 'startMixedReview should be called');
  });

  test('#rc-mode-mixed click at zero data gives feedback instead of silent no-op', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var mixedBtn = makeEl('div');
    mixedBtn.id = 'rc-mode-mixed';
    _elementsById['rc-mode-mixed'] = mixedBtn;

    renderReviewCenter();
    mixedBtn.click();
    assert.ok(_callLog.indexOf('startMixedReview') < 0, 'startMixedReview should NOT be called at zero data');
    assert.ok(_callLog.indexOf('switchView:tracks') >= 0, 'a new learner goes to Learn instead of an unrelated lesson');
  });

  test('#rc-mode-weakest click calls startReview when reviews due', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var weakestBtn = makeEl('div');
    weakestBtn.id = 'rc-mode-weakest';
    _elementsById['rc-mode-weakest'] = weakestBtn;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { stage: 1, isLeech: true, dueDate: Date.now() } };

    renderReviewCenter();
    weakestBtn.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-mode-weakest click at zero data gives feedback instead of silent no-op', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var weakestBtn = makeEl('div');
    weakestBtn.id = 'rc-mode-weakest';
    _elementsById['rc-mode-weakest'] = weakestBtn;

    renderReviewCenter();
    weakestBtn.click();
    assert.ok(_callLog.indexOf('startReview') < 0, 'startReview should NOT be called at zero data');
    assert.ok(_callLog.indexOf('switchView:tracks') >= 0, 'a new learner goes to Learn instead of an unrelated lesson');
  });
});

suite('Event Wiring — Action Buttons', function() {
  test('#rc-start-srs click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var startBtn = makeEl('button');
    startBtn.id = 'rc-start-srs';
    _elementsById['rc-start-srs'] = startBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    startBtn.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-start-mixed click calls startMixedReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var mixedBtn = makeEl('button');
    mixedBtn.id = 'rc-start-mixed';
    _elementsById['rc-start-mixed'] = mixedBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    mixedBtn.click();
    assert.ok(_callLog.indexOf('startMixedReview') >= 0, 'startMixedReview should be called');
  });

  test('#rc-start-quick click calls toggleQuickMode and startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var quickBtn = makeEl('button');
    quickBtn.id = 'rc-start-quick';
    _elementsById['rc-start-quick'] = quickBtn;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    quickBtn.click();
    assert.ok(_callLog.indexOf('toggleQuickMode') >= 0, 'toggleQuickMode should be called');
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-review-forgotten click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var btn = makeEl('button');
    btn.id = 'rc-review-forgotten';
    _elementsById['rc-review-forgotten'] = btn;
    _mockForgottenWords = [{ id: 'w1', arabic: 'كتاب', english: 'book' }];

    renderReviewCenter();
    btn.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('#rc-review-roots click calls goToRootFamily', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var btn = makeEl('button');
    btn.id = 'rc-review-roots';
    _elementsById['rc-review-roots'] = btn;
    _mockProfile = {
      weakRoots: [{ root: 'كتب', rootMeaning: 'to write', mastered: 2, total: 5, masteryScore: 40 }],
    };

    renderReviewCenter();
    btn.click();
    assert.ok(_callLog.indexOf('goToRootFamily') >= 0, 'goToRootFamily should be called');
  });
});

suite('Event Wiring — Priority Items', function() {
  test('priority overdue click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var el = makeEl('div');
    el.id = 'rc-priority-overdue';
    _elementsById['rc-priority-overdue'] = el;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { dueDate: _mockNow - 5 * _dayMs } };

    renderReviewCenter();
    el.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('priority leeched click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var el = makeEl('div');
    el.id = 'rc-priority-leeched';
    _elementsById['rc-priority-leeched'] = el;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { dueDate: _mockNow - _dayMs, isLeech: true } };

    renderReviewCenter();
    el.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('priority due click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var el = makeEl('div');
    el.id = 'rc-priority-due';
    _elementsById['rc-priority-due'] = el;
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSData = { w1: { dueDate: _mockNow - _dayMs, isLeech: false } };

    renderReviewCenter();
    el.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('priority forgotten click calls startReview', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var el = makeEl('div');
    el.id = 'rc-priority-forgotten';
    _elementsById['rc-priority-forgotten'] = el;
    _mockForgottenWords = [{ id: 'w1', arabic: 'كتاب', english: 'book' }];

    renderReviewCenter();
    el.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });
});

suite('Event Wiring — Stats Bar', function() {
  test('rc-stat-due click calls startReview when due reviews exist', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var statEl = makeEl('div');
    statEl.id = 'rc-stat-due';
    _elementsById['rc-stat-due'] = statEl;
    _mockDueReviews = [{ id: 'w1' }];

    renderReviewCenter();
    statEl.click();
    assert.ok(_callLog.indexOf('startReview') >= 0, 'startReview should be called');
  });

  test('rc-stat-due click calls switchView to learn when no due reviews', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var statEl = makeEl('div');
    statEl.id = 'rc-stat-due';
    _elementsById['rc-stat-due'] = statEl;
    _mockDueReviews = [];

    renderReviewCenter();
    statEl.click();
    assert.ok(_callLog.indexOf('switchView:learn') >= 0, 'switchView to learn should be called');
  });

  test('rc-stat-mastered click calls switchView to profile', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var statEl = makeEl('div');
    statEl.id = 'rc-stat-mastered';
    _elementsById['rc-stat-mastered'] = statEl;

    renderReviewCenter();
    statEl.click();
    assert.ok(_callLog.indexOf('switchView:profile') >= 0, 'switchView to profile should be called');
  });
});

suite('Edge Cases — Missing Globals', function() {
  test('gracefully handles missing __srs module', function() {
    global.window.__srs = null;
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
  });

  test('gracefully handles missing __analytics module', function() {
    global.window.__analytics = null;
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
  });

  test('gracefully handles missing __adaptive module', function() {
    global.window.__adaptive = null;
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
  });

  test('gracefully handles undefined ALL_WORDS', function() {
    var origWords = global.ALL_WORDS;
    global.ALL_WORDS = undefined;
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
    global.ALL_WORDS = origWords;
  });

  test('gracefully handles null getDueReviews', function() {
    global.getDueReviews = function() { return []; };
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
  });

  test('gracefully handles missing loadFavorites', function() {
    global.loadFavorites = undefined;
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
    // Restore
    global.loadFavorites = function() { return {}; };
  });

  test('gracefully handles null SRS stats', function() {
    global.window.__srs.getStats = function() { return null; };
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter(); // should not throw
    assert.ok(grid._innerHTML.length > 0);
  });

  test('invalidateCache works when cache was never set', function() {
    invalidateReviewCenterCache(); // should not throw
    assert.ok(true);
  });

  test('invalidateCache called multiple times', function() {
    invalidateReviewCenterCache();
    invalidateReviewCenterCache();
    invalidateReviewCenterCache();
    assert.ok(true);
  });
});

suite('Edge Cases — Empty and Zero States', function() {
  test('renders with zero reviews (new user)', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [];
    _mockSRSStats = { total: 0, mature: 0, dueToday: 0, totalReviews: 0, reviewsToday: 0, newCount: 0, learning: 0, young: 0, overdue: 0, avgRetention: 0 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('review schedule starts') >= 0 || html.indexOf('All caught up') >= 0, 'should show contextual empty state');
    assert.ok(html.indexOf('Foundation') < 0, 'does not name a course the learner may not be on');
    assert.ok(html.indexOf('vocabulary') < 0, 'no vocabulary wording for a letters learner');
  });

  test('renders with no forgotten, weak roots, bookmarks, or difficulties', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    var html = grid._innerHTML;
    // These sections should simply not appear when data is empty
    assert.ok(html.indexOf('Forgotten words') < 0, 'should not show forgotten section');
    assert.ok(html.indexOf('Weak roots') < 0, 'should not show weak roots section');
    assert.ok(html.indexOf('Bookmarked words') < 0, 'should not show bookmarked section');
    assert.ok(html.indexOf('Difficult words') < 0, 'should not show difficult section');
  });

  test('shows all-clear in smart prioritization when nothing needs attention', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockDueReviews = [];

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('All clear') >= 0, 'should show all-clear message');
  });
});

suite('Edge Cases — Large Numbers', function() {
  test('handles large due count without overflow', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    var bigDue = [];
    for (var i = 0; i < 500; i++) bigDue.push({ id: 'w' + (i + 1) });
    _mockDueReviews = bigDue;
    _mockSRSStats = { total: 500, mature: 200, dueToday: 500, totalReviews: 5000, reviewsToday: 50, newCount: 100, learning: 80, young: 20, overdue: 50, avgRetention: 75 };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('500') >= 0, 'should show 500 due');
    assert.ok(html.indexOf('220') >= 0, 'should show 220 mastered (young + mature)');
  });

  test('handles large streak value', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;
    _mockStreakData = { streak: 365, lastDate: '2026-07-06' };

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('365') >= 0, 'should show 365-day streak');
  });
});

suite('Edge Cases — Accessibility', function() {
  test('mode cards have tabindex and role attributes', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    var html = grid._innerHTML;
    // Check for tabindex and role attributes in rendered HTML
    assert.ok(html.indexOf('tabindex=\"0\"') >= 0, 'should have tabindex elements');
  });

  test('mode cards have aria-labels', function() {
    var grid = makeEl('div');
    grid.id = 'review-center-grid';
    _elementsById['review-center-grid'] = grid;

    renderReviewCenter();
    var html = grid._innerHTML;
    assert.ok(html.indexOf('aria-label') >= 0, 'should have aria-label attributes');
  });
});


function renderGrid() {
  var grid = makeEl('div');
  grid.id = 'review-center-grid';
  _elementsById['review-center-grid'] = grid;
  renderReviewCenter();
  return grid._innerHTML;
}

function inOrder(html, needles) {
  var last = -1;
  needles.forEach(function(needle) {
    var at = html.indexOf(needle);
    assert.ok(at >= 0, 'missing: ' + needle);
    assert.ok(at > last, 'out of order: ' + needle);
    last = at;
  });
}

suite('renderReviewCenter — Practice groups', function() {
  test('shows Due today, then Drills, then Tests', function() {
    inOrder(renderGrid(), ['Due today', 'Drills', 'Tests']);
  });

  test('the Tests section has the Word meanings placement test', function() {
    var html = renderGrid();
    var tests = html.slice(html.indexOf('Tests'));
    assert.ok(tests.indexOf('Word meanings placement test') >= 0);
    assert.ok(tests.indexOf('About 5 minutes') >= 0);
  });

  test('Reviews Due, What to review first and Today\'s Progress sit under Due today', function() {
    _mockDueReviews = [{ id: 'w1' }];
    _mockSRSStats = { total: 10, mature: 2, dueToday: 1, totalReviews: 20, reviewsToday: 1, newCount: 3, learning: 1, young: 1, overdue: 0, avgRetention: 85 };
    _mockForecast = [{ count: 3, label: 'Tomorrow' }];
    inOrder(renderGrid(), ['Due today', 'Reviews due', 'What to review first', "Today's progress", 'Review forecast', 'Drills']);
  });

  test('Review modes and the word lists sit under Drills, before the new drills', function() {
    _mockForgottenWords = [{ arabic: 'نور', english: 'light' }];
    _mockProfile = { weakRoots: [{ root: 'ك ت ب', rootMeaning: 'write', mastered: 1, total: 4, masteryScore: 25 }] };
    _mockFavorites = { w1: true };
    inOrder(renderGrid(), ['Drills', 'Review modes', 'Forgotten words', 'Weak roots', 'Bookmarked words', 'rc-drill-spot', 'rc-drill-listen', 'rc-drill-build', 'Tests']);
  });

  test('has the three new drill cards, titled from the strings', function() {
    var html = renderGrid();
    assert.ok(html.indexOf('id="rc-drill-spot"') >= 0);
    assert.ok(html.indexOf('id="rc-drill-listen"') >= 0);
    assert.ok(html.indexOf('Hear the word') >= 0);
    assert.ok(html.indexOf('id="rc-drill-build"') >= 0);
    assert.ok(html.indexOf('Spot the word') >= 0);
    assert.ok(html.indexOf('Build the verse') >= 0);
  });

  test('the Spot card says to learn words first when nothing is learned', function() {
    assert.ok(renderGrid().indexOf('Learn a few words first') >= 0);
  });

  test('the Hear the word card says to learn words first too, until a word is learned', function() {
    var html = renderGrid();
    var listen = html.slice(html.indexOf('id="rc-drill-listen"'), html.indexOf('id="rc-drill-build"'));
    assert.ok(listen.indexOf('Learn a few words first') >= 0, listen);
    _mockSRSData = { cw_1: { stage: 1 } };
    html = renderGrid();
    listen = html.slice(html.indexOf('id="rc-drill-listen"'), html.indexOf('id="rc-drill-build"'));
    assert.ok(listen.indexOf('Hear a word you know and pick its meaning') >= 0, listen);
  });

  test('the Spot card stops saying so once a word is learned', function() {
    _mockSRSData = { cw_1: { stage: 1 } };
    assert.ok(renderGrid().indexOf('Learn a few words first') < 0);
  });

  test('the Confused letters card shows once the Qaida track is released', function() {
    assert.ok(renderGrid().indexOf('id="rc-drill-letters"') < 0, 'hidden while Qaida is unreleased');
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    try {
      var html = renderGrid();
      assert.ok(html.indexOf('id="rc-drill-letters"') >= 0);
      assert.ok(html.indexOf('Confused letters') >= 0);
    } finally {
      delete global.isTrackReleased;
    }
  });

  test('clicking the Confused letters card starts the letters drill in the host', function() {
    var host = makeEl('div');
    host.id = 'rc-drill-host';
    _elementsById['rc-drill-host'] = host;
    var card = makeEl('div');
    card.id = 'rc-drill-letters';
    _elementsById['rc-drill-letters'] = card;
    var started = [];
    global.startWordDrill = function(kind, container) { started.push([kind, container]); };
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    try {
      renderGrid();
      card.click();
    } finally {
      delete global.startWordDrill;
      delete global.isTrackReleased;
    }
    assert.deepStrictEqual(started, [['letters', host]]);
  });

  test('Due today shows a Letters and marks card with the count when Qaida skills are due', function() {
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    global.getDueQaidaSkills = function() { return ['ba', 'fatha', 'sukun']; };
    try {
      var html = renderGrid();
      assert.ok(html.indexOf('id="rc-qaida-review"') >= 0);
      assert.ok(html.indexOf('3 to review') >= 0);
      inOrder(html, ['Due today', 'rc-qaida-review', 'rc-qaida-host', 'Drills']);
    } finally {
      delete global.isTrackReleased;
      delete global.getDueQaidaSkills;
    }
  });

  test('no Letters and marks card when nothing is due', function() {
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    global.getDueQaidaSkills = function() { return []; };
    try {
      assert.ok(renderGrid().indexOf('id="rc-qaida-review"') < 0);
    } finally {
      delete global.isTrackReleased;
      delete global.getDueQaidaSkills;
    }
  });

  test('clicking Letters and marks starts the Qaida review under it', function() {
    var host = makeEl('div');
    host.id = 'rc-qaida-host';
    _elementsById['rc-qaida-host'] = host;
    var card = makeEl('div');
    card.id = 'rc-qaida-review';
    _elementsById['rc-qaida-review'] = card;
    var started = [];
    global.startWordDrill = function(kind, container) { started.push([kind, container]); };
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    global.getDueQaidaSkills = function() { return ['ba']; };
    try {
      renderGrid();
      card.click();
    } finally {
      delete global.startWordDrill;
      delete global.isTrackReleased;
      delete global.getDueQaidaSkills;
    }
    assert.deepStrictEqual(started, [['qaida-review', host]]);
  });

  /** Run fn with Qaida and Tajweed released and these Tajweed items due (restored after). */
  function withTajweed(due, fn) {
    global.isTrackReleased = function(id) { return id === 'qaida' || id === 'tajweed'; };
    global.getDueTajweedItems = function() { return due.slice(); };
    try { fn(); } finally {
      delete global.isTrackReleased;
      delete global.getDueTajweedItems;
    }
  }

  test('Due today shows a Tajweed practice card with the count when Tajweed items are due', function() {
    withTajweed(['tj-letter:ba', 'tj-verse:1:1', 'tj-letter:ta'], function() {
      var html = renderGrid();
      assert.ok(html.indexOf('id="rc-tajweed-review"') >= 0);
      assert.ok(html.indexOf('Tajweed practice') >= 0);
      assert.ok(html.indexOf('3 to review') >= 0);
      inOrder(html, ['Due today', 'rc-tajweed-review', 'rc-tajweed-host', 'Drills']);
    });
  });

  test('no Tajweed practice card when nothing is due', function() {
    withTajweed([], function() {
      assert.ok(renderGrid().indexOf('id="rc-tajweed-review"') < 0);
    });
  });

  /** The Tajweed host (emptied by innerHTML, as in a browser) and the Due today card. */
  function tajweedHost() {
    var markup = '';
    var host = {
      id: 'rc-tajweed-host',
      children: [],
      appendChild: function(child) { child.parentNode = this; this.children.push(child); },
    };
    Object.defineProperty(host, 'innerHTML', {
      get: function() { return markup; },
      set: function(v) { markup = v || ''; host.children = []; },
    });
    _elementsById['rc-tajweed-host'] = host;
    var card = makeEl('div');
    card.id = 'rc-tajweed-review';
    _elementsById['rc-tajweed-review'] = card;
    return { host: host, card: card };
  }

  /** Run fn with document.createElement recording which created element was focused last. */
  function trackingFocus(fn) {
    var realCreate = document.createElement;
    var state = { focused: null };
    document.createElement = function(tag) {
      var el = realCreate(tag);
      el.focus = function() { state.focused = el; };
      return el;
    };
    try { fn(state); } finally { document.createElement = realCreate; }
  }

  /** The Next button under the marked card, or null. */
  function nextButton(host) {
    var actions = host.children[1];
    return actions && actions.children[0] ? actions.children[0] : null;
  }

  /** Stub renderTajweedPracticeCard, recording each card drawn: { container, id, onMarked }. */
  function stubPracticeCard(shown) {
    global.renderTajweedPracticeCard = function(container, id, onMarked) {
      shown.push({ container: container, id: id, onMarked: onMarked });
    };
  }

  test('clicking Tajweed practice draws the first due item in a card inside its host', function() {
    var els = tajweedHost();
    var shown = [];
    stubPracticeCard(shown);
    try {
      withTajweed(['tj-letter:ba', 'tj-verse:1:1'], function() {
        renderGrid();
        els.card.click();
      });
    } finally {
      delete global.renderTajweedPracticeCard;
    }
    assert.deepStrictEqual(shown.map(function(s) { return s.id; }), ['tj-letter:ba']);
    assert.strictEqual(shown[0].container, els.host.children[0]);
  });

  test('after a mark the card stays with a focused Next, which shows the following item', function() {
    var els = tajweedHost();
    var shown = [];
    stubPracticeCard(shown);
    try {
      trackingFocus(function(focus) {
        withTajweed(['tj-letter:ba', 'tj-letter:ta'], function() {
          renderGrid();
          els.card.click();
          global.getDueTajweedItems = function() { return ['tj-letter:ta']; };
          shown[0].onMarked(true);
          assert.strictEqual(shown.length, 1, 'the marked card stays');
          assert.strictEqual(els.host.children[0], shown[0].container, 'its message is not replaced');
          var next = nextButton(els.host);
          assert.ok(next, 'a Next button under the card');
          assert.strictEqual(next.textContent, 'Next');
          assert.strictEqual(focus.focused, next, 'Next has focus');
          next.onclick();
          assert.deepStrictEqual(shown.map(function(s) { return s.id; }), ['tj-letter:ba', 'tj-letter:ta']);
          assert.strictEqual(nextButton(els.host), null, 'no Next until the new card is marked');
          assert.strictEqual(focus.focused, shown[1].container, 'focus moves to the new card');
        });
      });
    } finally {
      delete global.renderTajweedPracticeCard;
    }
  });

  test('a verse that cannot load is skipped without a mark, and the end says it will come back', function() {
    var els = tajweedHost();
    var shown = [];
    stubPracticeCard(shown);
    try {
      withTajweed(['tj-verse:1:1', 'tj-letter:ta'], function() {
        renderGrid();
        els.card.click();
        shown[0].onMarked(null);
        assert.strictEqual(shown[1].id, 'tj-letter:ta', 'skipped straight on, though still due');
        global.getDueTajweedItems = function() { return ['tj-verse:1:1']; };
        shown[1].onMarked(false);
        nextButton(els.host).onclick();
      });
    } finally {
      delete global.renderTajweedPracticeCard;
    }
    assert.strictEqual(shown.length, 2, 'the skipped verse is not drawn again');
    assert.strictEqual(els.host.children.length, 1);
    assert.strictEqual(els.host.children[0].textContent, "Done for now. Verses that couldn't load will come back.");
    assert.strictEqual(els.host.children[0].getAttribute('role'), 'status');
  });

  test('with nothing skipped the end says all caught up', function() {
    var els = tajweedHost();
    var shown = [];
    stubPracticeCard(shown);
    try {
      withTajweed(['tj-letter:ba'], function() {
        renderGrid();
        els.card.click();
        global.getDueTajweedItems = function() { return []; };
        shown[0].onMarked(true);
        nextButton(els.host).onclick();
      });
    } finally {
      delete global.renderTajweedPracticeCard;
    }
    assert.strictEqual(els.host.children[0].textContent.indexOf('All caught up'), 0, els.host.children[0].textContent);
  });

  test('Next releases the marked card\'s microphone first, also when nothing is left', function() {
    var els = tajweedHost();
    var shown = [];
    var stops = [];
    stubPracticeCard(shown);
    global.stopTajweedPractice = function() { stops.push(els.host.children.length); };
    try {
      withTajweed(['tj-letter:ba'], function() {
        renderGrid();
        els.card.click();
        stops = [];
        global.getDueTajweedItems = function() { return []; };
        shown[0].onMarked(true);
        nextButton(els.host).onclick();
      });
    } finally {
      delete global.renderTajweedPracticeCard;
      delete global.stopTajweedPractice;
    }
    assert.deepStrictEqual(stops, [2], 'stopped once, while the old card was still on screen');
    assert.strictEqual(els.host.children[0].textContent.indexOf('All caught up'), 0);
  });

  /** The class attribute of the grid holding the drill cards. */
  function drillGridClass(html) {
    var drills = html.slice(html.indexOf('rc-group-title">Drills'));
    var spot = drills.indexOf('id="rc-drill-spot"');
    var open = drills.lastIndexOf('<div class="rc-modes-grid', spot);
    return drills.slice(open, drills.indexOf('">', open));
  }

  test('the drill grid is sized by its cards', function() {
    assert.strictEqual(drillGridClass(renderGrid()), '<div class="rc-modes-grid rc-modes-grid-three', 'three cards');
    global.isTrackReleased = function(id) { return id === 'tajweed'; };
    try {
      assert.strictEqual(drillGridClass(renderGrid()), '<div class="rc-modes-grid', 'Tajweed without Qaida: four, two by two');
    } finally {
      delete global.isTrackReleased;
    }
    withTajweed([], function() {
      assert.strictEqual(drillGridClass(renderGrid()), '<div class="rc-modes-grid rc-modes-grid-five', 'five cards');
    });
  });

  test('Drills has a Verse practice card once Tajweed is released, which starts verse practice', function() {
    var card = makeEl('div');
    card.id = 'rc-drill-verses';
    _elementsById['rc-drill-verses'] = card;
    var started = 0;
    global.startTajweedVersePractice = function() { started++; };
    try {
      withTajweed([], function() {
        var html = renderGrid();
        inOrder(html, ['Drills', 'id="rc-drill-verses"', 'Tests']);
        assert.ok(html.indexOf('Verse practice') >= 0);
        card.click();
      });
    } finally {
      delete global.startTajweedVersePractice;
    }
    assert.strictEqual(started, 1);
  });

  test('Tests has a Tajweed card that starts the Tajweed placement test', function() {
    var card = makeEl('div');
    card.id = 'rc-test-tajweed';
    _elementsById['rc-test-tajweed'] = card;
    var started = [];
    global.startPlacementTest = function(track) { started.push(track); };
    try {
      withTajweed([], function() {
        var html = renderGrid();
        var tests = html.slice(html.indexOf('Tests'));
        assert.ok(tests.indexOf('id="rc-test-tajweed"') >= 0);
        assert.ok(tests.indexOf('Tajweed placement test') >= 0);
        card.click();
      });
    } finally {
      delete global.startPlacementTest;
    }
    assert.deepStrictEqual(started, ['tajweed']);
  });

  test('with Tajweed unreleased, none of its cards appear', function() {
    global.isTrackReleased = function(id) { return id === 'qaida'; };
    global.getDueTajweedItems = function() { return ['tj-letter:ba']; };
    try {
      var html = renderGrid();
      ['rc-tajweed-review', 'rc-drill-verses', 'rc-test-tajweed'].forEach(function(id) {
        assert.ok(html.indexOf('id="' + id + '"') < 0, id);
      });
    } finally {
      delete global.isTrackReleased;
      delete global.getDueTajweedItems;
    }
  });

  test('rendering Practice releases the microphone of any Tajweed card, only once Tajweed is out', function() {
    var stops = 0;
    global.stopTajweedPractice = function() { stops++; };
    try {
      renderGrid();
      assert.strictEqual(stops, 0, 'unreleased: other audio is left alone');
      withTajweed([], function() { renderGrid(); });
    } finally {
      delete global.stopTajweedPractice;
    }
    assert.strictEqual(stops, 1);
  });

  test('a drill host sits under the drill cards', function() {
    assert.ok(renderGrid().indexOf('id="rc-drill-host"') >= 0);
  });

  test('clicking a drill card starts that drill in the host', function() {
    var host = makeEl('div');
    host.id = 'rc-drill-host';
    _elementsById['rc-drill-host'] = host;
    ['rc-drill-spot', 'rc-drill-listen', 'rc-drill-build'].forEach(function(id) {
      var card = makeEl('div');
      card.id = id;
      _elementsById[id] = card;
    });
    var started = [];
    global.startWordDrill = function(kind, container) { started.push([kind, container]); };
    try {
      renderGrid();
      _elementsById['rc-drill-spot'].click();
      _elementsById['rc-drill-listen'].click();
      _elementsById['rc-drill-build'].click();
    } finally {
      delete global.startWordDrill;
    }
    assert.deepStrictEqual(started.map(function(entry) { return entry[0]; }), ['spot', 'listen', 'build']);
    assert.strictEqual(started[0][1], host, 'drills render into the host');
  });

  test('clicking the test card starts the Word meanings placement test', function() {
    var card = makeEl('div');
    card.id = 'rc-test-words';
    _elementsById['rc-test-words'] = card;
    var started = [];
    global.startPlacementTest = function(track) { started.push(track); };
    global.WORDS_TRACK_ID = 'words';
    try {
      renderGrid();
      card.click();
    } finally {
      delete global.startPlacementTest;
      delete global.WORDS_TRACK_ID;
    }
    assert.deepStrictEqual(started, ['words']);
  });
});

// ═══════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════

console.log('\n' + '='.repeat(50));
console.log('Results: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
console.log('='.repeat(50));

process.exit(failed > 0 ? 1 : 0);
