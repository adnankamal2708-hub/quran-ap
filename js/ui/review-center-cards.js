// ═══════════════════════════════════════════════════════════════
// review-center-cards.js — the Review screen's practice cards:
// due Qaida/prayer/Tajweed items, drills, tests and word lists
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// PRACTICE GROUPS — Due today, Drills, Tests
// ═══════════════════════════════════════════════════════════════

function _rcGroupTitle(key) {
  return '<h3 class="rc-group-title">' + t(key) + '</h3>';
}

function _rcModeCard(id, iconName, title, sub) {
  return '<div class="rc-mode-card" id="' + id + '" tabindex="0" role="button">' +
    '<div class="rc-mode-icon">' + uiIcon(iconName, true) + '</div>' +
    '<div class="rc-mode-info"><div class="rc-mode-title">' + title + '</div>' +
    '<div class="rc-mode-sub">' + sub + '</div></div>' +
    '<div class="rc-mode-arrow">→</div></div>';
}

/** Missed Qaida letters and marks that are due, as a card with its own question host; empty when none. */
function _rcQaidaDue() {
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var due = qaida && typeof getDueQaidaSkills === 'function' ? getDueQaidaSkills() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-qaida-review', 'repeat', t('qaida.review.title'), t('qaida.review.due', { n: due.length })) +
    '</div><div id="rc-qaida-host" class="rc-drill-host"></div>';
}

/** Words of the prayer that are due, as a card with its own question host; empty when none. */
function _rcSalahDue() {
  var due = typeof getDueSalahWords === 'function' ? getDueSalahWords() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-salah-review', 'repeat', t('salah.review.title'), t('salah.review.due', { n: due.length })) +
    '</div><div id="rc-salah-host" class="rc-drill-host"></div>';
}

function _rcTajweedReleased() {
  return typeof isTrackReleased === 'function' && isTrackReleased('tajweed');
}

/** Tajweed letters and verses that are due, as a card with its own practice host; empty when none. */
function _rcTajweedDue() {
  var due = _rcTajweedReleased() && typeof getDueTajweedItems === 'function' ? getDueTajweedItems() : [];
  if (!due.length) return '';
  return '<div class="rc-modes-grid rc-modes-grid-single">' +
    _rcModeCard('rc-tajweed-review', 'repeat', t('tajweed.review.title'), t('tajweed.review.due', { n: due.length })) +
    '</div><div id="rc-tajweed-host" class="rc-drill-host"></div>';
}

