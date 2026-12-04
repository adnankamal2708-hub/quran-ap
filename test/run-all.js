#!/usr/bin/env node
/**
 * run-all.js — Combined Test Runner
 *
 * Executes all test suites sequentially and reports
 * comprehensive results. Exit code 0 = all pass.
 *
 * Run: node test/run-all.js
 */

var fs = require('fs');
var path = require('path');
var cp = require('child_process');

var TEST_DIR = __dirname;
var TESTS = [
  "adaptive-goal.test.js",
  "navigation.test.js",
  "review.test.js",
  "keyboard.test.js",
  "analytics.test.js",
  "ux-polish.test.js",
  "srs.test.js",
  "srs-edge.test.js",
  "vocabulary.test.js",
  "quiz.test.js",
  "quiz-ui.test.js",
  "quiz-verse.test.js",
  "quiz-tiles.test.js",
  "quiz-length.test.js",
  "data-validation.test.js",
  "coverage-accuracy.test.js",
  "dashboard.test.js",
  "review-center.test.js",
  "milestones.test.js",
  "milestones-ui.test.js",
  "quran-data.test.js",
  "quran-pipeline.test.js",
  "quran-loader.test.js",
  "quran-reader.test.js",
  "services.test.js",
  "foundation-course.test.js",
  "foundation-grammar-note.test.js",
  "quran.test.js",
  "profile-ui.test.js",
  "premium.test.js",
  "api-checkout.test.js",
  "api-webhook.test.js",
  "api-delete-account.test.js",
  "api-customer-portal.test.js",
  "service-worker.test.js",
  "explorer.test.js",
  "occurrence-index.test.js",
  "homograph-particles.test.js",
  "ayah-readability.test.js",
  "quran-map-data.test.js",
  "quran-map.test.js",
  "quran-map-ui.test.js",
  "recitation-timing-data.test.js",
  "recitation-timing.test.js",
  "quran-follow-along.test.js",
  "quran-player.test.js",
  "saved-verses.test.js",
  "daily-ayah.test.js",
  "daily-ayah-ui.test.js",
  "word-by-word-data.test.js",
  "word-by-word.test.js",
  "auth-ui.test.js",
  "auth-service.test.js",
  "landing-gate.test.js",
  "recommendation-slot.test.js",
  "regression.test.js",
  "corpus-characters.test.js",
  "occurrence-uniqueness.test.js",
  "word-card-occurrence.test.js",
  "quran-rank.test.js",
  "vocabulary-access.test.js",
  "learn-screen.test.js",
  "tracks.test.js",
  "app-facts.test.js",
  "review-allowance.test.js",
  "landing-facts.test.js",
  "account-progress.test.js",
  "sync-pending.test.js",
  "progress-keys.test.js",
  "routes.test.js",
  "mastery.test.js",
  "adaptive-exports.test.js",
  "startup-motion.test.js",
  "screen-layout.test.js",
  "streak.test.js",
  "i18n.test.js",
  "word-meanings-track.test.js",
  "exercise-engine.test.js",
  "exercise-ui.test.js",
  "placement.test.js",
  "tracks-ui.test.js",
  "placement-ui.test.js",
  "word-drills.test.js",
  "listen-drill.test.js",
  "share-progress.test.js",
  "share-card.test.js",
  "word-forms.test.js",
  "root-lesson.test.js",
  "pattern-lesson.test.js",
  "drill-ui.test.js",
  "qaida-data.test.js",
  "qaida-lessons.test.js",
  "review-schedule.test.js",
  "qaida-track.test.js",
  "qaida-ui.test.js",
  "qaida-readability.test.js",
  "audio.test.js",
  "recorder.test.js",
  "qaida-exercises.test.js",
  "qaida-word-audio.test.js",
  "salah-data.test.js",
  "salah-lessons.test.js",
  "salah-track.test.js",
  "salah-exercises.test.js",
  "salah-figure.test.js",
  "salah-figure-motion.test.js",
  "salah-walk.test.js",
  "salah-ui.test.js",
  "my-path-data.test.js",
  "my-path-rules.test.js",
  "my-path-ui.test.js",
  "my-path-card.test.js",
  "mobile-native.test.js",
  "tajweed-data.test.js",
  "verse-word-counts.test.js",
  "word-meanings.test.js",
  "canonical-ids.test.js",
  "lesson-examples.test.js",
  "tafsir-sources.test.js",
  "tajweed-track.test.js",
  "tajweed-exercises.test.js",
  "tajweed-ui.test.js",
];
var totalPassed = 0;
var totalFailed = 0;
var totalTests = 0;
var results = [];
var startTime = Date.now();

