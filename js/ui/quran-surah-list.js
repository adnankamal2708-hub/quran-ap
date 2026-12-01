// quran-surah-list.js — surah list, search, and opening a surah
// Shares the reading state declared in js/ui/quran.js.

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