function _rcEl(tag, className, text) {
  var el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

/**
 * Practise the due Tajweed items one at a time in the host: tajweed-ui.js
 * draws each card and records its mark, which stays on screen with a Next
 * button under it. A verse whose text can't load is skipped for this run,
 * not recorded. When none are left, a line says so.
 */
function _rcStartTajweedReview(host) {
  if (!host || typeof renderTajweedPracticeCard !== 'function') return;
  var skipped = [];
  function next() {
    // The old card goes: release its microphone and audio first
    if (typeof stopTajweedPractice === 'function') stopTajweedPractice();
    var id = getDueTajweedItems().filter(function(d) { return skipped.indexOf(d) < 0; })[0];
    host.innerHTML = '';
    if (!id) {
      var done = _rcEl('p', 'drill-message', t(skipped.length ? 'tajweed.review.doneSkipped' : 'tajweed.review.done'));
      done.setAttribute('role', 'status');
      host.appendChild(done);
      return;
    }
    var card = _rcEl('div', 'rc-tajweed-card');
    var actions = _rcEl('div', 'rc-tajweed-next');
    card.tabIndex = -1;
    host.appendChild(card);
    host.appendChild(actions);
    renderTajweedPracticeCard(card, id, function(marked) {
      if (marked === null) { skipped.push(id); next(); return; }
      // As the Qaida review's Next in drill-ui.js
      var button = _rcEl('button', 'btn drill-again', t('root.next'));
      button.type = 'button';
      button.onclick = next;
      actions.appendChild(button);
      button.focus();
    });
    // A verse's controls appear once its text loads; until then the card takes focus
    var first = card.querySelector ? card.querySelector('button') : null;
    (first || card).focus();
  }
  next();
}

/**
 * Grid class for a row of mode cards: one card fills it; three or five put
 * the first on its own row, so the rest pair up two by two.
 */
function _rcGridClass(count) {
  if (count === 1) return ' rc-modes-grid-single';
  if (count === 3) return ' rc-modes-grid-three';
  return count === 5 ? ' rc-modes-grid-five' : '';
}

/** Words the learner keeps getting wrong: difficult words first, then
 *  forgotten ones, each once. A word that is only overdue is not "missed". */
function _rcMissedWords(data) {
  var seen = {};
  var out = [];
  function add(w) {
    if (!w || !w.id || seen[w.id]) return;
    seen[w.id] = true;
    out.push(w);
  }
  (data.difficultWords || []).forEach(add);
  (data.forgottenWords || []).forEach(function(w) {
    var reasons = w.reasons || [];
    var onlyOverdue = reasons.length > 0 && reasons.every(function(r) { return r === 'persistently overdue'; });
    if (!onlyOverdue) add(w);
  });
  return out;
}

/** Arabic + meaning rows, tappable like the other word lists. */
function _rcWordList(words) {
  var h = '<div class="rc-word-preview-list">';
  words.forEach(function(w) {
    h += '<div class="rc-word-preview-item rc-clickable" data-word-id="' + w.id + '" tabindex="0" role="button" aria-label="' + (w.arabic || '') + ' — ' + (w.english || '') + '">';
    h += '<span class="rc-word-preview-arabic">' + (w.arabic || '') + '</span>';
    h += '<span class="rc-word-preview-eng">' + (w.english || '') + '</span>';
    h += '</div>';
  });
  return h + '</div>';
}

/**
 * The Quran drills, plus Confused letters once Qaida is out and Verse
 * practice once Tajweed is; the question appears in #rc-drill-host
 * (drill-ui.js), while Verse practice opens its own screen.
 */
function _rcDrillCards() {
  var canSpot = typeof hasLearnedWords === 'function' && hasLearnedWords();
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var tajweed = _rcTajweedReleased();
  var h = '<div class="rc-modes-grid' + _rcGridClass(3 + (qaida ? 1 : 0) + (tajweed ? 1 : 0)) + '">';
  if (qaida) h += _rcModeCard('rc-drill-letters', 'search', t('drill.letters.title'), t('drill.letters.desc'));
  h += _rcModeCard('rc-drill-spot', 'target', t('drill.spot.title'),
    t(canSpot ? 'drill.spot.desc' : 'drill.needWords'));
  h += _rcModeCard('rc-drill-listen', 'play', t('drill.listen.title'),
    t(canSpot ? 'drill.listen.desc' : 'drill.needWords'));
  h += _rcModeCard('rc-drill-build', 'layers', t('drill.build.title'), t('drill.build.desc'));
  if (tajweed) h += _rcModeCard('rc-drill-verses', 'volume-2', t('tajweed.verses.title'), t('tajweed.verses.desc'));
  h += '</div>';
  h += '<div id="rc-drill-host" class="rc-drill-host"></div>';
  return h;
}

/** One card per released track's placement test. */
function _rcTestCards() {
  var qaida = typeof isTrackReleased === 'function' && isTrackReleased('qaida');
  var tajweed = _rcTajweedReleased();
  return '<div class="rc-modes-grid' + _rcGridClass(1 + (qaida ? 1 : 0) + (tajweed ? 1 : 0)) + '">' +
    (qaida ? _rcModeCard('rc-test-qaida', 'book-open', t('test.qaida.title'), t('test.qaida.desc')) : '') +
    (tajweed ? _rcModeCard('rc-test-tajweed', 'volume-2', t('test.tajweed.title'), t('test.tajweed.desc')) : '') +
    _rcModeCard('rc-test-words', 'check-circle', t('test.words.title'), t('test.words.desc')) +
    '</div>';
}
