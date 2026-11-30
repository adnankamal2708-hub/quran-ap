// ═══════════════════════════════════════════════════════════════
// dashboard.js — Premium Learning Hub Dashboard
//
// Enhanced dashboard layout:
//   1. Greeting + Compact Stats Bar
//   2. Quran Comprehension Headline (prominent card)
//   3. Today's Goal (personalized with progress bar)
//   4. Continue Reading (last read or recommendation)
//   5. Continue Learning (resume current path)
//   6. Smart Recommendations (up to 3 personalized)
//   7. Progress Overview (compact stat cards)
//   8. Daily Motivation (dynamic, real-progress-based message)
//
// Every interactive element has a direct onclick handler.
// No stale DOM cache references — uses document.getElementById directly.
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

// Where a Home stat tap goes: Profile has the full stats, but a guest's
// Profile is the sign-in screen, so guests go to Practice, which shows them.
function dashboardStatsView() {
  var user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user && window.__auth && typeof window.__auth.getCurrentUser === 'function') user = window.__auth.getCurrentUser();
  return user ? 'profile' : 'review-center';
}

function renderDashboard() {
  try {
  var $d = document.getElementById('dashboard-grid');
  if (!$d) return;

  // Invalidate DOM cache to prevent stale references from re-renders
  if (typeof DOM === 'object' && DOM.invalidateCache) DOM.invalidateCache();

  // ── Adaptive engine data ──
  var $adaptive = window.__adaptive ? window.__adaptive.getDashboardData() : null;
  var $weaknesses = $adaptive ? $adaptive.weaknesses : [];
  var $goalProgress = $adaptive ? $adaptive.goalProgress : null;

  // ── Gather ALL data once ──
  var $srsObj = window.__srs;
  var $srsStats = ($srsObj && $srsObj.getStats) ? $srsObj.getStats() : (typeof getSRSStats === 'function' ? getSRSStats() : { total: 0, mature: 0, dueToday: 0, totalReviews: 0, reviewsToday: 0, newCount: 0, learning: 0, young: 0, overdue: 0 });
  if (!$srsStats) $srsStats = { total: 0, mature: 0, dueToday: 0, totalReviews: 0, reviewsToday: 0, newCount: 0, learning: 0, young: 0, overdue: 0 };

  var $dueReviews = typeof getDueReviews === 'function' ? getDueReviews() : [];
  var $streakData = typeof loadStreakData === 'function' ? loadStreakData() : { streak: 0 };
  var $streak = $streakData.streak || 0;

  // Foundation data
  var $fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
  var $fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
  var $fPct = $fTotal > 0 ? Math.round(($fCompleted / $fTotal) * 100) : 0;
  var $fNextIdx = typeof getCurrentFoundationLessonIndex === 'function' ? getCurrentFoundationLessonIndex() : 0;
  var $nextIncompleteF = typeof getNextIncompleteFoundationLesson === 'function' ? getNextIncompleteFoundationLesson() : 0;
  var $fLesson = (typeof FOUNDATION_LESSONS !== 'undefined' && FOUNDATION_LESSONS && FOUNDATION_LESSONS[$nextIncompleteF]) ? FOUNDATION_LESSONS[$nextIncompleteF] : null;

  // Coverage & comprehension
  var $coverage = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
  // Coverage is the Word meanings track's figure, which only ever grows, so
  // it matches the track row even after a word is forgotten.
  var $coveragePct = typeof refreshWordMeaningsPercent === 'function'
    ? refreshWordMeaningsPercent().percent
    : ($coverage ? $coverage.coveragePercent : 0);
  // Home shows one Quran percentage: the headline ring uses the same figure.
  var $comprehensionPct = $coveragePct;
  var $masteredCount = $srsStats.mastered || 0;
  var $totalWords = $srsStats.total || (typeof getCanonicalWordCount === 'function' && getCanonicalWordCount() > 0 ? getCanonicalWordCount() : (typeof ALL_WORDS !== 'undefined' ? ALL_WORDS.length : 0));

  // Difficulty data
  var $dp = typeof loadDifficultyProgress === 'function' ? loadDifficultyProgress() : null;
  var $diffCurrent = $dp ? $dp.currentDifficulty || 1 : 1;

  // Mixed review
  var $mixedQueue = typeof getMixedReviewQueue === 'function' ? getMixedReviewQueue() : [];
  var $mixedCount = $mixedQueue.length || 0;

  // Reviews
  var $dueCount = $dueReviews.length;
  var $reviewsToday = $srsStats.reviewsToday || 0;

  // Milestone (coverage-based — milestones are calibrated to real token coverage,
  // not the comprehension estimate)
  var $ms = typeof getMilestoneStatus === 'function' ? getMilestoneStatus($coveragePct) : null;
  var $milestoneText = '';
  if ($ms && $ms.currentMilestone) {
    $milestoneText = $ms.currentMilestone.icon + ' ' + $ms.currentMilestone.label;
  }

  // Foundation hero fields
  var $heroLesson = $fLesson || {};
  var $nextLessonTitle = $heroLesson.thematicTitle || '';
  var $nextLessonNum = ($nextIncompleteF || 0) + 1;
  var $compGain = $heroLesson.comprehensionGain || 0;
  var $projComp = $heroLesson.projectedComprehension || 0;
  var $lessonCoverage = $heroLesson.lessonCoverage || '0%';

  // Determine recommendation state
  var $foundationComplete = $fTotal > 0 && $fCompleted >= $fTotal;
  var $noProgress = $fCompleted === 0 && $masteredCount === 0;
  // With Read Arabic from zero as the main track, Up next and the first-day
  // texts follow its lessons instead of the vocabulary course
  var $qaidaMain = typeof getQaidaNextLesson === 'function' && getMainTrackId() === QAIDA_TRACK_ID;
  var $qaidaStarted = $qaidaMain && Object.keys(loadQaidaProgress().completed).length > 0;
  // Likewise Up next follows Tajweed's lessons when it is the (released) main track
  var $tajweedMain = typeof getTajweedNextLesson === 'function' && isTrackReleased('tajweed') &&
    getMainTrackId() === TAJWEED_TRACK_ID;
  var $tajweedStarted = $tajweedMain && Object.keys(loadTajweedProgress().completed).length > 0;
  var $startHere = $qaidaMain ? !$qaidaStarted : ($tajweedMain ? !$tajweedStarted : $noProgress);
  var $continueLabel = $noProgress ? 'Start Foundation Course' : ($foundationComplete ? 'Learn by Surah' : 'Continue Foundation Course');

  // SVG helper — uses the comprehensive icon system in components.js
  var $icons = window.__components && window.__components.createSVGIcon;
  // An icon name, or the emoji some engine data still stores
  function $iconName(value) {
    var fromEmoji = window.__components && window.__components.iconNameFromEmoji;
    return (fromEmoji && fromEmoji(value)) || value || 'lightbulb';
  }
  function $icon(name, size) {
    if ($icons) return $icons(name, {size: size || 22});
    // Fallback: map icon names to SVG or emoji characters
    var $fallback = {
      book: '📖', layers: '📚', list: '📋', chart: '📊', bolt: '⚡', star: '⭐', target: '🎯',
      fire: '🔥', check: '✓', brain: '🧠', clock: '⏰', crown: '👑', repeat: '🔄',
      'arrow-right': '→', 'arrow-left': '←', 'check-circle': '✅', lightbulb: '💡',
      celebration: '🎉', leaf: '🌱', link: '🔗', 'map-pin': '📍', heart: '❤️',
      'alert-triangle': '⚠️', mail: '📧', edit: '✏️', search: '🔍', award: '🏆',
      'refresh-cw': '🔄', 'log-out': '🚪', key: '🔑', trash: '🗑️', lock: '🔒',
      unlock: '🔓', moon: '🌙', 'help-circle': '❓', 'chevron-right': '▶',
      'chevron-left': '◀', trend: '📈', trending: '📈', flag: '📌', sun: '☀️',
      'message-circle': '💬', plus: '+', minus: '-', x: '✗', 'star-fill': '⭐',
      'upload-cloud': '📤', 'download-cloud': '📥', info: 'ℹ️', 'thumbs-up': '👍',
      'book-open': '📖', 'zap-off': '⚡', sliders: '🔍', 'external-link': '🔗',
      'volume-2': '🔊', 'log-in': '📥',
    };
    return $fallback[name] || '✦';
  }

  // One row per joined track: name, its own % of the Quran and a hairline bar.
  // Each track's figure comes from its TRACK_PATHS entry (tracks-ui.js);
  // refreshing it first keeps the stored high-water mark (and so Home) from
  // showing a stale 0%. A track still at 0% gets no row: a row of zeros
  // means nothing to a beginner, and Up next already opens their course.
  var $trackPercents = {};
  var $trackIds = getJoinedTrackIds().filter(function($tid) {
    var $tpath = typeof TRACK_PATHS !== 'undefined' ? TRACK_PATHS[$tid] : null;
    if (!$tpath && $tid === 'words') {
      $tpath = { percent: function() { return refreshWordMeaningsPercent().percent; }, percentKey: 'percent.words' };
    }
    var $tpct = $tpath ? $tpath.percent() : null;
    $trackPercents[$tid] = { path: $tpath, pct: $tpct };
    return $tpct !== 0;
  });
  function $buildTrackRows() {
    var $rows = '';
    for (var $ti = 0; $ti < $trackIds.length; $ti++) {
      var $tid = $trackIds[$ti];
      var $tname = escapeHtml(t('track.' + $tid + '.name'));
      var $tpath = $trackPercents[$tid].path;
      var $tpct = $trackPercents[$tid].pct;
      var $ttext = $tpct === null ? '' : escapeHtml(t($tpath.percentKey, { p: $tpct }));
      $rows += '<button type="button" class="db-track-row" id="db-track-row-' + $tid + '" data-track="' + $tid + '"' +
        ' aria-label="' + $tname + ($ttext ? ', ' + $ttext : '') + '">';
      $rows += '<span class="db-track-row-name">' + $tname + '</span>';
      if ($ttext) {
        // A lone Word meanings row: the headline above already says this sentence
        if ($trackIds.length > 1 || $tid !== 'words') $rows += '<span class="db-track-row-pct">' + $ttext + '</span>';
        $rows += '<span class="db-track-row-bar" aria-hidden="true"><span style="width:' + Math.min(100, $tpct) + '%"></span></span>';
      }
      $rows += '</button>';
    }
    return $rows ? '<div class="db-tracks">' + $rows + '</div>' : '';
  }

  // ── Build HTML ──
  var $h = '';



  // ── Reading position (used by multiple sections) ──
  var $lastRead = null;
  if (window.__quran && typeof window.__quran.getLastReadPosition === 'function') {
    $lastRead = window.__quran.getLastReadPosition();
  }

  // ── Comprehension insight (for motivation & headline) ──
  var $compInsight = (typeof getComprehensionInsight === 'function') ? getComprehensionInsight() : null;
  var $compMilestone = $compInsight ? ($compInsight.milestoneCurrent ? $compInsight.milestoneCurrent.label : '') : '';

  // ═══ 1. GREETING — Contextual greeting based on learner stage (Part 1) ═══
  // ── Day-2+ return greeting: acknowledge previous session ──
  var $returningGreeting = '';
  if ($fCompleted > 0 && $reviewsToday === 0 && $dueCount === 0 && $masteredCount <= 10) {
    // Returning user who has done lessons but hasn't started today's work yet
    if ($fCompleted === 1) {
      $returningGreeting = 'You completed Lesson 1. Your review schedule is building.';
    } else if ($fCompleted > 1 && $fCompleted <= 3) {
      $returningGreeting = 'You\'ve completed ' + $fCompleted + ' lessons. Keep the momentum going.';
    }
  }

  var $greetingSub = '';
  if ($returningGreeting) {
    $greetingSub = $returningGreeting;
  } else if ($noProgress) {
    $greetingSub = 'Today we begin building your Quran vocabulary.';
  } else if ($foundationComplete) {
    $greetingSub = 'Time to strengthen your vocabulary through real Quran reading.';
  } else if ($fTotal > 0 && $fPct >= 50) {
    $greetingSub = 'You are halfway through the Foundation Course.';
  } else if ($fTotal > 0 && $fPct >= 25) {
    $greetingSub = 'You are building your Quran foundation.';
  } else if ($fTotal > 0 && $fCompleted > 0) {
    $greetingSub = 'Every word you learn unlocks more of the Quran.';
  } else if ($streak > 0) {
    $greetingSub = 'Keep your streak alive — every review strengthens your understanding.';
  } else if ($comprehensionPct > 0) {
    $greetingSub = 'You understand ' + $comprehensionPct + '% of Quranic vocabulary.';
  } else {
    $greetingSub = 'Your journey to understand the Quran begins here.';
  }
  if ($qaidaMain) $greetingSub = escapeHtml(t($qaidaStarted ? 'qaida.home.going' : 'qaida.home.welcome'));
  $h += '<div class="db-greeting">';
  $h += '<div>';
  var $premiumBadge = (window.__premium && window.__premium.isPremium()) ? ' <span class="db-premium-badge">' + uiIcon('star') + 'Premium</span>' : '';
  // The salaam stays as a quiet line; where the learner stands leads
  $h += '<p class="db-greeting-sub">Assalamu Alaikum' + $premiumBadge + '</p>';
  $h += '<h2 class="db-greeting-title">' + $greetingSub + '</h2>';
  $h += '</div></div>';

  // ═══ 2. UP NEXT — the one primary action, first on the page ═══
  // Every other card below is secondary (outline buttons, smaller titles).
  $h += '<div class="db-section-label db-up-next-label"><span class="db-section-icon" aria-hidden="true">' + $icon('layers', 14) + '</span> ' + ($startHere ? 'Start here' : 'Up next') + '</div>';
  
  // A learner placed above Beginner (not yet a graduate) whose level is open
  // to them continues from that level, not from Foundation lesson 1. A
  // graduate placed at Intermediate or above likewise skips guided reading's
  // Elementary surahs.
  var $trackNext = null;
  var $trackNextId = WORDS_TRACK_ID;
  if ($qaidaMain) {
    $trackNext = getQaidaNextLesson(getQaidaLevel());
    $trackNextId = QAIDA_TRACK_ID;
  } else if ($tajweedMain) {
    $trackNext = getTajweedNextLesson(getTajweedLevel());
    $trackNextId = TAJWEED_TRACK_ID;
  } else if (typeof getWordMeaningsLevel === 'function' && getTrackLevel(WORDS_TRACK_ID) >= ($foundationComplete ? 2 : 1)) {
    var $wmLevel = getWordMeaningsLevel();
    if (getWordMeaningsLevelLock($wmLevel) === null) $trackNext = getWordMeaningsNextLesson($wmLevel);
  }

  function $trackNextCard() {
    var $tnLabel = $trackNext.kind === 'foundation'
      ? t('test.start.foundation', { n: $trackNext.number })
      : $trackNext.title;
    var $tnTrack = t('track.' + $trackNextId + '.name');
    var $c = '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-track-next" tabindex="0" role="button" aria-label="' +
      escapeHtml($tnTrack + ': ' + $tnLabel) + '">';
    $c += '<div class="db-card-row">';
    $c += '<div class="db-card-icon db-icon-gold-dim">' + $icon('layers', 22) + '</div>';
    $c += '<div class="db-card-body">';
    $c += '<div class="db-card-title">' + escapeHtml($tnTrack) + '</div>';
    $c += '<div class="db-card-sub">' + escapeHtml(t('level.' + $trackNext.level) + ' · ' + $tnLabel) + '</div>';
    $c += '</div>';
    $c += '<button class="btn btn-sm" type="button">' + escapeHtml(t($startHere ? 'upnext.start' : 'upnext.continue')) + '</button>';
    $c += '</div></div>';
    return $c;
  }

  // Determine next learning step
  if ($trackNext && ($qaidaMain || $tajweedMain || !$foundationComplete)) {
    $h += $trackNextCard();
  } else if ($tajweedMain) {
    // No Tajweed lesson left (or the next level is locked): verse practice is next
    var $tvTrack = t('track.tajweed.name');
    $h += '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-tajweed-verses" tabindex="0" role="button" aria-label="' +
      escapeHtml($tvTrack + ': ' + t('tajweed.verses.title')) + '">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('volume-2', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">' + escapeHtml($tvTrack) + '</div>';
    $h += '<div class="db-card-sub">' + escapeHtml(t('tajweed.verses.title') + ' · ' + t('tajweed.verses.desc')) + '</div>';
    $h += '</div>';
    $h += '<button class="btn btn-sm" type="button">' + escapeHtml(t('test.tajweed.startVerses')) + '</button>';
    $h += '</div></div>';
  } else if ($fTotal > 0 && !$foundationComplete) {
    $h += '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-continue-learning" tabindex="0" role="button" aria-label="' + ($noProgress ? 'Start' : 'Continue') + ' Foundation Course">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('layers', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">Foundation Course</div>';
    $h += '<div class="db-card-sub">';
    if ($nextLessonTitle) $h += $nextLessonTitle + ' · ';
    $h += 'Lesson ' + $nextLessonNum + ' of ' + $fTotal + '</div>';
    $h += '</div>';
    $h += '<button class="btn btn-sm" type="button">' + ($noProgress ? 'Start' : 'Continue') + '</button>';
    $h += '</div>';
    // Foundation progress bar
    $h += '<div class="db-progress db-progress-tight">';
    $h += '<div class="db-progress-track"><div class="db-progress-fill" style="width:' + $fPct + '%"></div></div>';
    $h += '<span class="db-progress-text">' + $fCompleted + '/' + $fTotal + '</span>';
    $h += '</div></div>';
  } else if ($foundationComplete && window.__phase2 && window.__phase2.getLearningPhase) {
    // ── Foundation complete — show Graduation + Phase 2 state ──
    // Check if this is the first time seeing Foundation complete (graduation moment)
    var $_gradKey = 'bayan_grad_seen';
    var $_gradSeen = false;
    try { $_gradSeen = localStorage.getItem($_gradKey) === '1'; } catch (e) {}
    
    // Show graduation celebration card (first time only)
    if (!$_gradSeen && window.__phase2.getGraduationData) {
      var $_gradData = window.__phase2.getGraduationData();
      $h += '<div class="db-card" id="db-graduation">';
      $h += '<div class="db-card-row">';
      $h += '<span class="db-graduation-icon">' + $icon($iconName($_gradData.icon), 32) + '</span>';
      $h += '<div class="db-card-body">';
      $h += '<div class="db-card-title">' + $_gradData.title + '</div>';
      $h += '<div class="db-card-sub">' + $_gradData.message + '</div>';
      $h += '</div></div></div>';
      // Mark graduation as seen
      try { localStorage.setItem($_gradKey, '1'); } catch (e) {}
    }
    
    var $hasPhase2Access = window.__premium && window.__premium.hasFeature(window.__premium.FEATURES.GUIDED_READING);
    if (!$hasPhase2Access) {
      // Free Foundation graduate — show locked teaser card
      $h += '<div class="db-card db-up-next db-action-card" id="db-phase2-locked" tabindex="0" role="button" aria-label="Guided Reading — Premium feature">';
      $h += '<div class="db-card-row">';
      $h += '<div class="db-card-icon" style="opacity:0.5">' + $icon('lock', 22) + '</div>';
      $h += '<div class="db-card-body">';
      $h += '<div class="db-card-title">Guided Reading</div>';
      $h += '<div class="db-card-sub">Foundation complete. Unlock structured surah-by-surah reading with Premium.</div>';
      $h += '</div>';
      $h += '<button class="btn btn-sm" type="button" onclick="if(window.__premium)window.__premium.requestUpgrade(\'guided-reading\');event.stopPropagation()">' + uiIcon('star') + 'Upgrade</button>';
      $h += '</div></div>';
    } else {
    var $p2Phase = window.__phase2.getLearningPhase();
    if ($p2Phase === 'guided-reading' && $trackNext) {
      $h += $trackNextCard();
    } else if ($p2Phase === 'guided-reading') {
      // Show Guided Reading card
      var $nextSurah = window.__phase2.getNextGuidedSurah ? window.__phase2.getNextGuidedSurah() : null;
      var $p2Progress = window.__phase2.getGuidedReadingProgress ? window.__phase2.getGuidedReadingProgress() : null;
      if ($nextSurah) {
        var $preview = window.__phase2.getSurahPreview ? window.__phase2.getSurahPreview($nextSurah.surahId) : null;
        $h += '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-guided-reading" tabindex="0" role="button" aria-label="Guided Reading: Surah ' + ($preview ? $preview.surahName : $nextSurah.surahId) + '">';
        $h += '<div class="db-card-row">';
        $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('book-open', 22) + '</div>';
        $h += '<div class="db-card-body">';
        $h += '<div class="db-card-title">Guided Reading</div>';
        $h += '<div class="db-card-sub">';
        if ($preview) $h += $preview.surahName + ' · ' + $preview.estimatedComprehension + '% estimated comprehension';
        $h += '</div>';
        $h += '</div>';
        $h += '<button class="btn btn-sm" type="button">Read</button>';
        $h += '</div>';
        if ($p2Progress) {
          $h += '<div class="db-progress db-progress-tight">';
          $h += '<div class="db-progress-track"><div class="db-progress-fill" style="width:' + $p2Progress.percent + '%"></div></div>';
          $h += '<span class="db-progress-text">' + $p2Progress.completed + '/' + $p2Progress.total + '</span>';
          $h += '</div>';
        }
        $h += '</div>';
      }
    } else if ($p2Phase === 'phase2') {
      // Independent reading — show expand vocabulary recommendation
      var $expansionWords = window.__phase2.getExpansionVocabulary ? window.__phase2.getExpansionVocabulary(3) : [];
      $h += '<div class="db-card db-up-next" id="db-independent-reading">';
      $h += '<div class="db-card-row">';
      $h += '<div class="db-card-icon db-icon-green-faint">' + $icon('layers', 22) + '</div>';
      $h += '<div class="db-card-body">';
      $h += '<div class="db-card-title">' + $masteredCount + ' Words Mastered — Independent Reading</div>';
      $h += '<div class="db-card-sub">';
      if ($expansionWords.length > 0) {
        $h += $expansionWords.length + ' new words recommended to expand your vocabulary';
      } else {
        $h += 'Explore any surah — your vocabulary foundation is strong';
      }
      $h += '</div>';
      $h += '</div></div></div>';
    }
    }
  } else if ($dueCount > 0 && $reviewsToday === 0) {
    // No foundation or complete — show reviews as next step
    $h += '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-continue-learning-review" tabindex="0" role="button" aria-label="' + $dueCount + ' reviews due">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-faint">' + $icon('repeat', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">Review Due Words</div>';
    $h += '<div class="db-card-sub">' + $dueCount + ' word' + ($dueCount !== 1 ? 's' : '') + ' due for reinforcement</div>';
    $h += '</div>';
    $h += '<span class="db-badge">' + $dueCount + '</span>';
    $h += '</div></div>';
  } else if ($masteredCount > 0) {
    // Already reviewed or nothing due — show mastery milestone
    $h += '<div class="db-card db-up-next">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-green-faint">' + $icon('check-circle', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">' + $masteredCount + ' Words Mastered</div>';
    $h += '<div class="db-card-sub">' + $coveragePct + '% Quran coverage · ' + $totalWords + ' total words</div>';
    $h += '</div></div></div>';
  } else {
    // Fresh start — foundation course
    $h += '<div class="db-card db-up-next db-action-card" id="db-continue-learning-start" tabindex="0" role="button" aria-label="Start Foundation Course">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('star', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">Start Foundation Course</div>';
    $h += '<div class="db-card-sub">Master the 100 most frequent Quranic words</div>';
    $h += '</div>';
    $h += '<button class="btn btn-sm" type="button">Begin</button>';
    $h += '</div></div>';
  }


  // Today's ayah: filled by daily-ayah-ui.js once its index loads
  $h += '<div id="db-daily-ayah" hidden></div>';
  // My path: filled by my-path-card.js
  $h += '<div id="db-my-path" hidden></div>';

  // ═══ 3. QURAN COMPREHENSION HEADLINE ═══
  // Only once real comprehension exists: at 0% the card had nothing to show
  // a brand-new learner that the greeting and Up next don't already say.
  if ($comprehensionPct > 0) {
  $h += '<div class="db-card db-comp-headline" id="db-comp-headline" tabindex="0" role="button" aria-label="' + escapeHtml(t('percent.words', { p: $comprehensionPct })) + '">';
  $h += '<div class="db-comp-headline-ring-wrap">';
  $h += '<svg class="db-ring db-comp-headline-ring" viewBox="0 0 36 36" aria-hidden="true">';
  $h += '<defs><linearGradient id="compGrad" x1="0%" y1="0%" x2="100%" y2="100%">';
  $h += '<stop offset="0%" stop-color="#c9a84c"/><stop offset="100%" stop-color="#e8c97a"/>';
  $h += '</linearGradient></defs>';
  var $compRing = Math.min(100, Math.max(0, Math.round(($comprehensionPct / 100) * 100)));
  $h += '<path class="db-ring-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>';
  $h += '<path class="db-ring-fill" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" stroke-dasharray="' + $compRing + ', 100" stroke="url(#compGrad)"/>';
  $h += '<text class="db-ring-text" x="18" y="20.5" font-weight="700" font-size="9">' + $comprehensionPct + '%</text>';
  $h += '</svg></div>';
  $h += '<div class="db-comp-headline-info">';
  $h += '<div class="db-comp-headline-value">' + escapeHtml(t('percent.words', { p: $comprehensionPct })) + '</div>';
  // Encouraging message based on progress level
  var $encouragementMsg = '';
  if ($comprehensionPct >= 80) {
    $encouragementMsg = 'You understand the vast majority of Quranic vocabulary.';
  } else if ($comprehensionPct >= 60) {
    $encouragementMsg = 'Most verses are now accessible to you.';
  } else if ($comprehensionPct >= 40) {
    $encouragementMsg = 'You can follow the flow of longer passages.';
  } else if ($comprehensionPct >= 20) {
    $encouragementMsg = 'Short verses are becoming recognizable.';
  }
  if ($encouragementMsg) $h += '<div class="db-comp-headline-msg">' + $encouragementMsg + '</div>';
  if ($compMilestone) {
    $h += '<div class="db-comp-headline-milestone">' + uiIcon('target') + $compMilestone + '</div>';
  }
  $h += '</div></div>';
  // ── Comprehension Metrics Row (Mastered; the percentage is the headline) ──
  if ($masteredCount > 0) {
    $h += '<div class="db-comp-metrics">';
    $h += '<div class="db-comp-metric"><div class="db-comp-metric-value">' + $masteredCount + '</div><div class="db-comp-metric-label">Mastered</div></div>';
    $h += '</div>';
  }
  $h += '</div>';
  } // end comprehension headline gate

  // ═══ 4. TODAY'S GOAL ═══
  // Hidden until the learner has started their course: before that its
  // "Complete your first lesson" only repeated the Up next card.
  if (!$startHere) {
  $h += '<div class="db-card db-goal-card" id="db-goal-card">';
  $h += '<div class="db-section-label db-section-label-compact"><span class="db-section-icon" aria-hidden="true">' + $icon('target', 14) + '</span> Today\'s goal</div>';
  
  // Compute goal: daily review target (default 25) or from goal progress
  // For brand-new users with no progress, show a simple "Complete Lesson 1" goal
  if ($noProgress) {
    $h += '<div class="db-goal-new-user">';
    $h += '<div class="db-goal-new-title">' + uiIcon('target') + ($qaidaMain ? escapeHtml(t($qaidaStarted ? 'qaida.home.goalNext' : 'qaida.home.goal')) : escapeHtml(t('qaida.home.goal'))) + '</div>';
    $h += '<div class="db-goal-new-sub">' + ($qaidaMain ? escapeHtml(t('qaida.home.goalSub')) : 'Each lesson introduces 10 new Quranic words') + '</div>';
    $h += '</div>';
    $h += '</div>';
  } else {
  var $dailyGoalTarget = 25;
  var $dailyGoalProgress = $reviewsToday;
  var $goalInMinutes = !!($goalProgress && $goalProgress.targetMinutes);
  if ($goalInMinutes) {
    $dailyGoalTarget = $goalProgress.targetMinutes;
    $dailyGoalProgress = $goalProgress.progressMinutes || 0;
  } else if ($dueCount > 0) {
    $dailyGoalTarget = Math.max($dueCount, 10);
    $dailyGoalProgress = $reviewsToday;
  }
  var $goalPct = Math.min(100, $dailyGoalTarget > 0 ? Math.round(($dailyGoalProgress / $dailyGoalTarget) * 100) : 0);
  var $remaining = Math.max(0, $dailyGoalTarget - $dailyGoalProgress);
  
  $h += '<div class="db-goal-progress-wrap">';
  $h += '<div class="db-goal-bar">';
  $h += '<div class="db-goal-bar-track">';
  $h += '<div class="db-goal-bar-fill" style="width:' + $goalPct + '%"></div>';
  $h += '</div>';
  $h += '<span class="db-goal-bar-text">' + $dailyGoalProgress + ' / ' + $dailyGoalTarget + ($goalInMinutes ? ' min' : '') + '</span>';
  $h += '</div>';
  $h += '</div>';
  
  // Remaining tasks and estimated completion time
  $h += '<div class="db-goal-details">';
  if ($remaining > 0) {
    $h += '<div class="db-goal-remaining">';
    $h += '<span class="db-goal-remaining-icon" aria-hidden="true">' + $icon('clock', 14) + '</span>';
    if ($goalInMinutes) {
      $h += '<span>' + $remaining + ' min left</span>';
    } else {
      $h += '<span>' + $remaining + ' item' + ($remaining !== 1 ? 's' : '') + ' remaining</span>';
      // Estimate: ~30 seconds per review item
      var $estMinutes = Math.ceil($remaining * 0.5);
      if ($estMinutes < 1) $estMinutes = 1;
      $h += '<span class="db-goal-estimate">~' + $estMinutes + ' min</span>';
    }
    $h += '</div>';
  } else if ($dailyGoalProgress > 0) {
    $h += '<div class="db-goal-complete">';
    $h += '<span>' + $icon('check-circle', 14) + ' Goal complete</span>';
    $h += '</div>';
  } else {
    $h += '<div class="db-goal-remaining">';
    $h += '<span class="db-goal-remaining-icon" aria-hidden="true">' + $icon('clock', 14) + '</span>';
    $h += '<span>' + $dailyGoalTarget + ' reviews to start</span>';
    $h += '</div>';
  }
  $h += '</div>';
  $h += '</div>';
  } // end else (daily goal for non-new users)
  } // end today's goal gate

  // ═══ TRACK ROWS — one slim progress row per joined learning track ═══
  $h += $buildTrackRows();

  // ═══ REVIEW CENTER PROMPT ═══
  // Only meaningful once reviews exist — hidden for a brand-new user ("All caught
  // up / 0 due" with nothing behind it). Same 5-lifetime-reviews minimum used by
  // Session Complete / Word Detail / Review Center retention.
  var $rcDue = $dueReviews.length;
  var $rcMinReviews = (typeof _RC_RETENTION_MIN_REVIEWS !== 'undefined') ? _RC_RETENTION_MIN_REVIEWS : 5;
  if ($rcDue > 0 || ($srsStats.totalReviews || 0) >= $rcMinReviews) {
  $h += '<div class="db-card db-action-card db-card-highlight" id="db-review-center-prompt" tabindex="0" role="button" aria-label="Review Center: ' + $rcDue + ' reviews due">';
  $h += '<div class="db-card-row">';
  $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('list', 22) + '</div>';
  $h += '<div class="db-card-body">';
  $h += '<div class="db-card-title">Review</div>';
  $h += '<div class="db-card-sub">';
  if ($rcDue > 0) {
    var $rcEst = Math.max(1, Math.round(($rcDue * 30) / 60));
    // More due than today's limit: say how many wait for later days
    var $rcWaiting = ($srsStats.dueToday || 0) - $rcDue;
    if ($rcWaiting > 0) {
      $h += $rcDue + ' review' + ($rcDue !== 1 ? 's' : '') + ' today · ' + $rcWaiting + ' more waiting';
    } else {
      $h += $rcDue + ' review' + ($rcDue !== 1 ? 's' : '') + ' due';
      if ($srsStats.overdue > 0) $h += ' · ' + $srsStats.overdue + ' overdue';
    }
    $h += ' · ~' + $rcEst + ' min';
  } else {
    $h += 'All caught up — track your revision progress';
  }
  $h += '</div>';
  $h += '</div>';
  $h += '<span class="db-arrow db-arrow-dim">→</span>';
  $h += '</div></div>';
  } // end review center gate

  // ═══ 5. CONTINUE READING ═══
  // "Continue" only once there is something to continue
  $h += '<div class="db-section-label"><span class="db-section-icon" aria-hidden="true">' + $icon('book', 14) + '</span> ' + ($lastRead && $lastRead.surahId ? 'Continue Reading' : 'Read the Quran') + '</div>';
  
  if ($lastRead && $lastRead.surahId) {
    // Last read position available — show resume card
    var $lastSurahInfo = typeof getSurahInfo === 'function' ? getSurahInfo($lastRead.surahId) : null;
    var $lastSurahName = $lastSurahInfo ? $lastSurahInfo.name : 'Surah ' + $lastRead.surahId;
    var $lastSurahEnglish = $lastSurahInfo ? $lastSurahInfo.english : '';
    var $lastVerseLabel = '';
    if ($lastRead.verseKey) {
      var $vNum = parseInt($lastRead.verseKey.split(':')[1], 10) || 0;
      $lastVerseLabel = ' — Verse ' + $vNum;
    }
    var $lastTimeAgo = '';
    if ($lastRead.date) {
      var $hoursAgo = Math.round((Date.now() - $lastRead.date) / (1000 * 60 * 60));
      if ($hoursAgo < 1) $lastTimeAgo = 'Just now';
      else if ($hoursAgo < 24) $lastTimeAgo = $hoursAgo + 'h ago';
      else $lastTimeAgo = Math.round($hoursAgo / 24) + 'd ago';
    }

    $h += '<div class="db-card db-action-card db-card-highlight" id="db-continue-reading" tabindex="0" role="button" aria-label="Continue reading ' + $lastSurahName + $lastVerseLabel + '">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-dim">' + $icon('book-open', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">' + $lastSurahName + '</div>';
    $h += '<div class="db-card-sub">' + $lastSurahEnglish + $lastVerseLabel + ' · ' + $lastTimeAgo + '</div>';
    $h += '</div>';
    $h += '<button class="btn btn-sm btn-outline" type="button">Continue</button>';
    $h += '</div></div>';
  } else {
    // No reading history — recommend a starting surah
    $h += '<div class="db-card db-action-card" id="db-continue-reading-start" tabindex="0" role="button" aria-label="Start reading the Quran">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-card-icon db-icon-gold-faint">' + $icon('book-open', 22) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title">Start reading</div>';
    $h += '<div class="db-card-sub">Begin your Quran reading journey with Surah Al-Fatiha</div>';
    $h += '</div>';
    $h += '<button class="btn btn-sm btn-outline" type="button">Begin</button>';
    $h += '</div></div>';
  }

  // ═══ 6. PRIMARY RECOMMENDATION (single slot) ═══
  // Use the priority-based recommendation slot to get exactly one recommendation.
  // Suppress the slot entirely for brand-new users ($noProgress): its
  // build-foundation rule returns the same "start lesson 1" action as the
  // Continue Learning card directly above — a duplicate CTA.
  var $recSlot = (!$noProgress && window.__recommendationSlot) ? window.__recommendationSlot.getPrimary({
    // State needed by the slot rules
    dueCount: $dueCount,
    fTotal: $fTotal,
    foundationComplete: $foundationComplete,
    nextIncompleteF: $nextIncompleteF,
    nextLessonTitle: $nextLessonTitle,
    comprehensionGain: $compGain,
    p2Phase: window.__phase2 && window.__phase2.getLearningPhase ? window.__phase2.getLearningPhase() : null,
    nextSurahPreview: (window.__phase2 && window.__phase2.getNextGuidedSurah && window.__phase2.getSurahPreview)
      ? (function() { var ns = window.__phase2.getNextGuidedSurah(); return ns ? window.__phase2.getSurahPreview(ns.surahId) : null; })()
      : null,
    expansionWords: (window.__phase2 && window.__phase2.getExpansionVocabulary) ? window.__phase2.getExpansionVocabulary(3) : [],
    weaknesses: $weaknesses,
    fCompleted: $fCompleted,
    masteredCount: $masteredCount,
    totalReviews: $srsStats.totalReviews || 0,
    noProgress: $noProgress,
    trackNext: !!$trackNext,
    lastRead: $lastRead,
    comprehensionPct: $comprehensionPct,
    coveragePct: $coveragePct,
    sleRec: (window.__smartLearning && window.__smartLearning.getScoredRecommendations)
      ? (function() { var $sr = window.__smartLearning.getScoredRecommendations(); return $sr.length > 0 ? $sr[0] : null; })()
      : null,
  }) : null;

  // Reviews due already have the Review row above; don't repeat them here.
  if ($recSlot && $recSlot.id !== 'rec-reviews') {
    $h += '<div class="db-section-label"><span class="db-section-icon" aria-hidden="true">' + $icon('lightbulb', 14) + '</span> Recommendation</div>';
    $h += '<div class="db-card db-card-smart-rec db-action-card" id="' + $recSlot.id + '" tabindex="0" role="button" aria-label="' + $recSlot.title + '">';
    $h += '<div class="db-card-row">';
    $h += '<div class="db-rec-icon">' + $icon($iconName($recSlot.icon), 18) + '</div>';
    $h += '<div class="db-card-body">';
    $h += '<div class="db-card-title db-card-title-sm">' + $recSlot.title + '</div>';
    $h += '<div class="db-card-sub db-card-sub-sm">' + $recSlot.message + '</div>';
    $h += '</div>';
    $h += '<span class="db-arrow db-arrow-dim">→</span>';
    $h += '</div></div>';
  }

  // How to use Bayan, always at the end
  $h += '<button class="btn btn-outline db-help-btn" id="db-help" type="button">' + uiIcon('help-circle') + t('home.help') + '</button>';

  // ── Inject HTML ──
  $d.innerHTML = $h;
  if (typeof renderDailyAyahCard === 'function') renderDailyAyahCard(document.getElementById('db-daily-ayah'));
  if (typeof renderMyPathCard === 'function') renderMyPathCard(document.getElementById('db-my-path'));

  // ═══════════════════════════════════════════════════════════
  // EVENT WIRING — All handlers use direct onclick assignments
  // ═══════════════════════════════════════════════════════════

  // Helper: safe onclick wire
  function $wire(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.onclick = fn;
    el.onkeydown = function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    };
  }

  // Comprehension headline click → profile (ring variant only — the welcome
  // variant is informational, not a navigation affordance)
  if ($comprehensionPct > 0) {
    $wire('db-comp-headline', function() {
      if (typeof switchView === 'function') switchView(dashboardStatsView());
    });
  }

  // Track rows — open that track's path
  for (var $tri = 0; $tri < $trackIds.length; $tri++) {
    (function($tid) {
      var $rowEl = document.getElementById('db-track-row-' + $tid);
      if ($rowEl) $rowEl.onclick = function() {
        if (typeof switchView === 'function') switchView('track', { trackId: $tid });
      };
    })($trackIds[$tri]);
  }

  // Review Center prompt — navigate to review-center view
  $wire('db-review-center-prompt', function() {
    if (typeof switchView === 'function') switchView('review-center');
  });

  // Continue Reading card (with reading history)
  $wire('db-continue-reading', function() {
    if (typeof switchView === 'function') switchView('quran');
    if (window.__quran && typeof window.__quran.resumeReading === 'function') {
      setTimeout(function() { window.__quran.resumeReading(); }, 0);
    }
  });

  $wire('db-help', function() {
    if (typeof showHelp === 'function') showHelp();
  });

  // Continue Reading — start new (no history)
  $wire('db-continue-reading-start', function() {
    if (typeof switchView === 'function') switchView('quran');
  });

  // Continue Learning — Foundation Course
  $wire('db-continue-learning', function() {
    if (typeof goToFoundationLesson === 'function') goToFoundationLesson($nextIncompleteF);
    else if (typeof switchView === 'function') switchView('learn');
  });

  // Continue Learning — the next lesson of the main track (Qaida, Tajweed, or a placed Word meanings learner)
  $wire('db-track-next', function() {
    if ($trackNext && typeof _openPathLesson === 'function') _openPathLesson($trackNext.kind, $trackNext.ref);
    else if (typeof switchView === 'function') switchView('track', { trackId: $trackNextId });
  });

  // Up next — Tajweed verse practice, once its lessons are done
  $wire('db-tajweed-verses', function() {
    if (typeof startTajweedVersePractice === 'function') startTajweedVersePractice();
  });

  // Continue Learning — Reviews due
  $wire('db-continue-learning-review', function() {
    if (typeof startReview === 'function') startReview();
    else if (typeof switchView === 'function') switchView('learn');
  });

  // Continue Learning — Start Foundation
  $wire('db-continue-learning-start', function() {
    if (typeof goToFoundationLesson === 'function') goToFoundationLesson(0);
    else if (typeof switchView === 'function') switchView('learn');
  });

  // Phase 2 locked (free Foundation graduate) — show upgrade dialog
  $wire('db-phase2-locked', function() {
    if (window.__premium) window.__premium.requestUpgrade('guided-reading');
  });

  // Guided Reading — open Quran with the next recommended surah
  $wire('db-guided-reading', function() {
    if (typeof switchView === 'function') switchView('quran');
    if (window.__phase2 && typeof window.__phase2.getNextGuidedSurah === 'function') {
      var $nextS = window.__phase2.getNextGuidedSurah();
      if ($nextS && typeof openSurahForReading === 'function') {
        setTimeout(function() { openSurahForReading($nextS.surahId); }, 100);
      }
    }
  });

  // ── Primary Recommendation Card Click ──
  // Wire the single recommendation card using $recSlot (from recommendationSlot.getPrimary)
  // The $recSlot object was computed during HTML rendering above.
  function $handleRecSlotClick(actionType) {
    if (actionType === 'review' || actionType === 'review-difficult') {
      if (typeof startReview === 'function') startReview();
      else if (typeof switchView === 'function') switchView('learn');
    } else if (actionType === 'foundation' || actionType === 'foundation-reinforcement') {
      if (typeof goToFoundationLesson === 'function') goToFoundationLesson($nextIncompleteF);
      else if (typeof switchView === 'function') switchView('learn');
    } else if (actionType === 'reading' || actionType === 'reading-review') {
      if (typeof switchView === 'function') switchView('quran');
    } else if (actionType === 'surah' || actionType === 'surah-learning') {
      if (typeof switchView === 'function') switchView('learn');
    } else if (actionType === 'root-family') {
      if (typeof goToRootFamily === 'function') goToRootFamily();
      else if (typeof switchView === 'function') switchView('learn');
    } else if (actionType === 'practice') {
      if (typeof switchView === 'function') switchView('review-center');
    } else if (actionType === 'profile') {
      if (typeof switchView === 'function') switchView('profile');
    } else {
      if (typeof switchView === 'function') switchView('learn');
    }
  }

  // Wire the single recommendation card (if present)
  var $recCard = document.getElementById($recSlot ? $recSlot.id : 'rec-none');
  if ($recCard && $recSlot) {
    (function($el, $rec) {
      $el.onclick = function() {
        $handleRecSlotClick($rec.actionType);
      };
      $el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $el.onclick(); }
      };
    })($recCard, $recSlot);
  }

  // ── Animation: animate comprehension ring on mount ──
  if (typeof animateDashboardComprehension === 'function') {
    var $compHeadline = document.getElementById('db-comp-headline');
    if ($compHeadline) animateDashboardComprehension($compHeadline, $comprehensionPct, false);
  }

  // ── Update external displays ──
  if (typeof updateStatsDisplay === 'function') updateStatsDisplay();
  if (typeof updateReviewBanner === 'function') updateReviewBanner();

  } catch (e) {
    if (window.__diag) {
      window.__diag.catchError('Dashboard', 'renderDashboard', 'js/ui/dashboard.js', e);
    } else {
      console.error('[dashboard] renderDashboard error:', e);
    }
    var $d2 = document.getElementById('dashboard-grid');
    if ($d2) $d2.innerHTML = '<div class="db-error">' + uiIcon('alert-triangle') + 'We encountered an issue loading the dashboard. <button class="btn btn-sm mt-10" onclick="window.location.reload()">Reload</button></div>';
  }
}
