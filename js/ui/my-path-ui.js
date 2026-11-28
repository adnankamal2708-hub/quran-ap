// ═══════════════════════════════════════════════════════════════
// my-path-ui.js — the My path screen (#view-my-path)
//
// The four areas in order. Each step is done (a tick), current (with its
// "why", sources, a madhab note and lesson buttons) or later (muted, never
// a padlock). Reuses the track path and Salah picker styles. Clicks are
// handled by delegation on the view: every button carries a data-action.
// ═══════════════════════════════════════════════════════════════

/** Open a step's lesson link: a lesson when it names one, else the track's path. */
function openMyPathLink(link) {
  if (link.lesson && link.track === 'salah') startSalahLesson(link.lesson);
  else if (link.lesson && link.track === 'qaida') startQaidaLesson(link.lesson);
  else if (link.lesson && link.track === 'tajweed') startTajweedLesson(link.lesson);
  else _openTrackPath(link.track);
}

/** True only for a Salah lesson this device has finished. */
function myPathLessonDone(link) {
  return !!(link.track === 'salah' && link.lesson && loadSalahProgress().completed[link.lesson]);
}

function openMyPath() {
  switchView('my-path');
}

/** The translated text for key, or '' when there is none. */
function _mpOptional(key) {
  var text = t(key);
  return text === key ? '' : text;
}

function _mpDoneRow(n, step) {
  return '<li><div class="track-lesson is-done"><span class="track-lesson-num">' + n + '</span>' +
    '<span class="track-lesson-title">' + _mpEsc(t('path.step.' + step.id)) + '</span>' +
    '<span class="track-lesson-state">' + uiIcon('check', true) +
    '<span class="sr-only">' + _mpEsc(t('path.done')) + '</span></span></div></li>';
}

/** A later step reuses the track path's disabled lesson look: muted, not clickable. */
function _mpLaterRow(n, step) {
  return '<li><button type="button" class="track-lesson" disabled><span class="track-lesson-num">' + n + '</span>' +
    '<span class="track-lesson-title">' + _mpEsc(t('path.step.' + step.id)) + '</span></button></li>';
}

function _mpCurrentRow(step, activeId) {
  var h = '<li><div class="salah-madhab is-current" aria-current="step">';
  h += '<span class="salah-madhab-name">' + _mpEsc(t('path.step.' + activeId)) + '</span>';
  h += '<span class="salah-madhab-desc">' + _mpEsc(t('path.step.' + activeId + '.why')) + '</span>';
  var madhab = _mpOptional('path.step.' + step.id + '.madhab');
  if (madhab) h += '<span class="salah-madhab-desc">' + _mpEsc(madhab) + '</span>';
  h += '<span class="salah-madhab-desc">' + _mpEsc(t('path.src', { src: t('path.step.' + activeId + '.src') })) + '</span>';
  step.lessons.forEach(function(link) {
    if (!myPathLessonDone(link)) h += myPathLinkButton(link);
  });
  return h + '</div></li>';
}

function _mpAreaSection(area, state, activeByParent) {
  var h = '<section class="track-level" aria-labelledby="my-path-area-' + area.id + '">';
  h += '<div class="track-level-head"><h3 class="track-level-name" id="my-path-area-' + area.id + '">' +
    _mpEsc(t('path.area.' + area.id)) + '</h3></div><ol class="track-lessons">';
  area.steps.forEach(function(step, i) {
    if (state.done[step.id]) h += _mpDoneRow(i + 1, step);
    else if (activeByParent[step.id]) h += _mpCurrentRow(step, activeByParent[step.id]);
    else h += _mpLaterRow(i + 1, step);
  });
  return h + '</ol></section>';
}

function _mpPathMarkup(state) {
  var active = myPathActive(state, myPathInSeasonToday());
  var activeByParent = {};
  active.forEach(function(id) { activeByParent[MY_PATH_SMALLER[id] ? MY_PATH_SMALLER[id].of : id] = id; });
  var h = '<div class="qaida-screen"><div class="qaida-head"><button type="button" class="qaida-back" data-action="close">' +
    uiIcon('chevron-left', true) + '<span>' + _mpEsc(t('path.back')) + '</span></button></div>';
  h += '<h2 class="qaida-title" id="my-path-title" tabindex="-1">' + _mpEsc(t('path.name')) + '</h2>';
  if (!MY_PATH_SCHOLAR_REVIEWED) h += '<p class="qaida-note">' + _mpEsc(t('path.review')) + '</p>';
  if (!active.length) h += '<p class="qaida-note">' + _mpEsc(t('path.allDone')) + '</p>';
  MY_PATH_AREAS.forEach(function(area) { h += _mpAreaSection(area, state, activeByParent); });
  return h + '<button type="button" class="btn btn-outline" data-action="retake">' + _mpEsc(t('path.retake')) + '</button></div>';
}

/** Render the path screen; with no saved path it opens the self-check instead. */
function renderMyPath() {
  var view = document.getElementById('view-my-path');
  if (!view) return;
  var state = loadMyPath();
  if (!state) { startMyPathCheck(); return; }
  view.onclick = _onMyPathClick;
  view.innerHTML = _mpPathMarkup(state);
  var title = document.getElementById('my-path-title');
  if (title) title.focus();
}

function _onMyPathClick(e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
  if (!el) return;
  var action = el.getAttribute('data-action');
  if (action === 'close') switchView('dashboard');
  else if (action === 'retake') startMyPathCheck();
  else if (action === 'lesson') {
    openMyPathLink({ track: el.getAttribute('data-track'), lesson: el.getAttribute('data-lesson') || undefined });
  }
}
