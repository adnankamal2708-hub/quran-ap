// ═══════════════════════════════════════════════════════════════
// my-path-card.js — the My path card on Home (#db-my-path)
//
// One state at a time, in priority order: the invitation, the weekly
// check-in, a smaller-step offer, then "This week". Check-in answers stay in
// memory until every active step has one, then they are saved together.
// The wording never blames: no "missed", no "behind", no exclamation marks.
// ═══════════════════════════════════════════════════════════════

var MY_PATH_CHECK_IN_RESULTS = ['mostly', 'sometimes', 'notYet', 'excused'];

/** Check-in answers so far: { activeStepId: result } */
var _myPathCardPending = {};

function _mpCardButton(action, label, extra, primary) {
  return '<button type="button" class="btn btn-sm' + (primary ? '' : ' btn-outline') + '" data-action="' + action + '"' +
    (extra || '') + '>' + _mpEsc(label) + '</button>';
}

function _mpCard(icon, title, body, actions) {
  return '<div class="db-card"><div class="db-card-row"><div class="db-card-icon db-icon-gold-faint">' + uiIcon(icon, true) + '</div>' +
    '<div class="db-card-body"><div class="db-card-title">' + _mpEsc(title) + '</div>' + body + '</div></div>' +
    (actions ? '<div class="qaida-finish-actions">' + actions + '</div>' : '') + '</div>';
}

function _mpSub(text) {
  return '<div class="db-card-sub">' + _mpEsc(text) + '</div>';
}

function _mpInviteMarkup() {
  return _mpCard('leaf', t('path.card.invite'), _mpSub(t('path.card.inviteSub')),
    _mpCardButton('start', t('path.card.start'), '', true) + _mpCardButton('not-now', t('path.card.notNow')));
}

function _mpCheckInMarkup(active) {
  var body = _mpSub(t('path.checkin.q'));
  active.forEach(function(id) {
    body += '<div class="db-card-sub"><strong>' + _mpEsc(t('path.step.' + id)) + '</strong></div><div class="my-path-checkin-actions">';
    MY_PATH_CHECK_IN_RESULTS.forEach(function(result) {
      var on = _myPathCardPending[id] === result;
      body += '<button type="button" class="btn btn-sm' + (on ? '' : ' btn-outline') + '" data-action="checkin" data-step="' + id +
        '" data-result="' + result + '" aria-pressed="' + on + '">' + _mpEsc(t('path.checkin.' + result)) + '</button>';
    });
    body += '</div>';
  });
  return _mpCard('calendar', t('path.checkin.title'), body, '');
}

function _mpSmallerMarkup(stepId) {
  var smaller = _myPathStepById(stepId).smaller;
  return _mpCard('leaf', t('path.smaller.title'),
    _mpSub(t('path.smaller.offer', { step: t('path.step.' + smaller) })),
    _mpCardButton('accept-smaller', t('path.smaller.accept'), ' data-step="' + stepId + '"', true) +
    _mpCardButton('keep-step', t('path.smaller.keep'), ' data-step="' + stepId + '"'));
}

function _mpWeekMarkup(state, active, today) {
  var body = '';
  if (!active.length) body += _mpSub(t('path.allDone'));
  active.forEach(function(id) { body += _mpSub(t('path.step.' + id)); });
  var actions = '';
  var link = myPathNextLink(active);
  if (link) actions += myPathLinkButton(link).replace('class="btn btn-outline"', 'class="btn btn-sm"');
  actions += _mpCardButton('open', t('path.card.open'));
  if (myPathRetakeDue(state, today)) {
    body += _mpSub(t('path.card.retake'));
    actions += _mpCardButton('retake', t('path.card.retakeGo')) + _mpCardButton('retake-later', t('path.card.retakeLater'));
  }
  return _mpCard('leaf', t('path.card.title'), body, actions);
}

/** Render the card into host (hidden when there is nothing to show). */
function renderMyPathCard(host) {
  if (!host) return;
  host.onclick = function(e) { _onMyPathCardClick(e, host); };
  var state = loadMyPath();
  if (!state) {
    host.hidden = myPathDismissed();
    host.innerHTML = host.hidden ? '' : _mpInviteMarkup();
    return;
  }
  var today = myPathTodayKey();
  var inSeason = myPathInSeasonToday();
  var active = myPathActive(state, inSeason);
  var offer = myPathSmallerOffer(state, inSeason);
  host.hidden = false;
  if (active.length && myPathCheckInDue(state, today)) host.innerHTML = _mpCheckInMarkup(active);
  else if (offer) host.innerHTML = _mpSmallerMarkup(offer);
  else host.innerHTML = _mpWeekMarkup(state, active, today);
}

function _mpCheckInAnswer(host, stepId, result) {
  _myPathCardPending[stepId] = result;
  var state = loadMyPath();
  var active = myPathActive(state, myPathInSeasonToday());
  var all = active.every(function(id) { return _myPathCardPending[id]; });
  if (all) {
    var results = {};
    active.forEach(function(id) { results[id] = _myPathCardPending[id]; });
    saveMyPath(myPathCheckIn(state, results, myPathTodayKey()));
    _myPathCardPending = {};
  }
  renderMyPathCard(host);
}

function _onMyPathCardClick(e, host) {
  var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
  if (!el) return;
  var action = el.getAttribute('data-action');
  var state = loadMyPath();
  if (action === 'start' || action === 'retake') startMyPathCheck();
  else if (action === 'not-now') { dismissMyPathInvite(); renderMyPathCard(host); }
  else if (action === 'open') openMyPath();
  else if (action === 'lesson') {
    openMyPathLink({ track: el.getAttribute('data-track'), lesson: el.getAttribute('data-lesson') || undefined });
  } else if (!state) return;
  else if (action === 'checkin') _mpCheckInAnswer(host, el.getAttribute('data-step'), el.getAttribute('data-result'));
  else if (action === 'accept-smaller' || action === 'keep-step') {
    var stepId = el.getAttribute('data-step') || myPathSmallerOffer(state, myPathInSeasonToday());
    saveMyPath(action === 'accept-smaller' ? myPathAcceptSmaller(state, stepId) : myPathKeepStep(state, stepId));
    renderMyPathCard(host);
  } else if (action === 'retake-later') {
    state.retakeDismissedAt = myPathTodayKey();
    saveMyPath(state);
    renderMyPathCard(host);
  }
}
