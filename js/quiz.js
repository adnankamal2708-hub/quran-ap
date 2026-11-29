// ═══════════════════════════════════════════════════════════════
// quiz.js — Quiz Module
// Quiz state management and question flow
// ═══════════════════════════════════════════════════════════════

/** @type {Array} Shuffled word list for the current quiz session */
let quizWords = [];

/** @type {number} Current question index */
let quizIndex = 0;

/** @type {number} Number of correct answers */
let quizCorrect = 0;

/** @type {number} Total questions answered */
let quizTotal = 0;

/** @type {boolean} Whether the current question has been answered */
let quizAnswered = false;

/** @type {boolean} Whether the quiz has finished (prevent re-init) */
let quizFinished = false;

/** @type {?Object} The verse of the current verse fill-in question, else null */
let quizVerse = null;

/** @type {?Object} The current tiles question, else null */
let quizTiles = null;

/** @type {Object<string, boolean>} Words already rated for review this quiz (a word can be asked twice) */
let quizRated = {};

/**
 * Initialize a new quiz session with shuffled words.
 * If the quiz is already in progress and hasn't finished, preserve state.
 */
function initQuiz() {
  // Cancel any pending auto-navigation timer from a previous quiz completion
  if (window.__autoNavTimer) {
    clearTimeout(window.__autoNavTimer);
    window.__autoNavTimer = null;
  }

  // Preserve quiz state if already in progress and not finished
  if (quizWords.length > 0 && !quizFinished && quizIndex < quizWords.length) {
    // If we already have a question displayed, just make sure it's visible
    var currentWord = quizWords[quizIndex % quizWords.length];
    if (currentWord) {
      // Quiz is mid-progress — show current question
      showQuizQ();
      return;
    }
  }

  var lessonWords = getActiveLessonWords();
  if (!lessonWords || lessonWords.length === 0) {
    quizWords = [];
    quizIndex = 0;
    quizCorrect = 0;
    quizTotal = 0;
    quizAnswered = false;
    quizFinished = true;
    var wordEl = DOM.get('quiz-word');
    if (wordEl) wordEl.innerHTML = uiIcon('layers', true);
    var optionsEl = DOM.get('quiz-options');
    if (optionsEl) optionsEl.innerHTML = '<div class="quiz-empty">No words available for quiz.</div>';
    DOM.get('quiz-score-display').textContent = '';
    return;
  }

  quizWords = typeof buildQuizRounds === 'function'
    ? buildQuizRounds(lessonWords, QUIZ_LENGTHS[getQuizLength()], shuffleArray)
    : shuffleArray(lessonWords);
  quizRated = {};
  if (typeof preloadQuizVerses === 'function') preloadQuizVerses(quizWords);
  if (typeof preloadQuizTiles === 'function') preloadQuizTiles(quizWords);
  quizIndex = 0;
  quizCorrect = 0;
  quizTotal = 0;
  quizAnswered = false;
  quizFinished = false;
  DOM.get('quiz-score-display').textContent = '';
  showQuizQ();
}

/**
 * Show the current quiz question.
 */
function showQuizQ() {
  quizAnswered = false;
  DOM.get('btn-next-quiz').style.display = 'none';
  DOM.get('quiz-feedback').textContent = '';

  var wordIndex = quizIndex % quizWords.length;
  var currentWord = quizWords[wordIndex];
  var progressEl = DOM.get('quiz-progress');
  if (progressEl) progressEl.textContent = 'Question ' + (quizIndex + 1) + ' of ' + quizWords.length;
  var verseQ = typeof buildQuizVerseQuestion === 'function' ? buildQuizVerseQuestion(currentWord, quizIndex, quizWords) : null;
  quizVerse = verseQ ? verseQ.verse : null;
  quizTiles = typeof buildQuizTilesQuestion === 'function' ? buildQuizTilesQuestion(currentWord, quizIndex) : null;
  if (verseQ) renderQuizVerseQuestion(currentWord, verseQ);
  else if (quizTiles) renderQuizTilesQuestion(currentWord, quizTiles);
  else renderQuizQuestion(currentWord, ALL_WORDS);
}

/**
 * Handle a quiz answer selection.
 */
