// ═══════════════════════════════════════════════════════════════
// dashboard-wiring.js — what each Home card does when tapped
//
// Runs after renderDashboard() has injected the HTML. Every handler is a
// direct onclick (plus Enter/Space for role="button" cards).
// ═══════════════════════════════════════════════════════════════

function _dbWire(id, fn) {
  var el = document.getElementById(id);
  if (!el) return;
  el.onclick = fn;
  el.onkeydown = function(e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
  };
}

function _dbGo(view, params) {
  if (typeof switchView === 'function') switchView(view, params);
}

function _dbOpenFoundation(index) {
  if (typeof goToFoundationLesson === 'function') goToFoundationLesson(index);
  else _dbGo('learn');
}

function _dbStartReview() {
  if (typeof startReview === 'function') startReview();
  else _dbGo('learn');
}

function _wireDashboard(s) {
  // The % headline opens the full stats
  if (s.comprehensionPct > 0) {
    _dbWire('db-comp-headline', function() { _dbGo(dashboardStatsView()); });
  }

  // Track rows — open that track's path
  s.trackIds.forEach(function(tid) {
    var row = document.getElementById('db-track-row-' + tid);
    if (row) row.onclick = function() { _dbGo('track', { trackId: tid }); };
  });

  _dbWire('db-review-center-prompt', function() { _dbGo('review-center'); });

  _dbWire('db-continue-reading', function() {
    _dbGo('quran');
    if (window.__quran && typeof window.__quran.resumeReading === 'function') {
      setTimeout(function() { window.__quran.resumeReading(); }, 0);
    }
  });

  _dbWire('db-help', function() {
    if (typeof showHelp === 'function') showHelp();
  });

  _dbWire('db-continue-reading-start', function() { _dbGo('quran'); });

  _dbWire('db-continue-learning', function() { _dbOpenFoundation(s.nextIncompleteF); });

  _dbWire('db-track-next', function() {
    if (s.trackNext && typeof _openPathLesson === 'function') _openPathLesson(s.trackNext.kind, s.trackNext.ref);
    else _dbGo('track', { trackId: s.trackNextId });
  });

  _dbWire('db-tajweed-verses', function() {
    if (typeof startTajweedVersePractice === 'function') startTajweedVersePractice();
  });

  _dbWire('db-continue-learning-review', _dbStartReview);

  _dbWire('db-continue-learning-start', function() { _dbOpenFoundation(0); });

  _dbWire('db-phase2-locked', function() {
    if (window.__premium) window.__premium.requestUpgrade('guided-reading');
  });

  _dbWire('db-guided-reading', function() {
    _dbGo('quran');
    if (window.__phase2 && typeof window.__phase2.getNextGuidedSurah === 'function') {
      var next = window.__phase2.getNextGuidedSurah();
      if (next && typeof openSurahForReading === 'function') {
        setTimeout(function() { openSurahForReading(next.surahId); }, 100);
      }
    }
  });

  if (s.recSlot) {
    var rec = s.recSlot;
    _dbWire(rec.id, function() { _dbRecommendationAction(rec.actionType, s); });
  }
}

function _dbRecommendationAction(actionType, s) {
  if (actionType === 'review' || actionType === 'review-difficult') _dbStartReview();
  else if (actionType === 'foundation' || actionType === 'foundation-reinforcement') _dbOpenFoundation(s.nextIncompleteF);
  else if (actionType === 'reading' || actionType === 'reading-review') _dbGo('quran');
  else if (actionType === 'root-family') {
    if (typeof goToRootFamily === 'function') goToRootFamily();
    else _dbGo('learn');
  }
  else if (actionType === 'practice') _dbGo('review-center');
  else if (actionType === 'profile') _dbGo('profile');
  else _dbGo('learn'); // includes 'surah' and 'surah-learning'
}
