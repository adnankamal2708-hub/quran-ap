#!/usr/bin/env node
/**
 * services.test.js — Service Layer Pure Function Tests
 *
 * Tests the pure functions from auth-service, sync-service, and
 * user-service without requiring ES module imports (which Node.js
 * cannot resolve from CDN URLs).
 *
 * Pure functions tested:
 *   - _translateFirebaseError (auth-service)
 *   - checkActionCode (auth-service)
 *   - exportLocalData (sync-service)
 *   - importLocalData (sync-service)
 *   - mergeData (sync-service)
 *   - mergeSettings (user-service)
 *   - computeLearningSummary (user-service)
 *
 * Run: node test/services.test.js
 */

var assert = require('assert');

// ── Mock Setup ──
var _storage = {};
global.localStorage = {
  getItem: function(k) { return _storage[k] !== undefined ? _storage[k] : null; },
  setItem: function(k, v) { _storage[k] = String(v); },
  removeItem: function(k) { delete _storage[k]; },
  clear: function() { _storage = {}; },
};
function clearStorage() { _storage = {}; }

var OriginalDate = global.Date;
var _mockNow = new Date('2026-07-07T12:00:00Z').getTime();
global.Date = function() {
  if (arguments.length === 0) return new OriginalDate(_mockNow);
  return new (Function.prototype.bind.apply(OriginalDate, [null].concat(Array.prototype.slice.call(arguments))))();
};
global.Date.now = function() { return _mockNow; };
global.Date.prototype = OriginalDate.prototype;
global.Date.UTC = OriginalDate.UTC;
global.Date.parse = OriginalDate.parse;

global.window = {};
// Keep console.log for test output, only suppress warn/error to avoid noise
global.console = { log: console.log, warn: function() {}, error: function() {} };
global.URLSearchParams = require('url').URLSearchParams;

// ═══════════════════════════════════════════════════════════════
// Copied Pure Functions (from service files)
//
// These are copied directly because the source files use ES module
// import statements (e.g., from CDN URLs) that Node.js cannot eval.
// ═══════════════════════════════════════════════════════════════

// ── From auth-service.js ──

function _translateFirebaseError(error) {
  var code = error.code || error.message || 'unknown';

  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('This email is already registered. Try signing in instead.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled.');
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return new Error('Invalid email or password.');
    case 'auth/weak-password':
      return new Error('Password should be at least 6 characters.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please try again later.');
    case 'auth/requires-recent-login':
      return new Error('Please sign in again before making this change.');
    case 'auth/network-request-failed':
      return new Error('Network error. Check your connection and try again.');
    case 'auth/operation-not-allowed':
      return new Error('Email/password sign-in is not enabled. Please contact support.');
    case 'auth/expired-action-code':
      return new Error('This verification link has expired. Please request a new one.');
    case 'auth/invalid-action-code':
      return new Error('This verification link is invalid. Please request a new one.');
    default:
      console.warn('[auth] Untranslated error:', code);
      return new Error('Something went wrong. Please try again.');
  }
}

function checkActionCode() {
  var params = new URLSearchParams(window.location.search);
  var mode = params.get('mode');
  var oobCode = params.get('oobCode');
  var continueUrl = params.get('continueUrl');

  if (mode === 'resetPassword' && oobCode) {
    return { mode: 'resetPassword', oobCode: oobCode, continueUrl: continueUrl };
  }
  if (mode === 'verifyEmail' && oobCode) {
    return { mode: 'verifyEmail', oobCode: oobCode, continueUrl: continueUrl };
  }
  return { mode: null, oobCode: null, continueUrl: null };
}

// ── From sync-service.js ──
//
// Loaded from the real source (not copied) so these tests can never drift
// from production. sync-service.js has no ES imports — Firebase is reached
// through window.__firebaseCore at call time — so it runs as a plain script.

var vm = require('vm');
var path = require('path');
var fs = require('fs');
['js/services/config.js', 'js/data-core/tracks.js', 'js/services/sync-service.js'].forEach(function(f) {
  var full = path.join(__dirname, '..', f);
  vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
});

// ── From user-service.js ──

function mergeSettings(saved) {
  var defaults = { dailyLimit: 25, sessionSize: 20, autoImport: true };
  if (!saved || typeof saved !== 'object') return defaults;

  var result = {};
  Object.keys(defaults).forEach(function (key) {
    result[key] = (saved[key] !== undefined) ? saved[key] : defaults[key];
  });
  return result;
}

function computeLearningSummary() {
  var srsStats = typeof getSRSStats === 'function' ? getSRSStats() : { total: 0, mature: 0, totalReviews: 0 };
  var streakData = typeof loadStreakData === 'function' ? loadStreakData() : { streak: 0 };

  return {
    totalWords: srsStats.total || 0,
    wordsMastered: srsStats.mature || 0,
    totalReviews: srsStats.totalReviews || 0,
    streak: streakData.streak || 0,
    averageRetention: srsStats.avgRetention || 0,
  };
}

// ═══════════════════════════════════════════════════════════════
// TESTS
// ═══════════════════════════════════════════════════════════════

var passed = 0, failed = 0;

function test(name, fn) {
  try { clearStorage(); fn(); passed++; console.log('  \u2705 ' + name); }
  catch (e) { failed++; console.log('  \u274C ' + name); console.log('     ' + e.message.split('\n')[0]); }
}

