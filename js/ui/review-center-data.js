// ═══════════════════════════════════════════════════════════════
// review-center-data.js — everything the Review screen shows,
// gathered once and cached until the SRS numbers change
// ═══════════════════════════════════════════════════════════════

// ── Constants ──────────────────────────────────────────────────
var _rcTimer = null;
var _rcDataCache = null;
var _rcCacheKey = null;

// The Remembered % is noise below 5 lifetime reviews. Same 5-review minimum gate
// used by the Session Complete screen and the Word Detail Learning Progress.
var _RC_RETENTION_MIN_REVIEWS = 5;

/**
 * Build a cache key for the review center data snapshot.
 * Changes when SRS stats or word set changes.
 */
function _rcCacheKeyFn() {
  try {
    var $st = typeof getSRSStats === 'function' ? getSRSStats() : {};
    return ($st.dueToday || 0) + '|' + ($st.reviewsToday || 0) + '|' + ($st.mastered || 0) + '|' + ($st.overdue || 0);
  } catch(e) {
    return '';
  }
}

/**
 * Gather all review center data in a single call.
 * Returns cached data when possible to avoid redundant computation.
 */
function gatherReviewCenterData() {
  var $key = _rcCacheKeyFn();
  if (_rcDataCache && _rcCacheKey === $key) {
    return _rcDataCache;
  }

  var $srsData = typeof loadSRS === 'function' ? loadSRS() : {};
  var $srsStats = window.__srs && window.__srs.getStats ? (window.__srs.getStats() || {}) : {};
  var $now = Date.now();
  var $dayMs = 24 * 60 * 60 * 1000;

  // ── Due reviews (sorted by priority) ──
  var $dueReviews = typeof getDueReviews === 'function' ? getDueReviews() : [];
  var $dueCount = $dueReviews.length;
  var $overdueCount = 0;
  var $leechCount = 0;
  for (var $idi = 0; $idi < $dueReviews.length; $idi++) {
    var $entry = $srsData[$dueReviews[$idi].id];
    if ($entry) {
      if ($entry.isLeech) $leechCount++;
      if ($entry.dueDate && $now - $entry.dueDate > 3 * $dayMs) $overdueCount++;
    }
  }

  // ── Forgotten words (from analytics) ──
  var $forgottenWords = [];
  if (window.__analytics && window.__analytics.getFrequentlyForgotten) {
    $forgottenWords = window.__analytics.getFrequentlyForgotten() || [];
  }

  // ── Weak roots (from learner profile) ──
  var $weakRoots = [];
  if (typeof getLearnerProfile === 'function') {
    var $profile = getLearnerProfile();
    $weakRoots = $profile.weakRoots || [];
  }

  // ── Weaknesses (from adaptive engine) ──
  var $weaknesses = [];
  if (window.__adaptive && window.__adaptive.getWeaknessDetection) {
    $weaknesses = window.__adaptive.getWeaknessDetection() || [];
  }

  // ── Recently learned words (last 7 days) ──
  var $recentlyLearned = [];
  var $weekAgo = $now - 7 * $dayMs;
  // Iterate canonical words — srsData keys are canonical cw_N ids after
  // loadSRS() migration, so raw w_N lookups never match (canonical-vs-raw ID bug).
  var $allWords = (typeof getCanonicalWords === 'function' && getCanonicalWords().length > 0)
    ? getCanonicalWords() : (typeof ALL_WORDS !== 'undefined' ? ALL_WORDS : []);
  for (var $wi = 0; $wi < $allWords.length; $wi++) {
    var $wEntry = $srsData[$allWords[$wi].id];
    if ($wEntry && $wEntry.ratedAt && $wEntry.ratedAt >= $weekAgo && $wEntry.stage === 1) {
      $recentlyLearned.push($allWords[$wi]);
    }
    if ($recentlyLearned.length >= 20) break;
  }

  // ── Bookmarked words ──
  var $bookmarkedWords = [];
  if (typeof loadFavorites === 'function') {
    var $favs = loadFavorites() || {};
    var $favIds = Object.keys($favs);
    for (var $fi = 0; $fi < $favIds.length && $fi < 20; $fi++) {
      var $fw = typeof findWordById === 'function' ? findWordById($favIds[$fi]) : null;
      if ($fw) $bookmarkedWords.push($fw);
    }
  }

  // ── Leeched / difficult words ──
  var $difficultWords = [];
  for (var $di = 0; $di < $allWords.length; $di++) {
    var $dEntry = $srsData[$allWords[$di].id];
    if ($dEntry && ($dEntry.isLeech || ($dEntry.lapses || 0) >= 2)) {
      $difficultWords.push($allWords[$di]);
    }
    if ($difficultWords.length >= 20) break;
  }

  // ── Smart recommendation ──
  var $smartRec = null;
  if (window.__adaptive && window.__adaptive.getSmartRecommendation) {
    $smartRec = window.__adaptive.getSmartRecommendation();
  }

  // ── Streak quality ──
  var $streakData = typeof loadStreakData === 'function' ? loadStreakData() : { streak: 0 };
  var $streak = $streakData.streak || 0;

  var $data = {
    srsData: $srsData,
    srsStats: $srsStats,
    now: $now,
    dueReviews: $dueReviews,
    dueCount: $dueCount,
    overdueCount: $overdueCount,
    leechCount: $leechCount,
    forgottenWords: $forgottenWords,
    weakRoots: $weakRoots,
    weaknesses: $weaknesses,
    recentlyLearned: $recentlyLearned,
    bookmarkedWords: $bookmarkedWords,
    difficultWords: $difficultWords,
    smartRec: $smartRec,
    streak: $streak,
    masteredCount: $srsStats.mastered || 0,
    reviewsToday: $srsStats.reviewsToday || 0,
    // Measured share of reviews remembered. Not avgRetention: that is a
    // forgetting-curve guess clamped to 60%, so overdue learners all read 60%.
    recallRate: $srsStats.recallRate || 0,
    totalReviews: $srsStats.totalReviews || 0,
    // Hide the aggregate Retention stat until there are enough reviews for it
    // to be meaningful (mirrors the 5-review minimum gate used elsewhere).
    // NOTE: lifetime Total Reviews stays visible even below 5 — a true "0"
    // count is informative onboarding context, unlike the per-word review
    // noise the 5-review gate was designed to hide.
    showRetention: ($srsStats.totalReviews || 0) >= _RC_RETENTION_MIN_REVIEWS,
  };

  _rcDataCache = $data;
  _rcCacheKey = $key;
  return $data;
}

/**
 * Invalidate the review center data cache.
 */
function invalidateReviewCenterCache() {
  _rcDataCache = null;
  _rcCacheKey = null;
}

// ── Estimated Review Time ──────────────────────────────────────

/**
 * Estimate how long a review session will take.
 * Based on ~30 seconds per word review.
 */
function estimateReviewTime(wordCount) {
  if (!wordCount || wordCount <= 0) return { minutes: 0, label: '< 1 min' };
  var $min = Math.max(1, Math.round((wordCount * 30) / 60));
  if ($min < 1) return { minutes: 1, label: '< 1 min' };
  if ($min === 1) return { minutes: 1, label: '~1 min' };
  return { minutes: $min, label: '~' + $min + ' min' };
}
