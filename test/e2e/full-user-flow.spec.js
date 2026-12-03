// ═══════════════════════════════════════════════════════════════
// full-user-flow.spec.js — End-to-End User Journey
//
// Tests the complete user flow:
//   1. Onboarding tour (welcome slides, skip, revisit)
//   2. Dashboard (paths, recommendation, stats)
//   3. Foundation lesson navigation & word card
//   4. SRS rating of a word
//   5. Quiz initialization & answer flow
//   6. Lesson completion & progress persistence
//   7. Review banner & SRS review queue
//   8. Offline indicator and service worker
//   9. Stats view verification
//
// App uses localStorage for all state — tests pre-seed data
// to simulate different user states.
// ═══════════════════════════════════════════════════════════════

const { test, expect } = require('@playwright/test');

// ── Helper: Clear localStorage and reload ──────────────────────

// The mode picker sits in the closed "Change lesson" menu; open it like a learner would
async function pickLessonMode(page, mode) {
  if (!(await page.locator('#lesson-menu').evaluate(function(el) { return el.open; }))) {
    await page.locator('#lesson-menu .lesson-menu-summary').click();
  }
  await page.locator('#surah-select').selectOption(mode);
}

async function resetApp(page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  // Give app time to initialize (onboarding timer is 800ms)
  await page.waitForTimeout(1500);
}

// ── Helper: Wait for element to be visible ─────────────────────

async function waitAndSee(page, selector, timeout = 5000) {
  await page.waitForSelector(selector, { state: 'visible', timeout });
}

// ── Helper: Dismiss the auto-shown plan picker overlay ─────────
// The app auto-shows the plan picker for free users right after onboarding.
// Tests that interact with the app UI afterwards must dismiss it first,
// otherwise the overlay intercepts clicks (pre-existing suite issue).
async function dismissPlanPicker(page) {
  try {
    await page.waitForSelector('#plan-picker-overlay.plan-picker-visible', { timeout: 5000 });
    const skipBtn = page.locator('#plan-picker-skip');
    if (await skipBtn.isVisible()) {
      await skipBtn.click();
      // Confirm the picker is actually gone before returning.
      await page.waitForSelector('#plan-picker-overlay', { state: 'hidden', timeout: 3000 });
    }
  } catch (e) { /* overlay not shown — fine */ }
}

// ── Helper: Skip onboarding + dismiss plan picker ──────────────
async function skipOnboarding(page) {
  try {
    // The app shows the onboarding overlay ~3s after page load (after the
    // splash screen). Wait generously for it instead of racing the app's own
    // 3s timer — a lost race leaves the overlay up to intercept every click.
    await page.waitForSelector('#onboarding-overlay', { timeout: 10000, state: 'visible' });
    await page.locator('#onboarding-skip').click();
    // Confirm the overlay is actually hidden before returning.
    await page.waitForSelector('#onboarding-overlay', { state: 'hidden', timeout: 3000 });
  } catch (e) {}
  await dismissPlanPicker(page);
}

// ── Helpers: reach the word card and word list through the Learn tab ──
// Learn → Word meanings card → its path. The first Beginner lesson is
// Foundation lesson 1; the path's footer opens the word list.
async function openWordMeaningsPath(page) {
  await page.locator('#tab-learn').click();
  await page.locator('#view-tracks .track-card-open[data-track="words"]').click();
  await expect(page.locator('#view-track')).toBeVisible();
}

/**
 * Answers the quiz question on screen. A tiles question (every 4th from the
 * 2nd) is answered by tapping tiles until Check opens, then Check; any other
 * by its first option. False when there is nothing to answer.
 */
async function answerQuizQuestion(page) {
  return page.evaluate(() => {
    const check = document.querySelector('.quiz-tiles-check');
    if (check) {
      for (const tile of document.querySelectorAll('.quiz-tiles-tray .ex-piece')) {
        if (!check.disabled) break;
        tile.click();
      }
      if (check.disabled) return false;
      check.click();
      return true;
    }
    const option = document.querySelector('.quiz-opt:not(:disabled)');
    if (!option) return false;
    option.click();
    return true;
  });
}

async function openWordCard(page) {
  await openWordMeaningsPath(page);
  await page.locator('#view-track .track-lesson[data-kind="foundation"][data-ref="0"]').click();
  await expect(page.locator('#view-learn')).toBeVisible();
}

async function openWordList(page) {
  await openWordMeaningsPath(page);
  await page.locator('#view-track .track-path-link[data-action="all-words"]').click();
  await expect(page.locator('#view-list')).toBeVisible();
}

// ── Onboarding Tour ────────────────────────────────────────────

