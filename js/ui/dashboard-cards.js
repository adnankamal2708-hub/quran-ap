// ═══════════════════════════════════════════════════════════════
// dashboard-cards.js — Home's greeting, Review row, Continue Reading
// card and the single recommendation slot
//
// Each builder takes the state from _dashboardState() and returns HTML.
// ═══════════════════════════════════════════════════════════════

// Contextual greeting based on where the learner stands
function _dbGreetingHtml(s) {
  var sub = _dbGreetingText(s);
  if (s.qaidaMain) sub = escapeHtml(t(s.qaidaStarted ? 'qaida.home.going' : 'qaida.home.welcome'));
  var premiumBadge = (window.__premium && window.__premium.isPremium()) ? ' <span class="db-premium-badge">' + uiIcon('star') + 'Premium</span>' : '';
  var h = '<div class="db-greeting">';
  h += '<div>';
  // The salaam stays as a quiet line; where the learner stands leads
  h += '<p class="db-greeting-sub">Assalamu Alaikum' + premiumBadge + '</p>';
  h += '<h2 class="db-greeting-title">' + sub + '</h2>';
  h += '</div></div>';
  return h;
}

function _dbGreetingText(s) {
  // Day-2+ return greeting: a returning learner who has done lessons but
  // hasn't started today's work yet
  if (s.fCompleted > 0 && s.reviewsToday === 0 && s.dueCount === 0 && s.masteredCount <= 10) {
    if (s.fCompleted === 1) return 'You completed Lesson 1. Your review schedule is building.';
    if (s.fCompleted <= 3) return 'You\'ve completed ' + s.fCompleted + ' lessons. Keep the momentum going.';
  }
  if (s.noProgress) return 'Today we begin building your Quran vocabulary.';
  if (s.foundationComplete) return 'Time to strengthen your vocabulary through real Quran reading.';
  if (s.fTotal > 0 && s.fPct >= 50) return 'You are halfway through the Foundation Course.';
  if (s.fTotal > 0 && s.fPct >= 25) return 'You are building your Quran foundation.';
  if (s.fTotal > 0 && s.fCompleted > 0) return 'Every word you learn unlocks more of the Quran.';
  if (s.streak > 0) return 'Keep your streak alive — every review strengthens your understanding.';
  if (s.comprehensionPct > 0) return 'You understand ' + s.comprehensionPct + '% of Quranic vocabulary.';
  return 'Your journey to understand the Quran begins here.';
}

// Only meaningful once reviews exist — hidden for a brand-new user ("All caught
// up / 0 due" with nothing behind it). Same 5-lifetime-reviews minimum used by
// Session Complete / Word Detail / Review Center retention.
function _dbReviewPromptHtml(s) {
  var due = s.dueReviews.length;
  var minReviews = (typeof _RC_RETENTION_MIN_REVIEWS !== 'undefined') ? _RC_RETENTION_MIN_REVIEWS : 5;
  if (!(due > 0 || (s.srsStats.totalReviews || 0) >= minReviews)) return '';
  var h = '<div class="db-card db-action-card db-card-highlight" id="db-review-center-prompt" tabindex="0" role="button" aria-label="Review Center: ' + due + ' reviews due">';
  h += '<div class="db-card-row">';
  h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('list', 22) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title">Review</div>';
  h += '<div class="db-card-sub">';
  if (due > 0) {
    var est = Math.max(1, Math.round((due * 30) / 60));
    // More due than today's limit: say how many wait for later days
    var waiting = (s.srsStats.dueToday || 0) - due;
    if (waiting > 0) {
      h += due + ' review' + (due !== 1 ? 's' : '') + ' today · ' + waiting + ' more waiting';
    } else {
      h += due + ' review' + (due !== 1 ? 's' : '') + ' due';
      if (s.srsStats.overdue > 0) h += ' · ' + s.srsStats.overdue + ' overdue';
    }
    h += ' · ~' + est + ' min';
  } else {
    h += 'All caught up — track your revision progress';
  }
  h += '</div>';
  h += '</div>';
  h += '<span class="db-arrow db-arrow-dim">→</span>';
  h += '</div></div>';
  return h;
}