function suite(name, fn) { console.log('\n\uD83D\uDCCB ' + name); fn(); }

// ═══════════════════════════════════════════════════════════════
// Auth — _translateFirebaseError
// ═══════════════════════════════════════════════════════════════

suite('Auth — _translateFirebaseError', function() {
  test('auth/user-not-found returns message about email', function() {
    var err = _translateFirebaseError({ code: 'auth/user-not-found' });
    assert.ok(err.message.indexOf('email') >= 0 || err.message.indexOf('Invalid') >= 0);
  });

  test('auth/wrong-password returns message about password', function() {
    var err = _translateFirebaseError({ code: 'auth/wrong-password' });
    assert.ok(err.message.indexOf('password') >= 0 || err.message.indexOf('Invalid') >= 0);
  });

  test('auth/invalid-credential returns invalid message', function() {
    var err = _translateFirebaseError({ code: 'auth/invalid-credential' });
    assert.ok(err.message.length > 0);
  });

  test('auth/email-already-in-use returns appropriate message', function() {
    var err = _translateFirebaseError({ code: 'auth/email-already-in-use' });
    assert.ok(err.message.indexOf('already') >= 0);
  });

  test('auth/weak-password returns message about 6 characters', function() {
    var err = _translateFirebaseError({ code: 'auth/weak-password' });
    assert.ok(err.message.indexOf('6') >= 0);
  });

  test('auth/invalid-email returns message about valid email', function() {
    var err = _translateFirebaseError({ code: 'auth/invalid-email' });
    assert.ok(err.message.indexOf('email') >= 0);
  });

  test('auth/too-many-requests returns message about try later', function() {
    var err = _translateFirebaseError({ code: 'auth/too-many-requests' });
    assert.ok(err.message.indexOf('later') >= 0);
  });

  test('auth/network-request-failed returns message about network', function() {
    var err = _translateFirebaseError({ code: 'auth/network-request-failed' });
    assert.ok(err.message.toLowerCase().indexOf('network') >= 0 || err.message.toLowerCase().indexOf('connection') >= 0);
  });

  test('auth/requires-recent-login returns message about sign in again', function() {
    var err = _translateFirebaseError({ code: 'auth/requires-recent-login' });
    assert.ok(err.message.indexOf('sign in') >= 0);
  });

  test('auth/expired-action-code returns message about expired', function() {
    var err = _translateFirebaseError({ code: 'auth/expired-action-code' });
    assert.ok(err.message.indexOf('expired') >= 0);
  });

  test('auth/invalid-action-code returns message about invalid', function() {
    var err = _translateFirebaseError({ code: 'auth/invalid-action-code' });
    assert.ok(err.message.indexOf('invalid') >= 0);
  });

  test('auth/user-disabled returns message about disabled', function() {
    var err = _translateFirebaseError({ code: 'auth/user-disabled' });
    assert.ok(err.message.indexOf('disabled') >= 0);
  });

  test('auth/operation-not-allowed returns message about not enabled', function() {
    var err = _translateFirebaseError({ code: 'auth/operation-not-allowed' });
    assert.ok(err.message.indexOf('not enabled') >= 0);
  });

  test('unknown error code returns fallback message', function() {
    var err = _translateFirebaseError({ code: 'auth/some-unknown-error' });
    assert.ok(err.message.indexOf('try again') >= 0);
  });

  test('handles error object with message instead of code', function() {
    var err = _translateFirebaseError({ message: 'auth/user-not-found' });
    assert.ok(err.message.length > 0);
  });

  test('handles error with no code or message', function() {
    var err = _translateFirebaseError({});
    assert.ok(err.message.length > 0);
  });
});

// ═══════════════════════════════════════════════════════════════
// Auth — checkActionCode
// ═══════════════════════════════════════════════════════════════

suite('Auth — checkActionCode', function() {
  test('returns null mode when no URL params', function() {
    window.location = { search: '' };
    var result = checkActionCode();
    assert.strictEqual(result.mode, null);
    assert.strictEqual(result.oobCode, null);
  });

  test('detects resetPassword mode', function() {
    window.location = { search: '?mode=resetPassword&oobCode=abc123&continueUrl=/' };
    var result = checkActionCode();
    assert.strictEqual(result.mode, 'resetPassword');
    assert.strictEqual(result.oobCode, 'abc123');
    assert.strictEqual(result.continueUrl, '/');
  });

  test('detects verifyEmail mode', function() {
    window.location = { search: '?mode=verifyEmail&oobCode=xyz789' };
    var result = checkActionCode();
    assert.strictEqual(result.mode, 'verifyEmail');
    assert.strictEqual(result.oobCode, 'xyz789');
  });

  test('returns null when mode is present but no oobCode', function() {
    window.location = { search: '?mode=resetPassword' };
    var result = checkActionCode();
    assert.strictEqual(result.mode, null);
  });

  test('returns null for unknown mode', function() {
    window.location = { search: '?mode=unknown&oobCode=abc' };
    var result = checkActionCode();
    assert.strictEqual(result.mode, null);
  });
});

// ═══════════════════════════════════════════════════════════════
// Sync — exportLocalData
// ═══════════════════════════════════════════════════════════════

