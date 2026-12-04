// ═══════════════════════════════════════════════════════════════════
// quran.js — Quran reader core: state, vocabulary matching, verse data
//
// The rest of the reader: quran-surah-list.js, quran-ayahs.js,
// quran-view.js, quran-reader-prefs.js.
// ═══════════════════════════════════════════════════════════════════

// ── Reading State ──────────────────────────────────────────────

let _quranSurahId = null;
let _quranSurahWords = [];
let _quranAyahGroups = {};
let _quranVerseKeys = [];
let _quranSRSData = {};
let _quranScrollVerse = null;

const QURAN_LAST_KEY = 'quran_quran_last';

// ── Arabic Normalization for Vocabulary Matching ───────────────

function _normArabicForMatch(text) {
  if (!text) return '';
  // R1: reuse the CANONICAL normalization (the same OCCURRENCE_INDEX_NORM
  // used by the occurrence index and Explorer occurrences highlighting)
  // instead of maintaining a weaker parallel normalizer. Fallbacks keep the
  // reader working in environments where only the legacy helpers exist.
  if (typeof window.OCCURRENCE_INDEX_NORM === 'function') {
    return window.OCCURRENCE_INDEX_NORM(text);
  }
  if (typeof normalizeArabic === 'function') {
    return normalizeArabic(text);
  }
  // Last-resort fallback (mirrors the old reader normalizer).
  return String(text)
    .replace(/[\u064B-\u0652\u0670\u06E1]/g, '')
    .replace(/[\u0671\u0672\u0673]/g, '\u0627')
    .trim();
}

// ── Mastery Color Map ──────────────────────────────────────────
// Gold → mastered (stage >= 3), Green → known (stage >= 2),
// Blue → learning (stage >= 1), Gray → seen, Red → unknown

function _quranGetMasteryColor(wordId) {
  var entry = _quranSRSData[wordId];
  if (!entry) return 'unknown';
  if (entry.stage >= 3) return 'mastered';
  if (isKnownSrsEntry(entry)) return 'known';
  if (entry.stage >= 1) return 'learning';
  return 'seen';
}

// ── Surah Info Helper (fallback when __QURAN_INDEX hasn't loaded) ──

function _getSurahInfo(sid) {
  if (window.__QURAN_INDEX && window.__QURAN_INDEX_GET) {
    return window.__QURAN_INDEX_GET(sid);
  }
  // Fallback: use SURAH_INFO from data bundle when index hasn't loaded yet
  if (typeof SURAH_INFO !== 'undefined' && SURAH_INFO[sid]) {
    var si = SURAH_INFO[sid];
    return {
      name: si.name,
      englishName: si.english,
      total_verses: si.verses
    };
  }
  // Secondary fallback: use getSurahInfo if available
  if (typeof getSurahInfo === 'function') {
    var si = getSurahInfo(sid);
    if (si) {
      return {
        name: si.name,
        englishName: si.english,
        total_verses: si.verses
      };
    }
  }
  return null;
}

// ── Continue Reading (simple localStorage save/restore) ────────

