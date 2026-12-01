// ═══════════════════════════════════════════════════════════════════
// quran.js — Quran view (MVP)
//
// A minimal, stable Quran reading experience.
// Keeps: surah list, reading screen, vocabulary highlighting,
//         continue reading, word explorer integration.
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
  if (entry.stage >= 2) return 'known';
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

// ── Surah Browser ──────────────────────────────────────────────

/** Lower-case and drop punctuation/spaces so "al baqarah" matches "Al-Baqarah" */
function _normSurahSearch(text) {
  return String(text || '').toLowerCase().replace(/[\s'’`\-.]/g, '');
}

/** Filter the rendered surah rows as the learner types (no re-render) */
function _wireSurahSearch(container) {
  var input = document.getElementById('quran-surah-search');
  var noMatch = document.getElementById('quran-surah-no-match');
  if (!input) return;
  input.oninput = function() {
    var q = _normSurahSearch(input.value);
    var rows = container.querySelectorAll('.quran-surah-item');
    var shown = 0;
    for (var i = 0; i < rows.length; i++) {
      var hit = !q || (rows[i].getAttribute('data-search') || '').indexOf(q) >= 0;
      rows[i].hidden = !hit;
      if (hit) shown++;
    }
    if (noMatch) noMatch.hidden = shown > 0;
  };
}

function renderSurahBrowser() {
  var container = document.getElementById('quran-surah-list');
  if (!container) return;
  _quranSRSData = typeof loadSRS === 'function' ? loadSRS() : {};

  // Derive max covered surah from vocabulary data — drives surah availability labels
  var _maxCoveredSurah = typeof getMaxCoveredSurah === 'function' ? getMaxCoveredSurah() : 0;
  // Before vocabulary data loads, treat all surahs as pending (dimmed, not covered)
  var _dataReady = _maxCoveredSurah > 0;

  var surahIds = [];
  if (window.__QURAN_INDEX) {
    for (var qi = 0; qi < window.__QURAN_INDEX.length; qi++) {
      surahIds.push(window.__QURAN_INDEX[qi].id);
    }
  } else {
    surahIds = typeof getSurahsWithVocabulary === 'function' ? getSurahsWithVocabulary() : [];
  }

  if (surahIds.length === 0) {
    container.innerHTML = '<div class="quran-empty-sidebar">No surahs available.</div>';
    return;
  }

  var lastPos = getLastReadPosition();
  var html = '';

  // Continue Reading card
  if (lastPos) {
    var quranIdxInfo = _getSurahInfo(lastPos.surahId);
    var surahName = quranIdxInfo ? quranIdxInfo.name : 'Surah ' + lastPos.surahId;
    html += '<div class="quran-continue-card" id="quran-continue-btn" tabindex="0" role="button" aria-label="Continue reading ' + surahName + '">';
    html += '<div class="quran-continue-icon">' + uiIcon('book-open', true) + '</div>';
    html += '<div class="quran-continue-info">';
    html += '<div class="quran-continue-title">Continue Reading</div>';
    html += '<div class="quran-continue-sub">' + surahName + '</div>';
    html += '</div>';
    html += '<div class="quran-continue-arrow">→</div>';
    html += '</div>';
  }

  // Saved verses, newest first (js/ui/saved-verses-ui.js); nothing when none
  if (typeof savedVersesListHtml === 'function') html += savedVersesListHtml();

  // Search: 114 surahs is a long scroll to find one by name or number
  // Search, with the Quran map button beside it (js/ui/quran-map-markup.js)
  html += '<div class="quran-search-row"><input class="auth-input quran-surah-search" id="quran-surah-search" type="search" ' +
    'placeholder="Search by name or number" aria-label="Search surahs" autocomplete="off">' +
    (typeof quranMapButtonMarkup === 'function' ? quranMapButtonMarkup() : '') + '</div>';
  html += '<div class="quran-surah-no-match" id="quran-surah-no-match" hidden>No surah matches that search.</div>';

  for (var si = 0; si < surahIds.length; si++) {
    var sid = surahIds[si];
    quranIdxInfo = _getSurahInfo(sid);
    if (!quranIdxInfo) continue;

    var isActive = _quranSurahId === sid;
    var activeClass = isActive ? ' quran-surah-active' : '';
    var isCovered = _dataReady && sid <= _maxCoveredSurah;
    var coveredClass = isCovered ? '' : ' quran-surah-uncovered';
    var searchText = _normSurahSearch(sid + ' ' + quranIdxInfo.englishName + ' ' +
      (quranIdxInfo.transliteration || '') + ' ' + quranIdxInfo.name);

    html += '<div class="quran-surah-item' + activeClass + coveredClass + '" data-surah-id="' + sid + '" ' +
      'data-search="' + searchText.replace(/"/g, '') + '" tabindex="0" role="button" ' +
      'aria-label="' + sid + '. ' + quranIdxInfo.englishName.replace(/"/g, '') + ', ' + quranIdxInfo.total_verses + ' verses">';
    html += '<span class="quran-surah-num">' + sid + '</span>';
    html += '<span class="quran-surah-name">' + quranIdxInfo.name + '</span>';
    html += '<span class="quran-surah-english">' + quranIdxInfo.englishName + '</span>';
    html += '<span class="quran-surah-verses">' + quranIdxInfo.total_verses + ' verses</span>';
    if (!isCovered) {
      html += '<span class="quran-surah-coming-soon">Vocabulary coming soon</span>';
    }
    html += '</div>';
  }

  container.innerHTML = html;

  _wireSurahSearch(container);
  if (typeof wireSavedVersesList === 'function') wireSavedVersesList(container);

  var mapBtn = document.getElementById('quran-map-btn');
  if (mapBtn) mapBtn.onclick = function () { openQuranMap(); };

  // Wire Continue Reading
  var continueCard = document.getElementById('quran-continue-btn');
  if (continueCard) {
    continueCard.onclick = resumeReading;
    continueCard.onkeydown = function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resumeReading(); }
    };
  }

  // Wire surah clicks
  var items = container.querySelectorAll('.quran-surah-item');
  for (var ii = 0; ii < items.length; ii++) {
    (function(el) {
      var sid = parseInt(el.getAttribute('data-surah-id'), 10);
      // Per-row coverage: the loop's isCovered is function-scoped, so reading
      // it here would give every row the last surah's value.
      var isCovered = !el.classList.contains('quran-surah-uncovered');
      el.onclick = function() {
        if (isCovered) {
          openSurahForReading(sid);
        } else {
          showUncoveredSurahMessage(sid);
        }
      };
      el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (isCovered) {
            openSurahForReading(sid);
          } else {
            showUncoveredSurahMessage(sid);
          }
        }
      };
    })(items[ii]);
  }
}

