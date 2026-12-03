// quran-view.js — Quran tab entry, uncovered-surah message, back to list
// Shares the reading state declared in js/ui/quran.js.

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
            $quranPreviewHtml = '<div class="quran-encourage-card" id="quran-guided-preview" style="margin-bottom:14px;padding:12px 16px;background:var(--surface2);border:1px solid var(--gold-dim);border-radius:10px;font-size:13px;line-height:1.6">' +
              '<div style="display:flex;align-items:flex-start;gap:10px">' +
              '<span style="font-size:22px">' + uiIcon('book-open', true) + '</span>' +
              '<div style="flex:1">' +
              '<div style="font-weight:600;color:var(--gold);margin-bottom:4px;font-size:13px">Next Guided Reading: ' + $gPreview.surahName + '</div>' +
              '<div style="color:var(--text-muted);font-size:13px">' +
              'You\'ll encounter <strong style="color:var(--gold)">' + $gPreview.knownWords + '</strong> words you already know' +
              ($gPreview.newWords > 0 ? ' · <strong style="color:var(--text)">' + $gPreview.newWords + ' new words</strong>' : '') +
              $recurringHtml +
              '</div>' +
              '<div style="margin-top:6px;display:flex;gap:8px">' +
              '<span style="font-size:13px;color:var(--green)">' + uiIcon('trend') + 'Estimated comprehension: ' + $gPreview.estimatedComprehension + '%</span>' +
              '<span style="font-size:13px;color:var(--text-muted)">⏱️ ~' + $gPreview.estMinutes + ' min</span>' +
              '</div>' +
              '<button class="btn btn-sm" id="quran-guided-start" type="button" style="margin-top:8px;background:var(--gold);color:var(--on-gold);border:none;padding:6px 16px;border-radius:6px;cursor:pointer;font-size:13px">Start reading →</button>' +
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
      $encouragementCard = '<div class="quran-encourage-card" id="quran-encourage-card" style="margin-bottom:14px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;font-size:13px;color:var(--text-muted);line-height:1.5;display:flex;align-items:center;gap:8px">' +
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
      '<div style="font-size: 13px; color: var(--text-muted); line-height: 1.6; max-width: 300px; margin: 0 auto">' +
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
      '<div style="font-size:13px;color:var(--text-muted);line-height:1.6;max-width:320px">' +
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
    '<div style="font-size:13px;color:var(--text-muted);line-height:1.6;max-width:320px">' +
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
      $compCard.style.cssText = 'margin-bottom:14px;padding:14px 16px;background:var(--surface2);border:1px solid var(--gold-dim);border-radius:12px;font-size:13px;line-height:1.6';
      var $nextHtml = '';
      if ($completionData.nextSurah) {
        $nextHtml = '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border-light)">' +
          '<div style="font-size:13px;color:var(--text-muted);margin-bottom:4px">Next recommendation:</div>' +
          '<button id="quran-next-guided" class="btn btn-sm" style="background:var(--gold);color:var(--on-gold);border:none;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:13px">Continue to ' + $completionData.nextSurah.name + ' →</button>' +
          '</div>';
      }
      $compCard.innerHTML = '<div style="display:flex;align-items:flex-start;gap:10px">' +
        '<span style="font-size:24px">' + uiIcon('star', true) + '</span>' +
        '<div style="flex:1">' +
        '<div style="font-weight:600;color:var(--gold);margin-bottom:6px;font-size:14px">' + $completionData.surahName + ' Complete</div>' +
        '<div style="color:var(--text-muted);font-size:13px">' +
        'You understood approximately <strong style="color:var(--gold)">' + $completionData.comprehensionBefore + '%</strong> of this surah using your current vocabulary.' +
        '</div>' +
        '<div style="margin-top:6px;color:var(--text-muted);font-size:13px">' +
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
