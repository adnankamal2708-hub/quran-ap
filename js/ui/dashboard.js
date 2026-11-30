// ═══════════════════════════════════════════════════════════════
// dashboard.js — Home
//
// renderDashboard() gathers the learner's data once (dashboard-data.js),
// builds each section in order and wires the taps (dashboard-wiring.js):
//   1. Greeting                     (dashboard-cards.js)
//   2. Up next — the one primary action (dashboard-up-next.js)
//   3. Today's ayah and My path     (filled by their own modules)
//   4. % of the Quran headline      (dashboard-progress-cards.js)
//   5. Today's goal                 (dashboard-progress-cards.js)
//   6. Track rows                   (dashboard-progress-cards.js)
//   7. Review row                   (dashboard-cards.js)
//   8. Continue Reading             (dashboard-cards.js)
//   9. One recommendation           (dashboard-cards.js)
//  10. How to use Bayan
// ═══════════════════════════════════════════════════════════════

// Where a Home stat tap goes: Profile has the full stats, but a guest's
// Profile is the sign-in screen, so guests go to Practice, which shows them.
function dashboardStatsView() {
  var user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user && window.__auth && typeof window.__auth.getCurrentUser === 'function') user = window.__auth.getCurrentUser();
  return user ? 'profile' : 'review-center';
}

// Home's entrance (cards fading in, the % ring counting up) plays on the
// first visit of a session only: Home is opened many times a day.
var _dbIntroPlayed = false;

function renderDashboard() {
  try {
    var grid = document.getElementById('dashboard-grid');
    if (!grid) return;

    // Invalidate DOM cache to prevent stale references from re-renders
    if (typeof DOM === 'object' && DOM.invalidateCache) DOM.invalidateCache();

    var s = _dashboardState();
    var h = _dbGreetingHtml(s);
    _dbTrackNext(s);
    h += _dbUpNextHtml(s);
    // Today's ayah: filled by daily-ayah-ui.js once its index loads
    h += '<div id="db-daily-ayah" hidden></div>';
    // My path: filled by my-path-card.js
    h += '<div id="db-my-path" hidden></div>';
    h += _dbHeadlineHtml(s);
    h += _dbGoalHtml(s);
    h += _dbTrackRowsHtml(s);
    h += _dbReviewPromptHtml(s);
    h += _dbReadingHtml(s);
    h += _dbRecommendationHtml(s);
    // How to use Bayan, always at the end
    h += '<button class="btn btn-outline db-help-btn" id="db-help" type="button">' + uiIcon('help-circle') + t('home.help') + '</button>';

    grid.innerHTML = h;
    var playIntro = !_dbIntroPlayed;
    _dbIntroPlayed = true;
    grid.classList.toggle('db-intro', playIntro);
    if (typeof renderDailyAyahCard === 'function') renderDailyAyahCard(document.getElementById('db-daily-ayah'));
    if (typeof renderMyPathCard === 'function') renderMyPathCard(document.getElementById('db-my-path'));

    _wireDashboard(s);

    var headline = document.getElementById('db-comp-headline');
    if (playIntro && headline && typeof animateDashboardComprehension === 'function') {
      animateDashboardComprehension(headline, s.comprehensionPct, false);
    }

    // ── Update external displays ──
    if (typeof updateStatsDisplay === 'function') updateStatsDisplay();
    if (typeof updateReviewBanner === 'function') updateReviewBanner();
  } catch (e) {
    if (window.__diag) {
      window.__diag.catchError('Dashboard', 'renderDashboard', 'js/ui/dashboard.js', e);
    } else {
      console.error('[dashboard] renderDashboard error:', e);
    }
    var grid2 = document.getElementById('dashboard-grid');
    if (grid2) grid2.innerHTML = '<div class="db-error">' + uiIcon('alert-triangle') + 'We encountered an issue loading the dashboard. <button class="btn btn-sm mt-10" onclick="window.location.reload()">Reload</button></div>';
  }
}
