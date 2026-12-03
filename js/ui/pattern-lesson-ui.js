// ═══════════════════════════════════════════════════════════════
// pattern-lesson-ui.js — "Word patterns" (#view-pattern-lesson)
//
// With no lesson running the view lists the patterns. Opening one runs a
// lesson, one screen per part: the pattern (its mould and what it means),
// words built on it (root, literal sense, meaning), the practice (drawn by
// the shared exercise UI) and the finish. The lesson comes from
// js/exercises/pattern-lesson.js; the last question's word gets its SRS
// entry rated, as the root lessons do. Finished patterns are kept on this
// device only (PATTERN_PROGRESS_KEY), not synced. It reuses the root
// lesson's layout classes. Clicks are delegated: buttons carry data-action.
// ═══════════════════════════════════════════════════════════════

var PATTERN_PROGRESS_KEY = 'quran_pattern_progress';

/** { id, lesson, step, index, answered, correct }; step: 'mould' | 'examples' | 'practice' | 'finish' */
var _patternRun = null;

function loadFinishedPatterns() {
  try {
    var list = JSON.parse(localStorage.getItem(PATTERN_PROGRESS_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function _markPatternFinished(id) {
  var list = loadFinishedPatterns();
  if (list.indexOf(id) >= 0) return;
  list.push(id);
  try { localStorage.setItem(PATTERN_PROGRESS_KEY, JSON.stringify(list)); } catch (e) { /* storage full or blocked */ }
}

/** Share of patterns finished, 0..100, for the Learn screen. */
function getPatternPercent() {
  var done = loadFinishedPatterns().filter(function(id) { return !!findSarfPattern(id); }).length;
  return Math.round((done / SARF_PATTERNS.length) * 100);
}

function _ptEsc(text) {
  return escapeHtml(String(text == null ? '' : text));
}

function _ptAr(text) {
  return '<span class="pattern-root" lang="ar" dir="rtl">' + _ptEsc(text) + '</span>';
}

function _ptButton(action, labelKey, extra) {
  return '<button type="button" class="btn root-continue" data-action="' + action + '"' + (extra || '') + '>' + _ptEsc(t(labelKey)) + '</button>';
}

function _ptHead(action, labelKey) {
  return '<div class="root-head"><button type="button" class="root-back" data-action="' + action + '">' +
    uiIcon('chevron-left', true) + '<span>' + _ptEsc(t(labelKey)) + '</span></button></div>';
}

function _ptTitle(text) {
  return '<h2 class="root-title" id="pattern-title" tabindex="-1">' + _ptEsc(text) + '</h2>';
}

// ── Screens ─────────────────────────────────────────────────────

function _patternListMarkup() {
  var finished = loadFinishedPatterns();
  var h = '<div class="root-screen">' + _ptHead('back', 'pattern.back') + _ptTitle(t('pattern.title'));
  h += '<p class="root-note">' + _ptEsc(t('pattern.intro')) + '</p><ol class="root-list">';
  SARF_PATTERNS.forEach(function(p) {
    var done = finished.indexOf(p.id) >= 0;
    h += '<li><button type="button" class="root-row' + (done ? ' is-done' : '') + '" data-action="open" data-id="' + _ptEsc(p.id) + '">';
    h += '<span class="root-row-letters" lang="ar" dir="rtl">' + _ptEsc(p.template) + '</span>';
    h += '<span class="root-row-main"><span class="root-row-meaning">' + _ptEsc(p.name) + '</span>';
    h += '<span class="root-row-meta">' + _ptEsc(p.about) + '</span></span>';
    if (done) h += '<span class="root-row-state">' + uiIcon('check', true) + '<span class="sr-only">' + _ptEsc(t('tracks.finished')) + '</span></span>';
    h += '</button></li>';
  });
  return h + '</ol></div>';
}

function _patternMouldMarkup(lesson) {
  var h = '<div class="root-screen">' + _ptHead('list', 'pattern.all') + _ptTitle(t('pattern.mould'));
  h += '<p class="pattern-mould" lang="ar" dir="rtl">' + _ptEsc(lesson.template) + '</p>';
  h += '<p class="root-lesson-meaning">' + _ptEsc(lesson.name) + '</p>';
  h += '<p class="root-note">' + _ptEsc(lesson.about) + '</p>';
  return h + _ptButton('continue', 'pattern.continue') + '</div>';
}

function _patternExamplesMarkup(lesson) {
  var h = '<div class="root-screen">' + _ptHead('list', 'pattern.all') + _ptTitle(t('pattern.examples'));
  h += '<ul class="root-words">';
  lesson.examples.forEach(function(e) {
    h += '<li class="root-lesson-word"><span class="root-lesson-word-ar" lang="ar" dir="rtl">' + _ptEsc(e.word.arabic) + '</span>';
    h += '<span class="root-lesson-word-en">' + _ptEsc(e.word.english);
    h += '<small class="root-lesson-word-also">' + t('pattern.root', { root: _ptAr(e.letters.join('-')), from: _ptEsc(e.from) }) + '</small>';
    h += '<small class="root-lesson-word-also">' + _ptEsc(t('pattern.literal', { literal: e.literal })) + '</small>';
    h += '</span></li>';
  });
  return h + '</ul>' + _ptButton('continue', 'pattern.continue') + '</div>';
}

function _patternPracticeMarkup(run) {
  var h = '<div class="root-screen">' + _ptHead('list', 'pattern.all') + _ptTitle(t('pattern.practice'));
  h += '<p class="root-progress" role="status">' + _ptEsc(t('pattern.progress', { n: run.index + 1, total: run.lesson.exercises.length })) + '</p>';
  return h + '<div class="root-body" id="pattern-exercise"></div><div class="root-actions" id="pattern-next"></div></div>';
}

function _patternFinishMarkup(run) {
  var h = '<div class="root-screen root-finish">' + _ptTitle(t('pattern.done'));
  h += '<p class="pattern-mould" lang="ar" dir="rtl">' + _ptEsc(run.lesson.template) + '</p>';
  h += '<p class="root-score">' + _ptEsc(t('pattern.score', { n: run.correct, total: run.lesson.exercises.length })) + '</p>';
  return h + _ptButton('list', 'pattern.all') + '</div>';
}

/** Render the view: the pattern list, or the current part of the lesson. */
function renderPatternLesson() {
  var view = document.getElementById('view-pattern-lesson');
  if (!view) return;
  view.onclick = _onPatternClick;
  var run = _patternRun;
  if (!run) view.innerHTML = _patternListMarkup();
  else if (run.step === 'mould') view.innerHTML = _patternMouldMarkup(run.lesson);
  else if (run.step === 'examples') view.innerHTML = _patternExamplesMarkup(run.lesson);
  else if (run.step === 'finish') view.innerHTML = _patternFinishMarkup(run);
  else {
    view.innerHTML = _patternPracticeMarkup(run);
    renderExercise(document.getElementById('pattern-exercise'), run.lesson.exercises[run.index], _onPatternAnswer);
  }
  var title = document.getElementById('pattern-title');
  if (title) title.focus();
}

// ── Flow ────────────────────────────────────────────────────────

function _onPatternAnswer(correct) {
  var run = _patternRun;
  if (!run || run.step !== 'practice') return;
  var item = run.lesson.exercises[run.index];
  if (correct) run.correct += 1;
  if (item.wordId && typeof rateSRSWord === 'function') rateSRSWord(item.wordId, correct ? 2 : 0);
  run.answered = true;
  var slot = document.getElementById('pattern-next');
  if (!slot) return;
  var last = run.index + 1 >= run.lesson.exercises.length;
  slot.innerHTML = '<button type="button" class="btn root-next" data-action="next">' + _ptEsc(t(last ? 'pattern.finish' : 'pattern.next')) + '</button>';
  var button = slot.querySelector ? slot.querySelector('.root-next') : null;
  if (button) button.focus();
}

function _finishPattern(run) {
  run.step = 'finish';
  _markPatternFinished(run.id);
  renderPatternLesson();
}

function _continuePattern() {
  var run = _patternRun;
  if (!run) return;
  if (run.step === 'mould') run.step = 'examples';
  else if (run.step === 'examples') {
    if (run.lesson.exercises.length === 0) return _finishPattern(run);
    run.step = 'practice';
    run.index = 0;
    run.answered = false;
  }
  renderPatternLesson();
}

function _nextPatternQuestion() {
  var run = _patternRun;
  if (!run || run.step !== 'practice' || !run.answered) return;
  if (run.index + 1 >= run.lesson.exercises.length) return _finishPattern(run);
  run.index += 1;
  run.answered = false;
  renderPatternLesson();
}

/** Open the pattern list. */
function showPatternList() {
  _patternRun = null;
  switchView('pattern-lesson');
}

/** Open the lesson for a pattern id. */
function startPatternLesson(id) {
  var lesson = buildPatternLesson(id);
  if (!lesson) return;
  _patternRun = { id: id, lesson: lesson, step: 'mould', index: 0, answered: false, correct: 0 };
  switchView('pattern-lesson');
}

function _onPatternClick(e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
  if (!el) return;
  var action = el.getAttribute('data-action');
  if (action === 'open') startPatternLesson(el.getAttribute('data-id'));
  else if (action === 'back') switchView('learn');
  else if (action === 'list') showPatternList();
  else if (action === 'continue') _continuePattern();
  else if (action === 'next') _nextPatternQuestion();
}
