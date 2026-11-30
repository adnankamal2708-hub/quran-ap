// ═══════════════════════════════════════════════════════════════
// MILESTONES — what the learner has reached, and the next step in each area
// ═══════════════════════════════════════════════════════════════
//
// Each area measures one number (lessons, words mastered, reviews...) and
// has a few targets. A milestone is reached when the number meets its
// target; it is stored with that day's date and stays reached afterwards.
//
// Storage keeps the old achievements key and ids, so cloud sync
// (sync-service _mergeAchievements, a union by id) keeps working.
//
// Milestones stored before RECHECK_BEFORE were awarded by older formulas
// (coverage and root mastery were counted differently). Each is checked
// once against today's number: if it holds it is confirmed for good,
// otherwise it is hidden. Hidden, not deleted: the union merge would
// only bring a deleted entry back from the cloud.

var MILESTONES_KEY = 'quran_analytics_achievements';
var MILESTONES_CONFIRMED_KEY = 'quran_milestones_confirmed';
var RECHECK_BEFORE = '2026-12-01';

function _msSrsStats() {
  return (window.__srs && window.__srs.getStats) ? (window.__srs.getStats() || {}) : {};
}

function _foundationTotal() {
  return (typeof getFoundationLessonCount === 'function' && getFoundationLessonCount()) || 10;
}

/** Areas in the order they are listed. value() is the learner's number now. */
var MILESTONE_AREAS = [
  { key: 'foundation', label: 'Foundation lessons',
    value: function() { return (typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : null) || 0; } },
  { key: 'mastery', label: 'Words mastered', value: function() { return _msSrsStats().mastered || 0; } },
  { key: 'coverage', label: "Quran's words understood", unit: '%',
    value: function() { var c = (typeof calculateCoverage === 'function' ? calculateCoverage() : null); return (c && c.coveragePercent) || 0; } },
  { key: 'root', label: 'Root families mastered',
    value: function() { var r = (typeof getRootFamilyMastery === 'function' ? getRootFamilyMastery() : null); return (r && r.fullyMasteredRoots) || 0; } },
  { key: 'surah', label: 'Surahs studied',
    value: function() { return (typeof getCompletedSurahCount === 'function' ? getCompletedSurahCount() : null) || 0; } },
  { key: 'difficulty', label: 'Difficulty levels finished',
    value: function() { return (typeof getCompletedDifficultyLevelCount === 'function' ? getCompletedDifficultyLevelCount() : null) || 0; } },
  { key: 'review', label: 'Reviews', value: function() { return _msSrsStats().totalReviews || 0; } },
  { key: 'streak', label: 'Days in a row',
    value: function() { var s = (typeof loadStreakData === 'function' ? loadStreakData() : null); return (s && s.streak) || 0; } },
];

/** Ids are the old achievement ids, so stored progress carries over. */
var MILESTONE_LIST = [
  { id: 'foundation_first', area: 'foundation', target: 1, title: 'First Foundation lesson' },
  { id: 'foundation_half', area: 'foundation', target: 5, title: '5 Foundation lessons' },
  { id: 'foundation_complete', area: 'foundation', target: _foundationTotal, title: 'Foundation Course finished' },
  { id: 'mastery_10', area: 'mastery', target: 10 },
  { id: 'mastery_50', area: 'mastery', target: 50 },
  { id: 'mastery_100', area: 'mastery', target: 100 },
  { id: 'mastery_200', area: 'mastery', target: 200 },
  { id: 'coverage_10', area: 'coverage', target: 10 },
  { id: 'coverage_25', area: 'coverage', target: 25 },
  { id: 'coverage_50', area: 'coverage', target: 50 },
  { id: 'coverage_75', area: 'coverage', target: 75 },
  { id: 'root_5', area: 'root', target: 5 },
  { id: 'root_20', area: 'root', target: 20 },
  { id: 'path_surah_first', area: 'surah', target: 1, title: 'First surah studied' },
  { id: 'path_difficulty_all', area: 'difficulty', target: 5, title: 'All 5 Difficulty levels' },
  { id: 'review_100', area: 'review', target: 100 },
  { id: 'review_500', area: 'review', target: 500 },
  { id: 'review_1000', area: 'review', target: 1000 },
  { id: 'streak_7', area: 'streak', target: 7 },
  { id: 'streak_30', area: 'streak', target: 30 },
  { id: 'streak_100', area: 'streak', target: 100 },
];

