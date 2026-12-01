// ═══════════════════════════════════════════════════════════════
// word-by-word.js — one ayah, one word at a time (pure, no DOM)
//
// The facts per ayah come from js/quran/wbw/wbw-N.min.js (built by
// scripts/build-word-by-word.js): [entries, counts], one item per word as
// dailyAyahWords() counts words. entries are lesson words like Today's ayah
// (N, "+N" for وَ/فَ + cw_N, or null); counts are how often the word is
// written exactly so in the Quran (null for a joined word).
//
// Ayahs the learner marks "I understood it" are kept on this device in
// localStorage (no Firestore schema change).
// ═══════════════════════════════════════════════════════════════

var WBW_DONE_KEY = 'quran_wbw_done';
var WBW_KNOWN_STAGE = 2; // mastered, as % of the Quran counts it

/** "ر-ب-ب" → "ر ب ب"; '' when it is not one Arabic root ("—", "و/ي"). */
function _wbwRoot(root) {
  var r = String(root || '');
  if (!/[ء-ي]/.test(r) || r.indexOf('/') >= 0) return '';
  return r.replace(/[\s\-–]+/g, ' ').trim();
}

/**
 * The run for one verse, or null when the verse's words don't line up with
 * the facts (so a wrong word is never shown).
 *   deps: { surahName, wordById(id) → lesson word or null, isKnown(id) → bool }
 */
function buildWordByWordRun(ref, verse, ayahData, deps) {
  if (!verse || !Array.isArray(verse.w) || !Array.isArray(ayahData)) return null;
  var entries = ayahData[0], counts = ayahData[1];
  var words = dailyAyahWords(verse.text, verse.w);
  if (!Array.isArray(entries) || !Array.isArray(counts)) return null;
  if (entries.length !== words.length || counts.length !== words.length) return null;

  // quran.com's word numbers, per token, gathered per word
  var tokens = String(verse.text).split(/\s+/).filter(Boolean);
  var perToken = typeof quranWordPositions === 'function'
    ? quranWordPositions(tokens.length, verse.w, verse.ws || null) : tokens.map(function () { return []; });
  var next = 0;
  var p = ref.split(':');
  return {
    ref: ref, surah: Number(p[0]), ayah: Number(p[1]),
    surahName: deps.surahName || '', translation: verse.translation || '',
    step: 'word', index: 0,
    words: words.map(function (w, i) {
      var parts = w.text.split(' ').length;
      var positions = [].concat.apply([], perToken.slice(next, next + parts));
      next += parts;
      var e = entries[i];
      var lesson = e === null ? null : deps.wordById('cw_' + String(e).replace('+', ''));
      var plus = typeof e === 'string' && e.charAt(0) === '+';
      return {
        text: w.text, meaning: w.meaning || '', count: counts[i], positions: positions,
        wordId: lesson ? lesson.id : null,
        root: lesson ? _wbwRoot(lesson.root) : '',
        rootMeaning: lesson && _wbwRoot(lesson.root) ? lesson.rootMeaning || '' : '',
        known: !!lesson && !!deps.isKnown(lesson.id),
        prefix: plus ? w.text.charAt(0) + 'َ' : '',
      };
    }),
  };
}

function wordByWordNext(run) {
  if (run.step !== 'word') return run;
  if (run.index < run.words.length - 1) run.index++;
  else run.step = 'ayah';
  return run;
}

function wordByWordPrev(run) {
  if (run.step === 'ayah') { run.step = 'word'; run.index = run.words.length - 1; }
  else if (run.index > 0) run.index--;
  return run;
}

function wordByWordGoTo(run, i) {
  run.step = 'word';
  run.index = Math.max(0, Math.min(run.words.length - 1, Number(i) || 0));
  return run;
}

/** Lesson word ids the learner knows: mastered in the SRS. */
function wordByWordIsKnown(srs, id) {
  return !!(srs && srs[id] && srs[id].stage >= WBW_KNOWN_STAGE);
}

/** { "s:a": true } for ayahs understood on this device; {} on bad data. */
function loadWordByWordDone() {
  var out = {};
  try {
    var list = JSON.parse(localStorage.getItem(WBW_DONE_KEY));
    if (!Array.isArray(list)) return out;
    list.forEach(function (r) { if (typeof r === 'string' && /^\d+:\d+$/.test(r)) out[r] = true; });
  } catch (e) { /* missing or bad data */ }
  return out;
}

function isWordByWordDone(ref) {
  return !!loadWordByWordDone()[ref];
}

function markWordByWordDone(ref) {
  var done = loadWordByWordDone();
  done[ref] = true;
  try { localStorage.setItem(WBW_DONE_KEY, JSON.stringify(Object.keys(done))); } catch (e) { /* storage full or blocked */ }
}
