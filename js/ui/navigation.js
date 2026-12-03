// ═══════════════════════════════════════════════════════════════
// navigation.js — View Switching & Route Management
// Extracted from monolithic app.js for modular maintainability.
// ═══════════════════════════════════════════════════════════════

// ── View State ────────────────────────────────────────────────

let currentView = 'learn';

/** @type {boolean} Re-entrant guard to prevent race conditions from rapid tab clicks */
let _switchingView = false;

/** @type {boolean} Ensures online event listener is only registered once */
let _onlineSyncSetup = false;

// ── View Switching ─────────────────────────────────────────────

function switchView(viewName, options) {
  // Re-entrant guard: prevent race conditions from rapid tab clicks
  if (_switchingView) return;
  _switchingView = true;
  try {
    _switchViewCore(viewName, options);
  } finally {
    // A renderer or route callback can throw; never let that freeze navigation.
    _switchingView = false;
  }
}

function _switchViewCore(viewName, options) {
  // Validate route in development mode
  if (window.__validation) {
    window.__validation.onRouteChange(viewName);
  }

  // Clear any pending quiz auto-navigation timer when user switches views
  if (window.__autoNavTimer) {
    clearTimeout(window.__autoNavTimer);
    window.__autoNavTimer = null;
  }

  // Leaving the Tajweed screen some other way than its back button, or Practice
  // once Tajweed is out (its Due today card): release the microphone.
  var holdsMic = currentView === 'tajweed-lesson' || (currentView === 'review-center' &&
    typeof isTrackReleased === 'function' && isTrackReleased('tajweed'));
  if (holdsMic && viewName !== currentView && typeof stopTajweedPractice === 'function') {
    stopTajweedPractice();
  }

  currentView = viewName;
  setView(viewName);
  
  // ── Force active tab state to match currentView ──
  // This ensures the bottom-nav highlight is always in sync regardless
  // of any state issues in setView() or other view-switching paths.
  _updateActiveTab(viewName, options && options.navContext);
  
  // Apply progressive disclosure (show/hide advanced features based on progress)
  if (window.__ux && typeof window.__ux.applyProgressiveDisclosure === 'function') {
    window.__ux.applyProgressiveDisclosure();
  }
  
  // Render view content — each wrapped with existence check
  if (viewName === 'dashboard') {
    if (typeof renderDashboard === 'function') renderDashboard();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderDashboard() not found');
  }
  if (viewName === 'tracks') {
    if (typeof renderTracks === 'function') renderTracks();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderTracks() not found');
  }
  if (viewName === 'track') {
    if (typeof renderTrackPath === 'function') renderTrackPath(options && options.trackId);
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderTrackPath() not found');
  }
  if (viewName === 'daily-ayah') {
    if (typeof renderDailyAyah === 'function') renderDailyAyah();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderDailyAyah() not found');
  }
  if (viewName === 'word-by-word') {
    if (typeof renderWordByWord === 'function') renderWordByWord();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderWordByWord() not found');
  }
  if (viewName === 'quran-map') {
    if (typeof renderQuranMap === 'function') renderQuranMap();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderQuranMap() not found');
  }
  if (viewName === 'pattern-lesson') {
    if (typeof renderPatternLesson === 'function') renderPatternLesson();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderPatternLesson() not found');
  }
  if (viewName === 'root-lesson') {
    if (typeof renderRootLesson === 'function') renderRootLesson();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderRootLesson() not found');
  }
  if (viewName === 'qaida-lesson') {
    if (typeof renderQaidaLesson === 'function') renderQaidaLesson();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderQaidaLesson() not found');
  }
  if (viewName === 'salah-lesson') {
    if (typeof renderSalahLesson === 'function') renderSalahLesson();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderSalahLesson() not found');
  }
  if (viewName === 'my-path-check') {
    if (typeof renderMyPathCheck === 'function') renderMyPathCheck();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderMyPathCheck() not found');
  }
  if (viewName === 'my-path') {
    if (typeof renderMyPath === 'function') renderMyPath();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderMyPath() not found');
  }
  if (viewName === 'tajweed-lesson') {
    if (typeof renderTajweedLesson === 'function') renderTajweedLesson();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderTajweedLesson() not found');
  }
  if (viewName === 'test') {
    if (typeof renderPlacementTest === 'function') renderPlacementTest();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderPlacementTest() not found');
  }
  if (viewName === 'learn') {
    if (typeof window.__learnScreen !== 'undefined' && window.__learnScreen.render) {
      window.__learnScreen.render();
    }
    if (typeof updateReviewBanner === 'function') updateReviewBanner();
    if (typeof updateLessonProgressDisplay === 'function') updateLessonProgressDisplay();
  }
  if (viewName === 'quiz') {
    if (typeof initQuiz === 'function') initQuiz();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'initQuiz() not found');
  }
  if (viewName === 'list') {
    if (typeof renderWordList === 'function') renderWordList();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderWordList() not found');
  }

  if (viewName === 'profile') {
    if (window.__profileUI && typeof window.__profileUI.renderFullProfile === 'function') {
      window.__profileUI.renderFullProfile();
    } else if (typeof renderProfileView === 'function') {
      renderProfileView();
    } else {
      // Defensive fallback: if neither render function is available,
      // show an inline loading state so the profile is never blank.
      // This handles race conditions during module initialization.
      var profileView = document.getElementById('view-profile');
      if (profileView) {
        var hasContent = false;
        for (var pci = 0; pci < profileView.children.length; pci++) {
          if (profileView.children[pci].id !== 'profile-skeleton' &&
              profileView.children[pci].style.display !== 'none') {
            hasContent = true;
            break;
          }
        }
        if (!hasContent) {
          // Show the skeleton as a loading indicator
          var skeleton = document.getElementById('profile-skeleton');
          if (skeleton) skeleton.classList.add('active');
        }
      }
      if (window.__diag) {
        window.__diag.warn('App', 'switchView', 'renderProfileView() not found');
      }
    }
  }
  if (viewName === 'explorer') {
    if (typeof renderExplorer === 'function') renderExplorer();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderExplorer() not found');
  }
  if (viewName === 'quran') {
    if (typeof renderQuran === 'function') renderQuran();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderQuran() not found');
  }
  if (viewName === 'review-center') {
    if (typeof renderReviewCenter === 'function') renderReviewCenter();
    else if (window.__diag) window.__diag.warn('App', 'switchView', 'renderReviewCenter() not found');
  }
  
  // The guest sign-up notice appears once a first lesson is finished
  if (typeof updateGuestNotice === 'function' && typeof getCurrentUser === 'function') {
    updateGuestNotice(getCurrentUser());
  }

  // Show contextual tooltips for first-time users after view renders
  // (showContextualTooltips decides whether this learner should get them)
  if (window.__ux && typeof window.__ux.showContextualTooltips === 'function') {
    // A tip belongs to one screen: close the last screen's tips now
    if (typeof window.__ux.closeTooltips === 'function') window.__ux.closeTooltips();
    // Delay slightly to let the view render first
    setTimeout(function() {
      window.__ux.showContextualTooltips(viewName);
    }, 600);
  }
  
  if (document.activeElement) document.activeElement.blur();
}

