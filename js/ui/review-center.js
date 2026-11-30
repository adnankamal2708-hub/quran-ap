// ═══════════════════════════════════════════════════════════════
// review-center.js — Review Center
//
// Central hub for all review activities. Composes existing SRS,
// adaptive engine, and smart learning systems into a single
// consolidated experience. Does NOT duplicate review logic.
//
// Features:
//   • Reviews due — one Start review button and a preview of the words
//   • Quick, Mixed and Root review
//   • Words you often miss — forgotten and difficult words, each once
//   • Weak roots, recently learned and bookmarked words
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
/** Words the learner keeps getting wrong: difficult words first, then
 *  forgotten ones, each once. A word that is only overdue is not "missed". */
function _rcMissedWords(data) {
  var seen = {};
  var out = [];
  function add(w) {
    if (!w || !w.id || seen[w.id]) return;
    seen[w.id] = true;
    out.push(w);
  }
  (data.difficultWords || []).forEach(add);
  (data.forgottenWords || []).forEach(function(w) {
    var reasons = w.reasons || [];
    var onlyOverdue = reasons.length > 0 && reasons.every(function(r) { return r === 'persistently overdue'; });
    if (!onlyOverdue) add(w);
  });
  return out;
}

/** Arabic + meaning rows, tappable like the other word lists. */
function _rcWordList(words) {
  var h = '<div class="rc-word-preview-list">';
  words.forEach(function(w) {
    h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + w.id + '" tabindex="0" role="button" aria-label="' + (w.arabic || '') + ' — ' + (w.english || '') + '">';
    h += '<span class="rc-word-preview-arabic">' + (w.arabic || '') + '</span>';
    h += '<span class="rc-word-preview-eng">' + (w.english || '') + '</span>';
    h += '</div>';
  });
  return h + '</div>';
}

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
  $h += '<div class="rc-stat-label">To review</div>';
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

  // ═══ SECTION 2: OTHER WAYS TO REVIEW ═══
  // The due session itself is the Start review button above
  $h += '<div class="rc-modes-grid' + _rcGridClass(3) + '">';
  $h += _rcModeCard('rc-mode-quick', 'bolt', 'Quick review', 'The due words as fast flashcards');
  $h += _rcModeCard('rc-mode-mixed', 'shuffle', 'Mixed review', 'Due words with a few new words');
  $h += _rcModeCard('rc-mode-root', 'leaf', 'Root review', 'Words by root family');
  $h += '</div>';

  var $modesH = $h;
  $h = '';

  // ═══ SECTION 3: REVIEWS DUE ═══
  if ($data.dueCount > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('repeat', true) + '</span> Reviews due <span class="rc-count-badge">' + $data.dueCount + '</span></div>';

    $h += '<button class="rc-start-btn" id="rc-start-srs" type="button">';
    $h += '<span class="rc-start-btn-icon">▶</span>';
    $h += '<span class="rc-start-btn-text">Start review</span>';
    $h += '<span class="rc-start-btn-sub">' + $data.dueCount + ' word' + ($data.dueCount !== 1 ? 's' : '') + ' · ' + estimateReviewTime($data.dueCount).label + '</span>';
    $h += '</button>';

    // Show a few due words as preview
    $h += '<div class="rc-section-sub-label">Due words (showing ' + Math.min(5, $data.dueCount) + ' of ' + $data.dueCount + '):</div>';
    $h += '<div class="rc-word-preview-list">';
    for (var $pi = 0; $pi < Math.min(5, $data.dueReviews.length); $pi++) {
      var $pw = $data.dueReviews[$pi];
      $h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + $pw.id + '" tabindex="0" role="button" aria-label="' + ($pw.arabic || '') + ' — ' + ($pw.english || '') + '">';
      $h += '<span class="rc-word-preview-arabic">' + ($pw.arabic || '') + '</span>';
      $h += '<span class="rc-word-preview-eng">' + ($pw.english || '') + '</span>';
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
      : 'No words due right now. Learn new words or read the Quran.';
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('repeat', true) + '</span> Reviews due</div>';
    $h += '<div class="rc-empty-state">';
    $h += '<div class="rc-empty-icon">' + uiIcon($emptyIcon, true) + '</div>';
    $h += '<div class="rc-empty-title">' + $emptyTitle + '</div>';
    $h += '<div class="rc-empty-sub">' + $emptySub + '</div>';
    $h += '</div>';
  }

  var $dueH = $h;
  $h = '';

  // ═══ SECTION 4: WORDS YOU OFTEN MISS ═══
  var $missed = _rcMissedWords($data);
  if ($missed.length > 0) {
    $h += '<div class="rc-section-label"><span class="rc-section-icon" aria-hidden="true">' + uiIcon('help-circle', true) + '</span> Words you often miss <span class="rc-count-badge">' + $missed.length + '</span></div>';
    $h += _rcWordList($missed.slice(0, 5));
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

  var $listsH = $h;
  $h = '';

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

  // ── Review roots ──
  $wire('rc-review-roots', function() {
    if (typeof goToRootFamily === 'function') goToRootFamily();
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