function answerQuiz(btn, chosen, correct, wordId) {
  // Record quiz result for adaptive analysis
  if (typeof recordQuizResult === 'function' && !quizRated[wordId]) {
    recordQuizResult(wordId, chosen === correct);
  }
  
  if (quizAnswered) return;
  quizAnswered = true;
  quizTotal++;

  var allOpts = document.querySelectorAll('.quiz-opt');
  for (var i = 0; i < allOpts.length; i++) {
    allOpts[i].disabled = true;
    allOpts[i].setAttribute('aria-disabled', 'true');
  }

  var feedback = DOM.get('quiz-feedback');

  // Build relationship context for quiz feedback
  var relContext = '';
  var currentWord = null;
  for (var wi = 0; wi < quizWords.length; wi++) {
    if (quizWords[wi].id === wordId) { currentWord = quizWords[wi]; break; }
  }
  if (currentWord) {
    var relParts = [];
    if (currentWord.root && currentWord.root !== '\u2014') {
      relParts.push('Root: ' + currentWord.root);
    }
    if (currentWord.type) {
      relParts.push('Type: ' + currentWord.type);
    }
    var quizCount = typeof getQuranCount === 'function' ? getQuranCount(currentWord) : null;
    if (quizCount) {
      relParts.push('Appears ' + quizCount.toLocaleString() + ' times');
    }
    var quizRank = typeof getQuranRank === 'function' ? getQuranRank(currentWord) : null;
    if (quizRank) {
      relParts.push('Rank: #' + quizRank.rank);
    }
    var quizSurahs = typeof getIndexedSurahCount === 'function' ? getIndexedSurahCount(currentWord) : 0;
    if (quizSurahs) {
      relParts.push('In ' + quizSurahs + ' surah' + (quizSurahs !== 1 ? 's' : ''));
    }
    if (relParts.length > 0) {
      relContext = '<div class="quiz-rel-context">' + relParts.join(' \u00B7 ') + '</div>';
    }
  }

  if (chosen === correct) {
    btn.classList.add('correct');
    quizCorrect++;
    if (!quizRated[wordId]) rateSRSWord(wordId, 2);
    feedback.innerHTML = '\u2713 Correct' + relContext;
    feedback.style.color = 'var(--green)';
  } else {
    btn.classList.add('wrong');
    if (!quizRated[wordId]) rateSRSWord(wordId, 0);
    // Highlight correct button using data-correct attribute to avoid textContent collision
    for (var bi = 0; bi < allOpts.length; bi++) {
      if (allOpts[bi].getAttribute('data-correct') === 'true') allOpts[bi].classList.add('correct');
    }
    feedback.innerHTML = '\u2717 Answer: ' + correct + relContext;
    feedback.style.color = 'var(--red)';
  }

  quizRated[wordId] = true;
  if (quizVerse) showQuizVerseAnswer(quizVerse);
  if (quizTiles) showQuizTilesAnswer(quizTiles, chosen === correct);

  updateQuizScoreDisplay(quizCorrect, quizTotal);
  DOM.get('btn-next-quiz').style.display = 'inline-block';
  updateStatsDisplay();
}

/**
 * Show quiz completion feedback with educational milestone messages for Foundation Course.
 */