/**
 * Force-update the bottom navigation active tab to match the current view.
 * This is called by switchView() after setView() to ensure the tab highlight
 * always matches the visible page, regardless of any state issues.
 */
function _updateActiveTab(viewName, navContext) {
  // Map view names to their corresponding nav tab IDs
  var tabMap = {
    dashboard: 'tab-home',
    'daily-ayah': 'tab-home',
    tracks: 'tab-learn',
    track: 'tab-learn',
    'root-lesson': 'tab-learn',
    'pattern-lesson': 'tab-learn',
    'qaida-lesson': 'tab-learn',
    'salah-lesson': 'tab-learn',
    'my-path-check': 'tab-home',
    'my-path': 'tab-home',
    'tajweed-lesson': 'tab-learn',
    learn: 'tab-learn',
    quiz: 'tab-learn',
    list: 'tab-learn',
    explorer: 'tab-learn',
    'review-center': 'tab-practice',
    test: 'tab-practice',
    quran: 'tab-quran',
    'quran-map': 'tab-quran',
    'word-by-word': 'tab-quran',
    profile: 'tab-profile',
  };
  
  var navTabs = document.querySelectorAll('.nav-tab');
  for (var ti = 0; ti < navTabs.length; ti++) {
    navTabs[ti].classList.remove('active');
    navTabs[ti].removeAttribute('aria-current');
  }
  
  // Keep the originating tab selected when a protected tab routes a guest
  // to sign-in. The auth view is still the active content view, while the
  // bottom navigation preserves the user's Profile context.
  var tabId = tabMap[navContext] || tabMap[viewName];
  if (tabId) {
    var tabEl = document.getElementById(tabId);
    if (tabEl) {
      tabEl.classList.add('active');
      tabEl.setAttribute('aria-current', 'page');
    }
  }
  
  // Update the sliding indicator position
  if (typeof positionNavIndicator === 'function') positionNavIndicator();
}

