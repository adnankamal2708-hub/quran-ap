// ═══════════════════════════════════════════════════════════════
// dashboard-up-next.js — Home's "Up next" card: the one primary action
//
// Every other card on Home is secondary (outline buttons, smaller titles).
// Reads the state object built by _dashboardState() (dashboard-data.js).
// ═══════════════════════════════════════════════════════════════

function _dbUpNextHtml(s) {
  var h = '<div class="db-section-label db-up-next-label"><span class="db-section-icon" aria-hidden="true">' + _dbIcon('layers', 14) + '</span> ' + (s.startHere ? 'Start here' : 'Up next') + '</div>';

  if (s.trackNext && (s.qaidaMain || s.tajweedMain || !s.foundationComplete)) {
    h += _dbTrackNextCard(s);
  } else if (s.tajweedMain) {
    h += _dbTajweedVersesCard();
  } else if (s.fTotal > 0 && !s.foundationComplete) {
    h += _dbFoundationCard(s);
  } else if (s.foundationComplete && window.__phase2 && window.__phase2.getLearningPhase) {
    h += _dbGraduateHtml(s);
  } else if (s.dueCount > 0 && s.reviewsToday === 0) {
    // No foundation or complete — show reviews as next step
    h += '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-continue-learning-review" tabindex="0" role="button" aria-label="' + s.dueCount + ' reviews due">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon db-icon-gold-faint">' + _dbIcon('repeat', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">Review Due Words</div>';
    h += '<div class="db-card-sub">' + s.dueCount + ' word' + (s.dueCount !== 1 ? 's' : '') + ' due for reinforcement</div>';
    h += '</div>';
    h += '<span class="db-badge">' + s.dueCount + '</span>';
    h += '</div></div>';
  } else if (s.masteredCount > 0) {
    // Already reviewed or nothing due — show mastery milestone
    h += '<div class="db-card db-up-next">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon db-icon-green-faint">' + _dbIcon('check-circle', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">' + s.masteredCount + ' Words Mastered</div>';
    h += '<div class="db-card-sub">' + s.coveragePct + '% Quran coverage · ' + s.totalWords + ' total words</div>';
    h += '</div></div></div>';
  } else {
    // Fresh start — foundation course
    h += '<div class="db-card db-up-next db-action-card" id="db-continue-learning-start" tabindex="0" role="button" aria-label="Start Foundation Course">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('star', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">Start Foundation Course</div>';
    h += '<div class="db-card-sub">Master the 100 most frequent Quranic words</div>';
    h += '</div>';
    h += '<button class="btn btn-sm" type="button">Begin</button>';
    h += '</div></div>';
  }
  return h;
}

// The next lesson of the main track (Qaida, Tajweed, or a placed Word meanings learner)
function _dbTrackNextCard(s) {
  var tn = s.trackNext;
  var label = tn.kind === 'foundation' ? t('test.start.foundation', { n: tn.number }) : tn.title;
  var track = t('track.' + s.trackNextId + '.name');
  var c = '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-track-next" tabindex="0" role="button" aria-label="' +
    escapeHtml(track + ': ' + label) + '">';
  c += '<div class="db-card-row">';
  c += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('layers', 22) + '</div>';
  c += '<div class="db-card-body">';
  c += '<div class="db-card-title">' + escapeHtml(track) + '</div>';
  c += '<div class="db-card-sub">' + escapeHtml(t('level.' + tn.level) + ' · ' + label) + '</div>';
  c += '</div>';
  c += '<button class="btn btn-sm" type="button">' + escapeHtml(t(s.startHere ? 'upnext.start' : 'upnext.continue')) + '</button>';
  c += '</div></div>';
  return c;
}

// No Tajweed lesson left (or the next level is locked): verse practice is next
function _dbTajweedVersesCard() {
  var track = t('track.tajweed.name');
  var h = '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-tajweed-verses" tabindex="0" role="button" aria-label="' +
    escapeHtml(track + ': ' + t('tajweed.verses.title')) + '">';
  h += '<div class="db-card-row">';
  h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('volume-2', 22) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title">' + escapeHtml(track) + '</div>';
  h += '<div class="db-card-sub">' + escapeHtml(t('tajweed.verses.title') + ' · ' + t('tajweed.verses.desc')) + '</div>';
  h += '</div>';
  h += '<button class="btn btn-sm" type="button">' + escapeHtml(t('test.tajweed.startVerses')) + '</button>';
  h += '</div></div>';
  return h;
}

function _dbFoundationCard(s) {
  var verb = s.noProgress ? 'Start' : 'Continue';
  var h = '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-continue-learning" tabindex="0" role="button" aria-label="' + verb + ' Foundation Course">';
  h += '<div class="db-card-row">';
  h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('layers', 22) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title">Foundation Course</div>';
  h += '<div class="db-card-sub">';
  if (s.nextLessonTitle) h += s.nextLessonTitle + ' · ';
  h += 'Lesson ' + s.nextLessonNum + ' of ' + s.fTotal + '</div>';
  h += '</div>';
  h += '<button class="btn btn-sm" type="button">' + verb + '</button>';
  h += '</div>';
  h += _dbProgressBar(s.fPct, s.fCompleted, s.fTotal);
  h += '</div>';
  return h;
}

function _dbProgressBar(pct, done, total) {
  return '<div class="db-progress db-progress-tight">' +
    '<div class="db-progress-track"><div class="db-progress-fill" style="width:' + pct + '%"></div></div>' +
    '<span class="db-progress-text">' + done + '/' + total + '</span>' +
    '</div>';
}

// Foundation complete — the graduation card (first time only) and Phase 2
function _dbGraduateHtml(s) {
  var h = '';
  var gradKey = 'bayan_grad_seen';
  var gradSeen = false;
  try { gradSeen = localStorage.getItem(gradKey) === '1'; } catch (e) {}

  if (!gradSeen && window.__phase2.getGraduationData) {
    var grad = window.__phase2.getGraduationData();
    h += '<div class="db-card" id="db-graduation">';
    h += '<div class="db-card-row">';
    h += '<span class="db-graduation-icon">' + _dbIcon(_dbIconName(grad.icon), 32) + '</span>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">' + grad.title + '</div>';
    h += '<div class="db-card-sub">' + grad.message + '</div>';
    h += '</div></div></div>';
    try { localStorage.setItem(gradKey, '1'); } catch (e) {}
  }

  var hasPhase2 = window.__premium && window.__premium.hasFeature(window.__premium.FEATURES.GUIDED_READING);
  if (!hasPhase2) {
    // Free Foundation graduate — show locked teaser card
    h += '<div class="db-card db-up-next db-action-card" id="db-phase2-locked" tabindex="0" role="button" aria-label="Guided Reading — Premium feature">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon" style="opacity:0.5">' + _dbIcon('lock', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">Guided Reading</div>';
    h += '<div class="db-card-sub">Foundation complete. Unlock structured surah-by-surah reading with Premium.</div>';
    h += '</div>';
    h += '<button class="btn btn-sm" type="button" onclick="if(window.__premium)window.__premium.requestUpgrade(\'guided-reading\');event.stopPropagation()">' + uiIcon('star') + 'Upgrade</button>';
    h += '</div></div>';
    return h;
  }

  var phase = window.__phase2.getLearningPhase();
  if (phase === 'guided-reading' && s.trackNext) {
    h += _dbTrackNextCard(s);
  } else if (phase === 'guided-reading') {
    h += _dbGuidedReadingCard();
  } else if (phase === 'phase2') {
    // Independent reading — show expand vocabulary recommendation
    var expansion = window.__phase2.getExpansionVocabulary ? window.__phase2.getExpansionVocabulary(3) : [];
    h += '<div class="db-card db-up-next" id="db-independent-reading">';
    h += '<div class="db-card-row">';
    h += '<div class="db-card-icon db-icon-green-faint">' + _dbIcon('layers', 22) + '</div>';
    h += '<div class="db-card-body">';
    h += '<div class="db-card-title">' + s.masteredCount + ' Words Mastered — Independent Reading</div>';
    h += '<div class="db-card-sub">';
    h += expansion.length > 0
      ? expansion.length + ' new words recommended to expand your vocabulary'
      : 'Explore any surah — your vocabulary foundation is strong';
    h += '</div>';
    h += '</div></div></div>';
  }
  return h;
}

function _dbGuidedReadingCard() {
  var p2 = window.__phase2;
  var nextSurah = p2.getNextGuidedSurah ? p2.getNextGuidedSurah() : null;
  var progress = p2.getGuidedReadingProgress ? p2.getGuidedReadingProgress() : null;
  if (!nextSurah) return '';
  var preview = p2.getSurahPreview ? p2.getSurahPreview(nextSurah.surahId) : null;
  var h = '<div class="db-card db-up-next db-action-card db-card-highlight" id="db-guided-reading" tabindex="0" role="button" aria-label="Guided Reading: Surah ' + (preview ? preview.surahName : nextSurah.surahId) + '">';
  h += '<div class="db-card-row">';
  h += '<div class="db-card-icon db-icon-gold-dim">' + _dbIcon('book-open', 22) + '</div>';
  h += '<div class="db-card-body">';
  h += '<div class="db-card-title">Guided Reading</div>';
  h += '<div class="db-card-sub">';
  if (preview) h += preview.surahName + ' · ' + preview.estimatedComprehension + '% estimated comprehension';
  h += '</div>';
  h += '</div>';
  h += '<button class="btn btn-sm" type="button">Read</button>';
  h += '</div>';
  if (progress) h += _dbProgressBar(progress.percent, progress.completed, progress.total);
  h += '</div>';
  return h;
}