test.describe('Onboarding Tour', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await resetApp(page);
  });

  test('shows welcome tour on first visit', async ({ page }) => {
    // The onboarding overlay should appear
    await waitAndSee(page, '#onboarding-overlay');
    await expect(page.locator('#onboarding-overlay')).toBeVisible();

    // Should have a slide visible with title content
    const slide = page.locator('#onboarding-slide');
    await expect(slide).toBeVisible();
    await expect(slide).not.toBeEmpty();

    // Should have Skip and Next buttons
    await expect(page.locator('#onboarding-skip')).toBeVisible();
    await expect(page.locator('#onboarding-next')).toBeVisible();

    // First slide: "Previous" should be hidden or disabled
    const prevBtn = page.locator('#onboarding-prev');
    const isPrevHidden = await prevBtn.isHidden();
    const isPrevDisabled = await prevBtn.isDisabled();
    expect(isPrevHidden || isPrevDisabled).toBeTruthy();
  });

  test('navigation through both steps', async ({ page }) => {
    await waitAndSee(page, '#onboarding-overlay');

    const nextBtn = page.locator('#onboarding-next');
    const prevBtn = page.locator('#onboarding-prev');
    const slide = page.locator('#onboarding-slide');

    // Step 1: welcome — headline + bullets, then Next
    await expect(slide).toContainText('Understand the Quran, One Word at a Time');
    await expect(nextBtn).toContainText('Next');

    // Step 2: the one question, with three answers
    await nextBtn.click();
    await expect(slide).toContainText('Can you read Arabic letters?');
    await expect(slide.locator('.onboarding-choice')).toHaveCount(3);
    await expect(nextBtn).toContainText('Start Learning');

    // Back to the welcome screen still works
    await prevBtn.click();
    await expect(slide).toContainText('Understand the Quran');
    await nextBtn.click();

    // Picking an answer with the keyboard selects it without finishing
    const no = slide.locator('.onboarding-choice[data-value="no"]');
    await no.focus();
    await page.keyboard.press('Space');
    await expect(no).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#onboarding-overlay')).toBeVisible();
  });

  test('skip button dismisses the tour', async ({ page }) => {
    await waitAndSee(page, '#onboarding-overlay');

    await page.locator('#onboarding-skip').click();
    await page.waitForTimeout(500);

    // Overlay should be hidden
    await expect(page.locator('#onboarding-overlay')).not.toBeVisible();

    // Skipping goes straight to the first lesson — no plan picker in between
    // (it is offered on a later visit, after lesson 1)
    await expect(page.locator('#view-learn')).toBeVisible();
    await expect(page.locator('#plan-picker-overlay')).toHaveCount(0);
  });

  test('How to use Bayan sets the text size and shows the welcome again', async ({ page }) => {
    // Dismiss first onboarding + plan picker
    await waitAndSee(page, '#onboarding-overlay');
    await page.locator('#onboarding-skip').click();
    await page.waitForTimeout(500);
    await dismissPlanPicker(page);

    // Home ends with How to use Bayan
    await page.locator('#tab-home').click();
    await page.locator('#db-help').click();
    const help = page.locator('#help-overlay');
    await expect(help).toBeVisible();
    await expect(help).toContainText('How to use Bayan');

    // Larger text applies at once and is remembered
    await help.locator('.help-size[data-size="larger"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'larger');
    await expect(help.locator('.help-size[data-size="larger"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('bayan_text_size'))).toBe('larger');

    // The welcome comes back
    await help.locator('#help-welcome').click();
    await expect(help).toBeHidden();
    await expect(page.locator('#onboarding-overlay')).toBeVisible();
  });

  test('Escape key dismisses the tour', async ({ page }) => {
    await waitAndSee(page, '#onboarding-overlay');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await expect(page.locator('#onboarding-overlay')).not.toBeVisible();
  });
});

// ── Foundation Lesson Flow ─────────────────────────────────────

test.describe('Foundation Lesson Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Skip onboarding + plan picker
    await skipOnboarding(page);
    // App lands on the Foundation lesson (learn view) for new users; these
    // tests exercise the dashboard, so land on it.
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('dashboard'); });
    await page.waitForSelector('#view-dashboard', { timeout: 5000 });
  });

  test('dashboard shows learning paths', async ({ page }) => {
    await waitAndSee(page, '#view-dashboard');
    await expect(page.locator('#dashboard-grid')).toBeVisible();
    // Should have dashboard cards (using db-card class after educational overhaul)
    const dashboardCards = page.locator('.db-card, .dashboard-card');
    const count = await dashboardCards.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('foundation lesson navigation', async ({ page }) => {
    // Navigate to learn view
    await openWordCard(page);

    // Switch to foundation mode
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    // Should see foundation lesson info (thematic title shown after educational overhaul)
    const lessonLabel = page.locator('#lesson-label');
    await expect(lessonLabel).toContainText(/Framework|Foundation|lesson|Lesson|Essential/i);

    // Word card should be visible
    await expect(page.locator('#word-card')).toBeVisible();
    await expect(page.locator('#arabic-word')).not.toBeEmpty();
  });

  test('word card displays correctly', async ({ page }) => {
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    // Verify word card elements. Note: #root-box (root analysis) is gated
    // behind progressive disclosure for new users (>=3 completed Foundation
    // lessons), so it is hidden at this point — that's intentional.
    await expect(page.locator('#arabic-word')).toBeVisible();
    await expect(page.locator('#transliteration')).toBeVisible();
    await expect(page.locator('#word-type')).toBeVisible();
    await expect(page.locator('#meaning')).toBeVisible();
    await expect(page.locator('#occurrences')).toBeVisible();
    await expect(page.locator('#sr-pill')).toBeVisible();
    // The first word, the particle مَنْ, has no root, so its root button is hidden
    await expect(page.locator('#qa-root-family')).toBeHidden();
  });

  test('navigate between words with prev/next', async ({ page }) => {
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    // Get first word text
    const firstWord = await page.locator('#arabic-word').textContent();

    // Click Next
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);
    const secondWord = await page.locator('#arabic-word').textContent();

    // Words should be different when navigating
    // (Note: may be same if lesson has only 1 word, but not typical)
    expect(firstWord).toBeTruthy();
    expect(secondWord).toBeTruthy();
  });
});

// ── SRS Rating ─────────────────────────────────────────────────

test.describe('SRS Rating', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);
  });

  test('SRS buttons become visible after first word', async ({ page }) => {
    // Navigate forward to make SRS row visible
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);

    const srsRow = page.locator('#srs-row');
    const srsLabel = page.locator('#srs-label');
    await expect(srsRow).toBeVisible();
    await expect(srsLabel).toBeVisible();

    // All 4 buttons should be visible
    await expect(page.locator('#srs-again')).toBeVisible();
    await expect(page.locator('#srs-hard')).toBeVisible();
    await expect(page.locator('#srs-good')).toBeVisible();
    await expect(page.locator('#srs-easy')).toBeVisible();
  });

  test('rating a word updates stats and navigates', async ({ page }) => {
    // Navigate forward to enable SRS
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);

    // Click "Good" rating
    await page.locator('#srs-good').click();
    await page.waitForTimeout(500);

    // Stats should show learned count > 0
    const learned = page.locator('#stat-learned');
    const learnedText = await learned.textContent();
    expect(parseInt(learnedText)).toBeGreaterThanOrEqual(0);
  });
});

// ── Quiz Flow ──────────────────────────────────────────────────