// ── Lesson Navigation Helpers ──────────────────────────────────

/** Navigate to a specific Foundation Course lesson. */
function goToFoundationLesson(lessonIndex, wordIndex) {
  if (lessonIndex < 0 || lessonIndex >= getFoundationLessonCount()) return;
  if (getOrganizationMode() !== FOUNDATION_MODE) {
    setOrganizationMode(FOUNDATION_MODE);
    setActiveSurahId(null);
  }
  if (!isFoundationLessonUnlocked(lessonIndex) && lessonIndex !== activeLessonIndex) {
    return;
  }
  activeLessonIndex = lessonIndex;
  setCurrentFoundationLesson(lessonIndex);
  currentWord = (wordIndex !== undefined && wordIndex >= 0) ? wordIndex : 0;
  reviewMode = false;
  
  // Track lesson started for analytics
  if (window.__feedback && typeof window.__feedback.trackEvent === 'function') {
    window.__feedback.trackEvent('lesson_started', { mode: 'foundation', lessonIndex: lessonIndex });
  }
  
  switchView('learn');
  updateWordCard();
  updateLessonProgressDisplay();
}

/** Navigate to a specific surah. Optional wordIndex to jump to a specific word. */
function goToSurah(surahId, wordIndex) {
  if (!surahId || !SURAH_INFO[surahId]) return;
  setOrganizationMode('surah');
  setActiveSurahId(surahId);
  activeLessonIndex = 0;
  currentWord = (wordIndex !== undefined && wordIndex >= 0) ? wordIndex : 0;
  reviewMode = false;
  switchView('learn');
  updateWordCard();
}

/** Switch back to lesson mode */
function goToLessonMode() {
  setOrganizationMode('lesson');
  setActiveSurahId(null);
  activeLessonIndex = getCurrentLessonIndex();
  currentWord = 0;
  reviewMode = false;
  switchView('learn');
  updateWordCard();
}

/** Navigate to a specific standard lesson. */
function goToLesson(lessonIndex, wordIndex) {
  if (lessonIndex < 0 || lessonIndex >= getLessonCount()) return;
  if (getOrganizationMode() !== 'lesson') {
    setOrganizationMode('lesson');
    setActiveSurahId(null);
  }
  if (!isLessonUnlocked(lessonIndex) && lessonIndex !== activeLessonIndex) {
    return;
  }
  activeLessonIndex = lessonIndex;
  setCurrentLesson(lessonIndex);
  currentWord = (wordIndex !== undefined && wordIndex >= 0) ? wordIndex : 0;
  reviewMode = false;
  
  // Track lesson started for analytics
  if (window.__feedback && typeof window.__feedback.trackEvent === 'function') {
    window.__feedback.trackEvent('lesson_started', { mode: 'lesson', lessonIndex: lessonIndex });
  }
  
  switchView('learn');
  updateWordCard();
  updateLessonProgressDisplay();
}

/** Navigate to the next incomplete lesson (Continue Learning) */
function continueLearning() {
  if (getOrganizationMode() === FOUNDATION_MODE) {
    var foundationNext = getNextIncompleteFoundationLesson();
    goToFoundationLesson(foundationNext);
    return;
  }
  var next = getNextIncompleteLesson();
  goToLesson(next);
}

// ── Learning Path Navigation Functions ─────────────────────────

/** Navigate to a root family for study. */
function goToRootFamily(rootKey) {
  if (!rootKey) {
    var families = typeof getRootFamilyLessons === 'function' ? getRootFamilyLessons() : [];
    if (families.length === 0) return;
    rootKey = families[0].root;
  }
  setOrganizationMode('root-family');
  setActiveSurahId(null);
  
  if (typeof setCurrentRootFamily === 'function') {
    setCurrentRootFamily(rootKey);
  }
  
  var rootFamilyWords = typeof getRootFamilyWords === 'function' ? getRootFamilyWords(rootKey) : [];
  activeLessonIndex = 0;
  currentWord = 0;
  reviewMode = false;
  switchView('learn');
  updateWordCard();
  updateLessonProgressDisplay();
}

