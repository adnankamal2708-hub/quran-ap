// ═══════════════════════════════════════════════════════════════
// word-by-word-ui.js — Word by word for any verse, in #view-word-by-word
//
// The reader's Word by word button calls openWordByWord(surah, verse). It
// loads that surah's facts (js/quran/wbw/wbw-N.min.js, one small file per
// surah, cached by the service worker like the timing files) and its text,
// then shows one word per screen (word-by-word-steps.js). Back and
// "I understood it" return to the reader at the same verse.
//
// Next: the Next button, the left arrow key (Arabic reads right to left),
// a swipe to the right, or a word in the strip.
// ═══════════════════════════════════════════════════════════════

var _wbwLoads = {};
var _wbwRun = null;
var WBW_SWIPE_PX = 50;

/** One surah's facts, loaded once; resolves null when they can't be loaded. */
function loadWordByWordSurah(surah) {
  var all = window.__WORD_BY_WORD;
  if (all && all[surah]) return Promise.resolve(all[surah]);
  if (_wbwLoads[surah]) return _wbwLoads[surah];
  _wbwLoads[surah] = new Promise(function (resolve) {
    var script = document.createElement('script');
    script.src = './js/quran/wbw/wbw-' + surah + '.min.js';
    script.async = true;
    script.onload = function () { resolve((window.__WORD_BY_WORD || {})[surah] || null); };
    script.onerror = function () { delete _wbwLoads[surah]; resolve(null); };
    document.head.appendChild(script);
  });
  return _wbwLoads[surah];
}

/** The reader's Word by word button for one verse (✓ once understood). */
function wordByWordButtonHtml(surah, verse) {
  var done = isWordByWordDone(surah + ':' + verse);
  return '<button type="button" class="quran-ayah-wbw' + (done ? ' is-done' : '') + '" data-verse="' + verse + '"' +
    ' aria-label="' + escapeHtml(t(done ? 'wbw.openDone' : 'wbw.open', { n: verse })) + '">' +
    uiIcon(done ? 'check-circle' : 'layers') + '</button>';
}

/** Load the verse and open its first word. */
function openWordByWord(surah, verse) {
  return Promise.all([loadQuranSurah(surah), loadWordByWordSurah(surah)]).then(function (got) {
    var facts = got[1];
    var info = typeof getQuranSurahInfo === 'function' ? getQuranSurahInfo(surah) : null;
    var srs = typeof loadSRS === 'function' ? loadSRS() : {};
    var run = facts && buildWordByWordRun(surah + ':' + verse, getQuranVerse(surah, verse), facts[verse - 1], {
      surahName: info ? info.transliteration : '',
      wordById: function (id) { return typeof getCanonicalWordById === 'function' ? getCanonicalWordById(id) : null; },
      isKnown: function (id) { return wordByWordIsKnown(srs, id); },
    });
    if (!run) {
      if (typeof showToast === 'function') showToast(t('wbw.unavailable'), 'warning', 3000);
      return;
    }
    _wbwRun = run;
    switchView('word-by-word');
    // switchView ends by blurring focus; put it back on the word so the
    // arrow keys and screen readers start there
    var title = document.getElementById('wbw-title');
    if (title) title.focus();
  }).catch(function (err) {
    if (window.__diag) window.__diag.warn('WordByWord', 'open', String(err && err.message || err));
  });
}

/** Draw #view-word-by-word for the current run (the reader when there is none). */
function renderWordByWord() {
  var view = document.getElementById('view-word-by-word');
  if (!view) return;
  if (!_wbwRun) { switchView('quran'); return; }
  view.onclick = _onWordByWordClick;
  view.onkeydown = _onWordByWordKey;
  view.onpointerdown = function (e) { view._wbwX = e.clientX; };
  view.onpointerup = _onWordByWordSwipe;
  view.onpointercancel = function () { view._wbwX = null; }; // the strip scrolled instead
  view.innerHTML = wordByWordMarkup(_wbwRun, {
    canListen: typeof wordAudioUrl === 'function' && typeof playAudioQueue === 'function',
    canPlay: typeof verseAudioUrl === 'function',
  });
  var title = document.getElementById('wbw-title');
  if (title) title.focus();
}

function _wbwLeave(run, understood) {
  if (typeof stopAudio === 'function') stopAudio();
  if (understood) markWordByWordDone(run.ref);
  _wbwRun = null;
  _quranScrollVerse = run.ref; // the reader scrolls back to this verse (js/ui/quran.js)
  switchView('quran');
}

function _wbwReport(run) {
  var w = run.words[run.index];
  if (!window.__feedback || typeof quranWordReportText !== 'function') return;
  window.__feedback.showModal(quranWordReportText({ verseKey: run.ref, wordNum: run.index + 1, arabic: w.text, meaning: w.meaning }));
}

function _onWordByWordClick(e) {
  var btn = e.target.closest('[data-action]');
  var run = _wbwRun;
  if (!btn || !run || btn.disabled) return;
  var action = btn.getAttribute('data-action');
  var word = run.words[run.index];
  switch (action) {
    case 'back': return _wbwLeave(run, false);
    case 'done': return _wbwLeave(run, true);
    case 'listen':
      playAudioQueue(word.positions.map(function (p) { return wordAudioUrl(run.surah, run.ayah, p); }));
      return;
    case 'lesson':
      var lesson = typeof getCanonicalWordById === 'function' ? getCanonicalWordById(word.wordId) : null;
      if (lesson && typeof openExplorer === 'function') openExplorer(lesson);
      return;
    case 'report': return _wbwReport(run);
    case 'play': playAudio(verseAudioUrl(run.surah, run.ayah)); return;
    case 'tap':
      var tapped = run.words[Number(btn.getAttribute('data-i'))];
      var out = document.getElementById('wbw-tapped');
      if (tapped && out) out.textContent = tapped.meaning || '—';
      return;
    case 'next': wordByWordNext(run); break;
    case 'prev': wordByWordPrev(run); break;
    case 'goto': wordByWordGoTo(run, btn.getAttribute('data-i')); break;
    case 'again': wordByWordGoTo(run, 0); break;
    default: return;
  }
  renderWordByWord();
}

function _onWordByWordKey(e) {
  var run = _wbwRun;
  if (!run || run.step !== 'word') return;
  if (e.key === 'ArrowLeft') wordByWordNext(run);
  else if (e.key === 'ArrowRight' && run.index > 0) wordByWordPrev(run);
  else return;
  e.preventDefault();
  renderWordByWord();
}

function _onWordByWordSwipe(e) {
  var view = e.currentTarget || document.getElementById('view-word-by-word');
  var run = _wbwRun;
  var start = view ? view._wbwX : null;
  if (view) view._wbwX = null;
  if (!run || run.step !== 'word' || start == null || e.pointerType === 'mouse') return;
  var dx = e.clientX - start;
  if (Math.abs(dx) < WBW_SWIPE_PX) return;
  if (dx > 0) wordByWordNext(run); // swipe follows reading direction
  else if (run.index > 0) wordByWordPrev(run);
  else return;
  renderWordByWord();
}