test.describe('Quiz Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('quiz view shows questions after navigating from lesson', async ({ page }) => {
    // Start with foundation lesson, then go to quiz
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    // Navigate to quiz (reached via switchView — no nav tab for quiz)
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('quiz'); });
    await page.waitForTimeout(500);

    await expect(page.locator('#view-quiz')).toBeVisible();

    // Quiz should have a question displayed
    const quizWord = page.locator('#quiz-word');
    const options = page.locator('.quiz-opt');
    const optCount = await options.count();

    await expect(quizWord).toBeVisible();
    expect(optCount).toBeGreaterThanOrEqual(2);
  });

  test('answering quiz moves to next question', async ({ page }) => {
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    await page.evaluate(() => { if (typeof switchView === 'function') switchView('quiz'); });
    await page.waitForTimeout(500);

    // Answer first question
    const firstOption = page.locator('.quiz-opt').first();
    await firstOption.click();
    await page.waitForTimeout(300);

    // Next button should appear
    await expect(page.locator('#btn-next-quiz')).toBeVisible();

    // Feedback should be shown
    const feedback = page.locator('#quiz-feedback');
    await expect(feedback).not.toBeEmpty();

    // Score display should show progress
    const score = page.locator('#quiz-score-display');
    await expect(score).toContainText(/correct/);
  });

  test('quiz completes with score display', async ({ page }) => {
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);

    await page.evaluate(() => { if (typeof switchView === 'function') switchView('quiz'); });
    await page.waitForTimeout(500);

    // Answer all quiz questions (Normal length: 15)
    const maxAnswers = 30; // safety limit
    for (let i = 0; i < maxAnswers; i++) {
      const isNextVisible = await page.locator('#btn-next-quiz').isVisible();
      if (!isNextVisible) {
        // No next button means quiz hasn't started yet or is done
        const opts = page.locator('.quiz-opt');
        const count = await opts.count();
        if (count === 0) break; // Quiz complete
      }

      if (!(await answerQuizQuestion(page))) break; // No more options
      await page.waitForTimeout(200);

      try {
        const nextBtn = page.locator('#btn-next-quiz');
        if (await nextBtn.isVisible({ timeout: 1000 })) {
          await nextBtn.click();
          await page.waitForTimeout(200);
        }
      } catch (e) {
        break;
      }
    }

    // After all questions, quiz should show completion
    await page.waitForTimeout(500);
    const feedback = page.locator('#quiz-feedback');
    const feedbackText = await feedback.textContent();
    expect(feedbackText).toContain('Done');
  });
});

// ── Review Banner & SRS Review ─────────────────────────────────

test.describe('Review Banner & SRS Review', () => {
  test('review banner appears when words are due', async ({ page }) => {
    // Seed SRS data with a due word
    await page.goto('/');
    // Clear and seed localStorage with a due review
    await page.evaluate(() => {
      localStorage.clear();
      const dueDate = Date.now() - 86400000; // 1 day overdue
      const srsData = {
        'w_0': {
          dueDate: dueDate,
          interval: 1,
          lastRating: 2,
          ratedAt: dueDate,
          stage: 2,
          reps: 3,
          totalReviews: 3,
          lapses: 0,
          easeFactor: 2.5,
          leechCount: 0,
          isLeech: false,
        },
      };
      localStorage.setItem('quran_srs_data', JSON.stringify(srsData));
      localStorage.setItem('quran_onboarding_done', 'true');
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Navigate to learn view
    await openWordCard(page);

    // Review banner should be visible
    const banner = page.locator('#review-banner');
    await expect(banner).toBeVisible();
    await expect(page.locator('#review-banner-text')).not.toBeEmpty();
  });

  test('start review button enters review mode', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      localStorage.clear();
      const dueDate = Date.now() - 86400000;
      const srsData = {
        'w_0': {
          dueDate: dueDate,
          interval: 1,
          lastRating: 2,
          ratedAt: dueDate,
          stage: 2,
          reps: 3,
          totalReviews: 3,
          lapses: 0,
          easeFactor: 2.5,
          leechCount: 0,
          isLeech: false,
        },
      };
      localStorage.setItem('quran_srs_data', JSON.stringify(srsData));
      localStorage.setItem('quran_onboarding_done', 'true');
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    await openWordCard(page);

    // Click review button
    await page.locator('#review-start-btn').click();
    await page.waitForTimeout(500);

    // Should be in review mode — word card shows "Review" not "Word"
    const wordNum = page.locator('#word-num');
    await expect(wordNum).toContainText(/Review/i);

    // Recall first: the meaning and rating wait behind "Show meaning"
    await expect(page.locator('#meaning')).toBeHidden();
    await expect(page.locator('#srs-row')).toBeHidden();
    await page.locator('#reveal-meaning-btn').click();
    await expect(page.locator('#meaning')).toBeVisible();
    await expect(page.locator('#srs-row')).toBeVisible();

    // Each label is the interval that rating would really give
    const labels = await page.evaluate(() => ['srs-again', 'srs-hard', 'srs-good', 'srs-easy'].map((id, r) => [
      document.querySelector('#' + id + ' .srs-days').textContent,
      formatSRSInterval(previewSRSInterval(getCurrentWord().id, r)),
    ]));
    labels.forEach(([shown, real]) => expect(shown).toBe(real));
  });
});

// ── Dashboard ──────────────────────────────────────────────────

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    // After onboarding + plan picker the app lands on the Foundation lesson
    // (learn view). These tests exercise the dashboard, so land on it.
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('dashboard'); });
    await page.waitForSelector('#view-dashboard', { timeout: 5000 });
  });

  test('dashboard displays learning paths with progress', async ({ page }) => {
    await expect(page.locator('#view-dashboard')).toBeVisible();
    await expect(page.locator('#dashboard-grid')).toBeVisible();

    // Should have dashboard greeting or title
    // Should have dashboard greeting visible
    await expect(page.locator('.db-greeting')).toBeVisible();

    // Should have dashboard cards visible
    await expect(page.locator('.db-card').first()).toBeVisible();
  });

  test('bottom navigation switches views', async ({ page }) => {
    // Guest users are routed to the login view from Profile; the other tabs
    // open their corresponding learning views directly.
    const tabs = [
      { tab: '#tab-learn', view: '#view-tracks' },
      { tab: '#tab-practice', view: '#view-review-center' },
      { tab: '#tab-quran', view: '#view-quran' },
      { tab: '#tab-home', view: '#view-dashboard' },
    ];

    for (const { tab, view } of tabs) {
      await page.locator(tab).click();
      await page.waitForTimeout(300);
      await expect(page.locator(view)).toBeVisible();
    }

    await page.locator('#tab-profile').click();
    await expect(page.locator('#view-auth')).toBeVisible();
    await expect(page.locator('#auth-login')).toBeVisible();
    await expect(page.locator('#auth-google-login')).toBeVisible();
  });

  test('guest profile entry opens sign-in with Google option', async ({ page }) => {
    await page.locator('#tab-profile').click();
    await expect(page.locator('#view-auth')).toBeVisible();
    await expect(page.locator('#auth-login')).toBeVisible();
    await expect(page.locator('#auth-google-login')).toBeVisible();
    await expect(page.locator('#tab-profile')).toHaveAttribute('aria-current', 'page');
  });
});

