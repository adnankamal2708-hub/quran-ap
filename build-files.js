/**
 * build-files.js — the ordered source file lists for the two bundles.
 *
 * Single source of truth shared by build.js (which concatenates them),
 * test/dry-load.js (which executes them) and test/comment-lint.js (which
 * scans them). These used to be three hand-copied lists that drifted: the
 * test copies still pointed at the removed js/data.js and js/ui.js
 * monoliths, so they checked dead code instead of what ships.
 *
 * getBuildFiles() returns fresh arrays each call (build.js appends to
 * DATA_FILES).
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

// Core data engine modules — first, because they define ALL_WORDS,
// CANONICAL_WORDS, etc. that the word files push into.
const DATA_CORE_FILES = [
  'js/data-core/mastery.js',
  'js/data-core/vocab-data.js',
  'js/data-core/surah-org.js',
  'js/data-core/word-forms.js',
  'js/data-core/foundation.js',
  'js/data-core/foundation-grammar-note.js',
  'js/data-core/lesson-system.js',
  'js/data-core/progress-aggregator.js',
  'js/data-core/adaptive.js',
  'js/data-core/quiz-history.js',
  'js/data-core/quiz-length.js',
  'js/data-core/surah-progress.js',
  'js/data-core/tracks.js',
  'js/data-core/word-meanings-track.js',
  'js/data-core/daily-ayah.js',
  'js/data-core/word-by-word.js',
  'js/data-core/share-progress.js',
  'js/data-core/quran-map.js',
  'js/data-core/recitation-timing.js',
  // Qaida letter and mark data (own directory, so it never enters the
  // js/data/ word files whose load order fixes word ids)
  'js/qaida/qaida-letters.js',
  'js/qaida/qaida-marks.js',
  'js/qaida/qaida-lessons.js',
  'js/qaida/qaida-readability.js',
  'js/qaida/qaida-audio-manifest.js',
  'js/qaida/qaida-word-audio.js',
  'js/qaida/qaida-listen-exercises.js',
  // Salah track data: prayer phrases with sources
  'js/salah/salah-phrases.js',
  'js/salah/salah-lessons.js',
  'js/salah/salah-figure-poses.js',
  'js/salah/salah-figure-motion.js',
  'js/salah/salah-walk.js',
  // My path: habit steps and self-check questions (text in strings-en-path.js)
  'js/path/path-steps.js',
  'js/path/path-rules.js',
  'js/path/path-store.js',
  // Tajweed makharij and lesson data (letter ids are the Qaida ones)
  'js/tajweed/tajweed-makharij.js',
  'js/tajweed/tajweed-lessons.js',
  'js/tajweed/verse-word-counts.js',
  'js/data-core/review-schedule.js',
  'js/data-core/qaida-track.js',
  'js/data-core/salah-track.js',
  'js/data-core/tajweed-track.js',
  'js/data-core/app-facts.js',
  'js/data-core/saved-verses.js',
  'js/data-core/review-allowance.js',
  'js/data-core/sarf-patterns.js',
];

// UI modules in dependency order
const UI_FILES = [
  'js/ui/dom-helpers.js',
  'js/ui/components.js',
  'js/ui/tafsir-card.js',
  'js/ui/word-card.js',
  'js/ui/srs-labels.js',
  'js/ui/review-reveal.js',
  'js/ui/stats-ui.js',
  'js/ui/quiz-ui.js',
  'js/ui/quiz-length-ui.js',
  'js/ui/quiz-tiles-ui.js',
  'js/ui/exercise-listen-ui.js',
  'js/ui/exercise-ui.js',
  'js/ui/placement-ui.js',
  'js/ui/root-lesson-ui.js',
  'js/ui/pattern-lesson-ui.js',
  'js/ui/daily-ayah-steps.js',
  'js/ui/daily-ayah-ui.js',
  'js/ui/word-by-word-steps.js',
  'js/ui/word-by-word-ui.js',
  'js/ui/share-card.js',
  'js/ui/quran-map-markup.js',
  'js/ui/quran-map-ui.js',
  'js/ui/qaida-ui.js',
  'js/ui/salah-figure-parts.js',
  'js/ui/salah-figure.js',
  'js/ui/salah-walk-ui.js',
  'js/ui/salah-madhab-ui.js',
  'js/ui/salah-ui.js',
  'js/ui/my-path-check-ui.js',
  'js/ui/my-path-ui.js',
  'js/ui/my-path-card.js',
  'js/ui/tajweed-ui.js',
  'js/ui/drill-ui.js',
  'js/ui/explorer.js',
  'js/ui/explorer-root-family.js',
  'js/ui/analytics-ui.js',
  'js/ui/review-forecast.js',
  'js/ui/dashboard-data.js',
  'js/ui/dashboard-up-next.js',
  'js/ui/dashboard-cards.js',
  'js/ui/dashboard-progress-cards.js',
  'js/ui/dashboard-wiring.js',
  'js/ui/dashboard.js',
  'js/quran/quran-loader.js',
  'js/ui/quran.js',
  'js/ui/quran-surah-list.js',
  'js/ui/quran-ayahs.js',
  'js/ui/quran-view.js',
  'js/ui/quran-reader-prefs.js',
  'js/ui/quran-word-panel.js',
  'js/ui/quran-player-options.js',
  'js/ui/quran-player.js',
  'js/ui/saved-verses-ui.js',
  'js/ui/quran-scroll.js',
  'js/ui/quran-follow-along.js',
  'js/ui/learn-screen.js',
  'js/ui/track-path-parts.js',
  'js/ui/tracks-ui.js',
  'js/ui/theme.js',
  'js/ui/text-size.js',
  'js/ui/help.js',
];

// firebase-core.js is NOT in the bundle — it is loaded as a separate ES
// module (<script type="module">) so its CDN imports work.
const APP_FILES = [
  'js/i18n/strings-en.js',
  'js/i18n/strings-en-path.js',
  'js/i18n/strings-en-patterns.js',
  'js/services/config.js',
  'js/services/auth-service.js',
  'js/services/sync-service.js',
  'js/services/account-progress.js',
  'js/services/user-service.js',
  'js/services/feedback.js',
  'js/services/premium.js',
  'js/services/audio.js',
  'js/services/recorder.js',
  'js/vocabulary.js',
  'js/word-search-rank.js',
  'js/quran-rank.js',
  'js/srs.js',
  'js/exercises/exercise-engine.js',
  'js/exercises/placement.js',
  'js/exercises/word-drills.js',
  'js/exercises/listen-drill.js',
  'js/qaida/qaida-exercises.js',
  'js/salah/salah-exercises.js',
  'js/tajweed/tajweed-exercises.js',
  'js/exercises/root-lesson.js',
  'js/exercises/pattern-lesson.js',
  'js/exercises/quiz-verse.js',
  'js/exercises/quiz-tiles.js',
].concat(UI_FILES).concat([
  'js/quiz.js',
  'js/auth-ui.js',
  'js/ui/profile-milestones.js',
  'js/profile-ui.js',
  'js/diagnostics.js',
  'js/validation.js',
  'js/analytics.js',
  'js/milestones.js',
  'js/adaptive-engine.js',
  'js/smart-learning-engine.js',
  // NOTE: ux-polish.js MUST stay in the bundle, positioned before app.js:
  // app.js calls init() at top-level and requires window.__ux to already be
  // defined. It must NOT also be loaded as a separate <script> tag — that
  // used to execute it twice (and the standalone copy was the only one
  // missing when the bundle ran).
  'js/ux-polish.js',
  'js/learner-profile-bridge.js',
  'js/learning-journey.js',
  'js/phase2-surahs.js',
  'js/phase2.js',
  'js/recommendation-slot.js',
  'js/ui/navigation.js',
  'js/ui/review.js',
  'js/ui/review-center-data.js',
  'js/ui/review-center-cards.js',
  'js/ui/review-center-wiring.js',
  'js/ui/review-center.js',
  'js/ui/keyboard.js',
  'js/app.js',
]);

/**
 * Data bundle order:
 *   1. js/data-core/ modules
 *   2. js/data/surahs.js (surah metadata)
 *   3. Other js/data/ files (thematic word files etc.), alphabetical
 *   4. Per-surah word files (words-surah-NN-name.js) by surah number
 *
 * This stable ordering keeps ALL_WORDS indices (and thus w_N IDs)
 * consistent across builds when no files are added. Word files are
 * auto-discovered — adding words-surah-NN-name.js needs no edit here.
 */
function discoverDataFiles() {
  var dataDir = path.join(ROOT, 'js', 'data');
  var surahMeta = [];
  var thematic = [];
  var perSurah = [];

  fs.readdirSync(dataDir).filter(function (f) { return f.endsWith('.js'); }).forEach(function (f) {
    var rel = 'js/data/' + f;
    if (f === 'surahs.js') surahMeta.push(rel);
    else if (/^words-surah-\d+-/.test(f)) perSurah.push(rel);
    else thematic.push(rel);
  });

  perSurah.sort(function (a, b) {
    return parseInt(a.match(/words-surah-(\d+)/)[1], 10) - parseInt(b.match(/words-surah-(\d+)/)[1], 10);
  });
  thematic.sort();

  return DATA_CORE_FILES.concat(surahMeta, thematic, perSurah);
}

function getBuildFiles() {
  return {
    DATA_FILES: discoverDataFiles(),
    UI_FILES: UI_FILES.slice(),
    APP_FILES: APP_FILES.slice(),
  };
}

module.exports = { getBuildFiles: getBuildFiles };