console.log('='.repeat(60));
console.log('  QURAN VOCABULARY APP — COMPREHENSIVE TEST SUITE');
console.log('='.repeat(60));
console.log('Date: ' + new Date().toISOString());
console.log('Node: ' + process.version);
console.log('='.repeat(60) + '\n');

TESTS.forEach(function(testFile) {
  var testPath = path.join(TEST_DIR, testFile);
  if (!fs.existsSync(testPath)) {
    console.log('\u26A0 Skipping ' + testFile + ' (not found)');
    return;
  }

  console.log('\uD83D\uDD0D Running: ' + testFile);
  var testStart = Date.now();

  try {
    var output = cp.execSync('node "' + testPath + '"', {
      cwd: path.join(TEST_DIR, '..'),
      timeout: 60000,
      encoding: 'utf8',
    });

    var elapsed = ((Date.now() - testStart) / 1000).toFixed(1);
    console.log(output);

    // Parse results
    var match = output.match(/Results: (\d+) passed, (\d+) failed/);
    if (match) {
      var p = parseInt(match[1], 10);
      var f = parseInt(match[2], 10);
      totalPassed += p;
      totalFailed += f;
      totalTests += p + f;
      results.push({ file: testFile, passed: p, failed: f, elapsed: elapsed, status: f === 0 ? 'PASS' : 'FAIL' });
    } else {
      results.push({ file: testFile, passed: 0, failed: 1, elapsed: elapsed, status: 'ERROR' });
      totalFailed++;
    }
  } catch (e) {
    var elapsed = ((Date.now() - testStart) / 1000).toFixed(1);
    console.log('  \u274C ' + testFile + ' — exited with error');
    if (e.stdout) console.log(e.stdout);
    if (e.stderr) console.log('  stderr: ' + e.stderr.substring(0, 200));

    // Even on non-zero exit, parse test results from stdout if available
    var output = e.stdout || '';
    var match = output.match(/Results: (\d+) passed, (\d+) failed/);
    if (match) {
      var p = parseInt(match[1], 10);
      var f = parseInt(match[2], 10);
      totalPassed += p;
      totalFailed += f;
      totalTests += p + f;
      results.push({ file: testFile, passed: p, failed: f, elapsed: elapsed, status: f === 0 ? 'PASS' : 'FAIL' });
    } else {
      results.push({ file: testFile, passed: 0, failed: -1, elapsed: elapsed, status: 'CRASH' });
      totalFailed++;
    }
  }
  console.log('');
});

// ── Summary Report ──

var totalElapsed = ((Date.now() - startTime) / 1000).toFixed(1);

console.log('='.repeat(60));
console.log('  QA REPORT — COMPREHENSIVE TEST SUMMARY');
console.log('='.repeat(60));
console.log('');
console.log('  Test Suite            | Status | Passed | Failed | Time');
console.log('  ' + '-'.repeat(55));
results.forEach(function(r) {
  var icon = r.status === 'PASS' ? '\u2705' : r.status === 'FAIL' ? '\u26A0' : '\u274C';
  var name = r.file.padEnd(22);
  console.log('  ' + icon + ' ' + name + ' | ' + r.status.padEnd(5) + ' | ' +
    String(r.passed).padStart(5) + ' | ' + String(r.failed >= 0 ? r.failed : 'N/A').padStart(5) + ' | ' + r.elapsed + 's');
});
console.log('  ' + '-'.repeat(55));
console.log('  \uD83D\uDCCA Total: ' + totalTests + ' tests | ' + totalPassed + ' passed | ' +
  totalFailed + ' failed | ' + totalElapsed + 's');
console.log('');

if (totalFailed === 0) {
  console.log('  \u2705 ALL TESTS PASSING');
} else {
  console.log('  \u26A0 ' + totalFailed + ' FAILURES — review logs above');
}

console.log('='.repeat(60));

process.exit(totalFailed > 0 ? 1 : 0);
