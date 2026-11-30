// ═══════════════════════════════════════════════════════════════
// review-center-wiring.js — what each Review screen card does when tapped
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// EVENT WIRING
// ═══════════════════════════════════════════════════════════════

function wireReviewCenterEvents($data) {
  if (!$data) $data = gatherReviewCenterData();

  // Safe helper
  function $wire(id, fn) {
    var $el = document.getElementById(id);
    if (!$el) return;
    $el.onclick = fn;
    $el.onkeydown = function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    };
  }

  // ── Stats bar clicks ──
  $wire('rc-stat-due', function() {
    if ($data.dueCount > 0 && typeof startReview === 'function') startReview();
    else if (typeof switchView === 'function') switchView('learn');
  });
  $wire('rc-stat-mastered', function() {
    if (typeof switchView === 'function') switchView('profile');
  });

  // ── Review Mode cards ──
  // Silent-no-op guard: startReview()/startMixedReview() return early on an empty
  // queue, so at zero data the mode cards used to do nothing on click — a genuine
  // "looks broken" bug. Now they give feedback and land somewhere useful instead.
  function $withReviews(action) {
    if ($data.dueCount > 0 && typeof action === 'function') { action(); return; }
    var $newUser = $data.masteredCount === 0 && $data.totalReviews === 0;
    var $msg = $newUser
      ? 'Complete your first lesson to unlock reviews'
      : 'No reviews due right now — your queue is clear';
    _rcToast($msg);
    // Stay on Practice; a new learner goes to Learn to start a lesson
    if ($newUser && typeof switchView === 'function') switchView('tracks');
  }
  function _rcToast(msg) {
    if (window.__ux && typeof window.__ux.showToast === 'function') window.__ux.showToast(msg, 'info');
  }
  $wire('rc-mode-quick', function() {
    $withReviews(function() {
      if (typeof toggleQuickMode === 'function') toggleQuickMode();
      if (typeof startReview === 'function') startReview();
    });
  });
  $wire('rc-mode-root', function() {
    // The root list (or its upgrade prompt), not the first root's lesson
    if (typeof openRootList === 'function') openRootList();
  });
  $wire('rc-mode-mixed', function() {
    $withReviews(function() {
      if (typeof startMixedReview === 'function') startMixedReview();
    });
  });

  // ── Drills and tests ──
  $wire('rc-drill-spot', function() {
    if (typeof startWordDrill === 'function') startWordDrill('spot', document.getElementById('rc-drill-host'));
  });
  $wire('rc-drill-listen', function() {
    if (typeof startWordDrill === 'function') startWordDrill('listen', document.getElementById('rc-drill-host'));
  });
  $wire('rc-drill-build', function() {
    if (typeof startWordDrill === 'function') startWordDrill('build', document.getElementById('rc-drill-host'));
  });
  $wire('rc-qaida-review', function() {
    if (typeof startWordDrill === 'function') startWordDrill('qaida-review', document.getElementById('rc-qaida-host'));
  });
  $wire('rc-salah-review', function() {
    if (typeof startWordDrill === 'function') startWordDrill('salah-review', document.getElementById('rc-salah-host'));
  });
  $wire('rc-drill-letters', function() {
    if (typeof startWordDrill === 'function') startWordDrill('letters', document.getElementById('rc-drill-host'));
  });
  $wire('rc-tajweed-review', function() {
    _rcStartTajweedReview(document.getElementById('rc-tajweed-host'));
  });
  $wire('rc-drill-verses', function() {
    if (typeof startTajweedVersePractice === 'function') startTajweedVersePractice();
  });
  $wire('rc-test-words', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest(WORDS_TRACK_ID);
  });
  $wire('rc-test-qaida', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest('qaida');
  });
  $wire('rc-test-tajweed', function() {
    if (typeof startPlacementTest === 'function') startPlacementTest('tajweed');
  });

  // ── Start review buttons ──
  $wire('rc-start-srs', function() {
    if (typeof startReview === 'function') startReview();
  });

  // ── Review roots ──
  $wire('rc-review-roots', function() {
    if (typeof goToRootFamily === 'function') goToRootFamily();
  });

  // ── Word preview items: click to navigate to the word ──
  var $wordItems = document.querySelectorAll('.rc-clickable[data-word-id]');
  for (var $wi = 0; $wi < $wordItems.length; $wi++) {
    (function($el) {
      var $wordId = $el.getAttribute('data-word-id');
      $el.onclick = function() {
        // Try to navigate to the word in learn mode
        if (typeof window.__navigateToWord === 'function' && $wordId) {
          var $word = typeof findWordById === 'function' ? findWordById($wordId) : null;
          if ($word) {
            window.__navigateToWord($word);
          }
        }
      };
      $el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $el.onclick(); }
      };
    })($wordItems[$wi]);
  }

  // ── Root items: click to navigate to root family ──
  var $rootItems = document.querySelectorAll('.rc-clickable[data-root]');
  for (var $ri = 0; $ri < $rootItems.length; $ri++) {
    (function($el) {
      var $rootKey = $el.getAttribute('data-root');
      $el.onclick = function() {
        if (typeof goToRootFamily === 'function' && $rootKey) {
          goToRootFamily($rootKey);
        }
      };
      $el.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $el.onclick(); }
      };
    })($rootItems[$ri]);
  }
}