// ── Open Surah for Reading ─────────────────────────────────────

function openSurahForReading(surahId) {
  if (!surahId) return;

  // Guard: if vocabulary data covers fewer surahs than this one and
  // the caller didn't explicitly request a read-without-vocabulary mode,
  // route to showUncoveredSurahMessage instead.
  // Callers that intentionally open uncovered surahs (e.g. "Read anyway"
  // button) set _quranSurahId beforehand so this guard is bypassed.
  if (_quranSurahId !== surahId) {
    if (typeof stopQuranRecitation === 'function') stopQuranRecitation();
    var _maxCov = typeof getMaxCoveredSurah === 'function' ? getMaxCoveredSurah() : 0;
    if (_maxCov > 0 && surahId > _maxCov) {
      showUncoveredSurahMessage(surahId);
      return;
    }
  }

  _quranSRSData = typeof loadSRS === 'function' ? loadSRS() : {};
  _quranSurahId = surahId;
  // Match against the FULL canonical vocabulary, not just words hand-tagged to
  // this surah. getSurahWords(surahId) only returns words whose surahIds
  // include this surah, so high-frequency words that appear in the verse but
  // were tagged under other surahs were never highlighted (measured: 3.0% vs
  // 43.1% of corpus tokens across all 114 surahs). Every vocabulary word whose
  // normalized form appears in the verse now highlights, consistent with the
  // app's real token-level coverage.
  _quranSurahWords = (typeof getCanonicalWords === 'function' && getCanonicalWords().length > 0)
    ? getCanonicalWords()
    : (typeof getSurahWords === 'function' ? getSurahWords(surahId) : []);

  // Update surah title immediately
  var quranIndexInfo = _getSurahInfo(surahId);
  var surahNameEl = document.getElementById('quran-surah-title');
  if (surahNameEl) {
    surahNameEl.textContent = quranIndexInfo
      ? quranIndexInfo.name + ' — ' + quranIndexInfo.englishName
      : 'Surah ' + surahId;
  }

  // Show reading view, hide surah list
  var listEl = document.getElementById('quran-surah-list');
  var mainEl = document.getElementById('quran-main');
  if (listEl) listEl.style.display = 'none';
  if (mainEl) mainEl.style.display = 'block';
  wireReaderControls();

  // Check if per-surah verse data is already available
  var quranData = window.__QURAN_TEXT ? window.__QURAN_TEXT[surahId] : null;
  var dataReady = quranData && quranData.verses && quranData.verses.length > 0;

  if (dataReady) {
    // Full Quran data available — build verses from it
    var fullData = _buildVerseData(surahId, quranData, _quranSurahWords);
    _quranAyahGroups = fullData.ayahGroups;
    _quranVerseKeys = fullData.verseKeys;
  } else {
    // The surah's text isn't loaded yet. Show a loading state, never the
    // vocabulary example sentences: those are often shortened quotes and
    // only cover verses that contain a vocabulary word, so presenting them
    // as "Verse N" misquoted the Quran (e.g. Al-Fatiha without verse 3).
    _quranAyahGroups = {};
    _quranVerseKeys = [];
  }

  // Save reading position
  _saveLastPosition(surahId, null);

  // Track surah opened for analytics
  if (window.__feedback && typeof window.__feedback.trackEvent === 'function') {
    window.__feedback.trackEvent('surah_opened', { surahId: surahId });
  }

  if (dataReady) {
    renderAyahs();

    // Record ayah_read momentum once per surah open (not on re-renders — Part 6)
    if (window.__learningJourney && window.__learningJourney.recordMomentum && _quranVerseKeys.length > 0) {
      window.__learningJourney.recordMomentum('ayah_read', _quranVerseKeys.length);
    }
  } else {
    // Renders the text when it arrives (and records momentum then)
    _loadSurahText(surahId);
  }

  renderSurahBrowser(); // Update active state in list

  var versesContainer = document.getElementById('quran-verses');
  if (versesContainer) {
    // Only scroll to top when NOT restoring a saved position.
    // When _quranScrollVerse is set (resumeReading), renderAyahs() already
    // handles scrollIntoView — no need to scroll top first.
    if (!_quranScrollVerse) {
      versesContainer.scrollTop = 0;
    }
    versesContainer.focus({ preventScroll: true });
  }
}