suite('Sync — exportLocalData', function() {
  test('exports multiple localStorage keys', function() {
    clearStorage();
    localStorage.setItem('quran_srs_data', JSON.stringify({ w1: { stage: 3 } }));
    localStorage.setItem('quran_favorites', JSON.stringify({ w1: true }));
    localStorage.setItem('quran_streak', JSON.stringify({ streak: 5 }));
    localStorage.setItem('quran_settings', JSON.stringify({ dailyLimit: 50 }));

    var data = exportLocalData();
    assert.ok(data.srsData !== undefined, 'should include srsData');
    assert.ok(data.favorites !== undefined, 'should include favorites');
    assert.ok(data.streak !== undefined, 'should include streak');
    assert.ok(data.settings !== undefined, 'should include settings');
    assert.ok(data._exportedAt !== undefined, 'should include timestamp');
    assert.strictEqual(data.srsData.w1.stage, 3);
    assert.strictEqual(data.streak.streak, 5);
  });

  test('exportLocalData handles empty localStorage', function() {
    clearStorage();
    var data = exportLocalData();
    assert.ok(typeof data === 'object');
    assert.ok(data._exportedAt !== undefined);
    // No keys should be present
    assert.strictEqual(data.srsData, undefined);
  });

  test('exportLocalData skips corrupted JSON gracefully', function() {
    clearStorage();
    localStorage.setItem('quran_srs_data', '{bad json');
    var data = exportLocalData();
    assert.ok(data._exportedAt !== undefined, 'should not crash');
    assert.strictEqual(data.srsData, undefined, 'should skip corrupted data');
  });

  test('exports all known data keys', function() {
    clearStorage();
    localStorage.setItem('quran_srs_data', '{}');
    localStorage.setItem('quran_favorites', '{}');
    localStorage.setItem('quran_notes', '{}');
    localStorage.setItem('quran_streak', '{}');
    localStorage.setItem('quran_quiz', '{}');
    localStorage.setItem('quran_settings', '{}');
    localStorage.setItem('quran_lesson_progress', '{}');
    localStorage.setItem('quran_surah_progress', '{}');
    localStorage.setItem('quran_foundation_progress', '{}');
    localStorage.setItem('quran_analytics_history', '{}');
    localStorage.setItem('quran_analytics_achievements', '{}');
    localStorage.setItem('quran_analytics_sessions', '{}');

    var data = exportLocalData();
    assert.ok(data.srsData !== undefined, 'srsData');
    assert.ok(data.favorites !== undefined, 'favorites');
    assert.ok(data.notes !== undefined, 'notes');
    assert.ok(data.streak !== undefined, 'streak');
    assert.ok(data.quiz !== undefined, 'quiz');
    assert.ok(data.settings !== undefined, 'settings');
    assert.ok(data.lessonProgress !== undefined, 'lessonProgress');
    assert.ok(data.surahProgress !== undefined, 'surahProgress');
    assert.ok(data.foundationProgress !== undefined, 'foundationProgress');
    assert.ok(data.analyticsHistory !== undefined, 'analyticsHistory');
    assert.ok(data.analyticsAchievements !== undefined, 'analyticsAchievements');
    assert.ok(data.analyticsSessions !== undefined, 'analyticsSessions');
  });
});

// ═══════════════════════════════════════════════════════════════
// Sync — importLocalData
// ═══════════════════════════════════════════════════════════════

suite('Sync — importLocalData', function() {
  test('imports data from object into localStorage', function() {
    clearStorage();
    var result = importLocalData({
      srsData: { w1: { stage: 3 } },
      favorites: { w1: true },
      streak: { streak: 10 },
    });
    assert.ok(result.imported.length >= 3, 'should import 3 keys');
    assert.strictEqual(result.skipped.length, 0);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_srs_data')).w1.stage, 3);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_streak')).streak, 10);
  });

  test('importLocalData returns error for null input', function() {
    var result = importLocalData(null);
    assert.ok(result.error !== undefined);
  });

  test('importLocalData returns error for non-object input', function() {
    var result = importLocalData('string');
    assert.ok(result.error !== undefined);
  });

  test('importLocalData handles empty object', function() {
    var result = importLocalData({});
    assert.strictEqual(result.imported.length, 0);
    assert.strictEqual(result.skipped.length, 0);
  });

  test('importLocalData skips unknown keys', function() {
    var result = importLocalData({ unknownKey: 'test' });
    assert.strictEqual(result.imported.length, 0);
    assert.strictEqual(result.skipped.length, 0);
  });

  test('import restores all known data keys', function() {
    clearStorage();
    var data = {};
    var mappings = ['srsData','favorites','notes','streak','quiz','settings',
      'lessonProgress','surahProgress','foundationProgress',
      'analyticsHistory','analyticsAchievements','analyticsSessions'];
    mappings.forEach(function(k) { data[k] = {}; });
    data.srsData = { w1: { stage: 3 } };
    data.favorites = { w1: true };
    data.streak = { streak: 7 };

    var result = importLocalData(data);
    assert.ok(result.imported.length >= 3);
  });
});

// ═══════════════════════════════════════════════════════════════
// Sync — mergeData
// ═══════════════════════════════════════════════════════════════