function renderQuizCompletion(score, total) {
  var pct = total > 0 ? Math.round((score / total) * 100) : 0;
  DOM.get('quiz-word').innerHTML = uiIcon('celebration', true);
  DOM.get('quiz-options').innerHTML = '';
  var feedback = DOM.get('quiz-feedback');
  var mode = (typeof getOrganizationMode === 'function' ? getOrganizationMode() : 'lesson');
  
  // Build educational milestone message for Foundation Course
  var milestoneHtml = '';
  var milestoneMsg = '';
  if (mode === FOUNDATION_MODE && typeof getFoundationMilestoneMessage === 'function') {
    milestoneMsg = getFoundationMilestoneMessage();
  }
  
  // More specific celebration based on actual learned content (Part 4)
  var $coverage = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
  var $compPct = $coverage ? $coverage.estimatedComprehension || 0 : 0;
  var $masteredCount = 0;
  if (window.__srs && window.__srs.getStats) {
    var $st = window.__srs.getStats();
    $masteredCount = $st.mastered || 0;
  }
  
  // Build specific celebration message
  var celebrationDetails = '';
  if (mode === FOUNDATION_MODE && typeof getFoundationLessonCount === 'function') {
    var $fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
    var $fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
    var $fPct = $fTotal > 0 ? Math.round(($fCompleted / $fTotal) * 100) : 0;
    
    if ($fTotal > 0) {
      if ($fCompleted === 1) {
        celebrationDetails = 'First lesson complete. You now understand some of the Quran\'s most frequent words. ' +
          'Your first review will be ready soon. Returning when it\'s ready will strengthen today\'s learning.';
      } else if ($fPct >= 50) {
        celebrationDetails = 'Halfway through the Foundation Course. You have learned ' + $fCompleted + ' of ' + $fTotal + ' lessons.';
      } else if ($fCompleted >= $fTotal) {
        celebrationDetails = 'Foundation complete. You now understand ' + $compPct + '% of Quranic vocabulary.';
      } else {
        celebrationDetails = 'Lesson ' + $fCompleted + ' of ' + $fTotal + ' complete. ' + $compPct + '% Quran comprehension so far.';
      }
    }
  }
  
  if (milestoneMsg && milestoneMsg.message) {
    milestoneHtml = '<div class="quiz-milestone">' +
      '<span class="quiz-milestone-icon">' + dataIcon(milestoneMsg.icon || 'leaf', true) + '</span>' +
      '<span class="quiz-milestone-text">' + milestoneMsg.message + '</span>' +
      '</div>';
  } else if (celebrationDetails) {
    milestoneHtml = '<div class="quiz-milestone">' +
      '<span class="quiz-milestone-icon">' + uiIcon('chart', true) + '</span>' +
      '<span class="quiz-milestone-text">' + celebrationDetails + '</span>' +
      '</div>';
  }
  
  // Educational feedback based on score
  var msg = '';
  if (pct >= 90) {
    msg = 'You know these words well. Reviewing them over the coming days will make them stick.';
  } else if (pct >= 80) {
    msg = 'Most words are solid in your memory.';
  } else if (pct >= 60) {
    msg = 'Good effort \u2014 review the words you missed to strengthen your recall.';
  } else {
    msg = "Each attempt builds stronger memory. Review the lesson words and try again.";
  }
  
  // Record lesson completion in momentum for all modes (Part 6)
  if (typeof getOrganizationMode === 'function') {
    if (window.__learningJourney && window.__learningJourney.recordMomentum) {
      window.__learningJourney.recordMomentum('lesson_completed', 1);
    }
  }

  // Track lesson completed for analytics
  if (window.__feedback && typeof window.__feedback.trackEvent === 'function') {
    var $event = 'lesson_completed';
    var $mode = typeof getOrganizationMode === 'function' ? getOrganizationMode() : 'lesson';
    if ($mode === 'foundation') {
      var $fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
      var $fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
      $event = $fCompleted >= $fTotal ? 'foundation_completed' : 'lesson_completed';
    }
    window.__feedback.trackEvent($event, { mode: $mode, pct: pct });
  }
  
  feedback.innerHTML = '<div class="quiz-result-line">Done · ' + pct + '% \u2014 ' + msg + '</div>' + milestoneHtml;
  feedback.style.color = '';
  DOM.get('btn-next-quiz').style.display = 'none';
}

/**
 * Update the quiz score display.
 */
function updateQuizScoreDisplay(correct, total) {
  DOM.get('stat-score').textContent = total > 0 ? Math.round((correct / total) * 100) + '%' : '\u2014';
  DOM.get('quiz-score-display').textContent = correct + '/' + total + ' correct';
}

/**
 * Advance to the next quiz question or show completion.
 * When quiz is complete, check if the lesson should be marked as passed.
 * On pass, auto-navigate to next lesson after celebration pause.
 */
