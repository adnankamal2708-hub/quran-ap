// quran-ayahs.js — draws a surah's verses and handles taps on them
// Shares the reading state declared in js/ui/quran.js.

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