suite('Sync — mergeData', function() {
  test('returns local when cloud is null', function() {
    var merged = mergeData({ srsData: { w1: { stage: 2 } }, favorites: {} }, null);
    assert.strictEqual(merged.srsData.w1.stage, 2);
  });

  test('returns cloud when local is null', function() {
    var merged = mergeData(null, { srsData: { w1: { stage: 3 } }, favorites: {} });
    assert.strictEqual(merged.srsData.w1.stage, 3);
  });

  test('returns empty object when both null', function() {
    var merged = mergeData(null, null);
    assert.ok(typeof merged === 'object');
  });

  test('SRS merge keeps entry with more reviews (local wins)', function() {
    var local = { srsData: { w1: { stage: 3, totalReviews: 15 } }, favorites: {} };
    var cloud = { srsData: { w1: { stage: 1, totalReviews: 5 } }, favorites: {} };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.srsData.w1.stage, 3);
  });

  test('SRS merge keeps entry with more reviews (cloud wins)', function() {
    var local = { srsData: { w1: { stage: 1, totalReviews: 5 } }, favorites: {} };
    var cloud = { srsData: { w1: { stage: 3, totalReviews: 15 } }, favorites: {} };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.srsData.w1.stage, 3);
  });

  test('SRS merge handles unique keys from both sides', function() {
    var local = { srsData: { w1: { stage: 1 } }, favorites: {} };
    var cloud = { srsData: { w2: { stage: 3 } }, favorites: {} };
    var merged = mergeData(local, cloud);
    assert.ok(merged.srsData.w1 !== undefined);
    assert.ok(merged.srsData.w2 !== undefined);
  });

  test('favorites merge is a union', function() {
    var local = { srsData: {}, favorites: { w1: true, w3: true } };
    var cloud = { srsData: {}, favorites: { w2: true, w3: true } };
    var merged = mergeData(local, cloud);
    assert.ok(merged.favorites.w1, 'local favorite preserved');
    assert.ok(merged.favorites.w2, 'cloud favorite included');
    assert.ok(merged.favorites.w3, 'shared favorite preserved');
    assert.strictEqual(Object.keys(merged.favorites).length, 3);
  });

  test('notes merge prefers local', function() {
    var local = { srsData: {}, notes: { w1: 'local note', w2: 'also local' } };
    var cloud = { srsData: {}, notes: { w1: 'cloud note', w3: 'cloud only' } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.notes.w1, 'local note', 'local note wins');
    assert.strictEqual(merged.notes.w2, 'also local', 'local-only preserved');
    assert.strictEqual(merged.notes.w3, 'cloud only', 'cloud-only included');
  });

  test('streak keeps the higher value', function() {
    var local = { srsData: {}, streak: { streak: 3, lastDate: '2026-07-05' } };
    var cloud = { srsData: {}, streak: { streak: 7, lastDate: '2026-07-07' } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.streak.streak, 7);
  });

  test('quiz takes max correct and total', function() {
    var local = { srsData: {}, quiz: { correct: 10, total: 20 } };
    var cloud = { srsData: {}, quiz: { correct: 15, total: 25 } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.quiz.correct, 15);
    assert.strictEqual(merged.quiz.total, 25);
  });

  test('settings prefers local', function() {
    var local = { srsData: {}, settings: { dailyLimit: 50 } };
    var cloud = { srsData: {}, settings: { dailyLimit: 25 } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.settings.dailyLimit, 50);
  });

  test('surahProgress takes the one with more completed surahs', function() {
    var local = { srsData: {}, surahProgress: { completedSurahs: [1, 2], quizPassed: {} } };
    var cloud = { srsData: {}, surahProgress: { completedSurahs: [1, 2, 3], quizPassed: {} } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.surahProgress.completedSurahs.length, 3);
  });

  test('foundationProgress takes the one with more completed lessons', function() {
    var local = { srsData: {}, foundationProgress: { completedLessons: ['l1', 'l2', 'l3'] } };
    var cloud = { srsData: {}, foundationProgress: { completedLessons: ['l1'] } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.foundationProgress.completedLessons.length, 3);
  });
});

// ═══════════════════════════════════════════════════════════════
// Sync — no progress loss across devices
// ═══════════════════════════════════════════════════════════════

