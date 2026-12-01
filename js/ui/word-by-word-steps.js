// ═══════════════════════════════════════════════════════════════
// word-by-word-steps.js — markup for Word by word (pure, no DOM)
//
// The strip of the ayah's words, then one screen per word (meaning, root,
// how often it is in the Quran) and the whole ayah at the end.
// word-by-word-ui.js handles the clicks (every button has a data-action).
// The run comes from buildWordByWordRun() (js/data-core/word-by-word.js).
// ═══════════════════════════════════════════════════════════════

function _wbwEsc(text) {
  return escapeHtml(String(text == null ? '' : text));
}

function _wbwBtn(action, label, cls, extra) {
  return '<button type="button" class="btn ' + (cls || '') + '" data-action="' + action + '"' + (extra || '') + '>' + _wbwEsc(label) + '</button>';
}

function _wbwStrip(run) {
  var h = '<div class="wbw-strip" role="group" aria-label="' + _wbwEsc(t('wbw.strip')) + '" dir="rtl">';
  run.words.forEach(function (w, i) {
    var on = run.step === 'word' && i === run.index;
    h += '<button type="button" class="wbw-chip' + (on ? ' is-on' : '') + '" data-action="goto" data-i="' + i + '"' +
      (on ? ' aria-current="true"' : '') + ' aria-label="' + _wbwEsc(t('wbw.chip', { n: i + 1, meaning: w.meaning || '—' })) + '">' +
      '<span class="wbw-chip-ar" lang="ar">' + _wbwEsc(w.text) + '</span>' +
      '<span class="wbw-chip-en" dir="ltr">' + _wbwEsc(w.meaning || '—') + '</span></button>';
  });
  return h + '</div>';
}

function _wbwHead(run) {
  return '<div class="root-head"><button type="button" class="root-back" data-action="back">' +
    uiIcon('chevron-left', true) + '<span>' + _wbwEsc(t('wbw.back')) + '</span></button>' +
    '<span class="wbw-ref">' + _wbwEsc(run.surahName + ' ' + run.ref) + '</span></div>';
}

function _wbwFact(label, value) {
  return '<div class="wbw-fact"><dt>' + _wbwEsc(label) + '</dt><dd>' + value + '</dd></div>';
}

function _wbwWordScreen(run, opts) {
  var w = run.words[run.index];
  var last = run.index === run.words.length - 1;
  var h = '<p class="wbw-progress" role="status">' + _wbwEsc(t('wbw.progress', { n: run.index + 1, total: run.words.length })) + '</p>';
  h += '<h2 class="wbw-word" id="wbw-title" tabindex="-1" lang="ar" dir="rtl">' + _wbwEsc(w.text) + '</h2>';
  h += '<p class="wbw-meaning">' + _wbwEsc(w.meaning || '—') + '</p>';
  var facts = '';
  if (w.root) {
    facts += _wbwFact(t('wbw.root'), '<span class="wbw-root" lang="ar" dir="rtl">' + _wbwEsc(w.root) + '</span>' + _wbwEsc(w.rootMeaning));
  }
  if (w.prefix) facts += _wbwFact(t('wbw.note'), _wbwEsc(t(w.prefix.charAt(0) === 'ف' ? 'wbw.prefixSo' : 'wbw.prefixAnd')));
  if (w.count !== null && w.count !== undefined) {
    facts += _wbwFact(t('wbw.inQuran'), _wbwEsc(w.count === 1 ? t('wbw.countOnce') : t('wbw.count', { n: w.count.toLocaleString('en') })));
  }
  if (w.known) facts += _wbwFact(t('wbw.you'), '<span class="wbw-known">' + _wbwEsc(t('wbw.known')) + '</span>');
  if (facts) h += '<dl class="wbw-facts">' + facts + '</dl>';
  var actions = '';
  if (opts.canListen && w.positions.length) actions += _wbwBtn('listen', t('wbw.listen'), 'btn-outline');
  if (w.wordId) actions += _wbwBtn('lesson', t('wbw.lesson'), 'btn-outline');
  if (actions) h += '<div class="wbw-actions">' + actions + '</div>';
  h += '<button type="button" class="wbw-report" data-action="report">' + _wbwEsc(t('wbw.report')) + '</button>';
  h += '<div class="wbw-nav">' + _wbwBtn('prev', t('wbw.prev'), 'btn-outline', run.index === 0 ? ' disabled' : '') +
    _wbwBtn('next', last ? t('wbw.seeAyah') : t('wbw.next'), 'root-continue') + '</div>';
  return h;
}

function _wbwAyahScreen(run, opts) {
  var known = run.words.filter(function (w) { return w.known; }).length;
  var h = '<h2 class="wbw-ayah-title" id="wbw-title" tabindex="-1">' + _wbwEsc(run.surahName + ' ' + run.ref) + '</h2>';
  h += '<p class="wbw-ayah" lang="ar" dir="rtl">';
  run.words.forEach(function (w, i) {
    h += '<button type="button" class="wbw-tok' + (w.known ? ' is-known' : '') + '" data-action="tap" data-i="' + i + '">' + _wbwEsc(w.text) + '</button> ';
  });
  h += '</p><p class="wbw-tapped" id="wbw-tapped" role="status" aria-live="polite">' + _wbwEsc(t('wbw.tapWord')) + '</p>';
  h += '<p class="wbw-translation">' + _wbwEsc(run.translation) + '</p>';
  h += '<p class="wbw-score">' + _wbwEsc(t('wbw.youKnow', { n: known, total: run.words.length })) + '</p>';
  if (opts.canPlay) {
    h += '<button type="button" class="btn btn-outline wbw-play" data-action="play">' + uiIcon('volume-2') +
      _wbwEsc(t('wbw.play')) + '</button>' + audioCreditHtml();
  }
  h += '<div class="wbw-nav">' + _wbwBtn('again', t('wbw.again'), 'btn-outline') + _wbwBtn('done', t('wbw.understood'), 'root-continue') + '</div>';
  return h;
}

/** The whole view for the run. opts: { canListen, canPlay } */
function wordByWordMarkup(run, opts) {
  opts = opts || {};
  return '<div class="root-screen wbw">' + _wbwHead(run) + _wbwStrip(run) +
    '<div class="wbw-body">' + (run.step === 'ayah' ? _wbwAyahScreen(run, opts) : _wbwWordScreen(run, opts)) + '</div></div>';
}