var _MS_TITLES = {
  mastery: function(t) { return t + ' words mastered'; },
  coverage: function(t) { return t + "% of the Quran's words"; },
  root: function(t) { return t + ' root families mastered'; },
  review: function(t) { return t.toLocaleString('en-US') + ' reviews'; },
  streak: function(t) { return t + ' days in a row'; },
};

function _msTarget(ms) { return typeof ms.target === 'function' ? ms.target() : ms.target; }
function _msTitle(ms) { return ms.title || _MS_TITLES[ms.area](_msTarget(ms)); }

function _msLoad(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; }
}
function _msSave(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* storage full: try again next time */ }
}

function _msToday() {
  var d = new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}

/** The learner's numbers now, by area key. */
function _msValues() {
  var v = {};
  MILESTONE_AREAS.forEach(function(a) { try { v[a.key] = a.value(); } catch (e) { v[a.key] = 0; } });
  return v;
}

/** Stored milestones that count as reached (old ones confirmed against today's numbers). */
function _msReachedIds(stored, values) {
  var confirmed = _msLoad(MILESTONES_CONFIRMED_KEY);
  var changed = false;
  var ids = {};
  MILESTONE_LIST.forEach(function(ms) {
    var entry = stored[ms.id];
    if (!entry) return;
    var old = !entry.date || entry.date < RECHECK_BEFORE;
    if (old && !confirmed[ms.id]) {
      if (values[ms.area] < _msTarget(ms)) return;
      confirmed[ms.id] = true;
      changed = true;
    }
    ids[ms.id] = true;
  });
  if (changed) _msSave(MILESTONES_CONFIRMED_KEY, confirmed);
  return ids;
}

/** Store every milestone newly reached. Returns them ({ id, title }). */
function checkMilestones() {
  var stored = _msLoad(MILESTONES_KEY);
  var values = _msValues();
  var reached = _msReachedIds(stored, values);
  var today = _msToday();
  var fresh = [];
  MILESTONE_LIST.forEach(function(ms) {
    if (reached[ms.id] || values[ms.area] < _msTarget(ms)) return;
    // A hidden old entry is replaced: reached again today, with today's date
    stored[ms.id] = { date: today, title: _msTitle(ms) };
    fresh.push({ id: ms.id, title: _msTitle(ms) });
  });
  if (fresh.length) _msSave(MILESTONES_KEY, stored);
  return fresh;
}

/**
 * { reached: [{ id, title, date }] newest first,
 *   next: [{ area, label, title, current, target, unit }] one per unfinished area }
 */
function getMilestones() {
  var stored = _msLoad(MILESTONES_KEY);
  var values = _msValues();
  var reachedIds = _msReachedIds(stored, values);
  var reached = MILESTONE_LIST.filter(function(ms) { return reachedIds[ms.id]; })
    .map(function(ms) { return { id: ms.id, title: _msTitle(ms), date: stored[ms.id].date || '' }; })
    .sort(function(a, b) { return b.date.localeCompare(a.date); });
  var next = [];
  MILESTONE_AREAS.forEach(function(area) {
    var ms = MILESTONE_LIST.filter(function(x) { return x.area === area.key && !reachedIds[x.id]; })[0];
    if (!ms) return;
    next.push({ area: area.key, label: area.label, title: _msTitle(ms),
      current: values[area.key], target: _msTarget(ms), unit: area.unit || '' });
  });
  return { reached: reached, next: next };
}

window.__milestones = { check: checkMilestones, get: getMilestones };