suite('Sync — no progress loss across devices', function() {
  test('every synced key survives mergeData when only the cloud has it', function() {
    // Guards against adding a key to SYNC_KEY_MAP without merging it,
    // which silently drops the cloud copy during fullSync.
    var cloud = {};
    Object.keys(SYNC_KEY_MAP).forEach(function(k) { cloud[k] = ['analyticsHistory', 'analyticsSessions', 'patternProgress', 'wbwDone'].indexOf(k) >= 0 ? [] : {}; });
    var merged = mergeData({ srsData: {} }, cloud);
    Object.keys(SYNC_KEY_MAP).forEach(function(k) {
      assert.ok(merged[k] !== undefined && merged[k] !== null, k + ' should be kept');
    });
  });

  test('previously unsynced progress keys are exported and imported', function() {
    clearStorage();
    localStorage.setItem('quran_root_family_progress', JSON.stringify({ currentRoot: 'k-t-b', completedRoots: ['a-l-h'] }));
    localStorage.setItem('quran_difficulty_progress', JSON.stringify({ currentDifficulty: 2, completedLevels: [1] }));
    localStorage.setItem('quran_quiz_history', JSON.stringify({ correct: 1, total: 2, byWordId: {} }));
    localStorage.setItem('quran_learning_goal', JSON.stringify({ id: 'daily', setAt: 5 }));
    var data = exportLocalData();
    clearStorage();
    importLocalData(data);
    assert.deepStrictEqual(JSON.parse(localStorage.getItem('quran_root_family_progress')).completedRoots, ['a-l-h']);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_difficulty_progress')).currentDifficulty, 2);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_quiz_history')).total, 2);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_learning_goal')).id, 'daily');
  });

  test('tracks round-trip through export and import, and merge keeps the higher level', function() {
    clearStorage();
    localStorage.setItem('quran_tracks', JSON.stringify({
      version: 1, main: 'words', startFromZero: false, updatedAt: 100,
      tracks: { words: { joined: true, level: 1, percentHigh: 10, placementAttempts: 0, updatedAt: 100 } },
    }));
    var local = exportLocalData();
    assert.strictEqual(local.tracks.tracks.words.level, 1, 'tracks are exported');

    var cloud = { tracks: {
      version: 1, main: 'words', startFromZero: false, updatedAt: 50,
      tracks: { words: { joined: true, level: 2, percentHigh: 5, placementAttempts: 0, updatedAt: 50 } },
    } };
    var merged = mergeData(local, cloud);
    assert.strictEqual(merged.tracks.tracks.words.level, 2, 'higher level wins');
    assert.strictEqual(merged.tracks.tracks.words.percentHigh, 10, 'higher percentage wins');

    clearStorage();
    importLocalData(merged);
    assert.strictEqual(JSON.parse(localStorage.getItem('quran_tracks')).tracks.words.level, 2, 'tracks are imported');
  });

  test('tajweed progress merges lessons, smooth verses and review from both devices', function() {
    // tajweed-track.js and its data, so mergeData uses the real merge
    ['js/qaida/qaida-letters.js', 'js/tajweed/tajweed-makharij.js', 'js/tajweed/tajweed-lessons.js',
      'js/tajweed/verse-word-counts.js', 'js/data-core/review-schedule.js', 'js/data-core/tajweed-track.js'].forEach(function(f) {
      var full = path.join(__dirname, '..', f);
      vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
    });
    var local = { tajweedProgress: { completed: { 'tj0-1': { at: 200, score: 0.9 }, 'tj0-3': { at: 50, score: 0.7 } }, smooth: { '1:1': 300 } } };
    var cloud = { tajweedProgress: {
      completed: { 'tj0-2': { at: 100, score: 1 }, 'tj0-1': { at: 120, score: 0.85 }, 'tj0-3': { at: 80, score: 0.95 } }, smooth: { '1:1': 250, '1:2': 400 },
      review: { 'tj-letter:ba': { due: 5, step: 0 } },
    } };
    var tp = mergeData(local, cloud).tajweedProgress;
    assert.deepStrictEqual(Object.keys(tp.completed).sort(), ['tj0-1', 'tj0-2', 'tj0-3']);
    assert.deepStrictEqual(tp.completed['tj0-1'], { at: 120, score: 0.9 }, 'earliest time, best score');
    assert.deepStrictEqual(tp.completed['tj0-3'], { at: 50, score: 0.95 }, 'earliest time, best score');
    assert.deepStrictEqual(tp.smooth, { '1:1': 250, '1:2': 400 });
    assert.deepStrictEqual(tp.review, { 'tj-letter:ba': { due: 5, step: 0 } });
  });

  test('lessonProgress from the cloud reaches a new device', function() {
    var merged = mergeData({ srsData: {} }, {
      lessonProgress: { currentLesson: 3, completedLessons: [0, 1, 2], quizPassed: { 0: true, 1: true, 2: true } },
    });
    assert.deepStrictEqual(merged.lessonProgress.completedLessons, [0, 1, 2]);
    assert.strictEqual(merged.lessonProgress.currentLesson, 3);
  });

  test('foundation progress unions completions done on different devices', function() {
    var local = { foundationProgress: { currentLesson: 2, completedLessons: [0, 1], quizPassed: { 0: true, 1: true } } };
    var cloud = { foundationProgress: { currentLesson: 1, completedLessons: [0, 4], quizPassed: { 0: true, 4: true } } };
    var fp = mergeData(local, cloud).foundationProgress;
    assert.deepStrictEqual(fp.completedLessons.slice().sort(), [0, 1, 4]);
    assert.deepStrictEqual(fp.quizPassed, { 0: true, 1: true, 4: true });
    assert.strictEqual(fp.currentLesson, 2);
  });

  test('surah progress keeps quiz passes from both sides', function() {
    var local = { surahProgress: { completedSurahs: [112, 113], quizPassed: { 112: true, 113: true } } };
    var cloud = { surahProgress: { completedSurahs: [114], quizPassed: { 114: true, 113: false } } };
    var sp = mergeData(local, cloud).surahProgress;
    assert.deepStrictEqual(sp.completedSurahs.slice().sort(), [112, 113, 114]);
    assert.deepStrictEqual(sp.quizPassed, { 112: true, 113: true, 114: true });
  });

  test('root family and difficulty progress union completions', function() {
    var merged = mergeData(
      { rootFamilyProgress: { currentRoot: 'r1', completedRoots: ['r0'] }, difficultyProgress: { currentDifficulty: 2, completedLevels: [1] } },
      { rootFamilyProgress: { currentRoot: 'r2', completedRoots: ['r0', 'r5'] }, difficultyProgress: { currentDifficulty: 3, completedLevels: [1, 2] } });
    assert.deepStrictEqual(merged.rootFamilyProgress.completedRoots.slice().sort(), ['r0', 'r5']);
    assert.strictEqual(merged.rootFamilyProgress.currentRoot, 'r2', 'current root follows the more advanced side');
    assert.deepStrictEqual(merged.difficultyProgress.completedLevels.slice().sort(), [1, 2]);
    assert.strictEqual(merged.difficultyProgress.currentDifficulty, 3);
  });

  test('quiz history keeps the per-word record with more attempts', function() {
    var merged = mergeData(
      { quizHistory: { correct: 5, total: 8, byWordId: { w1: { correct: 3, total: 4 }, w2: { correct: 1, total: 1 } } } },
      { quizHistory: { correct: 7, total: 10, byWordId: { w1: { correct: 1, total: 2 }, w3: { correct: 2, total: 2 } } } });
    assert.strictEqual(merged.quizHistory.byWordId.w1.total, 4);
    assert.ok(merged.quizHistory.byWordId.w2 && merged.quizHistory.byWordId.w3);
    assert.strictEqual(merged.quizHistory.total, 10);
    assert.strictEqual(merged.quizHistory.correct, 7);
  });

  test('learning goal: most recently set wins', function() {
    var merged = mergeData({ learningGoal: { id: 'old', setAt: 100 } }, { learningGoal: { id: 'new', setAt: 200 } });
    assert.strictEqual(merged.learningGoal.id, 'new');
    merged = mergeData({ learningGoal: { id: 'mine', setAt: 300 } }, { learningGoal: { id: 'new', setAt: 200 } });
    assert.strictEqual(merged.learningGoal.id, 'mine');
  });

  test('analytics history merges by date, sorted, busier day wins', function() {
    var merged = mergeData(
      { analyticsHistory: [{ date: '2026-07-03', reviewsDone: 5 }, { date: '2026-07-01', reviewsDone: 2 }] },
      { analyticsHistory: [{ date: '2026-07-02', reviewsDone: 4 }, { date: '2026-07-03', reviewsDone: 9 }] });
    assert.deepStrictEqual(merged.analyticsHistory.map(function(e) { return e.date; }), ['2026-07-01', '2026-07-02', '2026-07-03']);
    assert.strictEqual(merged.analyticsHistory[2].reviewsDone, 9);
  });

  test('study sessions merge by start time without duplicates', function() {
    var merged = mergeData(
      { analyticsSessions: [{ startTime: 1000, duration: 5 }, { startTime: 3000, duration: 2 }] },
      { analyticsSessions: [{ startTime: 1000, duration: 8 }, { startTime: 2000, duration: 1 }] });
    assert.deepStrictEqual(merged.analyticsSessions.map(function(s) { return s.startTime; }), [1000, 2000, 3000]);
    assert.strictEqual(merged.analyticsSessions[0].duration, 8);
  });

  test('achievements union by id and keep the earliest earned date', function() {
    var merged = mergeData(
      { analyticsAchievements: { a1: { date: '2026-07-05' }, a2: { date: '2026-07-01' } } },
      { analyticsAchievements: { a1: { date: '2026-07-02' }, a3: { date: '2026-07-04' } } });
    assert.deepStrictEqual(Object.keys(merged.analyticsAchievements).sort(), ['a1', 'a2', 'a3']);
    assert.strictEqual(merged.analyticsAchievements.a1.date, '2026-07-02');
  });

  test('malformed legacy progress (missing arrays) does not throw', function() {
    var merged = mergeData({ foundationProgress: {}, surahProgress: { quizPassed: null } }, { foundationProgress: { completedLessons: [0] } });
    assert.deepStrictEqual(merged.foundationProgress.completedLessons, [0]);
    assert.deepStrictEqual(merged.surahProgress.completedSurahs, []);
  });
});

