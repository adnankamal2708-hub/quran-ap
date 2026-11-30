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
    $h += '<div class="rc-stat-value">' + $data.recallRate + '%</div>';
    $h += '<div class="rc-stat-label">Remembered</div>';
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