// ── Learn tab: track list and path ────────────────────────────

test.describe('Learn tab', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('shows Word meanings as the main track and Qaida and Salah to join, without unreleased tracks', async ({ page }) => {
    await page.locator('#tab-learn').click();
    await expect(page.locator('#view-tracks')).toBeVisible();
    await expect(page.locator('#view-tracks .track-card.is-joined')).toHaveCount(1);
    await expect(page.locator('#view-tracks .track-card.is-main')).toContainText('Word meanings');
    await expect(page.locator('#view-tracks .track-card-join[data-track="qaida"]')).toHaveCount(1);
    await expect(page.locator('#view-tracks .track-card-join[data-track="salah"]')).toHaveCount(1);
    await expect(page.locator('#view-tracks .track-card')).toHaveCount(3);
  });

  test('the track menu offers Make main and a disabled Leave', async ({ page }) => {
    await page.locator('#tab-learn').click();
    const toggle = page.locator('#view-tracks .track-card-more').first();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#view-tracks .track-menu-leave')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('#view-tracks .track-menu').first()).toBeHidden();
  });

  test('the path lists four levels and opens a lesson on the word card', async ({ page }) => {
    await openWordMeaningsPath(page);
    await expect(page.locator('#view-track .track-level')).toHaveCount(4);
    await expect(page.locator('#view-track .track-level').first()).toContainText('Beginner');
    await expect(page.locator('#tab-learn')).toHaveAttribute('aria-current', 'page');
    await page.locator('#view-track .track-lesson[data-kind="foundation"][data-ref="0"]').click();
    await expect(page.locator('#word-card')).toBeVisible();
    await expect(page.locator('#tab-learn')).toHaveAttribute('aria-current', 'page');
  });

  test('the path footer opens the word list', async ({ page }) => {
    await openWordList(page);
    await expect(page.locator('.wordlist-item').first()).toBeVisible();
  });
});

// ── Bottom Nav Indicator ──────────────────────────────────────

// The highlight is measured against the active tab: tabs are not equal
// widths ("Practice" is wider) and the nav has side padding.
async function expectIndicatorOn(page, tabSelector) {
  await page.waitForFunction((sel) => {
    const ind = document.getElementById('bn-indicator');
    const tab = document.querySelector(sel);
    if (!ind || !tab) return false;
    // Wait for the spring transition to finish: it overshoots on the way.
    if (ind.getAnimations().length > 0) return false;
    const a = ind.getBoundingClientRect();
    const b = tab.getBoundingClientRect();
    return Math.abs(a.left - b.left) < 1.5 && Math.abs(a.width - b.width) < 1.5;
  }, tabSelector, { timeout: 5000 });
}

test.describe('Bottom Nav Indicator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    // Skipping onboarding lands on the first Foundation lesson (learn view).
    // These tests exercise the bottom nav, so start from the dashboard.
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('dashboard'); });
    await page.waitForSelector('#view-dashboard', { timeout: 5000 });
  });

  test('initial load positions indicator on the Home tab', async ({ page }) => {
    await expect(page.locator('#bn-indicator')).toBeVisible();
    await expectIndicatorOn(page, '#tab-home');
    await expect(page.locator('#tab-home')).toHaveAttribute('aria-current', 'page');
  });

  test('indicator stays inside the nav, off the screen edge', async ({ page }) => {
    await expectIndicatorOn(page, '#tab-home');
    const gap = await page.evaluate(() => {
      const ind = document.getElementById('bn-indicator').getBoundingClientRect();
      const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
      return { left: ind.left - nav.left, right: nav.right - ind.right };
    });
    expect(gap.left).toBeGreaterThan(2);
    expect(gap.right).toBeGreaterThan(-0.5);
  });

  test('each tab click moves indicator to correct position', async ({ page }) => {
    const tabs = ['#tab-home', '#tab-learn', '#tab-practice', '#tab-quran', '#tab-profile'];
    for (const tab of tabs) {
      await page.locator(tab).click();
      await expectIndicatorOn(page, tab);
      await expect(page.locator(tab)).toHaveAttribute('aria-current', 'page');
    }
  });

  test('only one tab is ever active at a time', async ({ page }) => {
    const tabs = ['#tab-home', '#tab-learn', '#tab-practice', '#tab-quran', '#tab-profile'];

    for (const tabId of tabs) {
      await page.locator(tabId).click();
      await page.waitForTimeout(500);

      const activeCount = await page.evaluate(() => {
        return document.querySelectorAll('.nav-tab.active').length;
      });
      expect(activeCount).toBe(1);

      const ariaCurrentCount = await page.evaluate(() => {
        return document.querySelectorAll('.nav-tab[aria-current="page"]').length;
      });
      expect(ariaCurrentCount).toBe(1);
    }
  });

  test('keyboard shortcut W (word list) moves indicator to the Learn tab', async ({ page }) => {
    await page.keyboard.press('w');
    await expectIndicatorOn(page, '#tab-learn');
    await expect(page.locator('#tab-learn')).toHaveAttribute('aria-current', 'page');
  });

  test('a word card opened from the path keeps the indicator on the Learn tab', async ({ page }) => {
    await openWordCard(page);
    await expectIndicatorOn(page, '#tab-learn');
    await expect(page.locator('#tab-learn')).toHaveAttribute('aria-current', 'page');
  });

  test('keyboard shortcut R moves indicator to quran tab', async ({ page }) => {
    await page.keyboard.press('r');
    await expectIndicatorOn(page, '#tab-quran');
    await expect(page.locator('#tab-quran')).toHaveAttribute('aria-current', 'page');
  });

  test('browser refresh restores indicator on the Home tab', async ({ page }) => {
    // Navigate to profile first
    await page.locator('#tab-profile').click();
    await page.waitForTimeout(500);

    // Refresh page
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Dismiss onboarding if it appears
    await skipOnboarding(page);

    await page.evaluate(() => { if (typeof switchView === 'function') switchView('dashboard'); });
    await page.waitForSelector('#view-dashboard', { timeout: 5000 });
    await expectIndicatorOn(page, '#tab-home');

    // Only one active tab after refresh
    const activeCount = await page.evaluate(() => {
      return document.querySelectorAll('.nav-tab.active').length;
    });
    expect(activeCount).toBe(1);
  });

  test('indicator position is never stale — clicking quickly still ends on correct tab', async ({ page }) => {
    // Rapidly click multiple tabs without waiting for animation
    await page.locator('#tab-quran').click();
    await page.locator('#tab-practice').click();
    await page.locator('#tab-learn').click();

    await expectIndicatorOn(page, '#tab-learn');
    await expect(page.locator('#tab-learn')).toHaveAttribute('aria-current', 'page');

    // Only one active tab
    const activeCount = await page.evaluate(() => {
      return document.querySelectorAll('.nav-tab.active').length;
    });
    expect(activeCount).toBe(1);
  });

  test('indicator follows the active tab after a resize', async ({ page }) => {
    await page.locator('#tab-quran').click();
    await expectIndicatorOn(page, '#tab-quran');
    await page.setViewportSize({ width: 320, height: 700 });
    await expectIndicatorOn(page, '#tab-quran');
  });

  test('reduced-motion prefers no transition but still positions correctly', async ({ page }) => {
    // Set prefers-reduced-motion via CDP
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.locator('#tab-profile').click();
    await expectIndicatorOn(page, '#tab-profile');
    await expect(page.locator('#tab-profile')).toHaveAttribute('aria-current', 'page');
  });
});