// ═══════════════════════════════════════════════════════════════
// Sync — deletions (per-item change times) and streak
// ═══════════════════════════════════════════════════════════════

suite('Sync — deletions and streak', function() {
  var NOW = Date.now(); // mocked: 2026-07-07T12:00:00Z
  var DAY = 24 * 60 * 60 * 1000;
  function ch(on, ageDays) { return { on: on, at: NOW - ageDays * DAY }; }

  test('a removal beats an older add on the other device', function() {
    var local = { favorites: {}, syncMeta: { favorites: { cw_1: ch(false, 1) } } };
    var cloud = { favorites: { cw_1: true }, syncMeta: { favorites: { cw_1: ch(true, 3) } } };
    assert.deepStrictEqual(mergeData(local, cloud).favorites, {});
  });

  test('an add beats an older removal on the other device', function() {
    var local = { favorites: {}, syncMeta: { favorites: { cw_1: ch(false, 3) } } };
    var cloud = { favorites: { cw_1: true }, syncMeta: { favorites: { cw_1: ch(true, 1) } } };
    assert.deepStrictEqual(mergeData(local, cloud).favorites, { cw_1: true });
  });

  test('saved verses: an unsave beats an older save on the other device', function() {
    var local = { savedVerses: {}, syncMeta: { verses: { '2:255': ch(false, 1) } } };
    var cloud = { savedVerses: { '2:255': NOW - 3 * DAY, '1:1': NOW - 5 * DAY }, syncMeta: { verses: { '2:255': ch(true, 3) } } };
    var merged = mergeData(local, cloud);
    assert.deepStrictEqual(merged.savedVerses, { '1:1': NOW - 5 * DAY });
    assert.strictEqual(merged.syncMeta.verses['2:255'].on, false);
  });

  test('saved verses from two devices are combined, never trimmed', function() {
    var local = { savedVerses: { '1:1': 10, '2:2': 20 } };
    var cloud = { savedVerses: { '1:1': 5, '3:3': 30 } };
    var merged = mergeData(local, cloud);
    assert.deepStrictEqual(merged.savedVerses, { '1:1': 5, '2:2': 20, '3:3': 30 });
  });

  test('saved verses are part of the synced data', function() {
    assert.strictEqual(SYNC_KEY_MAP.savedVerses, 'quran_saved_verses');
  });

  test('word patterns, word by word, guided reading and My path are synced', function() {
    assert.strictEqual(SYNC_KEY_MAP.patternProgress, 'quran_pattern_progress');
    assert.strictEqual(SYNC_KEY_MAP.wbwDone, 'quran_wbw_done');
    assert.strictEqual(SYNC_KEY_MAP.guidedReading, 'bayan_guided_reading');
    assert.strictEqual(SYNC_KEY_MAP.myPath, 'quran_my_path');
  });

  test('finished patterns and word-by-word verses from two devices are combined', function() {
    var merged = mergeData(
      { patternProgress: ['faail'], wbwDone: ['1:1', '2:3'] },
      { patternProgress: ['mafool', 'faail'], wbwDone: ['2:3', '112:1'] });
    assert.deepStrictEqual(merged.patternProgress.slice().sort(), ['faail', 'mafool']);
    assert.deepStrictEqual(merged.wbwDone.slice().sort(), ['112:1', '1:1', '2:3']);
  });

  test('guided reading keeps every surah finished on either device', function() {
    var merged = mergeData({ guidedReading: { completedSurahs: [1, 112] } }, { guidedReading: { completedSurahs: [114, 1] } });
    assert.deepStrictEqual(merged.guidedReading.completedSurahs.slice().sort(function(a, b) { return a - b; }), [1, 112, 114]);
  });

  test('My path: the more recently saved path wins whole', function() {
    var older = { version: 1, takenAt: '2026-11-01', savedAt: 100, done: { a: true } };
    var newer = { version: 1, takenAt: '2026-11-01', savedAt: 200, done: { a: true, b: true } };
    assert.deepStrictEqual(mergeData({ myPath: older }, { myPath: newer }).myPath, newer);
    assert.deepStrictEqual(mergeData({ myPath: newer }, { myPath: older }).myPath, newer);
    assert.deepStrictEqual(mergeData({ myPath: older }, {}).myPath, older);
  });

  test('a removal wins over a copy from an older app version (no timestamp)', function() {
    var local = { favorites: {}, syncMeta: { favorites: { cw_1: ch(false, 1) } } };
    var cloud = { favorites: { cw_1: true, cw_2: true } }; // old client: no syncMeta
    var merged = mergeData(local, cloud);
    assert.deepStrictEqual(merged.favorites, { cw_2: true }, 'cw_1 stays removed; untracked cw_2 kept');
  });

  test('untracked favorites still merge as a union', function() {
    var merged = mergeData({ favorites: { cw_1: true }, syncMeta: {} }, { favorites: { cw_2: true } });
    assert.deepStrictEqual(merged.favorites, { cw_1: true, cw_2: true });
  });

  test('a newer note edit wins regardless of which device made it', function() {
    var local = { notes: { cw_1: 'old local' }, syncMeta: { notes: { cw_1: ch(true, 3) } } };
    var cloud = { notes: { cw_1: 'newer cloud' }, syncMeta: { notes: { cw_1: ch(true, 1) } } };
    assert.strictEqual(mergeData(local, cloud).notes.cw_1, 'newer cloud');
  });

  test('a deleted note stays deleted', function() {
    var local = { notes: {}, syncMeta: { notes: { cw_1: ch(false, 1) } } };
    var cloud = { notes: { cw_1: 'stale text' }, syncMeta: { notes: { cw_1: ch(true, 2) } } };
    assert.strictEqual(mergeData(local, cloud).notes.cw_1, undefined);
  });

  test('untracked notes keep the legacy rule (local wins)', function() {
    var merged = mergeData({ notes: { cw_1: 'mine' }, syncMeta: {} }, { notes: { cw_1: 'theirs', cw_2: 'only cloud' } });
    assert.deepStrictEqual(merged.notes, { cw_1: 'mine', cw_2: 'only cloud' });
  });

  test('merged change log keeps the newest record per word', function() {
    var merged = mergeData(
      { syncMeta: { favorites: { cw_1: ch(true, 5) } } },
      { syncMeta: { favorites: { cw_1: ch(false, 2) } } });
    assert.strictEqual(merged.syncMeta.favorites.cw_1.on, false);
  });

  test('old removal records are kept, so stale cloud copies never resurrect', function() {
    // Uploads merge maps, so the cloud can keep cw_1 in favorites forever;
    // only the removal record keeps it removed — even years later.
    var local = { favorites: {}, syncMeta: { favorites: { cw_1: ch(false, 900) } } };
    var cloud = { favorites: { cw_1: true } };
    var merged = mergeData(local, cloud);
    assert.deepStrictEqual(merged.favorites, {});
    assert.strictEqual(merged.syncMeta.favorites.cw_1.on, false);
  });

  test('markSyncChange records { on, at } per word', function() {
    clearStorage();
    markSyncChange('favorites', 'cw_9', false);
    markSyncChange('notes', 'cw_9', true);
    markSyncChange('bogus', 'cw_9', true);
    var meta = JSON.parse(localStorage.getItem('quran_sync_meta'));
    assert.deepStrictEqual(meta.favorites.cw_9, { on: false, at: NOW });
    assert.deepStrictEqual(meta.notes.cw_9, { on: true, at: NOW });
    assert.strictEqual(meta.bogus, undefined);
    assert.ok(exportLocalData().syncMeta, 'change log is exported for sync');
  });

  test("streak dates compare as dates: '2026-10-28' is after '2026-10-9'", function() {
    var merged = mergeData(
      { streak: { streak: 9, lastDate: '2026-10-9' } },
      { streak: { streak: 2, lastDate: '2026-10-28' } });
    assert.deepStrictEqual(merged.streak, { streak: 2, lastDate: '2026-10-28' });
  });

  test('streak comes whole from the most recent device (no inflation)', function() {
    var merged = mergeData(
      { streak: { streak: 10, lastDate: '2026-10-20' } },
      { streak: { streak: 2, lastDate: '2026-10-28' } });
    assert.strictEqual(merged.streak.streak, 2, 'stale 10-day streak must not carry over');
  });

  test('same last day on both devices keeps the higher streak', function() {
    var merged = mergeData(
      { streak: { streak: 4, lastDate: '2026-10-28' } },
      { streak: { streak: 6, lastDate: '2026-10-28' } });
    assert.deepStrictEqual(merged.streak, { streak: 6, lastDate: '2026-10-28' });
  });
});