function nextQuiz() {
  quizIndex++;
  if (quizIndex >= quizWords.length) {
    renderQuizCompletion(quizCorrect, quizTotal);
    updateStatsDisplay();

    // Check if quiz should be completed (>60% = pass)
    var pct = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 0;
    if (pct >= 60) {
      // Check current mode
      var mode = (typeof getOrganizationMode === 'function' ? getOrganizationMode() : 'lesson');
      
      if (mode === FOUNDATION_MODE) {
        // Mark this foundation lesson as completed
        var hadLesson = !isFoundationLessonCompleted(activeLessonIndex);
        completeFoundationLesson(activeLessonIndex);
        
        // R4+R5: Check for milestone celebrations after completing a foundation lesson
        if (hadLesson) {
          if (typeof checkForLessonCompletionCelebration === 'function') {
            checkForLessonCompletionCelebration(activeLessonIndex);
          }
          
          // R5: Show surah connection info after lesson completion
          var surahImprovements = typeof getSurahsImprovedByFoundationLesson === 'function' 
            ? getSurahsImprovedByFoundationLesson(activeLessonIndex) : [];
          if (surahImprovements && surahImprovements.length > 0 && typeof showSurahConnectionToast === 'function') {
            showSurahConnectionToast(surahImprovements);
          }

          // Post-lesson sign-in prompt for guest users (first lesson only, non-blocking)
          if (typeof window.__ux !== 'undefined' && typeof window.__ux.showPostLessonSignInPrompt === 'function') {
            window.__ux.showPostLessonSignInPrompt();
          }
        }
      } else if (mode === 'surah') {
        // Mark this surah as completed
        var activeSurahId = getActiveSurahId ? getActiveSurahId() : null;
        if (activeSurahId) {
          completeSurah(activeSurahId);
        }
      } else {
        // Mark this lesson as completed
        var hadLessonStd = !isLessonCompleted(activeLessonIndex);
        completeLesson(activeLessonIndex);
        
        if (hadLessonStd && typeof checkForLessonCompletionCelebration === 'function') {
          checkForLessonCompletionCelebration(activeLessonIndex);
        }
        
        // Show surah connection after lesson completion
        if (hadLessonStd && typeof getSurahsImprovedByLesson === 'function') {
          var surahImprovements = getSurahsImprovedByLesson(activeLessonIndex);
          if (surahImprovements && surahImprovements.length > 0 && typeof showSurahConnectionToast === 'function') {
            showSurahConnectionToast(surahImprovements);
          }
        }

        // Post-lesson sign-in prompt for guest users (first lesson only, non-blocking)
        if (hadLessonStd && typeof window.__ux !== 'undefined' && typeof window.__ux.showPostLessonSignInPrompt === 'function') {
          window.__ux.showPostLessonSignInPrompt();
        }
      }
      
      // Update lesson/surah/foundation display
      if (typeof updateLessonProgressDisplay === 'function') {
        updateLessonProgressDisplay();
      }
      
      // Auto-navigate to next item after brief celebration pause
      var autoNavTimer = setTimeout(function() {
        // Only navigate if user is still on the quiz view
        if (typeof currentView !== 'undefined' && currentView === 'quiz') {
          if (mode === FOUNDATION_MODE) {
            var fNext = getNextIncompleteFoundationLesson();
            if (fNext < getFoundationLessonCount() && fNext !== activeLessonIndex) {
              if (typeof goToFoundationLesson === 'function') {
                goToFoundationLesson(fNext);
              }
            }
          } else if (mode === 'surah') {
            var surahIds = typeof getSurahsWithVocabulary === 'function' ? getSurahsWithVocabulary() : [];
            var curIdx = surahIds.indexOf(activeSurahId);
            if (curIdx >= 0 && curIdx < surahIds.length - 1 && typeof goToSurah === 'function') {
              goToSurah(surahIds[curIdx + 1]);
            }
          } else {
            var nextIncomplete = getNextIncompleteLesson();
            if (nextIncomplete < getLessonCount() && nextIncomplete !== activeLessonIndex) {
              if (typeof goToLesson === 'function') {
                goToLesson(nextIncomplete);
              }
            }
          }
        }
      }, 3000);
      // Store timer so it can be cancelled if user navigates away
      window.__autoNavTimer = autoNavTimer;
    }
  } else {
    showQuizQ();
  }
}

/** Starts the quiz over, e.g. after the learner picks another length. */
function restartQuiz() {
  quizWords = [];
  initQuiz();
}

/**
 * Wired handle for quiz answer clicks (called from UI events).
 */
function handleQuizAnswer(btn, chosen, correct, wordId) {
  answerQuiz(btn, chosen, correct, wordId);
}