function _loadLastPosition() {
  try {
    var raw = localStorage.getItem(QURAN_LAST_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

function _saveLastPosition(surahId, verseKey) {
  try {
    localStorage.setItem(QURAN_LAST_KEY, JSON.stringify({
      surahId: surahId,
      verseKey: verseKey || null,
      date: Date.now(),
    }));
  } catch (e) { /* ignore */ }
}

function getLastReadPosition() {
  var pos = _loadLastPosition();
  if (!pos || !pos.surahId) return null;
  return pos;
}

function resumeReading() {
  var pos = getLastReadPosition();
  if (!pos) return;
  var quranIdxInfo = (window.__QURAN_INDEX && window.__QURAN_INDEX_GET)
    ? window.__QURAN_INDEX_GET(pos.surahId) : null;
  if (!quranIdxInfo) return;
  // Set scroll target BEFORE opening so openSurahForReading → renderAyahs
  // picks it up and scrolls directly instead of doing double render + competing scroll
  if (pos.verseKey) {
    _quranScrollVerse = pos.verseKey;
  }
  openSurahForReading(pos.surahId);
}

// Lesson words grouped by normalized form, and the one a verse token is:
// letters alone can't tell مِنْ from مَنْ, so the vowel marks decide
// (arabicSameWord, js/data-core/word-forms.js). The last word added wins
// among same-word forms, as before.
function _quranVocabByNorm(words) {
  var byNorm = {};
  for (var i = 0; i < words.length; i++) {
    var norm = _normArabicForMatch(words[i].arabic);
    if (norm) (byNorm[norm] = byNorm[norm] || []).push(words[i]);
  }
  return byNorm;
}

function _quranVocabForToken(byNorm, token) {
  var candidates = byNorm[_normArabicForMatch(token)];
  if (!candidates) return null;
  for (var i = candidates.length - 1; i >= 0; i--) {
    if (typeof arabicSameWord !== 'function' || arabicSameWord(candidates[i].arabic, token)) return candidates[i];
  }
  return null;
}

// ── Verse Data Builder (Quran-first, vocabulary overlay) ───────

function _buildVerseData(surahId, quranSurah, vocabWords) {
  var ayahGroups = {};
  var verseKeys = [];
  var vocabByNorm = _quranVocabByNorm(vocabWords);
  for (var vi = 0; vi < quranSurah.verses.length; vi++) {
    var verse = quranSurah.verses[vi];
    var verseKey = surahId + ':' + verse.id;
    var matchedWords = [];
    var tokens = verse.text.split(/\s+/);
    var seenWordIds = {};
    for (var ti = 0; ti < tokens.length; ti++) {
      var matched = _quranVocabForToken(vocabByNorm, tokens[ti]);
      if (matched) {
        if (!seenWordIds[matched.id]) {
          matchedWords.push(matched);
          seenWordIds[matched.id] = true;
        }
      }
    }
    ayahGroups[verseKey] = {
      words: matchedWords,
      ayahA: verse.text,
      ayahT: verse.translation || '',
      glosses: verse.w || null,   // each word's meaning in this verse (build.js)
      splits: verse.ws || null,   // words quran.com counts as two (build.js)
    };
    verseKeys.push(verseKey);
  }
  return { ayahGroups: ayahGroups, verseKeys: verseKeys };
}

// ── Vocab-Only Fallback ────────────────────────────────────────

/**
 * Render a loading or load-failed state in place of the verses.
 * @param {'loading'|'error'} state
 */
function _renderSurahLoadState(state, surahId) {
  var container = document.getElementById('quran-verses');
  if (!container) return;
  var info = _getSurahInfo(surahId);
  var name = info ? info.englishName : 'Surah ' + surahId;
  if (state === 'loading') {
    container.innerHTML = '<div class="quran-empty" role="status">Loading ' + name + '\u2026</div>';
    return;
  }
  container.innerHTML = '<div class="quran-empty" role="alert">' +
    '<div>Couldn\u2019t load ' + name + '. Check your connection and try again.</div>' +
    '<button class="btn btn-sm quran-load-retry" id="quran-load-retry" type="button">Try again</button>' +
    '</div>';
  var retry = document.getElementById('quran-load-retry');
  if (retry) retry.onclick = function () { openSurahForReading(surahId); };
}

/**
 * Fetch a surah's full text, then render it — or a retryable error. A failed
 * load is not cached by the loader, so "Try again" makes a fresh request.
 */
function _loadSurahText(surahId) {
  var loader = window.__quranLoader;
  if (!loader || typeof loader.loadSurah !== 'function') {
    _renderSurahLoadState('error', surahId);
    return;
  }
  _renderSurahLoadState('loading', surahId);
  function failed() {
    if (_quranSurahId === surahId) _renderSurahLoadState('error', surahId);
  }
  loader.loadSurah(surahId).then(function (loaded) {
    // The learner may have moved on to another surah meanwhile
    if (_quranSurahId !== surahId) return;
    var data = window.__QURAN_TEXT ? window.__QURAN_TEXT[surahId] : null;
    if (!loaded || !data || !data.verses || data.verses.length === 0) { failed(); return; }
    var built = _buildVerseData(surahId, data, _quranSurahWords);
    _quranAyahGroups = built.ayahGroups;
    _quranVerseKeys = built.verseKeys;
    renderAyahs();
    if (window.__learningJourney && window.__learningJourney.recordMomentum) {
      window.__learningJourney.recordMomentum('ayah_read', _quranVerseKeys.length);
    }
  }, failed);
}

// ── Reading Journey Summary (used by Profile page) ─────────────

function getReadingJourneySummary() {
  var pos = getLastReadPosition();
  if (!pos) return { totalSurahsRead: 0, totalAyahs: 0, totalOpenings: 0, avgComprehension: 0 };
  var journey = _loadLastPosition();
  return {
    totalSurahsRead: journey && journey.surahId ? 1 : 0,
    totalAyahs: 0,
    totalOpenings: 0,
    avgComprehension: 0,
  };
}

// ── Export window.__quran for Smart Learning Engine ────────────
window.__quran = {
  getLastReadPosition: getLastReadPosition,
  resumeReading: resumeReading,
  getReadingJourneySummary: getReadingJourneySummary,
};
