/**
 * path-rules.js — My path rules: build a path from self-check answers, pick
 * the active steps, apply a weekly check-in and time the next one.
 *
 * Pure functions over a State object (stored by path-store.js):
 *   { version: 1, takenAt, answers: { qid: optionId }, done: { stepId: true },
 *     steps: { stepId: { mostly, notYet, small } }, lastCheckIn,
 *     dismissed, retakeDismissedAt }
 * Dates are local 'YYYY-MM-DD' strings. Nothing here mutates its input.
 */

var MY_PATH_VERSION = 1;
var MY_PATH_MAX_ACTIVE = 2;
/** "Mostly" weeks that finish a step */
var MY_PATH_MOSTLY_TO_FINISH = 2;
/** "Not yet" weeks in a row before a smaller step is offered */
var MY_PATH_NOT_YET_TO_OFFER = 3;
var MY_PATH_CHECK_IN_DAYS = 7;
var MY_PATH_RETAKE_DAYS = 45;
var MY_PATH_SHABAN = 8;
var MY_PATH_RAMADAN = 9;
/** Ramadan steps show from this day of Sha'ban, about two weeks ahead */
var MY_PATH_SEASON_START_DAY = 15;

function _myPathCopy(state) {
  return JSON.parse(JSON.stringify(state));
}

function _myPathAllSteps() {
  var out = [];
  MY_PATH_AREAS.forEach(function(area) { out = out.concat(area.steps); });
  return out;
}

function _myPathStepById(id) {
  return _myPathAllSteps().filter(function(s) { return s.id === id; })[0] || null;
}

function _myPathOption(questionId, optionId) {
  var q = MY_PATH_QUESTIONS.filter(function(x) { return x.id === questionId; })[0];
  if (!q) return null;
  return q.options.filter(function(o) { return o.id === optionId; })[0] || null;
}

function _myPathCounters(state, id) {
  return state.steps[id] || { mostly: 0, notYet: 0, small: false };
}

/** Whole days from date string a to date string b. */
function _myPathDays(a, b) {
  function utc(s) {
    var p = String(s).split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  return Math.round((utc(b) - utc(a)) / 86400000);
}

function myPathBuild(answers, today) {
  var state = {
    version: MY_PATH_VERSION, takenAt: today, answers: {}, done: {}, steps: {},
    lastCheckIn: today, dismissed: false, retakeDismissedAt: null
  };
  Object.keys(answers || {}).forEach(function(q) { state.answers[q] = answers[q]; });
  _myPathAllSteps().forEach(function(step) {
    var option = _myPathOption(step.q, state.answers[step.q]);
    if (!option) return;
    if (option.ok) state.done[step.id] = true;
    else if (option.small && step.smaller) state.steps[step.id] = { mostly: 0, notYet: 0, small: true };
  });
  return state;
}

function myPathCurrent(state, areaId, inSeason) {
  var area = MY_PATH_AREAS.filter(function(a) { return a.id === areaId; })[0];
  if (!area) return null;
  for (var i = 0; i < area.steps.length; i++) {
    var step = area.steps[i];
    if (step.season && !inSeason) continue;
    if (!state.done[step.id]) return step;
  }
  return null;
}

/**
 * Up to two step ids to work on now. Obligations come first; area order
 * breaks ties, so an in-season Ramadan follows any prayer obligation.
 */
function myPathActive(state, inSeason) {
  var current = MY_PATH_AREAS.map(function(a) { return myPathCurrent(state, a.id, inSeason); })
    .filter(Boolean);
  var ordered = current.filter(function(s) { return s.obligation; })
    .concat(current.filter(function(s) { return !s.obligation; }));
  return ordered.slice(0, MY_PATH_MAX_ACTIVE).map(function(step) {
    return _myPathCounters(state, step.id).small && step.smaller ? step.smaller : step.id;
  });
}

/** results: { activeStepId: 'mostly'|'sometimes'|'notYet'|'excused' } */
function myPathCheckIn(state, results, today) {
  var next = _myPathCopy(state);
  Object.keys(results || {}).forEach(function(activeId) {
    var id = MY_PATH_SMALLER[activeId] ? MY_PATH_SMALLER[activeId].of : activeId;
    var c = _myPathCounters(next, id);
    var result = results[activeId];
    if (result === 'mostly') {
      c = { mostly: c.mostly + 1, notYet: 0, small: c.small };
      if (c.mostly >= MY_PATH_MOSTLY_TO_FINISH) {
        if (c.small) c = { mostly: 0, notYet: 0, small: false };
        else next.done[id] = true;
      }
    } else if (result === 'sometimes') {
      c = { mostly: c.mostly, notYet: 0, small: c.small };
    } else if (result === 'notYet') {
      c = { mostly: c.mostly, notYet: c.notYet + 1, small: c.small };
    } else {
      return;
    }
    next.steps[id] = c;
  });
  next.lastCheckIn = today;
  return next;
}

/** The active full step whose smaller version should be offered, or null. */
function myPathSmallerOffer(state, inSeason) {
  var active = myPathActive(state, inSeason);
  for (var i = 0; i < active.length; i++) {
    var step = _myPathStepById(active[i]);
    if (!step || !step.smaller) continue;
    var c = _myPathCounters(state, step.id);
    if (!c.small && c.notYet >= MY_PATH_NOT_YET_TO_OFFER) return step.id;
  }
  return null;
}

function myPathAcceptSmaller(state, stepId) {
  var next = _myPathCopy(state);
  next.steps[stepId] = { mostly: 0, notYet: 0, small: true };
  return next;
}

function myPathKeepStep(state, stepId) {
  var next = _myPathCopy(state);
  var c = _myPathCounters(next, stepId);
  next.steps[stepId] = { mostly: c.mostly, notYet: 0, small: c.small };
  return next;
}

function myPathCheckInDue(state, today) {
  return _myPathDays(state.lastCheckIn, today) >= MY_PATH_CHECK_IN_DAYS;
}

function myPathRetakeDue(state, today) {
  var from = state.retakeDismissedAt && state.retakeDismissedAt > state.takenAt
    ? state.retakeDismissedAt : state.takenAt;
  return _myPathDays(from, today) >= MY_PATH_RETAKE_DAYS;
}

/** { month, day } in the Umm al-Qura calendar, or null when unavailable. */
function myPathHijri(date) {
  try {
    var parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' })
      .formatToParts(date);
    var out = {};
    parts.forEach(function(p) { if (p.type === 'month' || p.type === 'day') out[p.type] = parseInt(p.value, 10); });
    if (isNaN(out.month) || isNaN(out.day)) return null;
    return { month: out.month, day: out.day };
  } catch (e) {
    return null;
  }
}

function myPathInSeason(hijri) {
  if (!hijri) return false;
  if (hijri.month === MY_PATH_RAMADAN) return true;
  return hijri.month === MY_PATH_SHABAN && hijri.day >= MY_PATH_SEASON_START_DAY;
}
