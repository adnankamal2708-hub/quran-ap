// ═══════════════════════════════════════════════════════════════
// review-forecast.js — cached count of words due Today, in 3, 7 and 14 days
// ═══════════════════════════════════════════════════════════════

// ── Review Forecast Cache ────────────────────────────────────
// Prevents re-iterating over ALL_WORDS (78K) × 4 intervals = 312K iterations
// on every dashboard render. Only recomputes when SRS data changes.
var _forecastCache = null;
var _forecastCacheKey = null;

/** Build a cache key that changes when SRS stats or word set changes. */
function _getForecastCacheKey() {
  var $st = typeof getSRSStats === 'function' ? getSRSStats() : {};
  // $st.total already reflects the canonical word count (getSRSStats iterates
  // getCanonicalWords()), which is the same space _computeForecast() now uses.
  return ($st.total || 0) + '|' + ($st.dueToday || 0) + '|' + ($st.reviewsToday || 0) + '|' + ($st.total || 0);
}

/** Compute the 4-interval forecast: count of words due within Today, 3d, 7d, 14d. */
function _computeForecast() {
  var $srsDataRaw = typeof loadSRS === 'function' ? loadSRS() : {};
  var $now = Date.now();
  var $dayMs = 24 * 60 * 60 * 1000;
  var $intervals = [
    { label: 'Today', days: 0, color: 'var(--gold)' },
    { label: '3 Days', days: 3, color: 'var(--text-muted)' },
    { label: '7 Days', days: 7, color: 'var(--text-muted)' },
    { label: '14 Days', days: 14, color: 'var(--text-muted)' },
  ];
  // Iterate canonical words — srsData keys are canonical cw_N ids after
  // loadSRS() migration, so raw w_N lookups never match (canonical-vs-raw ID bug).
  var $allWordsArr = (typeof getCanonicalWords === 'function' && getCanonicalWords().length > 0)
    ? getCanonicalWords() : (typeof ALL_WORDS !== 'undefined' ? ALL_WORDS : []);
  var $result = [];
  for (var $ii = 0; $ii < $intervals.length; $ii++) {
    var $int = $intervals[$ii];
    var $cut = $now + $int.days * $dayMs;
    var $cnt = 0;
    for (var $wi = 0; $wi < $allWordsArr.length; $wi++) {
      var $e = $srsDataRaw[$allWordsArr[$wi].id];
      if ($e && $e.dueDate && $e.dueDate <= $cut) $cnt++;
    }
    $result.push({ label: $int.label, color: $int.color, count: $cnt });
  }
  return $result;
}

/**
 * Get cached forecast. Recomputes only when SRS stats change.
 * Exposed globally as getCachedReviewForecast() for external use.
 */
function getCachedReviewForecast() {
  var $key = _getForecastCacheKey();
  if (_forecastCache !== null && _forecastCacheKey === $key) {
    return _forecastCache;
  }
  _forecastCache = _computeForecast();
  _forecastCacheKey = $key;
  return _forecastCache;
}

/** Force recompute on next call. Call after SRS data is saved. */
function invalidateReviewForecast() {
  _forecastCache = null;
  _forecastCacheKey = null;
}

// Export globally so srs.js can call invalidate on save
if (typeof window !== 'undefined') {
  window.getCachedReviewForecast = getCachedReviewForecast;
  window.invalidateReviewForecast = invalidateReviewForecast;
}