// ═══════════════════════════════════════════════════════════════
// User Service — mergeSettings
// ═══════════════════════════════════════════════════════════════

suite('User Service — mergeSettings', function() {
  test('returns defaults when saved is null', function() {
    var merged = mergeSettings(null);
    assert.strictEqual(merged.dailyLimit, 25);
    assert.strictEqual(merged.sessionSize, 20);
    assert.strictEqual(merged.autoImport, true);
  });

  test('returns defaults when saved is not an object', function() {
    var merged = mergeSettings('invalid');
    assert.strictEqual(merged.dailyLimit, 25);
  });

  test('saved values override defaults', function() {
    var merged = mergeSettings({ dailyLimit: 50, sessionSize: 15 });
    assert.strictEqual(merged.dailyLimit, 50);
    assert.strictEqual(merged.sessionSize, 15);
    assert.strictEqual(merged.autoImport, true);
  });

  test('partial saved does not override unspecified defaults', function() {
    var merged = mergeSettings({ dailyLimit: 100 });
    assert.strictEqual(merged.dailyLimit, 100);
    assert.strictEqual(merged.sessionSize, 20);
    assert.strictEqual(merged.autoImport, true);
  });

  test('saved falsey values override defaults', function() {
    var merged = mergeSettings({ autoImport: false });
    assert.strictEqual(merged.autoImport, false);
  });
});