// ── Word tap ───────────────────────────────────────────────────

function _openQuranWord(el) {
  var ayah = el.closest('.quran-ayah');
  var verseKey = ayah ? ayah.id.replace('quran-ayah-', '').replace('-', ':') : '';
  var wordId = el.getAttribute('data-word-id');
  var ref = verseKey.split(':');
  var positions = (el.getAttribute('data-pos') || '').split(',').filter(Boolean);
  var word = null;
  for (var wi = 0; wordId && wi < _quranSurahWords.length; wi++) {
    if (_quranSurahWords[wi].id === wordId) { word = _quranSurahWords[wi]; break; }
  }
  var info = {
    verseKey: verseKey,
    wordNum: parseInt(el.getAttribute('data-n'), 10),
    arabic: el.textContent,
    meaning: el.getAttribute('data-gloss') || '',
    // quran.com's recording of the word (two clips where it counts it as two)
    audioUrls: positions.map(function (p) { return wordAudioUrl(+ref[0], +ref[1], +p); }),
    onOpenLesson: (word && typeof openExplorer === 'function') ? function () { openExplorer(word); } : null,
  };
  if (typeof showQuranWordPanel === 'function') showQuranWordPanel(info);
  else if (info.onOpenLesson) info.onOpenLesson();
}

// ── Render Ayahs ───────────────────────────────────────────────

