// ═══════════════════════════════════════════════════════════════
// review-center.js — Review Center
//
// Central hub for all review activities. Composes existing SRS,
// adaptive engine, and smart learning systems into a single
// consolidated experience. Does NOT duplicate review logic.
//
// Features:
//   • Reviews Due — smart overview with counts and priorities
//   • Review Modes — SRS, Quick, Root, Reading, Mixed, Weakest
//   • Forgotten Words — frequently forgotten words with targeted review
//   • Weak Roots — root families needing reinforcement
//   • Recently Learned — words from recent lessons
//   • Difficult Words — leeched/high-lapse words
//   • What to review first
//   • Session History — recent session summaries
//   • One-tap Start Review from Dashboard
//
// All functions work fully offline using localStorage.
// ═══════════════════════════════════════════════════════════════

// ── Constants ──────────────────────────────────────────────────
var _rcTimer = null;
var _rcDataCache = null;
var _rcCacheKey = null;

// Aggregate Retention is meaningless below 5 lifetime reviews (srs.js returns
// a no-data default of 100% when there are no retention records — showing that
// to a brand-new user would be misleading noise). Same 5-review minimum gate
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

  // ── Forecast (due in 1d, 3d, 7d) ──
  var $forecast = [];
  if (typeof getCachedReviewForecast === 'function') {
    $forecast = getCachedReviewForecast();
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
    forecast: $forecast,
    streak: $streak,
    masteredCount: $srsStats.mastered || 0,
    reviewsToday: $srsStats.reviewsToday || 0,
    retention: $srsStats.avgRetention || 0,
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

// ═══════════════════════════════════════════════════════════════
// PRACTICE GROUPS — Due today, Drills, Tests
// ═══════════════════════════════════════════════════════════════

function _rcGroupTitle(key) {
  return '<h3 class="rc-group-title">' + t(key) + '</h3>';
}

function _rcModeCard(id, iconName, title, sub) {
  return '<div class="rc-mode-card" id="' + id + '" tabindex="0" role="button">' +
    '<div class="rc-mode-icon">' + uiIcon(iconName, true) + '</div>' +
    '<div class="rc-mode-info"><div class="rc-mode-title">' + title + '</div>' +
    '<div class="rc-mode-sub">' + sub + '</div></div>' +
    '<div class="rc-mode-arrow">→</div></div>';
}

/** Missed Qaida letters and marks that are due, as a card with its own question host; empty when none. */
function _rcQaidaDue() {
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var due = qaida && typeof getDueQaidaSkills === 'function' ? getDueQaidaSkills() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-qaida-review', 'repeat', t('qaida.review.title'), t('qaida.review.due', { n: due.length })) +
    '</div><div id="rc-qaida-host" class="rc-drill-host"></div>';
}

/** Words of the prayer that are due, as a card with its own question host; empty when none. */
function _rcSalahDue() {
  var due = typeof getDueSalahWords === 'function' ? getDueSalahWords() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-salah-review', 'repeat', t('salah.review.title'), t('salah.review.due', { n: due.length })) +
    '</div><div id="rc-salah-host" class="rc-drill-host"></div>';
}

function _rcTajweedReleased() {
  return typeof isTrackReleased === 'function' && isTrackReleased('tajweed');
}

/** Tajweed letters and verses that are due, as a card with its own practice host; empty when none. */
function _rcTajweedDue() {
  var due = _rcTajweedReleased() && typeof getDueTajweedItems === 'function' ? getDueTajweedItems() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-tajweed-review', 'repeat', t('tajweed.review.title'), t('tajweed.review.due', { n: due.length })) +
    '</div><div id="rc-tajweed-host" class="rc-drill-host"></div>';
}

function _rcEl(tag, className, text) {
  var el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

/**
 * Practise the due Tajweed items one at a time in the host: tajweed-ui.js
 * draws each card and records its mark, which stays on screen with a Next
 * button under it. A verse whose text can't load is skipped for this run,
 * not recorded. When none are left, a line says so.
 */
function _rcStartTajweedReview(host) {
  if (!host || typeof renderTajweedPracticeCard !== 'function') return;
  var skipped = [];
  function next() {
    // The old card goes: release its microphone and audio first
    if (typeof stopTajweedPractice === 'function') stopTajweedPractice();
    var id = getDueTajweedItems().filter(function(d) { return skipped.indexOf(d) < 0; })[0];
    host.innerHTML = '';
    if (!id) {
      var done = _rcEl('p', 'drill-message', t(skipped.length ? 'tajweed.review.doneSkipped' : 'tajweed.review.done'));
      done.setAttribute('role', 'status');
      host.appendChild(done);
      return;
    }
    var card = _rcEl('div', 'rc-tajweed-card');
    var actions = _rcEl('div', 'rc-tajweed-next');
    card.tabIndex = -1;
    host.appendChild(card);
    host.appendChild(actions);
    renderTajweedPracticeCard(card, id, function(marked) {
      if (marked === null) { skipped.push(id); next(); return; }
      // As the Qaida review's Next in drill-ui.js
      var button = _rcEl('button', 'btn drill-again', t('root.next'));
      button.type = 'button';
      button.onclick = next;
      actions.appendChild(button);
      button.focus();
    });
    // A verse's controls appear once its text loads; until then the card takes focus
    var first = card.querySelector ? card.querySelector('button') : null;
    (first || card).focus();
  }
  next();
}

/**
 * Grid class for a row of mode cards: one card fills it; three or five put
 * the first on its own row, so the rest pair up two by two.
 */
function _rcGridClass(count) {
  if (count === 1) return ' rc-modes-grid-single';
  if (count === 3) return ' rc-modes-grid-three';
  return count === 5 ? ' rc-modes-grid-five' : '';
}

/**
 * The Quran drills, plus Confused letters once Qaida is out and Verse
 * practice once Tajweed is; the question appears in #rc-drill-host
 * (drill-ui.js), while Verse practice opens its own screen.
 */
function _rcDrillCards() {
  var canSpot = typeof hasLearnedWords === 'function' && hasLearnedWords();
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var tajweed = _rcTajweedReleased();
  var h = '<div class="rc-modes-grid' + _rcGridClass(3 + (qaida ? 1 : 0) + (tajweed ? 1 : 0)) + '">';
  if (qaida) h += _rcModeCard('rc-drill-letters', 'search', t('drill.letters.title'), t('drill.letters.desc'));
  h += _rcModeCard('rc-drill-spot', 'target', t('drill.spot.title'),
    t(canSpot ? 'drill.spot.desc' : 'drill.needWords'));
  h += _rcModeCard('rc-drill-listen', 'play', t('drill.listen.title'),
    t(canSpot ? 'drill.listen.desc' : 'drill.needWords'));
  h += _rcModeCard('rc-drill-build', 'layers', t('drill.build.title'), t('drill.build.desc'));
  if (tajweed) h += _rcModeCard('rc-drill-verses', 'volume-2', t('tajweed.verses.title'), t('tajweed.verses.desc'));
  h += '</div>';
  h += '<div id="rc-drill-host" class="rc-drill-host"></div>';
  return h;
}

/** One card per released track's placement test. */
function _rcTestCards() {
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var tajweed = _rcTajweedReleased();
  return '<div class="rc-modes-grid' + _rcGridClass(1 + (qaida ? 1 : 0) + (tajweed ? 1 : 0)) + '">' +
    (qaida ? _rcModeCard('rc-test-qaida', 'book-open', t('test.qaida.title'), t('test.qaida.desc')) : '') +
    (tajweed ? _rcModeCard('rc-test-tajweed', 'volume-2', t('test.tajweed.title'), t('test.tajweed.desc')) : '') +
    _rcModeCard('rc-test-words', 'check-circle', t('test.words.title'), t('test.words.desc')) +
    '</div>';
}

// ═══════════════════════════════════════════════════════════════
// MAIN RENDER FUNCTION
// ═══════════════════════════════════════════════════════════════

/**
 * Render the Review Center view.
 * This is the main entry point called by switchView('review-center').
 */
function renderReviewCenter() {
  // Invalidate cache to ensure fresh data
  invalidateReviewCenterCache();
  // Redrawing replaces any Tajweed practice card: release its microphone and audio
  if (_rcTajweedReleased() && typeof stopTajweedPractice === 'function') stopTajweedPractice();

  var $data = gatherReviewCenterData();
  var $h = '';
  var $dayMs = 24 * 60 * 60 * 1000;

  // ═══ SECTION 0: HEADER ═══
  $h += '<div class="rc-header">';
  $h += '<div class="rc-header-row">';
  $h += '<div class="rc-header-icon" aria-hidden="true">' + uiIcon('list', true) + '</div>';
  $h += '<div>';
  $h += '<h2 class="rc-header-title">Review</h2>';
  $h += '<p class="rc-header-sub">Go over what you learned, so you remember it</p>';
  $h += '</div>';
  $h += '</div>';
  $h += '</div>';

  // ═══ SECTION 1: STATS BAR ═══
  $h += '<div class="rc-stats-bar">';

  $h += '<div class="rc-stat" id="rc-stat-due" tabindex="0" role="button" aria-label="' + $data.dueCount + ' reviews due">';
  $h += '<div class="rc-stat-value rc-stat-value-warn">' + $data.dueCount + '</div>';
  $h += '<div class="rc-stat-label">To review' + ($data.overdueCount > 0 ? ' <span class="rc-overdue-badge">' + $data.overdueCount + ' overdue</span>' : '') + '</div>';
  // More due than today's limit: say how many wait for later days, as Home does
  var $waiting = ($data.srsStats.dueToday || 0) - $data.dueCount;
  if ($waiting > 0) $h += '<div class="rc-stat-label">' + $waiting + ' more waiting</div>';
  $h += '</div>';

  $h += '<div class="rc-stat" id="rc-stat-mastered" tabindex="0" role="button" aria-label="' + $data.masteredCount + ' words mastered">';
  $h += '<div class="rc-stat-value">' + $data.masteredCount + '</div>';
  $h += '<div class="rc-stat-label">Mastered</div>';
  $h += '</div>';

  if ($data.showRetention) {
    $h += '<div class="rc-stat">';
    $h += '<div class="rc-stat-value">' + ($data.retention || 0) + '%</div>';
    $h += '<div class="rc-stat-label">Avg. remembered</div>';
    $h += '</div>';
  }

  $h += '<div class="rc-stat">';
  $h += '<div class="rc-stat-value">' + $data.streak + '</div>';
  $h += '<div class="rc-stat-label">Days in a row</div>';
  $h += '</div>';

  $h += '</div>';

  var $headH = $h;
  $h = '';

  // ═══ SECTION 2: REVIEW MODES ═══
  $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('target', true) + '</span> Review modes</div>';
  $h += '<div class="rc-modes-grid">';

  // SRS Review — standard SRS review session
  $h += '<div class="rc-mode-card" id="rc-mode-srs" tabindex="0" role="button" aria-label="Start SRS review">';
  $h += '<div class="rc-mode-icon">' + uiIcon('refresh-cw', true) + '</div>';
  $h += '<div class="rc-mode-info">';
  $h += '<div class="rc-mode-title">SRS review</div>';
  $h += '<div class="rc-mode-sub">Standard spaced repetition</div>';
  $h += '</div>';
  $h += '<div class="rc-mode-arrow">→</div>';
  $h += '</div>';

  // Quick Review — flashcard-style quick review
  $h += '<div class="rc-mode-card" id="rc-mode-quick" tabindex="0" role="button" aria-label="Start quick review">';
  $h += '<div class="rc-mode-icon">' + uiIcon('bolt', true) + '</div>';
  $h += '<div class="rc-mode-info">';
  $h += '<div class="rc-mode-title">Quick review</div>';
  $h += '<div class="rc-mode-sub">Fast flashcard mode</div>';
  $h += '</div>';
  $h += '<div class="rc-mode-arrow">→</div>';
  $h += '</div>';

  // Root Review — review by root family
  $h += '<div class="rc-mode-card" id="rc-mode-root" tabindex="0" role="button" aria-label="Start root review">';
  $h += '<div class="rc-mode-icon">' + uiIcon('leaf', true) + '</div>';
  $h += '<div class="rc-mode-info">';
  $h += '<div class="rc-mode-title">Root review</div>';
  $h += '<div class="rc-mode-sub">By root families</div>';
  $h += '</div>';
  $h += '<div class="rc-mode-arrow">→</div>';
  $h += '</div>';

  // Mixed Review — mixed easy/hard review
  $h += '<div class="rc-mode-card" id="rc-mode-mixed" tabindex="0" role="button" aria-label="Start mixed review">';
  $h += '<div class="rc-mode-icon">' + uiIcon('shuffle', true) + '</div>';
  $h += '<div class="rc-mode-info">';
  $h += '<div class="rc-mode-title">Mixed review</div>';
  $h += '<div class="rc-mode-sub">Balanced difficulty</div>';
  $h += '</div>';
  $h += '<div class="rc-mode-arrow">→</div>';
  $h += '</div>';

  // Weakest Words Review — focus on leeched/difficult
  $h += '<div class="rc-mode-card" id="rc-mode-weakest" tabindex="0" role="button" aria-label="Start weakest words review">';
  $h += '<div class="rc-mode-icon">' + uiIcon('alert-triangle', true) + '</div>';
  $h += '<div class="rc-mode-info">';
  $h += '<div class="rc-mode-title">Weakest words</div>';
  $h += '<div class="rc-mode-sub">Leeched & difficult</div>';
  $h += '</div>';
  $h += '<div class="rc-mode-arrow">→</div>';
  $h += '</div>';

  $h += '</div>';

  var $modesH = $h;
  $h = '';

  // ═══ SECTION 3: REVIEWS DUE ═══
  if ($data.dueCount > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('repeat', true) + '</span> Reviews due <span class="rc-count-badge">' + $data.dueCount + '</span></div>';

    // Smart priority header
    var $priorityMsg = '';
    if ($data.overdueCount > 5) {
      $priorityMsg = '' + uiIcon('alert-triangle') + '<strong>' + $data.overdueCount + ' overdue</strong> — review these first to protect retention';
    } else if ($data.overdueCount > 0) {
      $priorityMsg = '' + uiIcon('alert-triangle') + '<strong>' + $data.overdueCount + ' overdue</strong> — catch up soon';
    } else if ($data.leechCount > 0) {
      $priorityMsg = '' + uiIcon('alert-triangle') + '<strong>' + $data.leechCount + ' leeched</strong> — focus on these difficult words';
    } else {
      var $estTime = estimateReviewTime($data.dueCount);
      $priorityMsg = '⏱️ ~' + $estTime.minutes + ' min review session — ' + $data.dueCount + ' word' + ($data.dueCount !== 1 ? 's' : '');
    }

    $h += '<div class="rc-priority-banner">' + $priorityMsg + '</div>';

    // Start Review button
    $h += '<button class="rc-start-btn" id="rc-start-srs" type="button">';
    $h += '<span class="rc-start-btn-icon">▶</span>';
    $h += '<span class="rc-start-btn-text">Start SRS review</span>';
    $h += '<span class="rc-start-btn-sub">' + $data.dueCount + ' words · ' + estimateReviewTime($data.dueCount).label + '</span>';
    $h += '</button>';

    // Quick actions row
    $h += '<div class="rc-quick-actions-row">';
    $h += '<button class="rc-quick-btn" id="rc-start-mixed" type="button">' + uiIcon('shuffle') + 'Mixed review</button>';
    $h += '<button class="rc-quick-btn" id="rc-start-quick" type="button">' + uiIcon('bolt') + 'Quick review</button>';
    $h += '</div>';

    // Show a few due words as preview
    $h += '<div class="rc-section-sub-label">Due words (showing ' + Math.min(5, $data.dueCount) + ' of ' + $data.dueCount + '):</div>';
    $h += '<div class="rc-word-preview-list">';
    for (var $pi = 0; $pi < Math.min(5, $data.dueReviews.length); $pi++) {
      var $pw = $data.dueReviews[$pi];
      var $pEntry = $data.srsData[$pw.id];
      var $pRetention = $pEntry && typeof estimateRetention === 'function' ? Math.round(estimateRetention($pEntry) * 100) : 100;
      var $pDaysOverdue = $pEntry && $pEntry.dueDate ? Math.round(($data.now - $pEntry.dueDate) / $dayMs) : 0;
      var $pStatus = $pDaysOverdue > 0 ? '<span class="rc-word-overdue">' + $pDaysOverdue + 'd overdue</span>' : '<span class="rc-word-due">due</span>';

      $h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + $pw.id + '" tabindex="0" role="button" aria-label="' + ($pw.arabic || '') + ' — ' + ($pw.english || '') + '">';
      $h += '<span class="rc-word-preview-arabic">' + ($pw.arabic || '') + '</span>';
      $h += '<span class="rc-word-preview-eng">' + ($pw.english || '') + '</span>';
      $h += '<span class="rc-word-preview-meta">' + $pStatus + ' · ' + $pRetention + '% remembered</span>';
      $h += '</div>';
    }
    $h += '</div>';
  } else {
    // No reviews due — show intelligent empty state (Part 3)
    var $noProgress = $data.masteredCount === 0 && $data.totalReviews === 0;
    var $emptyIcon = $noProgress ? 'leaf' : 'check-circle';
    var $emptyTitle = $noProgress ? 'Your review schedule starts here' : 'All caught up';
    var $emptySub = $noProgress
      ? 'Finish your first lesson. What you learn comes back here for a quick review, so you remember it.'
      : 'No words due for review right now. Your retention is strong. Learn new vocabulary or read the Quran to keep building.';
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('repeat', true) + '</span> Reviews due</div>';
    $h += '<div class="rc-empty-state">';
    $h += '<div class="rc-empty-icon">' + uiIcon($emptyIcon, true) + '</div>';
    $h += '<div class="rc-empty-title">' + $emptyTitle + '</div>';
    $h += '<div class="rc-empty-sub">' + $emptySub + '</div>';
    $h += '</div>';
  }

  var $dueH = $h;
  $h = '';

  // ═══ SECTION 4: FORGOTTEN WORDS ═══
  if ($data.forgottenWords && $data.forgottenWords.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('alert-triangle', true) + '</span> Forgotten words <span class="rc-count-badge">' + $data.forgottenWords.length + '</span></div>';
    $h += '<div class="rc-card rc-warning-card" id="rc-forgotten-card">';
    $h += '<div class="rc-card-row">';
    $h += '<div class="rc-card-icon">' + uiIcon('alert-triangle', true) + '</div>';
    $h += '<div class="rc-card-body">';
    $h += '<div class="rc-card-title">' + $data.forgottenWords.length + ' word' + ($data.forgottenWords.length !== 1 ? 's' : '') + ' frequently forgotten</div>';
    $h += '<div class="rc-card-sub">';
    var $sampleForgotten = $data.forgottenWords.slice(0, 3).map(function(w) { return w.arabic + ' (' + w.english + ')'; }).join(', ');
    $h += 'Include' + ($data.forgottenWords.length === 1 ? 's' : '') + ': ' + $sampleForgotten;
    $h += '</div>';
    $h += '</div>';
    $h += '<button class="rc-card-btn" id="rc-review-forgotten" type="button">Review</button>';
    $h += '</div>';
    $h += '</div>';
  }

  // ═══ SECTION 5: WEAK ROOTS ═══
  if ($data.weakRoots && $data.weakRoots.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('leaf', true) + '</span> Weak roots <span class="rc-count-badge">' + $data.weakRoots.length + '</span></div>';
    $h += '<div class="rc-root-list">';
    for (var $rri = 0; $rri < Math.min(5, $data.weakRoots.length); $rri++) {
      var $rr = $data.weakRoots[$rri];
      var $rrMastery = $rr.masteryScore || 0;
      var $rrColor = $rrMastery < 30 ? 'var(--red)' : ($rrMastery < 50 ? 'var(--gold-dim)' : 'var(--green)');
      $h += '<div class="rc-root-item rc-clickable" data-root="' + ($rr.root || '') + '" tabindex="0" role="button" aria-label="Root ' + ($rr.root || '') + ' — ' + $rrMastery + '% mastery">';
      $h += '<div class="rc-root-arabic">' + ($rr.root || '') + '</div>';
      $h += '<div class="rc-root-info">';
      $h += '<div class="rc-root-meaning">' + ($rr.rootMeaning || '') + '</div>';
      $h += '<div class="rc-root-mastery">' + $rr.mastered + '/' + $rr.total + ' words mastered</div>';
      $h += '</div>';
      $h += '<div class="rc-root-pct" style="color:' + $rrColor + '">' + $rrMastery + '%</div>';
      $h += '</div>';
    }
    $h += '</div>';
    $h += '<button class="rc-text-btn" id="rc-review-roots" type="button">Practice all weak roots →</button>';
  }

  // ═══ SECTION 6: RECENTLY LEARNED ═══
  if ($data.recentlyLearned && $data.recentlyLearned.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('layers', true) + '</span> Recently learned <span class="rc-count-badge">' + $data.recentlyLearned.length + '</span></div>';
    $h += '<div class="rc-word-preview-list">';
    for (var $rli = 0; $rli < Math.min(5, $data.recentlyLearned.length); $rli++) {
      var $rlw = $data.recentlyLearned[$rli];
      $h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + $rlw.id + '" tabindex="0" role="button" aria-label="' + ($rlw.arabic || '') + ' — ' + ($rlw.english || '') + '">';
      $h += '<span class="rc-word-preview-arabic">' + ($rlw.arabic || '') + '</span>';
      $h += '<span class="rc-word-preview-eng">' + ($rlw.english || '') + '</span>';
      $h += '<span class="rc-word-preview-meta rc-new-badge">new</span>';
      $h += '</div>';
    }
    $h += '</div>';
  }

  // ═══ SECTION 7: BOOKMARKED WORDS ═══
  if ($data.bookmarkedWords && $data.bookmarkedWords.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('map-pin', true) + '</span> Bookmarked words <span class="rc-count-badge">' + $data.bookmarkedWords.length + '</span></div>';
    $h += '<div class="rc-word-preview-list">';
    for (var $bi = 0; $bi < Math.min(5, $data.bookmarkedWords.length); $bi++) {
      var $bw = $data.bookmarkedWords[$bi];
      $h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + $bw.id + '" tabindex="0" role="button" aria-label="' + ($bw.arabic || '') + ' — ' + ($bw.english || '') + '">';
      $h += '<span class="rc-word-preview-arabic">' + ($bw.arabic || '') + '</span>';
      $h += '<span class="rc-word-preview-eng">' + ($bw.english || '') + '</span>';
      $h += '<span class="rc-word-preview-meta rc-bookmark-badge">' + uiIcon('map-pin', true) + '</span>';
      $h += '</div>';
    }
    $h += '</div>';
  }

  // ═══ SECTION 8: DIFFICULT WORDS ═══
  if ($data.difficultWords && $data.difficultWords.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('help-circle', true) + '</span> Difficult words <span class="rc-count-badge">' + $data.difficultWords.length + '</span></div>';
    $h += '<div class="rc-word-preview-list">';
    for (var $di = 0; $di < Math.min(5, $data.difficultWords.length); $di++) {
      var $dw = $data.difficultWords[$di];
      var $dEntry = $data.srsData[$dw.id];
      var $dLapses = $dEntry ? ($dEntry.lapses || 0) : 0;
      var $dLeech = $dEntry ? $dEntry.isLeech : false;
      $h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + $dw.id + '" tabindex="0" role="button" aria-label="' + ($dw.arabic || '') + ' — ' + ($dw.english || '') + '">';
      $h += '<span class="rc-word-preview-arabic">' + ($dw.arabic || '') + '</span>';
      $h += '<span class="rc-word-preview-eng">' + ($dw.english || '') + '</span>';
      $h += '<span class="rc-word-preview-meta">' + $dLapses + ' lapse' + ($dLapses !== 1 ? 's' : '') + ($dLeech ? ' · leeched' : '') + '</span>';
      $h += '</div>';
    }
    $h += '</div>';
  }

  var $listsH = $h;
  $h = '';

  // ═══ SECTION 9: SMART PRIORITIZATION ═══
  $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('settings', true) + '</span> What to review first</div>';
  $h += '<div class="rc-card">';
  $h += '<div class="rc-smart-grid">';

  // Priority 1: Overdue reviews
  if ($data.overdueCount > 0) {
    $h += '<div class="rc-priority-item rc-clickable" id="rc-priority-overdue" tabindex="0" role="button">';
    $h += '<div class="rc-priority-rank rc-rank-high">1</div>';
    $h += '<div class="rc-priority-info">';
    $h += '<div class="rc-priority-title">' + $data.overdueCount + ' Overdue Reviews</div>';
    $h += '<div class="rc-priority-sub">Review overdue words first to prevent memory decay</div>';
    $h += '</div>';
    $h += '</div>';
  }

  // Priority 2: Leeched words
  if ($data.leechCount > 0) {
    $h += '<div class="rc-priority-item rc-clickable" id="rc-priority-leeched" tabindex="0" role="button">';
    $h += '<div class="rc-priority-rank rc-rank-high">' + ($data.overdueCount > 0 ? '2' : '1') + '</div>';
    $h += '<div class="rc-priority-info">';
    $h += '<div class="rc-priority-title">' + $data.leechCount + ' Leeched Word' + ($data.leechCount !== 1 ? 's' : '') + '</div>';
    $h += '<div class="rc-priority-sub">Repeatedly forgotten — extra attention needed</div>';
    $h += '</div>';
    $h += '</div>';
  }

  // Priority 3: Due reviews
  if ($data.dueCount > 0 && $data.overdueCount === 0) {
    var $priorityNum = ($data.overdueCount > 0 ? 3 : ($data.leechCount > 0 ? 2 : 1));
    $h += '<div class="rc-priority-item rc-clickable" id="rc-priority-due" tabindex="0" role="button">';
    $h += '<div class="rc-priority-rank rc-rank-med">' + $priorityNum + '</div>';
    $h += '<div class="rc-priority-info">';
    $h += '<div class="rc-priority-title">' + $data.dueCount + ' Word' + ($data.dueCount !== 1 ? 's' : '') + ' Due for Review</div>';
    $h += '<div class="rc-priority-sub">Regular SRS review builds long-term retention</div>';
    $h += '</div>';
    $h += '</div>';
  }

  // Priority 4: Forgotten words
  if ($data.forgottenWords.length > 0) {
    $h += '<div class="rc-priority-item rc-clickable" id="rc-priority-forgotten" tabindex="0" role="button">';
    $h += '<div class="rc-priority-rank rc-rank-med">' + ($data.dueCount > 0 ? 3 : ($data.leechCount > 0 ? 2 : 1)) + '</div>';
    $h += '<div class="rc-priority-info">';
    $h += '<div class="rc-priority-title">' + $data.forgottenWords.length + ' Forgotten Word' + ($data.forgottenWords.length !== 1 ? 's' : '') + '</div>';
    $h += '<div class="rc-priority-sub">Words you frequently forget — targeted review</div>';
    $h += '</div>';
    $h += '</div>';
  }

  // Fallback: no priorities
  if ($data.overdueCount === 0 && $data.leechCount === 0 && $data.dueCount === 0 && $data.forgottenWords.length === 0) {
    $h += '<div class="rc-empty-state" style="padding:16px 0">';
    $h += '<div class="rc-empty-title" style="font-size:14px">All clear</div>';
    $h += '<div class="rc-empty-sub">Nothing needs extra attention right now.</div>';
    $h += '</div>';
  }

  $h += '</div></div>';

  // ═══ SECTION 10: SESSION HISTORY (quick summary) ═══
  // Gated behind real review activity — at zero data, "Reviews Today 0 / Total 0 /
  // Mastered 0" is meaningless zero-noise (same pattern as the Dashboard/Profile
  // zero-data gates). totalReviews covers reviewsToday and mastered, so it is the
  // single sufficient condition.
  if ($data.totalReviews > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('chart', true) + '</span> Today\'s progress</div>';
    $h += '<div class="rc-card">';
    $h += '<div class="rc-today-grid">';
    $h += '<div class="rc-today-item"><div class="rc-today-value">' + $data.reviewsToday + '</div><div class="rc-today-label">Reviews Today</div></div>';
    $h += '<div class="rc-today-item"><div class="rc-today-value">' + $data.totalReviews + '</div><div class="rc-today-label">Total Reviews</div></div>';
    // Mastered and Retention are already in the stats bar at the top
    $h += '</div>';
    $h += '</div>';
  }

  // Forecast (review workload for next 1w-2w)
  if ($data.forecast && $data.forecast.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('trend', true) + '</span> Review forecast</div>';
    $h += '<div class="rc-card">';
    $h += '<div class="rc-forecast-grid">';
    for (var $fci = 0; $fci < $data.forecast.length; $fci++) {
      var $fc = $data.forecast[$fci];
      $h += '<div class="rc-forecast-item">';
      $h += '<div class="rc-forecast-value" style="color:' + ($fc.color || 'var(--gold)') + '">' + $fc.count + '</div>';
      $h += '<div class="rc-forecast-label">' + ($fc.label || '') + '</div>';
      $h += '</div>';
    }
    $h += '</div></div>';
  }

  // ── Group: Due today, Drills, Tests ──
  $h = $headH +
    _rcGroupTitle('practice.due') + _rcQaidaDue() + _rcSalahDue() + _rcTajweedDue() + $dueH + $h +
    _rcGroupTitle('practice.drills') + $modesH + $listsH + _rcDrillCards() +
    _rcGroupTitle('practice.tests') + _rcTestCards();

  // ── Inject HTML ──
  var $rcContainer = document.getElementById('review-center-grid');
  if (!$rcContainer) return;
  $rcContainer.innerHTML = $h;

  // ═══ WIRE EVENTS ═══
  wireReviewCenterEvents($data);
}

// ═══════════════════════════════════════════════════════════════
// EVENT WIRING
// ═══════════════════════════════════════════════════════════════

function wireReviewCenterEvents($data) {
  if (!$data) $data = gatherReviewCenterData();

  // Safe helper
  function $wire(id, fn) {
    var $el = document.getElementById(id);
    if (!$el) return;
    $el.onclick = fn;
    $el.onkeydown = function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    };
  }

  // ── Stats bar clicks ──
  $wire('rc-stat-due', function() {
    if ($data.dueCount > 0 && typeof startReview === 'function') startReview();
    else if (typeof switchView === 'function') switchView('learn');
  });
  $wire('rc-stat-mastered', function() {
    if (typeof switchView === 'function') switchView('profile');
  });

  // ── Review Mode cards ──
  // Silent-no-op guard: startReview()/startMixedReview() return early on an empty
  // queue, so at zero data the mode cards used to do nothing on click — a genuine
  // "looks broken" bug. Now they give feedback and land somewhere useful instead.
  function $withReviews(action) {
    if ($data.dueCount > 0 && typeof action === 'function') { action(); return; }
    var $newUser = $data.masteredCount === 0 && $data.totalReviews === 0;
    var $msg = $newUser
      ? 'Complete your first lesson to unlock reviews'
      : 'No reviews due right now — your queue is clear';
    _rcToast($msg);
    // Stay on Practice; a new learner goes to Learn to start a lesson
    if ($newUser && typeof switchView === 'function') switchView('tracks');
  }
  function _rcToast(msg) {
    if (window.__ux && typeof window.__ux.showToast === 'function') window.__ux.showToast(msg, 'info');
  }
  $wire('rc-mode-srs', function() {
    $withReviews(function() {
      if (typeof startReview === 'function') startReview();
    });
  });
  $wire('rc-mode-quick', function() {
    $withReviews(function() {
      if (typeof toggleQuickMode === 'function') toggleQuickMode();
      if (typeof startReview === 'function') startReview();
    });
  });
  $wire('rc-mode-root', function() {
    // The root list (or its upgrade prompt), not the first root's lesson
    if (typeof openRootList === 'function') openRootList();
  });
  $wire('rc-mode-mixed', function() {
    $withReviews(function() {
      if (typeof startMixedReview === 'function') startMixedReview();
    });
  });
  $wire('rc-mode-weakest', function() {
    // startReview puts leeched words first, so only start it when some are due
    if ($data.leechCount === 0 && $data.dueCount > 0) {
      _rcToast('No weak words right now. Words you keep missing show up here');
      return;
    }
    $withReviews(function() {
      if (typeof startReview === 'function') startReview();
    });
  });

  // ── Drills and tests ──
  $wire('rc-drill-spot', function() {
    if (typeof startWordDrill === 'function') startWordDrill('spot', document.getElementById('rc-drill-host'));
  });
  $wire('rc-drill-listen', function() {
    if (typeof startWordDrill === 'function') startWordDrill('listen', document.getElementById('rc-drill-host'));
  });
  $wire('rc-drill-build', function() {
    if (typeof startWordDrill === 'function') startWordDrill('build', document.getElementById('rc-drill-host'));
  });
  $wire('rc-qaida-review', function() {
    if (typeof startWordDrill === 'function') startWordDrill('qaida-review', document.getElementById('rc-qaida-host'));
  });
  $wire('rc-salah-review', function() {
    if (typeof startWordDrill === 'function') startWordDrill('salah-review', document.getElementById('rc-salah-host'));
  });
  $wire('rc-drill-letters', function() {
    if (typeof startWordDrill === 'function') startWordDrill('letters', document.getElementById('rc-drill-host'));
  });
  $wire('rc-tajweed-review', function() {
    _rcStartTajweedReview(document.getElementById('rc-tajweed-host'));
  });
  $wire('rc-drill-verses', function() {
    if (typeof startTajweedVersePractice === 'function') startTajweedVersePractice();
  });
  $wire('rc-test-words', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest(WORDS_TRACK_ID);
  });
  $wire('rc-test-qaida', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest('qaida');
  });
  $wire('rc-test-tajweed', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest('tajweed');
  });

  // ── Start review buttons ──
  $wire('rc-start-srs', function() {
    if (typeof startReview === 'function') startReview();
  });
  $wire('rc-start-mixed', function() {
    if (typeof startMixedReview === 'function') startMixedReview();
  });
  $wire('rc-start-quick', function() {
    if (typeof toggleQuickMode === 'function') toggleQuickMode();
    if (typeof startReview === 'function') startReview();
  });

  // ── Forgotten words review ──
  $wire('rc-review-forgotten', function() {
    if (typeof startReview === 'function') startReview();
  });

  // ── Review roots ──
  $wire('rc-review-roots', function() {
    if (typeof goToRootFamily === 'function') goToRootFamily();
  });

  // ── Priority items ──
  $wire('rc-priority-overdue', function() {
    if (typeof startReview === 'function') startReview();
  });
  $wire('rc-priority-leeched', function() {
    if (typeof startReview === 'function') startReview();
  });
  $wire('rc-priority-due', function() {
    if (typeof startReview === 'function') startReview();
  });
  $wire('rc-priority-forgotten', function() {
    if (typeof startReview === 'function') startReview();
  });

  // ── Word preview items: click to navigate to the word ──
  var $wordItems = document.querySelectorAll('.rc-clickable[data-word-id]');
  for (var $wi = 0; $wi < $wordItems.length; $wi++) {
    (function($el) {
      var $wordId = $el.getAttribute('data-word-id');
      $el.onclick = function() {
        // Try to navigate to the word in learn mode
        if (typeof window.__navigateToWord === 'function' && $wordId) {
          var $word = typeof findWordById === 'function' ? findWordById($wordId) : null;
          if ($word) {
            window.__navigateToWord($word);
          }
        }
      };
      $el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $el.onclick(); }
      };
    })($wordItems[$wi]);
  }

  // ── Root items: click to navigate to root family ──
  var $rootItems = document.querySelectorAll('.rc-clickable[data-root]');
  for (var $ri = 0; $ri < $rootItems.length; $ri++) {
    (function($el) {
      var $rootKey = $el.getAttribute('data-root');
      $el.onclick = function() {
        if (typeof goToRootFamily === 'function' && $rootKey) {
          goToRootFamily($rootKey);
        }
      };
      $el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $el.onclick(); }
      };
    })($rootItems[$ri]);
  }

  // ── Forgotten card click ──
  var $forgottenCard = document.getElementById('rc-forgotten-card');
  if ($forgottenCard) {
    $forgottenCard.onclick = function() {
      if (typeof startReview === 'function') startReview();
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// EXPORT
// ═══════════════════════════════════════════════════════════════

window.__reviewCenter = {
  render: renderReviewCenter,
  gatherData: gatherReviewCenterData,
  invalidateCache: invalidateReviewCenterCache,
  estimateTime: estimateReviewTime,
};

// Expose the render function for switchView
if (typeof window !== 'undefined') {
  window.renderReviewCenter = renderReviewCenter;
}