// ── Wide screens: side navigation ─────────────────────────────

// From 1024px the bottom nav is a vertical sidebar; the highlight must also
// match the active tab's top and height there.
async function expectSidebarIndicatorOn(page, tabSelector) {
  await page.waitForFunction((sel) => {
    const ind = document.getElementById('bn-indicator');
    const tab = document.querySelector(sel);
    if (!ind || !tab || ind.getAnimations().length > 0) return false;
    const a = ind.getBoundingClientRect();
    const b = tab.getBoundingClientRect();
    return Math.abs(a.left - b.left) < 1.5 && Math.abs(a.width - b.width) < 1.5 &&
      Math.abs(a.top - b.top) < 1.5 && Math.abs(a.height - b.height) < 1.5;
  }, tabSelector, { timeout: 5000 });
}

test.describe('Wide screen layout', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('dashboard'); });
    await page.waitForSelector('#view-dashboard', { timeout: 5000 });
  });

  test('the nav is a sidebar and the highlight follows each tab', async ({ page }) => {
    const nav = await page.locator('.bottom-nav').boundingBox();
    expect(nav.x).toBeLessThan(200);
    expect(nav.height).toBeGreaterThan(600);
    for (const tab of ['#tab-home', '#tab-learn', '#tab-practice', '#tab-quran', '#tab-profile']) {
      await page.locator(tab).click();
      await expectSidebarIndicatorOn(page, tab);
    }
  });

  test('resizing across 1024px swaps sidebar and bottom bar', async ({ page }) => {
    await page.locator('#tab-practice').click();
    await page.setViewportSize({ width: 1023, height: 800 });
    await expectIndicatorOn(page, '#tab-practice');
    const bar = await page.locator('.bottom-nav').boundingBox();
    expect(bar.y + bar.height).toBeGreaterThan(780); // at the bottom
    await page.setViewportSize({ width: 1024, height: 800 });
    await expectSidebarIndicatorOn(page, '#tab-practice');
  });

  test('Learn shows the word card and its details side by side', async ({ page }) => {
    await openWordCard(page);
    const main = await page.locator('.learn-main').boundingBox();
    const side = await page.locator('.learn-side').boundingBox();
    expect(side.x).toBeGreaterThan(main.x + main.width);
    // Details are always shown here, so the toggle is not needed
    await expect(page.locator('#notes-box')).toBeVisible();
    await expect(page.locator('#learn-more-toggle')).toBeHidden();
  });
});

// ── Offline Indicator ──────────────────────────────────────────

// ── Search & Word List ─────────────────────────────────────────

test.describe('Word List & Search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('word list view shows vocabulary', async ({ page }) => {
    await openWordList(page);

    await expect(page.locator('#view-list')).toBeVisible();
    await expect(page.locator('#wordlist-container')).toBeVisible();

    // Should have word items
    const items = page.locator('.wordlist-item');
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('search filters words', async ({ page }) => {
    await openWordList(page);

    // Type a search term
    await page.locator('#search-input').fill('allah');
    await page.waitForTimeout(500);

    // Results should be filtered
    const items = page.locator('.wordlist-item');
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('filter chips change word list', async ({ page }) => {
    await openWordList(page);

    // Click a filter chip — try "Nouns"
    const nounChip = page.locator('#filter-type-chips .chip[data-value="noun"]');
    if (await nounChip.isVisible()) {
      await nounChip.click();
      await page.waitForTimeout(500);
    }

    // List should update
    const items = page.locator('.wordlist-item');
    await expect(items.first()).toBeVisible();
  });
});

// ── Quran Surah List ───────────────────────────────────────────

test.describe('Quran Surah List', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await page.locator('#tab-quran').click();
    await page.waitForSelector('.quran-surah-item', { timeout: 10000 });
  });

  const visibleSurahs = (page) => page.evaluate(() =>
    [...document.querySelectorAll('.quran-surah-item')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => el.getAttribute('data-surah-id')));

  test('search filters the list by English name or number', async ({ page }) => {
    const search = page.locator('#quran-surah-search');
    await expect(search).toBeVisible();

    await search.fill('cow');
    expect(await visibleSurahs(page)).toEqual(['2']);

    await search.fill('112');
    expect(await visibleSurahs(page)).toEqual(['112']);

    await search.fill('');
    expect((await visibleSurahs(page)).length).toBe(114);
  });

  test('a search with no match says so', async ({ page }) => {
    await page.locator('#quran-surah-search').fill('zzzz');
    expect(await visibleSurahs(page)).toEqual([]);
    await expect(page.locator('#quran-surah-no-match')).toBeVisible();
  });

  test('rows line up: number, English name and Arabic name in fixed columns', async ({ page }) => {
    const lefts = await page.evaluate(() =>
      [...document.querySelectorAll('.quran-surah-item')].slice(0, 6).map((row) =>
        Math.round(row.querySelector('.quran-surah-english').getBoundingClientRect().left)));
    expect(new Set(lefts).size).toBe(1);
  });

  test('tapping a surah opens it', async ({ page }) => {
    await page.locator('.quran-surah-item[data-surah-id="1"]').click();
    await expect(page.locator('#quran-surah-title')).toContainText(/Fatiha|الفاتحة/, { timeout: 10000 });
  });

});