function renderAyahs() {
  var container = document.getElementById('quran-verses');
  if (!container) return;

  if (_quranVerseKeys.length === 0) {
    container.innerHTML = '<div class="quran-empty">' +
      '<div style="font-size: 32px; margin-bottom: 12px">' + uiIcon('book-open', true) + '</div>' +
      '<div>No verses available for this surah.</div>' +
      '</div>';
    return;
  }

  var quranIndexInfo = (window.__QURAN_INDEX && window.__QURAN_INDEX_GET)
    ? window.__QURAN_INDEX_GET(_quranSurahId) : null;
  var totalVerses = quranIndexInfo ? quranIndexInfo.total_verses : 0;
  var html = '';

  for (var vi = 0; vi < _quranVerseKeys.length; vi++) {
    var verseKey = _quranVerseKeys[vi];
    var group = _quranAyahGroups[verseKey];
    if (!group) continue;

    var verseNum = parseInt(verseKey.split(':')[1], 10) || 0;

    html += '<div class="quran-ayah" id="quran-ayah-' + verseKey.replace(':', '-') + '">';
    html += '<div class="quran-ayah-header">';
    html += '<div class="quran-ayah-num">Verse ' + verseNum + (totalVerses > 0 ? ' of ' + totalVerses : '') + '</div>';
    // Al-Husary's recitation of this verse (js/ui/quran-player.js draws the icon)
    // and its Save button (js/ui/saved-verses-ui.js draws the icon)
    html += '<div class="quran-ayah-actions">';
    html += '<button type="button" class="quran-ayah-save" data-verse="' + verseNum + '"></button>';
    html += '<button type="button" class="quran-ayah-play" data-verse="' + verseNum + '"></button>';
    // Word by word for this verse (js/ui/word-by-word-ui.js)
    if (typeof wordByWordButtonHtml === 'function') html += wordByWordButtonHtml(_quranSurahId, verseNum);
    html += '</div></div>';

    // Arabic verse (immutable Quran text with vocabulary highlighting)
    html += '<div class="quran-ayah-arabic" lang="ar" dir="rtl">';
    var verseTokens = group.ayahA.split(/\s+/).filter(Boolean);
    var vocabNormForVerse = _quranVocabByNorm(group.words);
    var glosses = group.glosses || [];
    // quran.com's number for each word, for its recording
    var wordPos = quranWordPositions(verseTokens.length, group.glosses, group.splits);

    for (var vti = 0; vti < verseTokens.length; vti++) {
      var token = verseTokens[vti];
      if (!token) continue;
      // A word the source counts as one with the next (e.g. بَعۡدَ مَا) is
      // drawn as one word, so its meaning sits under both parts.
      var span = 1;
      while (vti + span < verseTokens.length && glosses[vti + span] === 0) span++;
      var wordText = verseTokens.slice(vti, vti + span).join(' ');
      var escapedToken = wordText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      // The meaning of this word in this verse; the lesson meaning only if
      // the verse data has none.
      var matchedWord = span === 1 ? _quranVocabForToken(vocabNormForVerse, token) : null;
      var meaning = typeof glosses[vti] === 'string' ? glosses[vti] : (matchedWord ? matchedWord.english || '' : '');
      // The gloss is drawn by CSS (::after) when "Meanings" is on, so the
      // token's text stays exactly the verse text.
      var gloss = String(meaning).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      var posAttr = wordPos[vti].length ? ' data-pos="' + wordPos[vti].join(',') + '"' : '';

      if (matchedWord) {
        var colorClass = _quranGetMasteryColor(matchedWord.id);
        var escapedArabic = matchedWord.arabic.replace(/"/g, '&quot;');
        // R2 (text accuracy): always display the ORIGINAL corpus token — the
        // exact Uthmani-script text as it appears in the real verse — never
        // substitute the dictionary/canonical form. The dictionary form is
        // used only for matching and for accessible labels (aria/title).
        html += '<span class="quran-word-token quran-token-' + colorClass + '" ' +
          'data-word-id="' + matchedWord.id + '" data-n="' + (vti + 1) + '"' + posAttr + ' ' +
          'data-gloss="' + gloss + '" ' +
          'tabindex="0" role="button" ' +
          'aria-label="' + escapedArabic + ' — ' + gloss + '" ' +
          'title="' + escapedArabic + ' — ' + gloss + '">' +
          escapedToken + '</span>';
      } else {
        html += '<span class="quran-plain-arabic' + (meaning ? ' has-gloss' : '') + '" data-n="' + (vti + 1) + '"' + posAttr + ' tabindex="0" role="button"' +
          (meaning ? ' data-gloss="' + gloss + '" aria-label="' + gloss + '" title="' + gloss + '"' : '') + '>' +
          escapedToken + '</span>';
      }
      vti += span - 1;
      if (vti < verseTokens.length - 1) html += ' ';
    }
    html += '</div>'; // end ayah arabic

    // Translation
    if (group.ayahT) {
      html += '<div class="quran-ayah-translation">' +
        group.ayahT.replace(/<[^>]+>/g, '') + '</div>';
    }

    html += '</div>'; // end ayah
  }

  container.innerHTML = html;
  if (typeof syncQuranPlayer === 'function') syncQuranPlayer();
  if (typeof syncSavedVerseButtons === 'function') syncSavedVerseButtons();

  // Tap any word → its meaning, Open lesson and Report a mistake
  // (js/ui/quran-word-panel.js); tap the rest of a verse → Al-Husary recites
  // the surah from it (js/ui/quran-player.js). One handler for the whole surah.
  container.onclick = function (e) {
    var play = e.target && e.target.closest ? e.target.closest('.quran-ayah-play') : null;
    if (play) { toggleVerseRecitation(parseInt(play.getAttribute('data-verse'), 10)); return; }
    var save = e.target && e.target.closest ? e.target.closest('.quran-ayah-save') : null;
    if (save) { toggleVerseSave(parseInt(save.getAttribute('data-verse'), 10)); return; }
    var wbw = e.target && e.target.closest ? e.target.closest('.quran-ayah-wbw') : null;
    if (wbw) { openWordByWord(_quranSurahId, parseInt(wbw.getAttribute('data-verse'), 10)); return; }
    var el = e.target && e.target.closest ? e.target.closest('.quran-ayah-arabic [data-n]') : null;
    if (el) { _openQuranWord(el); return; }
    // Anywhere else on a verse: recite the surah from it (not while selecting text)
    var ayah = e.target && e.target.closest ? e.target.closest('.quran-ayah') : null;
    var selecting = window.getSelection && String(window.getSelection()).length > 0;
    if (ayah && !selecting && !e.target.closest('button, a')) {
      reciteSurahFrom(parseInt(ayah.id.split('-').pop(), 10));
    }
  };
  container.onkeydown = function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = e.target && e.target.closest ? e.target.closest('.quran-ayah-arabic [data-n]') : null;
    if (el) { e.preventDefault(); _openQuranWord(el); }
  };

  // Scroll to target verse
  if (_quranScrollVerse) {
    var targetId = 'quran-ayah-' + _quranScrollVerse.replace(':', '-');
    var target = document.getElementById(targetId);
    if (target) {
      // After a moment, once the reader is on screen (js/ui/quran-scroll.js)
      setTimeout(function() { scrollVerseIntoView(target); }, 100);
    }
    _quranScrollVerse = null;
  }
  
}