// "Continue" only once there is something to continue
function _dbReadingHtml(s) {
  var last = s.lastRead;
  var hasLast = !!(last && last.surahId);
  var h = '<div class="db-section-label"><span class="db-section-icon" aria-hidden="true">' + _dbIcon('book', 14) + '</span> ' + (hasLast ? 'Continue Reading' : 'Read the Quran') + '</div>';

  if (!hasLast) {
    // No reading history — recommend a starting surah
    h += '<div class="db-card db-action-card" id="db-continue-reading-start" tabindex="0" role="button" aria-label="Start reading the Quran">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon db-icon-gold-faint">' + _dbIcon('book-open', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">Start reading</div>';
    h += '<div class="db-card-sub">Begin your Quran reading journey with Surah Al-Fatiha</div>';
    h += '</div>';
    h += '<button class="btn btn-sm btn-outline" type="button">Begin</button>';
    h += '</div></div>';
    return h;
  }

  var info = typeof getSurahInfo === 'function' ? getSurahInfo(last.surahId) : null;
  var name = info ? info.name : 'Surah ' + last.surahId;
  var english = info ? info.english : '';
  var verseLabel = '';
  if (last.verseKey) {
    var vNum = parseInt(last.verseKey.split(':')[1], 10) || 0;
    verseLabel = ' — Verse ' + vNum;
  }
  var timeAgo = '';
  if (last.date) {
    var hoursAgo = Math.round((Date.now() - last.date) / (1000 * 60 * 60));
    if (hoursAgo < 1) timeAgo = 'Just now';
    else if (hoursAgo < 24) timeAgo = hoursAgo + 'h ago';
    else timeAgo = Math.round(hoursAgo / 24) + 'd ago';
  }
  h += '<div class="db-card db-action-card db-card-highlight" id="db-continue-reading" tabindex="0" role="button" aria-label="Continue reading ' + name + verseLabel + '">';
  h += '<div class="db-card-row">';
  h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('book-open', 22) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title">' + name + '</div>';
  h += '<div class="db-card-sub">' + english + verseLabel + ' · ' + timeAgo + '</div>';
  h += '</div>';
  h += '<button class="btn btn-sm btn-outline" type="button">Continue</button>';
  h += '</div></div>';
  return h;
}

// The priority-based recommendation slot: exactly one recommendation, kept
// on s.recSlot for the click wiring. Suppressed for brand-new users: its
// build-foundation rule returns the same "start lesson 1" action as the
// Up next card — a duplicate CTA.
function _dbRecommendationHtml(s) {
  var p2 = window.__phase2;
  s.recSlot = (!s.noProgress && window.__recommendationSlot) ? window.__recommendationSlot.getPrimary({
    dueCount: s.dueCount,
    fTotal: s.fTotal,
    foundationComplete: s.foundationComplete,
    nextIncompleteF: s.nextIncompleteF,
    nextLessonTitle: s.nextLessonTitle,
    comprehensionGain: s.compGain,
    p2Phase: p2 && p2.getLearningPhase ? p2.getLearningPhase() : null,
    nextSurahPreview: (p2 && p2.getNextGuidedSurah && p2.getSurahPreview)
      ? (function() { var ns = p2.getNextGuidedSurah(); return ns ? p2.getSurahPreview(ns.surahId) : null; })()
      : null,
    expansionWords: (p2 && p2.getExpansionVocabulary) ? p2.getExpansionVocabulary(3) : [],
    weaknesses: s.weaknesses,
    fCompleted: s.fCompleted,
    masteredCount: s.masteredCount,
    totalReviews: s.srsStats.totalReviews || 0,
    noProgress: s.noProgress,
    trackNext: !!s.trackNext,
    lastRead: s.lastRead,
    comprehensionPct: s.comprehensionPct,
    coveragePct: s.coveragePct,
    sleRec: (window.__smartLearning && window.__smartLearning.getScoredRecommendations)
      ? (function() { var sr = window.__smartLearning.getScoredRecommendations(); return sr.length > 0 ? sr[0] : null; })()
      : null,
  }) : null;

  var rec = s.recSlot;
  // Reviews due already have the Review row above; don't repeat them here.
  if (!rec || rec.id === 'rec-reviews') return '';
  var h = '<div class="db-section-label"><span class="db-section-icon" aria-hidden="true">' + _dbIcon('lightbulb', 14) + '</span> Recommendation</div>';
  h += '<div class="db-card db-card-smart-rec db-action-card" id="' + rec.id + '" tabindex="0" role="button" aria-label="' + rec.title + '">';
  h += '<div class="db-card-row">';
  h += '<div class="db-rec-icon">' + _dbIcon(_dbIconName(rec.icon), 18) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title db-card-title-sm">' + rec.title + '</div>';
  h += '<div class="db-card-sub db-card-sub-sm">' + rec.message + '</div>';
  h += '</div>';
  h += '<span class="db-arrow db-arrow-dim">→</span>';
  h += '</div></div>';
  return h;
}