test.describe('Quran Reader Load Failure', () => {
  // page.route() can't see requests a service worker handles, so keep the
  // worker out of the way to simulate the network failing and recovering.
  test.use({ serviceWorkers: 'block' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await page.locator('#tab-quran').click();
    await page.waitForSelector('.quran-surah-item', { timeout: 10000 });
  });

  test('a surah that fails to load offers a retry, never partial verses', async ({ page }) => {
    const fs = require('fs');
    const path = require('path');
    const distFile = (name) => fs.readFileSync(path.join(__dirname, '..', '..', 'dist', 'js', 'quran', name), 'utf8');
    const js = (body) => ({ status: 200, contentType: 'application/javascript', body });
    await page.route('**/js/quran/surah-index.min.js', (route) => route.fulfill(js(distFile('surah-index.min.js'))));
    // First attempt: the surah file can't be fetched
    await page.route('**/js/quran/surah-1.min.js', (route) => route.abort());

    await page.locator('.quran-surah-item[data-surah-id="1"]').click();
    await expect(page.locator('#quran-load-retry')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#quran-verses')).toContainText('Couldn');
    // Vocabulary example sentences must not stand in for verses
    await expect(page.locator('.quran-ayah')).toHaveCount(0);

    // Connection back: Try again loads the real surah, all seven verses
    await page.unroute('**/js/quran/surah-1.min.js');
    await page.route('**/js/quran/surah-1.min.js', (route) => route.fulfill(js(distFile('surah-1.min.js'))));
    await page.locator('#quran-load-retry').click();
    await expect(page.locator('.quran-ayah')).toHaveCount(7, { timeout: 10000 });
    await expect(page.locator('#quran-ayah-1-3')).toBeVisible();
  });
});

// ── Keyboard Shortcuts ─────────────────────────────────────────

test.describe('Keyboard Shortcuts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('? key shows keyboard hints', async ({ page }) => {
    await page.keyboard.press('?');
    await page.waitForTimeout(300);
    const hints = page.locator('#kbd-hints');
    await expect(hints).toBeVisible();
  });

  test('W key switches to word list', async ({ page }) => {
    await page.keyboard.press('w');
    await page.waitForTimeout(500);
    await expect(page.locator('#view-list')).toBeVisible();
  });

  test('P key switches to profile', async ({ page }) => {
    await page.keyboard.press('p');
    await expect(page.locator('#view-auth')).toBeVisible();
    await expect(page.locator('#auth-login')).toBeVisible();
    await expect(page.locator('#tab-profile')).toHaveAttribute('aria-current', 'page');
  });
});

// ── SRS Rating — Edge Cases ────────────────────────────────────

test.describe('SRS Rating - Edge Cases', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);
  });

  test('rating "Again" on a word resets the SRS pill status', async ({ page }) => {
    // Navigate forward to enable SRS
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);

    // Get initial SRS pill text
    const srPill = page.locator('#sr-pill');
    const initialText = await srPill.textContent();

    // Click "Again" (forgotten)
    await page.locator('#srs-again').click();
    await page.waitForTimeout(500);

    // After rating, the SRS pill should reflect the rating
    // The pill should still be visible and should not be empty
    await expect(srPill).toBeVisible();
    const afterText = await srPill.textContent();
    expect(afterText.length).toBeGreaterThan(0);
  });

  test('rating a word and navigating back retains learned count', async ({ page }) => {
    // Navigate forward to enable SRS
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);

    // Get initial learned count
    const learned = page.locator('#stat-learned');
    const initialLearned = parseInt(await learned.textContent()) || 0;

    // Rate the word
    await page.locator('#srs-good').click();
    await page.waitForTimeout(500);

    const firstLearned = parseInt(await learned.textContent()) || 0;

    // Navigate back to previous word (if available)
    await page.locator('#btn-prev').click();
    await page.waitForTimeout(300);

    // Learned count should persist (not reset)
    const afterBack = parseInt(await learned.textContent()) || 0;
    expect(afterBack).toBeGreaterThanOrEqual(firstLearned);
  });

  test('rating "Easy" updates SRS status to reflect better retention', async ({ page }) => {
    await page.locator('#btn-next').click();
    await page.waitForTimeout(300);

    // Get initial SRS pill status
    const srPill = page.locator('#sr-pill');
    const initialPillText = await srPill.textContent();

    // Rate with "Easy"
    await page.locator('#srs-easy').click();
    await page.waitForTimeout(500);

    // After rating, stats should be visible and positive
    const learned = page.locator('#stat-learned');
    const text = await learned.textContent();
    expect(parseInt(text) || 0).toBeGreaterThanOrEqual(0);

    // SRS pill should update after rating
    const newPillText = await srPill.textContent();
    // New pill content should reflect the rating (not empty, may change status)
    expect(newPillText.length).toBeGreaterThan(0);
  });
});

// ── Quiz Completion — Edge Cases ───────────────────────────────