// ── Reader Main Entry Point ────────────────────────────────────

function renderQuran() {
  _quranSRSData = typeof loadSRS === 'function' ? loadSRS() : {};

  // Show surah list, hide reading view
  var listEl = document.getElementById('quran-surah-list');
  var mainEl = document.getElementById('quran-main');
  if (listEl) listEl.style.display = 'block';
  if (mainEl) mainEl.style.display = 'none';

  // Render surah list immediately (uses SURAH_INFO fallback if index not loaded)
  renderSurahBrowser();

  // Start loading Quran index (async) — re-render when loaded
  if (window.__quranLoader && typeof window.__quranLoader.load === 'function') {
    window.__quranLoader.load().then(function(ok) {
      if (ok && window.__QURAN_INDEX) {
        // Re-render with proper surah names from index
        renderSurahBrowser();
      }
    });
  }

  // Pre-populate verses container with vocabulary stats encouragement (Part 3)
  var versesContainer = document.getElementById('quran-verses');
  if (versesContainer && !_quranSurahId) {
    // ── Check for Phase 2 pre-reading preview ──
    // If Foundation is complete and user is opening Quran, show the next guided surah preview
    var $quranPreviewHtml = '';
    if (window.__phase2 && window.__phase2.isFoundationGraduate && window.__phase2.isFoundationGraduate()) {
      var $p2Phase = typeof window.__phase2.getLearningPhase === 'function' ? window.__phase2.getLearningPhase() : null;
      if ($p2Phase === 'guided-reading') {
        var $nextGSurah = typeof window.__phase2.getNextGuidedSurah === 'function' ? window.__phase2.getNextGuidedSurah() : null;
        if ($nextGSurah) {
          var $gPreview = typeof window.__phase2.getSurahPreview === 'function' ? window.__phase2.getSurahPreview($nextGSurah.surahId) : null;
          if ($gPreview) {
            var $recurringHtml = '';
            if ($gPreview.recurringRoots && $gPreview.recurringRoots.length > 0) {
              $recurringHtml = ' · ' + $gPreview.recurringRoots.length + ' recurring roots';
            }
            $quranPreviewHtml = '<div class="quran-encourage-card" id="quran-guided-preview" style="margin-bottom:14px;padding:12px 16px;background:var(--surface2);border:1px solid var(--gold-dim);border-radius:10px;font-size:12px;line-height:1.6">' +
              '<div style="display:flex;align-items:flex-start;gap:10px">' +
              '<span style="font-size:22px">' + uiIcon('book-open', true) + '</span>' +
              '<div style="flex:1">' +
              '<div style="font-weight:600;color:var(--gold);margin-bottom:4px;font-size:13px">Next Guided Reading: ' + $gPreview.surahName + '</div>' +
              '<div style="color:var(--text-muted);font-size:11px">' +
              'You\'ll encounter <strong style="color:var(--gold)">' + $gPreview.knownWords + '</strong> words you already know' +
              ($gPreview.newWords > 0 ? ' · <strong style="color:var(--text)">' + $gPreview.newWords + ' new words</strong>' : '') +
              $recurringHtml +
              '</div>' +
              '<div style="margin-top:6px;display:flex;gap:8px">' +
              '<span style="font-size:11px;color:var(--green)">' + uiIcon('trend') + 'Estimated comprehension: ' + $gPreview.estimatedComprehension + '%</span>' +
              '<span style="font-size:11px;color:var(--text-muted)">⏱️ ~' + $gPreview.estMinutes + ' min</span>' +
              '</div>' +
              '<button class="btn btn-sm" id="quran-guided-start" type="button" style="margin-top:8px;background:var(--gold);color:var(--on-gold);border:none;padding:6px 16px;border-radius:6px;cursor:pointer;font-size:11px">Start reading →</button>' +
              '</div></div></div>';
          }
        }
      }
    }

    var $vocabStats = typeof getSRSStats === 'function' ? getSRSStats() : {};
    var $masteredCount2 = $vocabStats.mastered || 0;
    var $coverageQuran = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
    var $compPctQuran = $coverageQuran ? $coverageQuran.estimatedComprehension : 0;
    var $encouragementCard = '';
    // Check if this card was previously dismissed (Part 7)
    var $cardDismissed = window.__learningJourney && window.__learningJourney.isCardDismissed
      ? window.__learningJourney.isCardDismissed('quran-encourage', 24) : false;
    if ($masteredCount2 > 0 && !$cardDismissed) {
      $encouragementCard = '<div class="quran-encourage-card" id="quran-encourage-card" style="margin-bottom:14px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;font-size:12px;color:var(--text-muted);line-height:1.5;display:flex;align-items:center;gap:8px">' +
        '<span style="font-size:18px">' + uiIcon('layers', true) + '</span>' +
        '<span style="flex:1">You have mastered <strong style="color:var(--gold)">' + $masteredCount2 + ' words</strong> — look for highlighted vocabulary while reading.' +
        ($compPctQuran > 0 ? ' Your estimated comprehension is <strong style="color:var(--gold)">' + $compPctQuran + '%</strong>.' : '') +
        '</span>' +
        '<button class="quran-encourage-dismiss" id="quran-encourage-dismiss-btn" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:14px;padding:4px" aria-label="Dismiss">' + uiIcon('x', true) + '</button>' +
        '</div>';
    }
    versesContainer.innerHTML = $quranPreviewHtml + $encouragementCard +
      '<div class="quran-empty">' +
      '<div style="font-size: 42px; margin-bottom: 16px">' + uiIcon('book-open', true) + '</div>' +
      '<div style="font-size: 16px; font-weight: 500; color: var(--text); margin-bottom: 8px">Select a Surah</div>' +
      '<div style="font-size: 12px; color: var(--text-muted); line-height: 1.6; max-width: 300px; margin: 0 auto">' +
      'Choose a surah from the list to begin reading. Words you have studied are highlighted.</div>' +
      '<div style="display: flex; gap: 8px; justify-content: center; margin-top: 16px; flex-wrap: wrap">' +
      '<span class="quran-legend-item"><span class="quran-legend-swatch quran-token-mastered"></span>Mastered</span>' +
      '<span class="quran-legend-item"><span class="quran-legend-swatch quran-token-known"></span>Known</span>' +
      '<span class="quran-legend-item"><span class="quran-legend-swatch quran-token-learning"></span>Learning</span>' +
      '<span class="quran-legend-item"><span class="quran-legend-swatch quran-token-seen"></span>Seen</span>' +
      '<span class="quran-legend-item"><span class="quran-legend-swatch quran-token-unknown"></span>New</span>' +
      '</div></div>';
  } else if (_quranSurahId) {
    openSurahForReading(_quranSurahId);
  }

  // Wire encouragement card dismiss button with persistence (Part 7)
  var $dismissBtn = document.getElementById('quran-encourage-dismiss-btn');
  if ($dismissBtn) {
    $dismissBtn.onclick = function() {
      var $card = document.getElementById('quran-encourage-card');
      if ($card) $card.style.display = 'none';
      if (window.__learningJourney && window.__learningJourney.dismissCard) {
        window.__learningJourney.dismissCard('quran-encourage');
      }
    };
  }

  // Wire Guided Reading start button
  var $guidedStartBtn = document.getElementById('quran-guided-start');
  if ($guidedStartBtn && window.__phase2 && window.__phase2.getNextGuidedSurah) {
    $guidedStartBtn.onclick = function() {
      var $guidedS = window.__phase2.getNextGuidedSurah();
      if ($guidedS && typeof openSurahForReading === 'function') {
        openSurahForReading($guidedS.surahId);
      }
    };
  }

  // Wire Back button and other Quran view events
  wireQuranEvents();
}

