// ═══════════════════════════════════════════════════════════════
// dashboard-progress-cards.js — Home's % of the Quran headline,
// Today's goal and the per-track progress rows
//
// Each builder takes the state from _dashboardState() and returns HTML.
// ═══════════════════════════════════════════════════════════════

var _DB_DAILY_GOAL_DEFAULT = 25;
var _DB_MIN_GOAL_REVIEWS = 10;
var _DB_MINUTES_PER_REVIEW = 0.5;

// Only once real comprehension exists: at 0% the card had nothing to show
// a brand-new learner that the greeting and Up next don't already say.
function _dbHeadlineHtml(s) {
  var pct = s.comprehensionPct;
  if (!(pct > 0)) return '';
  var label = escapeHtml(t('percent.words', { p: pct }));
  var ring = Math.min(100, Math.max(0, Math.round((pct / 100) * 100)));
  var arc = 'M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831';
  var h = '<div class="db-card db-comp-headline" id="db-comp-headline" tabindex="0" role="button" aria-label="' + label + '">';
  h += '<div class="db-comp-headline-ring-wrap">';
  h += '<svg class="db-ring db-comp-headline-ring" viewBox="0 0 36 36" aria-hidden="true">';
  h += '<defs><linearGradient id="compGrad" x1="0%" y1="0%" x2="100%" y2="100%">';
  h += '<stop offset="0%" stop-color="#c9a84c"/><stop offset="100%" stop-color="#e8c97a"/>';
  h += '</linearGradient></defs>';
  h += '<path class="db-ring-bg" d="' + arc + '"/>';
  h += '<path class="db-ring-fill" d="' + arc + '" stroke-dasharray="' + ring + ', 100" stroke="url(#compGrad)"/>';
  h += '<text class="db-ring-text" x="18" y="20.5" font-weight="700" font-size="9">' + pct + '%</text>';
  h += '</svg></div>';
  h += '<div class="db-comp-headline-info">';
  h += '<div class="db-comp-headline-value">' + label + '</div>';
  var msg = _dbEncouragement(pct);
  if (msg) h += '<div class="db-comp-headline-msg">' + msg + '</div>';
  if (s.compMilestone) {
    h += '<div class="db-comp-headline-milestone">' + uiIcon('target') + s.compMilestone + '</div>';
  }
  h += '</div></div>';
  // Mastered sits under the headline; the percentage is the headline itself
  if (s.masteredCount > 0) {
    h += '<div class="db-comp-metrics">';
    h += '<div class="db-comp-metric"><div class="db-comp-metric-value">' + s.masteredCount + '</div><div class="db-comp-metric-label">Mastered</div></div>';
    h += '</div>';
  }
  h += '</div>';
  return h;
}

function _dbEncouragement(pct) {
  if (pct >= 80) return 'You understand the vast majority of Quranic vocabulary.';
  if (pct >= 60) return 'Most verses are now accessible to you.';
  if (pct >= 40) return 'You can follow the flow of longer passages.';
  if (pct >= 20) return 'Short verses are becoming recognizable.';
  return '';
}

// Hidden until the learner has started their course: before that its
// "Complete your first lesson" only repeated the Up next card.
function _dbGoalHtml(s) {
  if (s.startHere) return '';
  var h = '<div class="db-card db-goal-card" id="db-goal-card">';
  h += '<div class="db-section-label db-section-label-compact"><span class="db-section-icon" aria-hidden="true">' + _dbIcon('target', 14) + '</span> Today\'s goal</div>';

  if (s.noProgress) {
    h += '<div class="db-goal-new-user">';
    h += '<div class="db-goal-new-title">' + uiIcon('target') + (s.qaidaMain ? escapeHtml(t(s.qaidaStarted ? 'qaida.home.goalNext' : 'qaida.home.goal')) : escapeHtml(t('qaida.home.goal'))) + '</div>';
    h += '<div class="db-goal-new-sub">' + (s.qaidaMain ? escapeHtml(t('qaida.home.goalSub')) : 'Each lesson introduces 10 new Quranic words') + '</div>';
    h += '</div>';
    h += '</div>';
    return h;
  }

  // Daily review target, or the learner's minutes goal when they set one
  var target = _DB_DAILY_GOAL_DEFAULT;
  var done = s.reviewsToday;
  var inMinutes = !!(s.goalProgress && s.goalProgress.targetMinutes);
  if (inMinutes) {
    target = s.goalProgress.targetMinutes;
    done = s.goalProgress.progressMinutes || 0;
  } else if (s.dueCount > 0) {
    target = Math.max(s.dueCount, _DB_MIN_GOAL_REVIEWS);
  }
  var pct = Math.min(100, target > 0 ? Math.round((done / target) * 100) : 0);
  var remaining = Math.max(0, target - done);

  h += '<div class="db-goal-progress-wrap">';
  h += '<div class="db-goal-bar">';
  h += '<div class="db-goal-bar-track">';
  h += '<div class="db-goal-bar-fill" style="width:' + pct + '%"></div>';
  h += '</div>';
  h += '<span class="db-goal-bar-text">' + done + ' / ' + target + (inMinutes ? ' min' : '') + '</span>';
  h += '</div>';
  h += '</div>';

  h += '<div class="db-goal-details">';
  if (remaining > 0) {
    h += '<div class="db-goal-remaining">';
    h += '<span class="db-goal-remaining-icon" aria-hidden="true">' + _dbIcon('clock', 14) + '</span>';
    if (inMinutes) {
      h += '<span>' + remaining + ' min left</span>';
    } else {
      h += '<span>' + remaining + ' item' + (remaining !== 1 ? 's' : '') + ' remaining</span>';
      var estMinutes = Math.max(1, Math.ceil(remaining * _DB_MINUTES_PER_REVIEW));
      h += '<span class="db-goal-estimate">~' + estMinutes + ' min</span>';
    }
    h += '</div>';
  } else if (done > 0) {
    h += '<div class="db-goal-complete">';
    h += '<span>' + _dbIcon('check-circle', 14) + ' Goal complete</span>';
    h += '</div>';
  } else {
    h += '<div class="db-goal-remaining">';
    h += '<span class="db-goal-remaining-icon" aria-hidden="true">' + _dbIcon('clock', 14) + '</span>';
    h += '<span>' + target + ' reviews to start</span>';
    h += '</div>';
  }
  h += '</div>';
  h += '</div>';
  return h;
}

// One slim row per joined track (s.trackIds, filtered in dashboard-data.js)
function _dbTrackRowsHtml(s) {
  var rows = '';
  for (var i = 0; i < s.trackIds.length; i++) {
    var tid = s.trackIds[i];
    var name = escapeHtml(t('track.' + tid + '.name'));
    var path = s.trackPercents[tid].path;
    var pct = s.trackPercents[tid].pct;
    var text = pct === null ? '' : escapeHtml(t(path.percentKey, { p: pct }));
    rows += '<button type="button" class="db-track-row" id="db-track-row-' + tid + '" data-track="' + tid + '"' +
      ' aria-label="' + name + (text ? ', ' + text : '') + '">';
    rows += '<span class="db-track-row-name">' + name + '</span>';
    if (text) {
      // A lone Word meanings row: the headline above already says this sentence
      if (s.trackIds.length > 1 || tid !== 'words') rows += '<span class="db-track-row-pct">' + text + '</span>';
      rows += '<span class="db-track-row-bar" aria-hidden="true"><span style="width:' + Math.min(100, pct) + '%"></span></span>';
    }
    rows += '</button>';
  }
  return rows ? '<div class="db-tracks">' + rows + '</div>' : '';
}