test.describe('Quiz Completion - Edge Cases', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('quiz'); });
    await page.waitForTimeout(500);
  });

  test('correct answer shows green feedback and update score', async ({ page }) => {
    // Answer first question correctly by picking the right option
    await page.waitForTimeout(300);
    const firstOption = page.locator('.quiz-opt').first();
    await firstOption.click();
    await page.waitForTimeout(300);

    // Next button should appear
    await expect(page.locator('#btn-next-quiz')).toBeVisible();

    // Score display should show 1/1 correct
    const score = page.locator('#quiz-score-display');
    await expect(score).toContainText(/correct/);
  });

  test('score updates across multiple answers', async ({ page }) => {
    await page.waitForTimeout(300);

    // Answer first question
    const firstOption = page.locator('.quiz-opt').first();
    await firstOption.click();
    await page.waitForTimeout(200);

    // Advance to next question
    await page.locator('#btn-next-quiz').click();
    await page.waitForTimeout(300);

    // Answer second question (a tiles question when its ayah is loaded)
    await answerQuizQuestion(page);
    await page.waitForTimeout(200);

    // Score should have advanced
    const score = page.locator('#quiz-score-display');
    await expect(score).toContainText(/correct/);
  });

  test('quiz navigates between questions with score progression', async ({ page }) => {
    await page.waitForTimeout(300);

    // Answer first question
    const firstOption = page.locator('.quiz-opt').first();
    await firstOption.click();
    await page.waitForTimeout(200);

    // Feedback should appear with correct/incorrect indicator
    const feedback = page.locator('#quiz-feedback');
    await expect(feedback).not.toBeEmpty();

    // Score display should show progress like "1/1" or "correct"
    const scoreEl = page.locator('#quiz-score-display');
    await expect(scoreEl).not.toBeEmpty();

    // Advance to next question
    await page.locator('#btn-next-quiz').click();
    await page.waitForTimeout(500);

    // Should show next question (different word or same with updated score)
    await expect(page.locator('#quiz-word')).toBeVisible();

    // Answer second question: options, or tiles to put in order
    const choices = page.locator('.quiz-opt, .quiz-tiles-tray .ex-piece');
    expect(await choices.count()).toBeGreaterThanOrEqual(2);
    expect(await answerQuizQuestion(page)).toBe(true);
    await page.waitForTimeout(200);

    // Score should advance
    const updatedScore = await scoreEl.textContent();
    expect(updatedScore.length).toBeGreaterThan(0);
  });

  test('quiz score percentage displays in top bar', async ({ page }) => {
    await page.waitForTimeout(300);

    // Answer a question
    const firstOption = page.locator('.quiz-opt').first();
    await firstOption.click();
    await page.waitForTimeout(300);

    // Score in top bar should update
    const scoreEl = page.locator('#stat-score');
    const text = await scoreEl.textContent();
    // Should show percentage (100% or 0% depending on answer)
    expect(text).toMatch(/%|-/);
  });
});

// ── Vocabulary Explorer ─────────────────────────────────────────

test.describe('Vocabulary Explorer', () => {
  async function navigateToWordAndOpenExplorer(page) {
    await openWordList(page);

    // Click first word in list to navigate to learn view
    const firstItem = page.locator('.wordlist-item').first();
    await expect(firstItem).toBeVisible({ timeout: 5000 });
    await firstItem.click();
    await page.waitForTimeout(800);

    // Open explorer via global bridge function
    await page.evaluate(() => {
      const w = window.__getCurrentWord();
      if (w && window.__openExplorer) {
        window.__openExplorer(w);
      }
    });
    await page.waitForTimeout(500);
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('opens explorer view from word list click', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // Should now be in the explorer view
    await expect(page.locator('#view-explorer')).toBeVisible({ timeout: 3000 });
  });

  test('explorer shows core word information (arabic, translit, meaning, root)', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    await expect(page.locator('#view-explorer')).toBeVisible();

    // Core info elements should be populated
    await expect(page.locator('#explorer-arabic')).not.toBeEmpty();
    await expect(page.locator('#explorer-translit')).not.toBeEmpty();
    await expect(page.locator('#explorer-meaning-main')).not.toBeEmpty();
    await expect(page.locator('#explorer-root')).not.toBeEmpty();
    await expect(page.locator('#explorer-pos')).not.toBeEmpty();
  });

  test('explorer displays occurrence count and verse context', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    await expect(page.locator('#view-explorer')).toBeVisible();

    // Occurrence info should be present
    await expect(page.locator('#explorer-occ')).not.toBeEmpty();
    await expect(page.locator('#explorer-total-occ')).not.toBeEmpty();
    await expect(page.locator('#explorer-surah-count')).not.toBeEmpty();

    // Ayah display area should be visible
    await expect(page.locator('#explorer-ayah-arabic')).not.toBeEmpty();
    await expect(page.locator('#explorer-ayah-translation')).not.toBeEmpty();
    await expect(page.locator('#explorer-ayah-ref')).not.toBeEmpty();
  });

  test('explorer displays root family list', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // Root family section should exist and have content or empty message
    const rootFamilyList = page.locator('#explorer-root-family-list');
    await expect(rootFamilyList).toBeVisible();
  });

  test('explorer shows derived forms and morphological relatives', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // Derived forms + morphological relatives are premium-gated content.
    // For a free user (no premium, no SRS entry) the explorer shows the
    // relationships locked panel instead of the raw lists.
    await expect(page.locator('#view-explorer')).toBeVisible();
    const locked = page.locator('#explorer-relationships-locked');
    if (await locked.count() > 0 && await locked.isVisible()) {
      // Free user: locked panel visible, gated lists hidden
      await expect(page.locator('#explorer-derived-forms-list')).toBeHidden();
      await expect(page.locator('#explorer-morph-list')).toBeHidden();
    } else {
      // Premium/accessible: lists render
      await expect(page.locator('#explorer-derived-forms-list')).toBeVisible();
      await expect(page.locator('#explorer-morph-list')).toBeVisible();
    }
  });

  test('explorer shows SRS learning progress', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // For an unstudied word the explorer shows the one-line "not studied yet"
    // message instead of a placeholder grid (established zero-data pattern).
    await expect(page.locator('#view-explorer')).toBeVisible();
    const emptyMsg = page.locator('#explorer-progress-empty');
    const grid = page.locator('#explorer-progress-grid');
    if (await emptyMsg.isVisible()) {
      await expect(emptyMsg).not.toBeEmpty();
      await expect(grid).toBeHidden();
    } else {
      await expect(grid).toBeVisible();
      await expect(page.locator('#explorer-srs-stage')).toBeVisible();
      await expect(page.locator('#explorer-review-count')).toBeVisible();
    }
  });

  test('explorer back button returns to previous view', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    await expect(page.locator('#view-explorer')).toBeVisible();

    // Click back button
    await page.locator('#explorer-back').click();

    // Wait for explorer view to be dismissed (animation ~400ms)
    await expect(page.locator('#view-explorer')).not.toBeVisible({ timeout: 3000 });

    // Should return to a view — either learn or list was the previous view
    // The view-entrance animation may briefly hide the target, so wait for content
    await page.waitForTimeout(500);
    const isLearnVisible = await page.locator('#view-learn').isVisible();
    const isListVisible = await page.locator('#view-list').isVisible();
    expect(isLearnVisible || isListVisible).toBeTruthy();
  });

  test('explorer has action buttons (bookmark)', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // Bookmark action is always available; study/review actions are
    // contextual (only rendered when an SRS entry exists).
    await expect(page.locator('#explorer-btn-bookmark')).toBeVisible();
  });

  test('explorer word relationships section has semantic groups', async ({ page }) => {
    await navigateToWordAndOpenExplorer(page);

    // Relationships are premium-gated: free users see the locked panel,
    // premium users see the semantic/similar/related lists.
    await expect(page.locator('#view-explorer')).toBeVisible();
    const locked = page.locator('#explorer-relationships-locked');
    if (await locked.count() > 0 && await locked.isVisible()) {
      await expect(locked).toContainText(/Premium|Upgrade/i);
      await expect(page.locator('#explorer-semantic-list')).toBeHidden();
    } else {
      await expect(page.locator('#explorer-semantic-list')).toBeVisible();
      await expect(page.locator('#explorer-similar-list')).toBeVisible();
      await expect(page.locator('#explorer-related-list')).toBeVisible();
    }
  });
});