// ── Show Message for Uncovered Surah ─────────────────────────

/**
 * Display a friendly info card when user taps an uncovered surah.
 * The coverage range is derived from vocabulary data, not hardcoded.
 */
function showUncoveredSurahMessage(surahId) {
  var versesContainer = document.getElementById('quran-verses');
  if (!versesContainer) return;

  var listEl = document.getElementById('quran-surah-list');
  var mainEl = document.getElementById('quran-main');
  if (listEl) listEl.style.display = 'none';
  if (mainEl) mainEl.style.display = 'block';

  var quranIndexInfo = (window.__QURAN_INDEX && window.__QURAN_INDEX_GET)
    ? window.__QURAN_INDEX_GET(surahId) : null;
  var surahName = quranIndexInfo ? quranIndexInfo.name : 'Surah ' + surahId;

  var surahNameEl = document.getElementById('quran-surah-title');
  if (surahNameEl) {
    surahNameEl.textContent = surahName + ' \u2014 ' + (quranIndexInfo ? quranIndexInfo.englishName : '');
  }

  var maxSurah = typeof getMaxCoveredSurah === 'function' ? getMaxCoveredSurah() : 0;

  if (maxSurah === 0) {
    versesContainer.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 20px;text-align:center;gap:12px">' +
      '<div style="font-size:40px">' + uiIcon('layers', true) + '</div>' +
      '<div style="font-size:15px;font-weight:600;color:var(--text);line-height:1.4">Vocabulary data is loading</div>' +
      '<div style="font-size:12px;color:var(--text-muted);line-height:1.6;max-width:320px">' +
      'The vocabulary database is still loading. Please try again in a moment.' +
      '</div>' +
      '<div style="display:flex;gap:8px;justify-content:center;margin-top:4px">' +
      '<button class="btn btn-sm" id="uncovered-goback-btn" type="button">\u2190 Back to surah list</button>' +
      '</div>' +
      '</div>';
    _quranSurahId = null;
    var $backBtn = document.getElementById('uncovered-goback-btn');
    if ($backBtn) $backBtn.onclick = goBackToSurahList;
    return;
  }

  versesContainer.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 20px;text-align:center;gap:12px">' +
    '<div style="font-size:40px">' + uiIcon('layers', true) + '</div>' +
    '<div style="font-size:15px;font-weight:600;color:var(--text);line-height:1.4">Vocabulary for this surah isn\'t available yet</div>' +
    '<div style="font-size:12px;color:var(--text-muted);line-height:1.6;max-width:320px">' +
    'Bayan is currently covering surahs 1\u2013' + maxSurah + ', with more added regularly. ' +
    'You can still read the full Quran text \u2014 vocabulary highlighting and word details will be added as coverage expands.' +
    '</div>' +
    '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px">' +
    '<button class="btn btn-sm" id="uncovered-goback-btn" type="button">\u2190 Back to surah list</button>' +
    '<button class="btn btn-sm btn-outline" id="uncovered-read-btn" type="button">Read anyway (no vocabulary)</button>' +
    '</div>' +
    '</div>';

  _quranSurahId = null;

  // Wire buttons by ID (safer than inline onclick)
  var $backBtn = document.getElementById('uncovered-goback-btn');
  if ($backBtn) $backBtn.onclick = goBackToSurahList;
  var $readBtn = document.getElementById('uncovered-read-btn');
  if ($readBtn) $readBtn.onclick = function() { _quranSurahId = surahId; openSurahForReading(surahId); };
}

