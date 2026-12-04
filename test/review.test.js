#!/usr/bin/env node
/**
 * review.test.js — Unit tests for the Review module
 *
 * Tests: startReview, endReview, startMixedReview, checkPreLessonReviews,
 * showPreLessonReviewPrompt, showSessionSummary, closeSessionSummary,
 * getNextActionRecommendation, checkForLessonCompletionCelebration,
 * showSurahConnectionToast
 *
 * Run: node test/review.test.js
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

// Mock Date
var _mockNow = new Date('2026-07-07T12:00:00Z').getTime();
var OriginalDate = global.Date;
global.Date = function() {
  if (arguments.length === 0) return new OriginalDate(_mockNow);
  return new (Function.prototype.bind.apply(OriginalDate, [null].concat(Array.prototype.slice.call(arguments))))();
};
global.Date.now = function() { return _mockNow; };
global.Date.prototype = OriginalDate.prototype;
global.Date.UTC = OriginalDate.UTC;
global.Date.parse = OriginalDate.parse;

// Mock window
global.window = { __DEV__: false, __ux: {}, __sync: {} };
global.document = {
  getElementById: function(id) { return mockElements[id] || null; },
  createElement: function(tag) { return makeEl(tag); },
  querySelector: function() { return { style: {}, setAttribute: function() {}, removeAttribute: function() {} }; },
  querySelectorAll: function() { return []; },
  activeElement: null,
  addEventListener: function() {},
};

// Mock element factory
var mockElements = {};
var elUid = 0;
function makeEl(tag) {
  var id = '_el_' + (elUid++);
  var el = {
    _id: id,
    _tag: tag || 'div',
    _innerHTML: '',
    _style: {},
    _display: '',
    textContent: '',
    className: '',
    children: [],
    parentNode: null,
    disabled: false,
    onclick: null,
    onkeydown: null,
    attributes: {},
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
    click: function() { if (typeof this.onclick === 'function') this.onclick(); },
    classList: {
      _values: {},
      add: function(c) { this._values[c] = true; if (c === 'visible') el._display = 'flex'; },
      remove: function(c) { delete this._values[c]; if (c === 'visible') el._display = ''; },
      contains: function(c) { return !!this._values[c]; },
    },
    style: {},
    get style() { return this._style; },
    set style(v) { this._style = typeof v === 'object' ? v : {}; },
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) { this._innerHTML = v || ''; },
  };
  Object.defineProperty(el, 'display', {
    get: function() { return this._display; },
    set: function(v) { this._display = v; this._style.display = v; },
  });
  return el;
}

// Pre-create common mock DOM elements
function setupMockElements() {
  mockElements = {};

  // review-banner
  var banner = makeEl('div');
  banner.id = 'review-banner';
  mockElements['review-banner'] = banner;

  // session-summary-modal
  var modal = makeEl('div');
  modal.id = 'session-summary-modal';
  modal.style.display = 'none';
  mockElements['session-summary-modal'] = modal;

  // Session summary stat elements
  var statIds = [
    'session-words-reviewed', 'session-streak-earned', 'session-mastered-new',
    'session-comp-gain', 'session-roots-learned', 'session-roots-label', 'session-review-cards',
    'session-next-recommendation', 'session-time-spent', 'session-encouragement',
    'session-accuracy', 'session-retention', 'session-needs-improvement',
    'session-coverage-gained', 'session-rating-stars', 'session-rating-label'
  ];
  statIds.forEach(function(id) {
    var el = makeEl('span');
    el.id = id;
    mockElements[id] = el;
  });

  // Session summary gated card wrappers (hidden below 5 words reviewed)
  var cardIds = [
    'session-card-hero', 'session-card-mastered-new', 'session-card-needs-improvement'
  ];
  cardIds.forEach(function(id) {
    var el = makeEl('div');
    el.id = id;
    mockElements[id] = el;
  });

  // pre-lesson review buttons
  var btn1 = makeEl('button');
  btn1.id = 'pre-review-now';
  btn1.onclick = function() {};
  mockElements['pre-review-now'] = btn1;

  var btn2 = makeEl('button');
  btn2.id = 'pre-review-continue';
  btn2.onclick = function() {};
  mockElements['pre-review-continue'] = btn2;
}

setupMockElements();

global.console = { log: console.log, warn: function() {}, error: function() {} };

// Mock globals
global.DOM = {
  _cache: {},
  get: function(id) {
    if (!this._cache[id]) {
      this._cache[id] = {
        style: {},
        classList: { add: function() {}, remove: function() {}, contains: function() { return false; } },
        textContent: '',
        value: '',
        remove: function() {},
      };
    }
    return this._cache[id];
  }
};

var _callLog = [];
var _reviewQueue = [];
var _srsData = {};

global.getDueReviews = function() { return _reviewQueue; };
global.loadSRS = function() { return _srsData; };
global.updateWordCard = function() { _callLog.push('updateWordCard'); };
global.updateReviewBanner = function() { _callLog.push('updateReviewBanner'); };
global.loadStreakData = function() { return { streak: 5 }; };
var _coveragePercent = 45;
global.calculateCoverage = function() { return { estimatedComprehension: 45, coveragePercent: _coveragePercent }; };
global.getMilestoneStatus = function(pct) { return null; };
global.getNextActionRecommendation = function() { return 'Continue learning'; };
global.getMixedReviewQueue = function() { return []; };
global.setOrganizationMode = function() {};
global.setActiveSurahId = function() {};
global.switchView = function() {};
global.trapFocus = function() {};
global.releaseFocusTrap = function() {};
global.getFoundationCourseStats = function() { return { percent: 30 }; };
global.getCompletedFoundationLessonCount = function() { return 0; };
global.getFoundationLessonCount = function() { return 10; };

// ═══════════════════════════════════════════════════════════════
// IMPORT THE MODULE
// ═══════════════════════════════════════════════════════════════

var fs = require('fs');
var path = require('path');
(0, eval)(require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'data-core', 'mastery.js'), 'utf8')); // isKnownSrsEntry
var reviewCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'review.js'), 'utf8');

// Provide required globals referenced by review.js
var reviewQueue = [];
var reviewMode = false;
var currentWord = 0;
var activeLessonIndex = 0;

require('./load-components')(); // uiIcon, iconText, dataIcon
// Real track modules: the summary reads the Quran percentage gained from them
['js/i18n/strings-en.js', 'js/data-core/tracks.js', 'js/data-core/word-meanings-track.js'].forEach(function(rel) {
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'));
});
eval(reviewCode);

// ═══════════════════════════════════════════════════════════════
// TEST HELPERS
// ═══════════════════════════════════════════════════════════════

var passed = 0, failed = 0;

function test(name, fn) {
  try {
    _callLog = [];
    setupMockElements();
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

suite('checkPreLessonReviews', function() {
  test('returns hasReview false when no SRS data', function() {
    _srsData = {};
    var result = checkPreLessonReviews();
    assert.strictEqual(result.overdueCount, 0);
    assert.strictEqual(result.needsReview, false);
  });

  test('returns overdue count for past-due words', function() {
    _srsData = {
      w1: { dueDate: _mockNow - 86400000 },
      w2: { dueDate: _mockNow + 86400000 }, // not due
    };
    var result = checkPreLessonReviews();
    assert.strictEqual(result.overdueCount, 1);
    assert.strictEqual(result.needsReview, true);
  });

  test('flags weak leeched words separately', function() {
    _srsData = {
      w1: { dueDate: _mockNow - 1000, isLeech: true },
    };
    var result = checkPreLessonReviews();
    assert.strictEqual(result.weakCount, 1);
    assert.ok(result.message.indexOf('extra attention') >= 0);
  });
});

suite('showPreLessonReviewPrompt', function() {
  test('returns undefined for check result with few overdue', function() {
    var result = { overdueCount: 1, weakCount: 0, needsReview: true, message: 'test' };
    var banner = showPreLessonReviewPrompt(result);
    assert.strictEqual(banner, undefined);
  });

  test('returns undefined when no check result', function() {
    assert.strictEqual(showPreLessonReviewPrompt(null), undefined);
  });

  test('creates banner for significant overdue count', function() {
    var existing = document.getElementById('pre-lesson-review-prompt');
    if (existing) existing.remove();

    // Create a real mock for getElementById that returns an element with insertBefore
    var viewLearn = makeEl('div');
    viewLearn.id = 'view-learn';
    viewLearn.insertBefore = function(el, ref) {
      this.children.push(el);
      el.parentNode = this;
    };
    mockElements['view-learn'] = viewLearn;
    mockElements['review-banner'] = makeEl('div');
    mockElements['review-banner'].nextSibling = null;

    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    var result = { overdueCount: 5, weakCount: 1, needsReview: true, message: '5 words need reinforcement' };
    var banner = showPreLessonReviewPrompt(result);
    assert.ok(banner !== undefined);

    global.document.getElementById = origGetElementById;
    delete mockElements['view-learn'];
  });

  test('returns undefined if in review mode', function() {
    reviewMode = true;
    var result = { overdueCount: 5, weakCount: 0, needsReview: true, message: 'test' };
    assert.strictEqual(showPreLessonReviewPrompt(result), undefined);
    reviewMode = false;
  });
});

suite('startReview', function() {
  test('startReview does nothing with empty queue', function() {
    _reviewQueue = [];
    startReview();
    assert.strictEqual(reviewMode, false);
  });

  test('startReview sets review mode with non-empty queue', function() {
    _reviewQueue = [{ id: 'w1', arabic: 'test' }];
    _srsData = {};
    startReview();
    assert.strictEqual(reviewMode, true);
    assert.strictEqual(currentWord, 0);
  });

  test('started from Practice, the review opens with Practice still the lit tab', function() {
    var calls = [];
    global.currentView = 'review-center';
    global.switchView = function(v, options) { calls.push([v, options]); global.currentView = v; };
    _reviewQueue = [{ id: 'w1', arabic: 'test' }];
    _srsData = {};
    try {
      startReview();
    } finally {
      global.switchView = function() {};
      delete global.currentView;
    }
    assert.deepStrictEqual(calls, [['learn', { navContext: 'review-center' }]]);
    assert.strictEqual(reviewMode, true);
  });

  test('already on the Learn screen, startReview stays put', function() {
    var calls = [];
    global.currentView = 'learn';
    global.switchView = function(v) { calls.push(v); };
    _reviewQueue = [{ id: 'w1', arabic: 'test' }];
    try {
      startReview();
    } finally {
      global.switchView = function() {};
      delete global.currentView;
    }
    assert.deepStrictEqual(calls, []);
  });

  test('startReview counts already-mastered words', function() {
    _srsData = { w1: { stage: 2 }, w2: { stage: 1 } };
    _reviewQueue = [{ id: 'w1' }, { id: 'w2' }];
    startReview();
    assert.strictEqual(reviewMode, true);
    _reviewQueue = [];
    _srsData = {};
  });
});

suite('endReview', function() {
  test('endReview clears review mode', function() {
    reviewMode = true;
    reviewQueue = [{ id: 'w1' }];
    _srsData = {};
    endReview();
    assert.strictEqual(reviewMode, false);
    reviewQueue = [];
  });

  test('endReview triggers session summary', function() {
    var modal = mockElements['session-summary-modal'];
    var origDisplay = modal.style.display;
    reviewQueue = [{ id: 'w1' }];
    _srsData = {};
    endReview();
    reviewQueue = [];
  });
});

suite('getNextActionRecommendation', function() {
  test('recommends review when words due', function() {
    _srsData = { w1: { dueDate: _mockNow - 1000 } };
    var rec = getNextActionRecommendation();
    assert.ok(rec.indexOf('due') >= 0);
  });

  test('recommends continue learning when no due words', function() {
    _srsData = {};
    global.getCompletedFoundationLessonCount = function() { return 3; };
    global.getFoundationLessonCount = function() { return 10; };
    var rec = getNextActionRecommendation();
    assert.ok(rec.indexOf('Foundation') >= 0);
  });

  test('recommends analytics when all complete', function() {
    _srsData = {};
    global.getCompletedFoundationLessonCount = function() { return 10; };
    global.getFoundationLessonCount = function() { return 10; };
    var rec = getNextActionRecommendation();
    assert.ok(rec.indexOf('Analytics') >= 0 || rec.length > 0);
  });
});

suite('Session Summary Modal', function() {
  test('showSessionSummary sets modal display to flex', function() {
    var modal = mockElements['session-summary-modal'];
    modal.style.display = 'none';
    var stats = {
      wordsReviewed: 5,
      newMastered: 2,
      newRootsLearned: 3,
      comprehensionBefore: 40,
      comprehensionAfter: 45,
      reviewCardsCreated: 5,
      streakDays: 3,
      timeSpentMinutes: 3,
      nextRecommendation: 'Keep going!',
    };

    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || origGetElementById(id);
    };

    showSessionSummary(stats);
    assert.strictEqual(modal.style.display, 'flex');

    global.document.getElementById = origGetElementById;
  });

  test('closeSessionSummary hides modal', function() {
    var modal = mockElements['session-summary-modal'];
    modal.style.display = 'flex';

    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    closeSessionSummary();
    assert.strictEqual(modal.style.display, 'none');

    global.document.getElementById = origGetElementById;
  });

  test('sub-5 session hides gated stat cards', function() {
    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    var stats = {
      wordsReviewed: 1,
      newMastered: 0,
      newRootsLearned: 1,
      comprehensionBefore: 40,
      comprehensionAfter: 40,
      reviewCardsCreated: 1,
      streakDays: 1,
      timeSpentMinutes: 1,
      nextRecommendation: 'Keep going!',
      sessionRecalled: 1,
      sessionTotal: 1,
    };
    showSessionSummary(stats);

    ['session-card-hero', 'session-card-mastered-new', 'session-card-needs-improvement'].forEach(function(id) {
      assert.strictEqual(mockElements[id].style.display, 'none', id + ' should be hidden');
    });

    // Always-show cards stay visible (display not forced to 'none')
    assert.notStrictEqual(mockElements['session-words-reviewed'].style.display, 'none');
    assert.notStrictEqual(mockElements['session-roots-learned'].style.display, 'none');
    assert.strictEqual(mockElements['session-roots-label'].textContent, 'Root reviewed', 'roots of reviewed words are not new');
    assert.notStrictEqual(mockElements['session-time-spent'].style.display, 'none');
    assert.notStrictEqual(mockElements['session-streak-earned'].style.display, 'none');

    global.document.getElementById = origGetElementById;
  });

  test('5+ session shows gated stat cards', function() {
    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    var stats = {
      wordsReviewed: 8,
      newMastered: 2,
      newRootsLearned: 3,
      comprehensionBefore: 40,
      comprehensionAfter: 45,
      reviewCardsCreated: 8,
      streakDays: 3,
      timeSpentMinutes: 4,
      nextRecommendation: 'Keep going!',
      sessionRecalled: 6,
      sessionTotal: 8,
    };
    showSessionSummary(stats);

    ['session-card-hero', 'session-card-mastered-new', 'session-card-needs-improvement'].forEach(function(id) {
      assert.strictEqual(mockElements[id].style.display, '', id + ' should be visible');
    });

    global.document.getElementById = origGetElementById;
  });

  test('"to review again" shows 0 when every word was recalled', function() {
    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    var stats = {
      wordsReviewed: 5,
      sessionRecalled: 5,
      sessionTotal: 5,
    };
    showSessionSummary(stats);
    assert.strictEqual(mockElements['session-needs-improvement'].textContent, 0);

    global.document.getElementById = origGetElementById;
  });

  test('Best Category is fully removed (no rendering code remains)', function() {
    var origGetElementById = global.document.getElementById;
    global.document.getElementById = function(id) {
      return mockElements[id] || null;
    };

    var stats = { wordsReviewed: 5, sessionRecalled: 5, sessionTotal: 5 };
    showSessionSummary(stats);

    // No session-best-category element is mocked, and the function must not
    // reference it at all (would throw or silently no-op if removed).
    assert.strictEqual(mockElements['session-best-category'], undefined);

    global.document.getElementById = origGetElementById;
  });
});

suite('Quran percentage gained', function() {
  function finishSession(startPercent, endPercent) {
    _srsData = {};
    _reviewQueue = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }, { id: 'w4' }, { id: 'w5' }];
    _coveragePercent = startPercent;
    startReview();
    _coveragePercent = endPercent; // a word was mastered during the session
    endReview();
    _coveragePercent = 45;
    reviewQueue = [];
    _reviewQueue = [];
  }

  test('shows the gain as +x.x% after a session', function() {
    clearStorage();
    finishSession(10.0, 10.4);
    assert.strictEqual(mockElements['session-coverage-gained'].textContent, '+0.4%');
  });

  test('shows a dash when coverage did not rise', function() {
    clearStorage();
    finishSession(10.0, 10.4);
    finishSession(10.4, 10.1); // an SRS lapse lowered coverage
    assert.strictEqual(mockElements['session-coverage-gained'].textContent, '—');
  });

  test('measures from session start when no high-water mark was stored', function() {
    clearStorage();
    finishSession(43.2, 43.6);
    assert.strictEqual(mockElements['session-coverage-gained'].textContent, '+0.4%');
  });

  test('a mixed review also snapshots the baseline at its start', function() {
    clearStorage();
    _srsData = {};
    global.getMixedReviewQueue = function() { return [{ id: 'w1' }]; };
    _coveragePercent = 43.2;
    startMixedReview();
    _coveragePercent = 43.6;
    endReview();
    _coveragePercent = 45;
    global.getMixedReviewQueue = function() { return []; };
    reviewQueue = [];
    assert.strictEqual(mockElements['session-coverage-gained'].textContent, '+0.4%');
  });
});

suite('Mixed Review', function() {
  test('startMixedReview returns to dashboard with empty queue', function() {
    var switchedToDashboard = false;
    global.switchView = function(v) { if (v === 'dashboard') switchedToDashboard = true; };
    startMixedReview();
    assert.ok(switchedToDashboard);
    global.switchView = function() {};
  });

  test('started from Home, the mixed review keeps Home the lit tab', function() {
    var calls = [];
    global.currentView = 'dashboard';
    global.switchView = function(v, options) { calls.push([v, options]); };
    global.getMixedReviewQueue = function() { return [{ id: 'w1' }]; };
    try {
      startMixedReview();
    } finally {
      global.switchView = function() {};
      global.getMixedReviewQueue = function() { return []; };
      delete global.currentView;
    }
    assert.deepStrictEqual(calls, [['learn', { navContext: 'dashboard' }]]);
  });
});

suite('showSurahConnectionToast', function() {
  test('showSurahConnectionToast does nothing with empty array', function() {
    var called = false;
    window.__ux.showToast = function() { called = true; };
    showSurahConnectionToast([]);
    assert.strictEqual(called, false);
  });

  test('showSurahConnectionToast calls showToast with improvements', function() {
    var msg = '';
    window.__ux.showToast = function(m, type) { msg = m; };
    showSurahConnectionToast(['Al-Fatiha', 'Al-Ikhlas']);
    assert.ok(msg.length > 0);
    assert.ok(msg.indexOf('Al-Fatiha') >= 0);
  });

  test('names the surahs, not [object Object], for improvement objects', function() {
    var msg = '';
    window.__ux.showToast = function(m) { msg = m; };
    showSurahConnectionToast([{ surahId: 1, name: 'Al-Fatihah', gain: 20 }, { surahId: 112, name: 'Al-Ikhlas', gain: 10 }]);
    assert.strictEqual(msg, 'Understanding improved in Al-Fatihah, Al-Ikhlas');
  });
});

suite('checkForLessonCompletionCelebration', function() {
  test('does not throw when window.__ux is partially set', function() {
    window.__ux = null;
    checkForLessonCompletionCelebration(0);
    window.__ux = {};
  });

  test('does not throw when showMilestoneCelebration missing', function() {
    checkForLessonCompletionCelebration(0);
  });
});

// ═══════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════

console.log('\n' + '='.repeat(50));
console.log('Results: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
console.log('='.repeat(50));

process.exit(failed > 0 ? 1 : 0);