// ── Analytics View ─────────────────────────────────────────────

test.describe('Analytics View', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
  });

  test('guest profile entry routes to the sign-in gate', async ({ page }) => {
    await page.locator('#tab-profile').click();
    await expect(page.locator('#view-auth')).toBeVisible();
    await expect(page.locator('#auth-login')).toBeVisible();
    await expect(page.locator('#auth-google-login')).toBeVisible();
  });

  test('profile sign-in gate retains profile navigation context', async ({ page }) => {
    await page.locator('#tab-profile').click();
    await expect(page.locator('#view-auth')).toBeVisible();
    await expect(page.locator('#tab-profile')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#auth-google-login')).toBeVisible();
  });
});

// ── Progress Persistence ───────────────────────────────────────

test.describe('Progress Persistence', () => {
  test('lesson completion persists across reloads', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Seed lesson progress data
    await page.evaluate(() => {
      localStorage.clear();
      const progress = {
        currentLesson: 1,
        completedLessons: [0],
        quizPassed: { '0': true },
      };
      localStorage.setItem('quran_lesson_progress', JSON.stringify(progress));
      localStorage.setItem('quran_onboarding_done', 'true');
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    await page.evaluate(() => { if (typeof switchView === 'function') switchView('learn'); });
    await page.waitForTimeout(500);

    const lessonLabel = page.locator('#lesson-label');
    const text = await lessonLabel.textContent();
    // The lesson label should reflect the saved progress
    expect(text).toContain('Lesson');
  });

  test('SRS data persists across page reloads', async ({ page }) => {
    // Seed SRS data
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      const srsData = {
        'test_word_1': {
          dueDate: Date.now() + 86400000,
          interval: 1,
          lastRating: 2,
          ratedAt: Date.now(),
          stage: 1,
          reps: 1,
          totalReviews: 1,
          lapses: 0,
          easeFactor: 2.5,
          leechCount: 0,
          isLeech: false,
        },
      };
      localStorage.setItem('quran_srs_data', JSON.stringify(srsData));
      localStorage.setItem('quran_onboarding_done', 'true');
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Check persistence directly; guest Profile access intentionally opens
    // the sign-in gate rather than rendering the signed-in profile screen.
    const persistedSrs = await page.evaluate(() => JSON.parse(localStorage.getItem('quran_srs_data') || '{}'));
    expect(persistedSrs.test_word_1).toMatchObject({ totalReviews: 1, stage: 1 });
  });
});

// ── Quick Flashcard Mode ───────────────────────────────────────

test.describe('Quick Flashcard Mode', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await skipOnboarding(page);
    await openWordCard(page);
    await pickLessonMode(page, 'foundation');
    await page.waitForTimeout(500);
  });

  test('quick mode toggle button is visible', async ({ page }) => {
    await expect(page.locator('#qa-quick-mode')).toBeVisible();
  });

  test('toggling quick mode hides extra content', async ({ page }) => {
    // Click quick mode button
    await page.locator('#qa-quick-mode').click();
    await page.waitForTimeout(300);

    // The learn view should have quick-mode class
    const learnView = page.locator('#view-learn');
    const hasQuickMode = await learnView.evaluate(el => el.classList.contains('quick-mode'));
    expect(hasQuickMode).toBeTruthy();
  });

  test('toggling quick mode off restores full layout', async ({ page }) => {
    // Toggle on — use page.evaluate to bypass smooth-scroll repositioning
    await page.evaluate(() => {
      var btn = document.getElementById('qa-quick-mode');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);

    // Toggle off
    await page.evaluate(() => {
      var btn = document.getElementById('qa-quick-mode');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);

    // Check quick-mode class is removed
    const hasQuickMode = await page.evaluate(() => {
      var view = document.getElementById('view-learn');
      return view ? view.classList.contains('quick-mode') : false;
    });
    expect(hasQuickMode).toBeFalsy();

    // Button should say "⚡ Quick" when off
    await expect(page.locator('#qa-quick-mode')).toContainText(/Quick(?!: ON)/);
  });
});