// ── Back to Surah List ─────────────────────────────────────────

function goBackToSurahList() {
  if (typeof stopQuranRecitation === 'function') stopQuranRecitation();
  // ── Check if we just completed a guided surah ──
  // Capture the completion summary BEFORE clearing _quranSurahId, then render
  // the surah list, and insert the post-surah summary card AFTER the render so
  // it isn't wiped by renderSurahBrowser()'s innerHTML rebuild.
  var $completionData = null;
  if (_quranSurahId && window.__phase2 && typeof window.__phase2.getSurahCompletionSummary === 'function') {
    $completionData = window.__phase2.getSurahCompletionSummary(_quranSurahId);
    
    // Record momentum for newly encountered words
    if ($completionData && $completionData.newWords > 0 && window.__learningJourney && window.__learningJourney.recordMomentum) {
      window.__learningJourney.recordMomentum('word_learned', $completionData.newWords);
    }
  }
  
  _quranSurahId = null;
  var listEl = document.getElementById('quran-surah-list');
  var mainEl = document.getElementById('quran-main');
  if (listEl) listEl.style.display = 'block';
  if (mainEl) mainEl.style.display = 'none';
  renderSurahBrowser();
  
  // Show post-surah completion card in the surah list area.
  // Insert AFTER renderSurahBrowser so it survives the list rebuild, and
  // dedupe so repeat back-nav can't stack multiple cards.
  if ($completionData && $completionData.isGuidedSurah) {
    var $listEl = document.getElementById('quran-surah-list');
    if ($listEl) {
      var $oldCard = document.getElementById('quran-surah-complete');
      if ($oldCard && $oldCard.parentNode) $oldCard.parentNode.removeChild($oldCard);
      
      var $compCard = document.createElement('div');
      $compCard.id = 'quran-surah-complete';
      $compCard.style.cssText = 'margin-bottom:14px;padding:14px 16px;background:var(--surface2);border:1px solid var(--gold-dim);border-radius:12px;font-size:12px;line-height:1.6';
      var $nextHtml = '';
      if ($completionData.nextSurah) {
        $nextHtml = '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-light)">' +
          '<div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">Next recommendation:</div>' +
          '<button id="quran-next-guided" class="btn btn-sm" style="background:var(--gold);color:var(--on-gold);border:none;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:11px">Continue to ' + $completionData.nextSurah.name + ' →</button>' +
          '</div>';
      }
      $compCard.innerHTML = '<div style="display:flex;align-items:flex-start;gap:10px">' +
        '<span style="font-size:24px">' + uiIcon('star', true) + '</span>' +
        '<div style="flex:1">' +
        '<div style="font-weight:600;color:var(--gold);margin-bottom:6px;font-size:14px">' + $completionData.surahName + ' Complete</div>' +
        '<div style="color:var(--text-muted);font-size:11px">' +
        'You understood approximately <strong style="color:var(--gold)">' + $completionData.comprehensionBefore + '%</strong> of this surah using your current vocabulary.' +
        '</div>' +
        '<div style="margin-top:6px;color:var(--text-muted);font-size:11px">' +
        'You recognized <strong style="color:var(--gold)">' + $completionData.knownWords + '</strong> words · ' +
        'Encountered <strong>' + $completionData.newWords + '</strong> new words' +
        ($completionData.recurringRoots && $completionData.recurringRoots.length > 0
          ? ' · ' + $completionData.recurringRoots.length + ' important roots' : '') +
        '</div>' +
        $nextHtml +
        '</div></div>';
      $listEl.insertBefore($compCard, $listEl.firstChild);
      
      // Wire next guided surah button
      var $nextBtn = document.getElementById('quran-next-guided');
      if ($nextBtn && $completionData.nextSurah) {
        $nextBtn.onclick = function() {
          if (typeof openSurahForReading === 'function') {
            openSurahForReading($completionData.nextSurah.surahId);
          }
        };
      }
    }
  }
}