/** Navigate to a difficulty level for study. */
function goToDifficultyLevel(level) {
  if (!level || level < 1) level = 1;
  if (level > 5) level = 5;
  
  setOrganizationMode('difficulty');
  setActiveSurahId(null);
  
  if (typeof setCurrentDifficulty === 'function') {
    setCurrentDifficulty(level);
  }
  
  activeLessonIndex = level - 1; // Use 0-based index
  currentWord = 0;
  reviewMode = false;
  switchView('learn');
  updateWordCard();
  updateLessonProgressDisplay();
}

/** Navigate to the dashboard view. */
function goToDashboard() {
  switchView('dashboard');
}

// ── Surah Selector Populator ───────────────────────────────────

function populateSurahSelector() {
  var select = DOM.get('surah-select');
  if (!select) return;
  
  // Clear existing options
  while (select.options.length > 0) {
    select.remove(0);
  }
  
  // Base options
  var lessonOpt = document.createElement('option');
  lessonOpt.value = 'lesson';
  lessonOpt.textContent = 'Lessons (sequential)';
  select.appendChild(lessonOpt);
  
  var foundationOpt = document.createElement('option');
  foundationOpt.value = 'foundation';
  foundationOpt.textContent = 'Foundation Course (frequency)';
  select.appendChild(foundationOpt);
  
  // Get surah IDs that have vocabulary
  var surahIds = getSurahsWithVocabulary();
  if (surahIds.length === 0) return;
  
  // Add a separator option
  var separator = document.createElement('option');
  separator.disabled = true;
  separator.textContent = '─── Surahs ───';
  select.appendChild(separator);
  
  // Add surah option for "Surah mode"
  var surahModeOpt = document.createElement('option');
  surahModeOpt.value = 'surah';
  surahModeOpt.textContent = 'Surah Mode (by surah)';
  select.appendChild(surahModeOpt);
  
  // Add a second separator
  var separator2 = document.createElement('option');
  separator2.disabled = true;
  separator2.textContent = '─── Individual Surahs ───';
  select.appendChild(separator2);
  
  // Add each surah with vocabulary
  for (var i = 0; i < surahIds.length; i++) {
    var sid = surahIds[i];
    var info = getSurahInfo(sid);
    if (!info) continue;
    var opt = document.createElement('option');
    opt.value = sid;
    opt.textContent = sid + '. ' + info.name + ' — ' + info.english;
    select.appendChild(opt);
  }

  // Rebuilding the options resets the selection to the first option, so restore
  // it to match the current learning track (Foundation Course by default).
  select.value = getOrganizationMode() === FOUNDATION_MODE ? 'foundation' : 'lesson';
}

// ── Window Bridge ──────────────────────────────────────────────

window.__getCurrentWord = getCurrentWord;

window.__navigateToWordIndex = function (idx) {
  var count = getActiveLessonWordCount();
  if (count === 0) return;
  currentWord = Math.min(idx, count - 1);
  reviewMode = false;
  switchView('learn');
  updateWordCard();
};

// Bridge for explorer to navigate to a word in learn mode
window.__navigateToWord = function (w) {
  if (!w) return;
  // Try to find the word in active words
  var activeWords = typeof getActiveLessonWords === 'function' ? getActiveLessonWords() : [];
  var idx = activeWords.indexOf(w);
  if (idx >= 0) {
    window.__navigateToWordIndex(idx);
    return;
  }
  // Fallback: try canonical words
  var canonicalWords = typeof getCanonicalWords === 'function' ? getCanonicalWords() : [];
  var cidx = canonicalWords.indexOf(w);
  if (cidx >= 0) {
    var wordLesson = Math.floor(cidx / WORDS_PER_LESSON);
    var wordInLesson = cidx % WORDS_PER_LESSON;
    if (wordLesson >= 0 && typeof goToLesson === 'function') {
      goToLesson(wordLesson, wordInLesson);
    }
  }
};

// ── Surah Coverage Validation ──────────────────────────────────

/**
 * Validate that the loaded vocabulary covers enough surahs.
 * Warns in the console if coverage seems incomplete.
 */