// ═══════════════════════════════════════════════════════════════
// User Service — computeLearningSummary
// ═══════════════════════════════════════════════════════════════

suite('User Service — computeLearningSummary', function() {
  test('returns zeros when SRS functions are missing', function() {
    var summary = computeLearningSummary();
    assert.strictEqual(summary.totalWords, 0);
    assert.strictEqual(summary.wordsMastered, 0);
    assert.strictEqual(summary.totalReviews, 0);
    assert.strictEqual(summary.streak, 0);
    assert.strictEqual(summary.averageRetention, 0);
  });

  test('uses real getSRSStats when available', function() {
    global.getSRSStats = function() {
      return { total: 50, mature: 20, totalReviews: 150, avgRetention: 0.85 };
    };
    global.loadStreakData = function() {
      return { streak: 10 };
    };
    var summary = computeLearningSummary();
    assert.strictEqual(summary.totalWords, 50);
    assert.strictEqual(summary.wordsMastered, 20);
    assert.strictEqual(summary.totalReviews, 150);
    assert.strictEqual(summary.streak, 10);
    assert.strictEqual(summary.averageRetention, 0.85);

    // Cleanup
    delete global.getSRSStats;
    delete global.loadStreakData;
  });

  test('handles getSRSStats returning undefined fields', function() {
    global.getSRSStats = function() { return { }; };
    global.loadStreakData = function() { return { }; };
    var summary = computeLearningSummary();
    assert.strictEqual(summary.totalWords, 0);
    assert.strictEqual(summary.wordsMastered, 0);
    assert.strictEqual(summary.streak, 0);
    delete global.getSRSStats;
    delete global.loadStreakData;
  });
});

// ═══════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════

async function asyncTest(name, fn) {
  clearStorage();
  try { await fn(); passed++; console.log('  ✅ ' + name); }
  catch (e) { failed++; console.log('  ❌ ' + name); console.log('     ' + e.message.split('\n')[0]); }
}

(async function () {
  console.log('\n📋 Sync — free accounts');

  await asyncTest('a background upload for a free account skips quietly and never opens checkout', async function() {
    var upgrades = [];
    global.window.__premium = {
      FEATURES: { CLOUD_SYNC: 'cloud_sync' },
      hasFeature: function() { return false; },
      requestUpgrade: function(reason) { upgrades.push(reason); },
    };
    try {
      assert.strictEqual(await uploadToCloud('u1'), false);
      assert.deepStrictEqual(upgrades, []);
    } finally {
      delete global.window.__premium;
    }
  });

  console.log('\n' + '='.repeat(50));
  console.log('Results: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
  process.exitCode = failed > 0 ? 1 : 0;
})();