// ── Event Wiring ───────────────────────────────────────────────

function wireQuranEvents() {
  var backBtn = document.getElementById('quran-back-to-list');
  if (backBtn) {
    backBtn.onclick = goBackToSurahList;
  }
  wireReaderControls();
}

// ── Reading Options (Arabic text size, word meanings) ──────────
// Remembered on this device.

var READER_SIZES = [24, 28, 32, 38]; // px
var READER_DEFAULT_SIZE = 1;
var READER_PREFS_KEY = 'bayan_reader_prefs';

function _loadReaderPrefs() {
  var prefs = { size: READER_DEFAULT_SIZE, meanings: false };
  try {
    var saved = JSON.parse(localStorage.getItem(READER_PREFS_KEY) || '{}');
    if (saved.size >= 0 && saved.size < READER_SIZES.length) prefs.size = saved.size;
    prefs.meanings = saved.meanings === true;
  } catch (e) { /* corrupt or unavailable storage: use defaults */ }
  return prefs;
}

function _applyReaderPrefs(prefs) {
  var main = document.getElementById('quran-main');
  if (!main) return;
  main.style.setProperty('--reader-arabic-size', READER_SIZES[prefs.size] + 'px');
  main.classList.toggle('show-glosses', prefs.meanings);
  var down = document.getElementById('reader-size-down');
  var up = document.getElementById('reader-size-up');
  var meanings = document.getElementById('reader-meanings');
  if (down) down.disabled = prefs.size === 0;
  if (up) up.disabled = prefs.size === READER_SIZES.length - 1;
  if (meanings) meanings.setAttribute('aria-pressed', prefs.meanings ? 'true' : 'false');
}

function _setReaderPrefs(prefs) {
  _applyReaderPrefs(prefs);
  try { localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* non-critical */ }
}

function wireReaderControls() {
  var prefs = _loadReaderPrefs();
  _applyReaderPrefs(prefs);
  var down = document.getElementById('reader-size-down');
  var up = document.getElementById('reader-size-up');
  var meanings = document.getElementById('reader-meanings');
  var listen = document.getElementById('reader-listen');
  if (listen) listen.onclick = toggleSurahRecitation;
  if (typeof wireQuranPlayerOptions === 'function') wireQuranPlayerOptions();
  if (down) down.onclick = function () {
    prefs.size = Math.max(0, prefs.size - 1); _setReaderPrefs(prefs);
  };
  if (up) up.onclick = function () {
    prefs.size = Math.min(READER_SIZES.length - 1, prefs.size + 1); _setReaderPrefs(prefs);
  };
  if (meanings) meanings.onclick = function () {
    prefs.meanings = !prefs.meanings; _setReaderPrefs(prefs);
  };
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