function validateSurahCoverage() {
  if (!ALL_WORDS || ALL_WORDS.length === 0) {
    console.warn('[app] ⚠ No vocabulary data loaded! Check that data bundle was built correctly.');
    return;
  }

  var surahIds = typeof getSurahsWithVocabulary === 'function' ? getSurahsWithVocabulary() : [];
  
  if (surahIds.length < 30) {
    console.warn('[app] ⚠ Only ' + surahIds.length + ' surahs detected with vocabulary (expected 70+). ' +
      'Surahs may be missing. Run \'node build.js\' and verify all data files exist in js/data/.');
  }

  var minSurah = Math.min.apply(null, surahIds);
  var maxSurah = Math.max.apply(null, surahIds);
  var missingMidSurahs = [];
  for (var si = 41; si <= 80; si++) {
    if (surahIds.indexOf(si) < 0) {
      missingMidSurahs.push(si);
    }
  }
  if (missingMidSurahs.length > 0) {
    console.warn('[app] ⚠ Missing surahs ' + missingMidSurahs.slice(0, 10).join(', ') +
      (missingMidSurahs.length > 10 ? ' (+' + (missingMidSurahs.length - 10) + ' more)' : '') +
      '. Check that the corresponding words-surah-NN-*.js files exist and have surahId set.');
  }

  window.__DEV__ && console.log('[app] ✓ Vocabulary coverage: ' + ALL_WORDS.length + ' words across ' +
    surahIds.length + ' surahs (1-' + maxSurah + ').');
}

// ── Online Sync Setup ──────────────────────────────────────────

/**
 * Auto-sync pending changes when coming back online.
 * Only registers the event listener once, preventing duplicate listeners
 * from multiple init() calls or hot-reload scenarios.
 */
function setupOnlineSync() {
  if (_onlineSyncSetup) return;
  _onlineSyncSetup = true;
  
  window.addEventListener('online', function () {
    var user = getCurrentUser();
    if (user && window.__sync) {
      if (window.__sync.hasPending && window.__sync.hasPending()) {
        window.__DEV__ && console.log('[app] Back online — syncing pending changes...');
        window.__sync.fullSync(user.uid);
      }
    }
  });
}

// ── Premium Live-Update Re-render ──────────────────────────────
// When premium status changes (e.g. the webhook writes to Firestore after
// a purchase, detected live by premium.js's onSnapshot listener), re-render
// whatever view is currently active so gated UI elements refresh in place
// without a full page reload or navigation.

/** Re-render the currently active view using the same render functions switchView() uses. */
function rerenderCurrentView() {
  var viewName = currentView;
  if (viewName === 'dashboard') {
    if (typeof renderDashboard === 'function') renderDashboard();
  }
  if (viewName === 'tracks') {
    if (typeof renderTracks === 'function') renderTracks();
  }
  if (viewName === 'track') {
    if (typeof renderTrackPath === 'function') renderTrackPath();
  }
  if (viewName === 'learn') {
    if (typeof window.__learnScreen !== 'undefined' && window.__learnScreen.render) {
      window.__learnScreen.render();
    }
    if (typeof updateReviewBanner === 'function') updateReviewBanner();
    if (typeof updateLessonProgressDisplay === 'function') updateLessonProgressDisplay();
    // Re-render the word card too — it holds the premium-gated relationship
    // sections (and their locked/empty states). Without this, a live premium
    // change leaves a stale "Word Relationships — Upgrade to Premium" locked
    // panel on screen in the Learn tab until the user manually navigates.
    if (typeof updateWordCard === 'function') updateWordCard();
  }
  if (viewName === 'quiz') {
    if (typeof initQuiz === 'function') initQuiz();
  }
  if (viewName === 'list') {
    if (typeof renderWordList === 'function') renderWordList();
  }
  if (viewName === 'profile') {
    if (window.__profileUI && typeof window.__profileUI.renderFullProfile === 'function') {
      window.__profileUI.renderFullProfile();
    } else if (typeof renderProfileView === 'function') {
      renderProfileView();
    }
  }
  if (viewName === 'explorer') {
    if (typeof renderExplorer === 'function') renderExplorer();
  }
  if (viewName === 'quran') {
    if (typeof renderQuran === 'function') renderQuran();
  }
  if (viewName === 'review-center') {
    if (typeof renderReviewCenter === 'function') renderReviewCenter();
  }
}

// Register the single cross-module premium-change subscriber. premium.js
// loads earlier in the bundle, so window.__premium is available here.
if (window.__premium && typeof window.__premium.onChange === 'function') {
  window.__premium.onChange(function () {
    rerenderCurrentView();
  });
}
