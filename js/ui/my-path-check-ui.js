// ═══════════════════════════════════════════════════════════════
// my-path-check-ui.js — the My path self-check (#view-my-path-check)
//
// An intro, then one question per screen, then the finish screen with the
// first steps and a lesson to go with them. Answers stay in memory until
// the last one, so leaving midway saves nothing. No level is ever shown.
// Clicks are handled by delegation on the view: every button carries a
// data-action.
// ═══════════════════════════════════════════════════════════════

/** The self-check in progress: { step: 'intro'|'question'|'finish', i, answers, active, lesson } */
var _myPathCheckRun = null;

function _mpEsc(text) {
  return escapeHtml(String(text == null ? '' : text));
}

function _mpHead() {
  return '<div class="qaida-head"><button type="button" class="qaida-back" data-action="close">' +
    uiIcon('chevron-left', true) + '<span>' + _mpEsc(t('path.name')) + '</span></button></div>';
}

function _mpTitle(text) {
  return '<h2 class="qaida-title" id="my-path-check-title" tabindex="-1">' + _mpEsc(text) + '</h2>';
}

function myPathTodayKey() {
  return dailyAyahDateKey(new Date());
}

function myPathInSeasonToday() {
  return myPathInSeason(myPathHijri(new Date()));
}

/** The first lesson link of the given steps that is not finished yet, or null. */
function myPathNextLink(activeIds) {
  var completed = loadSalahProgress().completed;
  for (var i = 0; i < activeIds.length; i++) {
    var id = MY_PATH_SMALLER[activeIds[i]] ? MY_PATH_SMALLER[activeIds[i]].of : activeIds[i];
    var step = _myPathStepById(id);
    var links = step ? step.lessons : [];
    for (var j = 0; j < links.length; j++) {
      if (!links[j].lesson || !completed[links[j].lesson]) return links[j];
    }
  }
  return null;
}

/** A button that opens a lesson link (handled by openMyPathLink in my-path-ui.js). */
function myPathLinkButton(link) {
  var label = link.lesson ? t(getSalahLesson(link.lesson).titleKey) : t('track.' + link.track + '.name');
  return '<button type="button" class="btn btn-outline" data-action="lesson" data-track="' + _mpEsc(link.track) + '"' +
    (link.lesson ? ' data-lesson="' + _mpEsc(link.lesson) + '"' : '') + '>' + _mpEsc(label) + '</button>';
}

function _mpIntroMarkup() {
  return '<div class="qaida-screen">' + _mpHead() + _mpTitle(t('path.check.title')) +
    '<p class="qaida-note">' + _mpEsc(t('path.check.intro')) + '</p>' +
    '<button type="button" class="btn qaida-continue" data-action="start">' + _mpEsc(t('path.check.start')) + '</button></div>';
}

function _mpQuestionMarkup(run) {
  var q = MY_PATH_QUESTIONS[run.i];
  var chosen = run.answers[q.id];
  var h = '<div class="qaida-screen">' + _mpHead();
  h += '<p class="qaida-progress" role="status">' + _mpEsc(t('path.check.count', { n: run.i + 1, total: MY_PATH_QUESTIONS.length })) + '</p>';
  h += _mpTitle(t('path.q.' + q.id)) + '<ul class="salah-madhabs">';
  q.options.forEach(function(o) {
    var on = chosen === o.id;
    h += '<li><button type="button" class="salah-madhab' + (on ? ' is-current' : '') + '" data-action="answer" data-option="' + o.id + '"' +
      ' aria-pressed="' + on + '"><span class="salah-madhab-name">' + _mpEsc(t('path.q.' + q.id + '.' + o.id)) + '</span></button></li>';
  });
  h += '</ul>';
  if (run.i > 0) h += '<button type="button" class="btn btn-outline" data-action="prev">' + _mpEsc(t('path.check.prev')) + '</button>';
  return h + '</div>';
}

function _mpFinishMarkup(run) {
  var h = '<div class="qaida-screen qaida-finish">' + _mpTitle(t('path.finish.title'));
  if (run.active.length) {
    h += '<p class="qaida-kicker">' + _mpEsc(t('path.finish.steps')) + '</p><ul class="qaida-note">';
    run.active.forEach(function(id) { h += '<li>' + _mpEsc(t('path.step.' + id)) + '</li>'; });
    h += '</ul>';
  }
  var actions = '';
  if (run.lesson) {
    h += '<p class="qaida-kicker">' + _mpEsc(t('path.finish.lesson')) + '</p>';
    actions += myPathLinkButton(run.lesson);
  }
  return h + '<div class="qaida-finish-actions">' + actions +
    '<button type="button" class="btn" data-action="home">' + _mpEsc(t('path.finish.go')) + '</button></div></div>';
}

/** Render the self-check view for the screen in progress. */
function renderMyPathCheck() {
  var view = document.getElementById('view-my-path-check');
  if (!view) return;
  view.onclick = _onMyPathCheckClick;
  var run = _myPathCheckRun;
  if (!run) { view.innerHTML = ''; return; }
  if (run.step === 'intro') view.innerHTML = _mpIntroMarkup();
  else if (run.step === 'finish') view.innerHTML = _mpFinishMarkup(run);
  else view.innerHTML = _mpQuestionMarkup(run);
  var title = document.getElementById('my-path-check-title');
  if (title) title.focus();
}

/** Open the self-check at its intro. A retake starts from empty answers. */
function startMyPathCheck() {
  _myPathCheckRun = { step: 'intro', i: 0, answers: {}, active: [], lesson: null };
  switchView('my-path-check');
}

function _mpAnswer(run, optionId) {
  run.answers[MY_PATH_QUESTIONS[run.i].id] = optionId;
  if (run.i + 1 < MY_PATH_QUESTIONS.length) { run.i += 1; renderMyPathCheck(); return; }
  var state = myPathBuild(run.answers, myPathTodayKey());
  saveMyPath(state);
  run.step = 'finish';
  run.active = myPathActive(state, myPathInSeasonToday());
  run.lesson = myPathNextLink(run.active);
  renderMyPathCheck();
}

function _onMyPathCheckClick(e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
  var run = _myPathCheckRun;
  if (!el || !run) return;
  var action = el.getAttribute('data-action');
  if (action === 'start') { run.step = 'question'; run.i = 0; renderMyPathCheck(); }
  else if (action === 'answer' && run.step === 'question') _mpAnswer(run, el.getAttribute('data-option'));
  else if (action === 'prev' && run.i > 0) { run.i -= 1; renderMyPathCheck(); }
  else if (action === 'close' || action === 'home') { _myPathCheckRun = null; switchView('dashboard'); }
  else if (action === 'lesson' && typeof openMyPathLink === 'function') {
    _myPathCheckRun = null;
    openMyPathLink({ track: el.getAttribute('data-track'), lesson: el.getAttribute('data-lesson') || undefined });
  }
}
