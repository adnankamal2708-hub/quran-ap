// ═══════════════════════════════════════════════════════════════
// dashboard-data.js — everything Home shows, gathered once per render
//
// _dashboardState() reads the learner's data into one plain object that the
// section builders (dashboard-*.js) and the event wiring read from.
// ═══════════════════════════════════════════════════════════════

var _DB_EMPTY_STATS = { total: 0, mature: 0, dueToday: 0, totalReviews: 0, reviewsToday: 0, newCount: 0, learning: 0, young: 0, overdue: 0 };

function _dashboardState() {
  var s = {};

  // ── Adaptive engine data ──
  var adaptive = window.__adaptive ? window.__adaptive.getDashboardData() : null;
  s.weaknesses = adaptive ? adaptive.weaknesses : [];
  s.goalProgress = adaptive ? adaptive.goalProgress : null;

  // ── SRS, reviews, streak ──
  var srsObj = window.__srs;
  s.srsStats = (srsObj && srsObj.getStats) ? srsObj.getStats() : (typeof getSRSStats === 'function' ? getSRSStats() : _DB_EMPTY_STATS);
  if (!s.srsStats) s.srsStats = _DB_EMPTY_STATS;
  s.dueReviews = typeof getDueReviews === 'function' ? getDueReviews() : [];
  var streakData = typeof loadStreakData === 'function' ? loadStreakData() : { streak: 0 };
  s.streak = streakData.streak || 0;
  s.dueCount = s.dueReviews.length;
  s.reviewsToday = s.srsStats.reviewsToday || 0;

  // ── Foundation ──
  s.fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
  s.fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
  s.fPct = s.fTotal > 0 ? Math.round((s.fCompleted / s.fTotal) * 100) : 0;
  // Called for its side effect: it repairs and saves the current lesson index
  if (typeof getCurrentFoundationLessonIndex === 'function') getCurrentFoundationLessonIndex();
  s.nextIncompleteF = typeof getNextIncompleteFoundationLesson === 'function' ? getNextIncompleteFoundationLesson() : 0;
  var fLesson = (typeof FOUNDATION_LESSONS !== 'undefined' && FOUNDATION_LESSONS && FOUNDATION_LESSONS[s.nextIncompleteF]) ? FOUNDATION_LESSONS[s.nextIncompleteF] : {};
  s.nextLessonTitle = fLesson.thematicTitle || '';
  s.nextLessonNum = (s.nextIncompleteF || 0) + 1;
  s.compGain = fLesson.comprehensionGain || 0;

  // ── Coverage ──
  // Coverage is the Word meanings track's figure, which only ever grows, so
  // it matches the track row even after a word is forgotten.
  var coverage = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
  s.coveragePct = typeof refreshWordMeaningsPercent === 'function'
    ? refreshWordMeaningsPercent().percent
    : (coverage ? coverage.coveragePercent : 0);
  // Home shows one Quran percentage: the headline ring uses the same figure.
  s.comprehensionPct = s.coveragePct;
  s.masteredCount = s.srsStats.mastered || 0;
  s.totalWords = s.srsStats.total || (typeof getCanonicalWordCount === 'function' && getCanonicalWordCount() > 0 ? getCanonicalWordCount() : (typeof ALL_WORDS !== 'undefined' ? ALL_WORDS.length : 0));

  // ── Where the learner stands ──
  s.foundationComplete = s.fTotal > 0 && s.fCompleted >= s.fTotal;
  s.noProgress = s.fCompleted === 0 && s.masteredCount === 0;
  // With Read Arabic from zero as the main track, Up next and the first-day
  // texts follow its lessons instead of the vocabulary course
  s.qaidaMain = typeof getQaidaNextLesson === 'function' && getMainTrackId() === QAIDA_TRACK_ID;
  s.qaidaStarted = s.qaidaMain && Object.keys(loadQaidaProgress().completed).length > 0;
  // Likewise Up next follows Tajweed's lessons when it is the (released) main track
  s.tajweedMain = typeof getTajweedNextLesson === 'function' && isTrackReleased('tajweed') &&
    getMainTrackId() === TAJWEED_TRACK_ID;
  s.tajweedStarted = s.tajweedMain && Object.keys(loadTajweedProgress().completed).length > 0;
  s.startHere = s.qaidaMain ? !s.qaidaStarted : (s.tajweedMain ? !s.tajweedStarted : s.noProgress);

  _dbTrackPercents(s);

  s.lastRead = (window.__quran && typeof window.__quran.getLastReadPosition === 'function')
    ? window.__quran.getLastReadPosition() : null;
  var compInsight = (typeof getComprehensionInsight === 'function') ? getComprehensionInsight() : null;
  s.compMilestone = (compInsight && compInsight.milestoneCurrent) ? compInsight.milestoneCurrent.label : '';
  return s;
}

// One row per joined track: name, its own % of the Quran and a hairline bar.
// Each track's figure comes from its TRACK_PATHS entry (tracks-ui.js);
// refreshing it first keeps the stored high-water mark (and so Home) from
// showing a stale 0%. A track still at 0% gets no row: a row of zeros
// means nothing to a beginner, and Up next already opens their course.
function _dbTrackPercents(s) {
  s.trackPercents = {};
  s.trackIds = getJoinedTrackIds().filter(function(tid) {
    var tpath = typeof TRACK_PATHS !== 'undefined' ? TRACK_PATHS[tid] : null;
    if (!tpath && tid === 'words') {
      tpath = { percent: function() { return refreshWordMeaningsPercent().percent; }, percentKey: 'percent.words' };
    }
    var tpct = tpath ? tpath.percent() : null;
    s.trackPercents[tid] = { path: tpath, pct: tpct };
    return tpct !== 0;
  });
}

// A learner placed above Beginner (not yet a graduate) whose level is open
// to them continues from that level, not from Foundation lesson 1. A
// graduate placed at Intermediate or above likewise skips guided reading's
// Elementary surahs.
function _dbTrackNext(s) {
  s.trackNext = null;
  s.trackNextId = WORDS_TRACK_ID;
  if (s.qaidaMain) {
    s.trackNext = getQaidaNextLesson(getQaidaLevel());
    s.trackNextId = QAIDA_TRACK_ID;
  } else if (s.tajweedMain) {
    s.trackNext = getTajweedNextLesson(getTajweedLevel());
    s.trackNextId = TAJWEED_TRACK_ID;
  } else if (typeof getWordMeaningsLevel === 'function' && getTrackLevel(WORDS_TRACK_ID) >= (s.foundationComplete ? 2 : 1)) {
    var wmLevel = getWordMeaningsLevel();
    if (getWordMeaningsLevelLock(wmLevel) === null) s.trackNext = getWordMeaningsNextLesson(wmLevel);
  }
}

// ── Icon helpers — use the icon system in components.js ──

// An icon name, or the emoji some engine data still stores
function _dbIconName(value) {
  var fromEmoji = window.__components && window.__components.iconNameFromEmoji;
  return (fromEmoji && fromEmoji(value)) || value || 'lightbulb';
}

var _DB_ICON_FALLBACK = {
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

function _dbIcon(name, size) {
  var icons = window.__components && window.__components.createSVGIcon;
  if (icons) return icons(name, { size: size || 22 });
  return _DB_ICON_FALLBACK[name] || '✦';
}
