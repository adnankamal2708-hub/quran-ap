// ═══════════════════════════════════════════════════════════════
// profile-ui.js — Profile & Settings UI Module
//
// Renders the profile view (name, email, stats, join date),
// settings (daily review limit, session size, auto-import),
// account actions (change password, delete account, export/import).
// ═══════════════════════════════════════════════════════════════

/** @type {boolean} Whether we're editing profile */
let _editingProfile = false;

/** @type {boolean} Whether we're editing settings */
let _editingSettings = false;

// ── Initialization ────────────────────────────────────────────

function initProfileUI() {
  wireProfileEvents();
  wireSettingsEvents();
  wireAccountEvents();

  // Live premium changes (purchase/renewal/revocation) refresh the
  // export/import buttons in place so they never show stale locked state.
  if (window.__premium && typeof window.__premium.onChange === 'function') {
    window.__premium.onChange(function () {
      _refreshDataExportButtons();
      _refreshManageSubscriptionButton();
    });
  }
}

// ── Event Wiring ──────────────────────────────────────────────

function wireProfileEvents() {
  // Edit profile button
  var editBtn = document.getElementById('btn-edit-profile');
  if (editBtn) {
    editBtn.onclick = function () {
      toggleEditProfile();
    };
  }

  // Save profile button
  var saveBtn = document.getElementById('btn-save-profile');
  if (saveBtn) {
    saveBtn.onclick = function () {
      saveProfileChanges();
    };
  }

  // Cancel edit
  var cancelBtn = document.getElementById('btn-cancel-profile');
  if (cancelBtn) {
    cancelBtn.onclick = function () {
      toggleEditProfile();
    };
  }
}

function wireSettingsEvents() {
  var editBtn = document.getElementById('btn-edit-settings');
  if (editBtn) {
    editBtn.onclick = function () {
      toggleEditSettings();
    };
  }

  var saveBtn = document.getElementById('btn-save-settings');
  if (saveBtn) {
    saveBtn.onclick = function () {
      saveSettingsChanges();
    };
  }

  var cancelBtn = document.getElementById('btn-cancel-settings');
  if (cancelBtn) {
    cancelBtn.onclick = function () {
      toggleEditSettings();
    };
  }
}

function wireAccountEvents() {
  // Change password
  var changePwdBtn = document.getElementById('btn-change-password');
  if (changePwdBtn) {
    changePwdBtn.onclick = function () {
      showPasswordChangeModal();
    };
  }

  // Export data (gated for free users). Premium state is read LIVE at click
  // time — capturing hasFeature() once here caused a stale "locked" button for
  // premium users (badge said Premium, but clicking Export did nothing because
  // requestUpgrade() silently no-ops for premium users).
  var exportBtn = document.getElementById('btn-export-data');
  if (exportBtn) {
    exportBtn.onclick = function () {
      if (_hasLiveDataExport()) {
        handleExportData();
      } else {
        _blockedDataExport('Export Learning Data');
      }
    };
  }

  // Import data (gated for free users)
  var importBtn = document.getElementById('btn-import-data');
  if (importBtn) {
    importBtn.onclick = function () {
      if (_hasLiveDataExport()) {
        handleImportData();
      } else {
        _blockedDataExport('Import Learning Data');
      }
    };
  }

  var manageBtn = document.getElementById('btn-manage-subscription');
  if (manageBtn) {
    manageBtn.onclick = function () {
      if (window.__premium && typeof window.__premium.manageSubscription === 'function') {
        window.__premium.manageSubscription();
      }
    };
  }

  // Delete account
  var deleteBtn = document.getElementById('btn-delete-account');
  if (deleteBtn) {
    deleteBtn.onclick = function () {
      handleDeleteAccount();
    };
  }

  var deleteForm = document.getElementById('delete-account-form');
  if (deleteForm) {
    deleteForm.onsubmit = function (e) {
      e.preventDefault();
      handleDeleteAccountSubmit();
    };
  }

  var deleteCancel = document.getElementById('btn-cancel-delete-account');
  if (deleteCancel) {
    deleteCancel.onclick = function () {
      closeDeleteAccountModal();
    };
  }

  // Password change form
  var pwdForm = document.getElementById('password-change-form');
  if (pwdForm) {
    pwdForm.onsubmit = function (e) {
      e.preventDefault();
      handlePasswordChangeSubmit();
    };
  }

  var pwdCancel = document.getElementById('btn-cancel-password');
  if (pwdCancel) {
    pwdCancel.onclick = function () {
      document.getElementById('password-change-modal').style.display = 'none';
    };
  }
}

// ── Render Profile View ───────────────────────────────────────

async function renderProfileView() {
  var user = getCurrentUser();
  if (!user) {
    // { google: true } — Profile-tab entry point exposes "Sign in with Google"
    // (Stage A gate; header/prompt entry points keep it hidden until Stage B).
    showAuthView('login', { google: true });
    renderProfileAbout(document.getElementById('auth-about'));
    switchView('auth');
    return;
  }

  var nameEl = document.getElementById('profile-name');
  var emailEl = document.getElementById('profile-email');
  var joinDateEl = document.getElementById('profile-join-date');
  var avatarEl = document.getElementById('profile-avatar');

  if (nameEl) nameEl.textContent = user.displayName || 'User';
  if (emailEl) emailEl.textContent = user.email || '';
  if (joinDateEl) {
    joinDateEl.textContent = user.createdAt
      ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : '—';
  }

  if (avatarEl) {
    var initial = (user.displayName || 'U').charAt(0).toUpperCase();
    avatarEl.textContent = initial;
  }

  // Premium badge
  var premiumBadgeEl = document.getElementById('profile-premium-badge');
  if (premiumBadgeEl) {
    premiumBadgeEl.style.display = (window.__premium && window.__premium.isPremium()) ? 'inline-block' : 'none';
  }

  // Update learner stage description (Part 6)
  var stageEl = document.getElementById('profile-learner-stage');
  if (stageEl) {
    var stageStats = typeof computeLearningSummary === 'function' ? computeLearningSummary() : {};
    var stageFCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
    var stageFTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
    var stageComprehension = (typeof calculateCoverage === 'function' ? calculateCoverage() : {}).estimatedComprehension || 0;
    
    var stageLabel = 'Beginning your journey';
    var stageIcon = 'leaf';
    if (stageFTotal > 0 && stageFCompleted >= stageFTotal) {
      stageLabel = 'Independent Quran learner';
      stageIcon = 'book-open';
    } else if (stageFCompleted >= 5) {
      stageLabel = 'Strengthening long-term memory';
      stageIcon = 'brain';
    } else if (stageFCompleted >= 2) {
      stageLabel = 'Building your foundation';
      stageIcon = 'layers';
    } else if (stageFCompleted >= 1) {
      stageLabel = 'Beginning your journey';
      stageIcon = 'leaf';
    }
    // Override for high comprehension
    if (stageComprehension >= 70) {
      stageLabel = 'Advanced Quran reader';
      stageIcon = 'layers';
    } else if (stageComprehension >= 40 && stageFCompleted < 2) {
      stageLabel = 'Developing reader';
      stageIcon = 'book-open';
    }
    stageEl.innerHTML = iconText(stageIcon, stageLabel);
  }

  // Load stats (used by the sync-status gate below)
  var stats = computeLearningSummary && typeof computeLearningSummary === 'function' ? computeLearningSummary() : {};

  // Load profile from server for settings
  // Defensively handle Firebase failures so the entire profile doesn't break
  var profile = null;
  try {
    profile = await loadProfile(user.uid);
  } catch (e) {
    console.warn('[profile] loadProfile failed, using defaults:', e.message);
  }
  if (profile && profile.settings) {
    var settings = mergeSettings(profile.settings);
    document.getElementById('settings-daily-limit').textContent = Math.min(settings.dailyReviewLimit, reviewGoalMax(currentReviewPlan()));
    document.getElementById('settings-session-size').textContent = settings.sessionSize;
    document.getElementById('settings-auto-import').textContent = settings.autoImportOnLogin ? 'On' : 'Off';
  } else {
    var defaults = getDefaultSettings();
    document.getElementById('settings-daily-limit').textContent = Math.min(defaults.dailyReviewLimit, reviewGoalMax(currentReviewPlan()));
    document.getElementById('settings-session-size').textContent = defaults.sessionSize;
    document.getElementById('settings-auto-import').textContent = defaults.autoImportOnLogin ? 'On' : 'Off';
  }

  // Show email verified status
  var verifiedEl = document.getElementById('profile-email-verified');
  if (verifiedEl) {
    if (user.emailVerified) {
      verifiedEl.innerHTML = iconText('check', 'Verified');
      verifiedEl.style.color = 'var(--green)';
    } else {
      verifiedEl.innerHTML = iconText('alert-triangle', 'Not verified — check your inbox');
      verifiedEl.style.color = 'var(--red)';
    }
  }

  // Sync status — the free-tier Upgrade upsell only leads when there is real
  // news: a pending/syncing state, or actual data worth syncing. A brand-new
  // free user with zero data gets a muted "Cloud sync" line with no paywall
  // link (don't lead a fresh profile with an upgrade pitch).
  var syncStatus = getSyncStatus ? getSyncStatus() : {};
  var syncEl = document.getElementById('profile-sync-status');
  if (syncEl) {
    var _isPremium = window.__premium && window.__premium.isPremium();
    // Data that would actually benefit from cloud sync (SRS, streak, lessons).
    var $hasSyncData = (stats.totalReviews || 0) > 0 || (stats.wordsMastered || 0) > 0 || (stats.streak || 0) > 0 ||
      (typeof getCompletedFoundationLessonCount === 'function' && getCompletedFoundationLessonCount() > 0);
    if (syncStatus.syncing) {
      syncEl.textContent = 'Syncing...';
      syncEl.style.color = 'var(--gold)';
    } else if (syncStatus.pending) {
      syncEl.innerHTML = iconText('alert-triangle', 'Pending sync — changes not saved to cloud');
      syncEl.style.color = 'var(--red)';
    } else if (syncStatus.ready && _isPremium) {
      syncEl.textContent = '✓ Cloud sync active';
      syncEl.style.color = 'var(--green)';
    } else if (syncStatus.ready && !_isPremium && $hasSyncData) {
      syncEl.innerHTML = '○ Cloud sync unavailable with free account — <a href="#" id="sync-upgrade-link" style="color:var(--gold);text-decoration:underline">Upgrade</a>';
      syncEl.style.color = 'var(--text-muted)';
      var upgradeLink = document.getElementById('sync-upgrade-link');
      if (upgradeLink) {
        upgradeLink.onclick = function (e) {
          e.preventDefault();
          if (window.__premium) window.__premium.requestUpgrade('cloud-sync');
        };
      }
    } else if (syncStatus.ready && !_isPremium) {
      // Zero data: muted status, no Upgrade link.
      syncEl.textContent = '○ Cloud sync';
      syncEl.style.color = 'var(--text-muted)';
    } else {
      syncEl.textContent = '○ Cloud sync inactive (offline mode)';
      syncEl.style.color = 'var(--text-muted)';
    }
  }

  // Refresh export/import button labels from live premium state (this runs on
  // every profile render and on live premium changes via onChange).
  _refreshDataExportButtons();
  _refreshManageSubscriptionButton();
}

/** Show "Manage Subscription" only for current or past Polar subscribers. */
function _refreshManageSubscriptionButton() {
  var btn = document.getElementById('btn-manage-subscription');
  if (!btn) return;
  var canManage = !!(window.__premium && typeof window.__premium.canManageSubscription === 'function' &&
    window.__premium.canManageSubscription());
  btn.style.display = canManage ? '' : 'none';
}

// ── Edit Profile Toggle ───────────────────────────────────────

function toggleEditProfile() {
  _editingProfile = !_editingProfile;
  var viewEl = document.getElementById('profile-info');
  var editEl = document.getElementById('profile-edit');

  if (viewEl) viewEl.style.display = _editingProfile ? 'none' : 'block';
  if (editEl) editEl.style.display = _editingProfile ? 'block' : 'none';

  if (_editingProfile) {
    var user = getCurrentUser();
    var nameInput = document.getElementById('profile-edit-name');
    if (nameInput && user) nameInput.value = user.displayName || '';
    var emailInput = document.getElementById('profile-edit-email');
    if (emailInput && user) emailInput.value = user.email || '';
  }
}

// ── Save Profile Changes ──────────────────────────────────────

async function saveProfileChanges() {
  var user = getCurrentUser();
  if (!user) return;

  var nameInput = document.getElementById('profile-edit-name');
  var emailInput = document.getElementById('profile-edit-email');
  var errorEl = document.getElementById('profile-edit-error');
  var successEl = document.getElementById('profile-edit-success');

  hideProfileMessage(errorEl);
  hideProfileMessage(successEl);

  var newName = nameInput ? nameInput.value.trim() : '';
  var newEmail = emailInput ? emailInput.value.trim() : '';

  try {
    // Update display name
    if (newName && newName !== user.displayName) {
      await updateDisplayName(newName);
    }

    // Update email (if changed)
    if (newEmail && newEmail !== user.email) {
      await updateEmail(newEmail);
    }

    // Update Firestore profile
    await saveProfile(user.uid, {
      displayName: newName || user.displayName,
      email: newEmail || user.email,
    });

    if (successEl) {
      successEl.textContent = 'Profile updated successfully.';
      successEl.style.display = 'block';
    }

    toggleEditProfile();
  } catch (e) {
    if (errorEl) {
      errorEl.textContent = e.message;
      errorEl.style.display = 'block';
    }
  }
}

// ── Settings Edit Toggle ──────────────────────────────────────

function toggleEditSettings() {
  _editingSettings = !_editingSettings;
  var viewEl = document.getElementById('settings-info');
  var editEl = document.getElementById('settings-edit');

  if (viewEl) viewEl.style.display = _editingSettings ? 'none' : 'block';
  if (editEl) editEl.style.display = _editingSettings ? 'block' : 'none';

  if (_editingSettings) {
    var user = getCurrentUser();
    if (user) {
      loadProfile(user.uid).then(function (profile) {
        var settings = profile && profile.settings ? mergeSettings(profile.settings) : getDefaultSettings();
        var limitInput = document.getElementById('settings-edit-limit');
        if (limitInput) {
          limitInput.max = reviewGoalMax(currentReviewPlan());
          limitInput.value = settings.dailyReviewLimit;
        }
        var sizeInput = document.getElementById('settings-edit-size');
        if (sizeInput) sizeInput.value = settings.sessionSize;
        var autoInput = document.getElementById('settings-edit-auto');
        if (autoInput) autoInput.checked = settings.autoImportOnLogin;
        var themeInput = document.getElementById('settings-edit-dark-theme');
        if (themeInput) themeInput.checked = settings.darkTheme !== false;
        var celebrationInput = document.getElementById('settings-edit-show-celebrations');
        if (celebrationInput) celebrationInput.checked = settings.showCelebrations !== false;
        var notifyInput = document.getElementById('settings-edit-notifications');
        if (notifyInput) notifyInput.checked = settings.notificationsEnabled === true;
      });
    }
  }
}

// ── Save Settings Changes ─────────────────────────────────────

async function saveSettingsChanges() {
  var user = getCurrentUser();
  if (!user) return;

  var limitInput = document.getElementById('settings-edit-limit');
  var sizeInput = document.getElementById('settings-edit-size');
  var autoInput = document.getElementById('settings-edit-auto');
  var errorEl = document.getElementById('settings-edit-error');
  var successEl = document.getElementById('settings-edit-success');

  hideProfileMessage(errorEl);
  hideProfileMessage(successEl);

  var newSettings = {
    dailyReviewLimit: parseInt(limitInput ? limitInput.value : 25, 10) || 25,
    sessionSize: parseInt(sizeInput ? sizeInput.value : 20, 10) || 20,
    autoImportOnLogin: autoInput ? autoInput.checked : true,
    darkTheme: document.getElementById('settings-edit-dark-theme') ? document.getElementById('settings-edit-dark-theme').checked : true,
    showCelebrations: document.getElementById('settings-edit-show-celebrations') ? document.getElementById('settings-edit-show-celebrations').checked : true,
    notificationsEnabled: document.getElementById('settings-edit-notifications') ? document.getElementById('settings-edit-notifications').checked : false,
  };

  // Clamp values
  newSettings.dailyReviewLimit = Math.max(5, Math.min(reviewGoalMax(currentReviewPlan()), newSettings.dailyReviewLimit));
  newSettings.sessionSize = Math.max(5, Math.min(ALL_WORDS.length, newSettings.sessionSize));

  try {
    await saveProfile(user.uid, { settings: newSettings });

    if (successEl) {
      successEl.textContent = 'Settings saved. Some changes take effect after reload.';
      successEl.style.display = 'block';
    }

    toggleEditSettings();
  } catch (e) {
    if (errorEl) {
      errorEl.textContent = e.message;
      errorEl.style.display = 'block';
    }
  }
}

// ── Password Change Modal ─────────────────────────────────────

function showPasswordChangeModal() {
  var modal = document.getElementById('password-change-modal');
  if (modal) {
    modal.style.display = 'flex';
    // Backdrop click to close
    modal.onclick = function(e) {
      if (e.target === modal) closePasswordModal();
    };
  }

  // Manage aria-hidden on app container and trap focus
  var appEl = document.querySelector('.app');
  if (appEl) appEl.setAttribute('aria-hidden', 'true');
  trapFocus(modal);

  // Clear previous
  document.getElementById('password-change-error').style.display = 'none';
  document.getElementById('password-change-success').style.display = 'none';
  document.getElementById('password-change-current').value = '';
  document.getElementById('password-change-new').value = '';
  document.getElementById('password-change-confirm').value = '';
}

async function handlePasswordChangeSubmit() {
  var currentPwd = document.getElementById('password-change-current').value;
  var newPwd = document.getElementById('password-change-new').value;
  var confirmPwd = document.getElementById('password-change-confirm').value;
  var errorEl = document.getElementById('password-change-error');
  var successEl = document.getElementById('password-change-success');
  var user = getCurrentUser();

  hideProfileMessage(errorEl);
  hideProfileMessage(successEl);

  // Link validation errors to form inputs for screen readers
  var currentInput = document.getElementById('password-change-current');
  var newInput = document.getElementById('password-change-new');
  var confirmInput = document.getElementById('password-change-confirm');

  if (!currentPwd || !newPwd || !confirmPwd) {
    errorEl.textContent = 'Please fill in all fields.';
    errorEl.style.display = 'block';
    errorEl.id = 'password-change-error';
    if (currentInput) currentInput.setAttribute('aria-describedby', 'password-change-error');
    if (newInput) newInput.setAttribute('aria-describedby', 'password-change-error');
    if (confirmInput) confirmInput.setAttribute('aria-describedby', 'password-change-error');
    return;
  }

  if (newPwd !== confirmPwd) {
    errorEl.textContent = 'New passwords do not match.';
    errorEl.style.display = 'block';
    errorEl.id = 'password-change-error';
    if (newInput) newInput.setAttribute('aria-describedby', 'password-change-error');
    if (confirmInput) confirmInput.setAttribute('aria-describedby', 'password-change-error');
    return;
  }

  if (newPwd.length < 6) {
    errorEl.textContent = 'Password must be at least 6 characters.';
    errorEl.style.display = 'block';
    errorEl.id = 'password-change-error';
    if (newInput) newInput.setAttribute('aria-describedby', 'password-change-error');
    return;
  }

  try {
    // Re-authenticate first
    await reauthenticate(user.email, currentPwd);

    // Then update password
    await updatePassword(newPwd);

    successEl.textContent = 'Password changed successfully.';
    successEl.style.display = 'block';

    // Close modal after delay
    setTimeout(function () {
      closePasswordModal();
    }, 2000);
  } catch (e) {
    errorEl.textContent = e.message;
    errorEl.style.display = 'block';
  }
}

// ── Delete Account ────────────────────────────────────────────

/** Open the delete-account confirmation modal. */
function handleDeleteAccount() {
  var user = getCurrentUser();
  if (!user) return;

  var modal = document.getElementById('delete-account-modal');
  if (!modal) return;

  var usesPassword = getReauthMethod() !== 'google.com';
  var pwdGroup = document.getElementById('delete-account-password-group');
  var googleHint = document.getElementById('delete-account-google-hint');
  var pwdInput = document.getElementById('delete-account-password');
  var errorEl = document.getElementById('delete-account-error');
  if (pwdGroup) pwdGroup.style.display = usesPassword ? '' : 'none';
  if (googleHint) googleHint.style.display = usesPassword ? 'none' : '';
  if (pwdInput) pwdInput.value = '';
  if (errorEl) errorEl.style.display = 'none';
  _setDeleteAccountBusy(false);

  modal.style.display = 'flex';
  modal.onclick = function (e) {
    if (e.target === modal) closeDeleteAccountModal();
  };
  var appEl = document.querySelector('.app');
  if (appEl) appEl.setAttribute('aria-hidden', 'true');
  trapFocus(modal);
  // trapFocus focuses the first input, which is hidden for Google users
  var focusTarget = usesPassword ? pwdInput : document.getElementById('btn-confirm-delete-account');
  if (focusTarget && focusTarget.focus) focusTarget.focus();
}

function closeDeleteAccountModal() {
  var modal = document.getElementById('delete-account-modal');
  if (!modal) return;
  modal.style.display = 'none';
  modal.onclick = null;
  releaseFocusTrap(modal);
  var appEl = document.querySelector('.app');
  if (appEl) appEl.removeAttribute('aria-hidden');
}

function _setDeleteAccountBusy(busy) {
  var btn = document.getElementById('btn-confirm-delete-account');
  if (!btn) return;
  btn.disabled = busy;
  btn.textContent = busy ? 'Deleting…' : 'Delete permanently';
}

/**
 * Re-authenticate (password or Google popup), then delete the account via
 * the server, which also cancels any subscription and wipes cloud data.
 */
async function handleDeleteAccountSubmit() {
  var user = getCurrentUser();
  if (!user) return;

  var errorEl = document.getElementById('delete-account-error');
  var pwdInput = document.getElementById('delete-account-password');
  if (errorEl) errorEl.style.display = 'none';

  var usesPassword = getReauthMethod() !== 'google.com';
  var password = pwdInput ? pwdInput.value : '';
  if (usesPassword && !password) {
    if (errorEl) {
      errorEl.textContent = 'Please enter your password.';
      errorEl.style.display = 'block';
    }
    if (pwdInput) pwdInput.setAttribute('aria-describedby', 'delete-account-error');
    return;
  }

  _setDeleteAccountBusy(true);
  try {
    if (usesPassword) {
      await reauthenticate(user.email, password);
    } else {
      await reauthenticateWithGoogle();
    }

    // This sign-out clears storage below; nothing is put aside for a deleted account.
    if (window.__accountProgress) window.__accountProgress.skipNextSignOutStash(true);
    await deleteAccount();

    // Clear local data, then show the sign-in screen
    // (Profile-tab entry point — exposes Google sign-in)
    localStorage.clear();
    closeDeleteAccountModal();
    showAuthView('login', { google: true });
    switchView('auth');
  } catch (e) {
    if (window.__accountProgress) window.__accountProgress.skipNextSignOutStash(false);
    _setDeleteAccountBusy(false);
    if (e && e.silent) return; // Google popup closed by the user
    if (errorEl) {
      errorEl.textContent = e.message;
      errorEl.style.display = 'block';
    }
  }
}

// ── Export / Import Data ──────────────────────────────────────

// Read premium state LIVE on every call so the export/import buttons never go
// stale after a purchase or a live premium change.
function _hasLiveDataExport() {
  return !!(window.__premium && window.__premium.hasFeature &&
    window.__premium.hasFeature(window.__premium.FEATURES.DATA_EXPORT));
}

function _blockedDataExport(actionLabel) {
  console.warn('[profile] ' + actionLabel + ' blocked — DATA_EXPORT requires Premium.');
  if (window.__premium && typeof window.__premium.requestUpgrade === 'function') {
    window.__premium.requestUpgrade('data-export');
  }
}

function _refreshDataExportButtons() {
  var has = _hasLiveDataExport();
  var exportBtn = document.getElementById('btn-export-data');
  var importBtn = document.getElementById('btn-import-data');
  if (exportBtn) {
    exportBtn.innerHTML = has
      ? uiIcon('upload-cloud') + 'Export Learning Data'
      : uiIcon('lock') + 'Export Learning Data <span style="color:var(--gold);font-size:11px;margin-left:4px">Premium</span>';
  }
  if (importBtn) {
    importBtn.innerHTML = has
      ? uiIcon('download-cloud') + 'Import Learning Data'
      : uiIcon('lock') + 'Import Learning Data <span style="color:var(--gold);font-size:11px;margin-left:4px">Premium</span>';
  }
}

async function handleExportData() {
  // Premium gate: free users should not reach this function
  if (window.__premium && window.__premium.hasFeature && !window.__premium.hasFeature(window.__premium.FEATURES.DATA_EXPORT)) {
    if (typeof window.__premium.requestUpgrade === 'function') {
      window.__premium.requestUpgrade('data-export');
    }
    return;
  }
  var user = getCurrentUser();
  var data;

  if (user) {
    data = await exportAccountData(user.uid);
    // Defensive: exportAccountData returns null when the premium gate blocks
    // (e.g. a direct console call), so don't stringify a null backup.
    if (!data) return;
  } else {
    data = exportLocalData ? exportLocalData() : {};
  }

  var json = JSON.stringify(data, null, 2);
  var blob = new Blob([json], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'bayan-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function handleImportData() {
  // Premium gate: free users should not reach this function
  if (window.__premium && window.__premium.hasFeature && !window.__premium.hasFeature(window.__premium.FEATURES.DATA_EXPORT)) {
    if (typeof window.__premium.requestUpgrade === 'function') {
      window.__premium.requestUpgrade('data-export');
    }
    return;
  }
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';

  input.onchange = function (e) {
    var file = e.target.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var data = JSON.parse(ev.target.result);
        var result = importLocalData ? importLocalData(data) : { imported: [], skipped: [] };
        if (result.error) {
          alert('Import error: ' + result.error);
        } else {
          alert('Imported ' + result.imported.length + ' data categories successfully.' +
            (result.skipped.length > 0 ? ' (' + result.skipped.length + ' skipped)' : '') +
            '\nPlease reload the app.');
        }
      } catch (err) {
        alert('Invalid backup file. Please choose a valid .json file.');
      }
    };
    reader.readAsText(file);
  };

  input.click();
}

// ── SVG icon helper ────────────────────────────────────────────

function _pIcon(name, size) {
  var icons = window.__components && window.__components.createSVGIcon;
  if (icons) return icons(name, { size: size || 16 });
  var fallback = {
    fire: '🔥', book: '📖', star: '⭐', brain: '🧠', repeat: '🔄',
    leaf: '🌱', award: '🏆', target: '🎯', layers: '📚', bolt: '⚡',
    chart: '📊', clock: '⏰', calendar: '📅', heart: '❤️',
    check: '✓', 'check-circle': '✅', trending: '📈', lightbulb: '💡',
    'book-open': '📖', crown: '👑', zap: '⚡', 'arrow-right': '→',
  };
  return fallback[name] || '✦';
}

// ═══════════════════════════════════════════════════════════════
// PROFILE — Progress Section (moved from Stats view)
// ═══════════════════════════════════════════════════════════════

/** Minimum surahs with real (non-zero) progress before the "Lowest
 *  comprehension" ranking becomes meaningful. Below this the list is
 *  dominated by near-identical early percentages (zero-noise for new
 *  accounts), so it is hidden. */
const LOWEST_COMP_HIDE_THRESHOLD = 5;

function renderProfileProgress() {
  var container = document.getElementById('profile-progress');
  if (!container) return;

  var srsObj = window.__srs;
  var srsStats = (srsObj && srsObj.getStats) ? srsObj.getStats() : (typeof getSRSStats === 'function' ? getSRSStats() : {});
  var srsData = typeof loadSRS === 'function' ? loadSRS() : {};
  var now = Date.now();

  var fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
  var fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
  var fPct = fTotal > 0 ? Math.round((fCompleted / fTotal) * 100) : 0;

  var coverage = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
  // The same Quran figure Home shows (the Word meanings track percent).
  var compPct = typeof refreshWordMeaningsPercent === 'function'
    ? refreshWordMeaningsPercent().percent
    : (coverage ? coverage.coveragePercent : 0);

  var h = '';

  // Core progress metrics grid — the single location for headline numbers
  // (the legacy duplicate top stats row was removed). True "0" counts
  // (Mastered / Reviews / Streak) stay visible — informative onboarding
  // context, same as the Review Center's lifetime total. Percentage stats
  // (Comprehension / Avg Retention) are gated behind the established 5-review
  // minimum so a fresh account never sees a 0% wall.
  var $rcMinReviews = (typeof _RC_RETENTION_MIN_REVIEWS !== 'undefined') ? _RC_RETENTION_MIN_REVIEWS : 5;
  var $totalReviews = srsStats.totalReviews || 0;
  var $streakDays = (typeof loadStreakData === 'function') ? (loadStreakData().streak || 0) : 0;
  h += '<div class="profile-progress-grid">';
  h += '<div class="profile-pstat"><div class="profile-pstat-value">' + (srsStats.mastered || 0) + '</div><div class="profile-pstat-label">Words Mastered</div></div>';
  h += '<div class="profile-pstat"><div class="profile-pstat-value">' + $totalReviews.toLocaleString() + '</div><div class="profile-pstat-label">Total Reviews</div></div>';
  if ($totalReviews >= $rcMinReviews) {
    h += '<div class="profile-pstat"><div class="profile-pstat-value">' + compPct + '%</div><div class="profile-pstat-label">Quran Comprehension</div></div>';
    h += '<div class="profile-pstat"><div class="profile-pstat-value">' + (srsStats.avgRetention || 0) + '%</div><div class="profile-pstat-label">Avg Retention</div></div>';
  }
  h += '<div class="profile-pstat"><div class="profile-pstat-value">' + $streakDays + '</div><div class="profile-pstat-label">Streak (days)</div></div>';
  h += '</div>';
  var $share = typeof shareProgressButtonMarkup === 'function' ? shareProgressButtonMarkup() : '';
  if ($share) h += '<div class="profile-share">' + $share + '</div>';

  // Foundation Course
  if (fTotal > 0) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('book') + 'Foundation Course</div>';
    h += '<div class="profile-bar-row"><span class="profile-bar-label">Progress</span><div class="profile-bar-track"><div class="profile-bar-fill profile-fill-gold" style="width:' + fPct + '%"></div></div><span class="profile-bar-value">' + fCompleted + '/' + fTotal + '</span></div>';
    if (coverage) {
      var foundCov = typeof getFoundationCoverage === 'function' ? getFoundationCoverage() : null;
      var fCovPct = foundCov ? foundCov.foundationCoveragePercent : 0;
      // Out of what the whole course covers, so it never reads as a rival Quran figure
      var fCovMax = typeof getFoundationTotalCoveragePercent === 'function' ? getFoundationTotalCoveragePercent() : 0;
      var fCovBar = fCovMax > 0 ? Math.round(Math.min(100, fCovPct / fCovMax * 100)) : fCovPct;
      var fCovText = fCovMax > 0 ? fCovPct + ' of ' + fCovMax + '%' : fCovPct + '%';
      h += '<div class="profile-bar-row"><span class="profile-bar-label">Coverage</span><div class="profile-bar-track"><div class="profile-bar-fill profile-fill-green" style="width:' + fCovBar + '%"></div></div><span class="profile-bar-value">' + fCovText + '</span></div>';
    }
    h += '</div>';
  }

  // Surah Progress
  var surahIds = typeof getSurahsWithVocabulary === 'function' ? getSurahsWithVocabulary() : [];
  var surahComp = typeof getAllSurahComprehension === 'function' ? getAllSurahComprehension() : [];
  var sCompleted = typeof getCompletedSurahCount === 'function' ? getCompletedSurahCount() : 0;
  h += '<div class="profile-subsection">';
  h += '<div class="profile-subsection-title">' + uiIcon('book-open') + 'Surah Learning</div>';
  h += '<div class="profile-bar-row"><span class="profile-bar-label">Studied</span><div class="profile-bar-track"><div class="profile-bar-fill profile-fill-blue" style="width:' + (surahIds.length > 0 ? Math.round((sCompleted / surahIds.length) * 100) : 0) + '%"></div></div><span class="profile-bar-value">' + sCompleted + '/' + surahIds.length + '</span></div>';

  // Lowest comprehension — only meaningful once several surahs have real
  // (non-zero) progress. Below LOWEST_COMP_HIDE_THRESHOLD studied surahs the
  // ranking is dominated by near-identical early percentages (zero-noise for
  // new accounts), so the list is hidden. Untouched surahs (0%) are always
  // excluded so the comparison reflects actual study.
  var lowestList = [];
  for (var li = 0; li < surahComp.length; li++) {
    var lc = surahComp[li];
    if (lc.estimatedComprehension > 0 || lc.masteredWords > 0) lowestList.push(lc);
  }
  if (lowestList.length >= LOWEST_COMP_HIDE_THRESHOLD) {
    lowestList.sort(function(a, b) { return a.estimatedComprehension - b.estimatedComprehension; });
    h += '<div class="pui-text-sm pui-muted" style="margin:6px 0 4px">Lowest comprehension:</div>';
    for (var si = 0; si < Math.min(3, lowestList.length); si++) {
      var sc = lowestList[si];
      var sName = typeof getSurahInfo === 'function' && getSurahInfo(sc.surahId) ? getSurahInfo(sc.surahId).name : 'Surah ' + sc.surahId;
      h += '<div class="profile-bar-row"><span class="profile-bar-label" style="font-size:11px;min-width:70px">' + sName + '</span><div class="profile-bar-track"><div class="profile-bar-fill ' + (sc.estimatedComprehension >= 50 ? 'profile-fill-gold' : 'profile-fill-red') + '" style="width:' + Math.max(1, sc.estimatedComprehension) + '%"></div></div><span class="profile-bar-value" style="font-size:11px">' + sc.estimatedComprehension + '%</span></div>';
    }
    if (lowestList.length > 3) {
      h += '<div class="pui-value-sm pui-muted pui-center" style="margin-top:4px">+' + (lowestList.length - 3) + ' more surahs</div>';
    }
  }
  h += '</div>';

  // Root Progress
  var rfTotal = typeof getTotalRootFamilyCount === 'function' ? getTotalRootFamilyCount() : 0;
  var rfCompleted = typeof getCompletedRootFamilyCount === 'function' ? getCompletedRootFamilyCount() : 0;
  var rootMastery = typeof getRootFamilyMastery === 'function' ? getRootFamilyMastery() : null;
  h += '<div class="profile-subsection">';
  h += '<div class="profile-subsection-title">' + uiIcon('leaf') + 'Root Families</div>';
  if (rootMastery) {
    h += '<div class="profile-bar-row"><span class="profile-bar-label">Mastered</span><div class="profile-bar-track"><div class="profile-bar-fill profile-fill-purple" style="width:' + (rootMastery.totalRoots > 0 ? Math.round((rootMastery.fullyMasteredRoots / rootMastery.totalRoots) * 100) : 0) + '%"></div></div><span class="profile-bar-value">' + rootMastery.fullyMasteredRoots + '/' + rootMastery.totalRoots + '</span></div>';
  } else {
    h += '<div class="profile-bar-row"><span class="profile-bar-label">Studied</span><div class="profile-bar-track"><div class="profile-bar-fill profile-fill-purple" style="width:' + (rfTotal > 0 ? Math.round((rfCompleted / rfTotal) * 100) : 0) + '%"></div></div><span class="profile-bar-value">' + rfCompleted + '/' + rfTotal + '</span></div>';
  }
  h += '</div>';

  // Learning stages breakdown — single segmented bar with color legend
  var stageItems = [
    { label: 'New', val: srsStats.newCount || 0, fillCls: 'profile-fill-neutral', color: 'var(--text-muted)' },
    { label: 'Learning', val: srsStats.learning || 0, fillCls: 'profile-fill-gold-dim', color: 'var(--gold-dim)' },
    { label: 'Young', val: srsStats.young || 0, fillCls: 'profile-fill-gold-muted', color: 'var(--gold-muted)' },
    { label: 'Mature', val: srsStats.mature || 0, fillCls: 'profile-fill-gold', color: 'var(--gold)' },
  ];
  h += '<div class="profile-subsection">';
  h += '<div class="profile-subsection-title">' + uiIcon('chart') + 'Learning Stages</div>';
  var totalStaged = stageItems.reduce(function(s, it) { return s + it.val; }, 0);
  if (totalStaged > 0) {
    h += '<div class="profile-stage-bar">';
    for (var sti = 0; sti < stageItems.length; sti++) {
      var st = stageItems[sti];
      var stPct = Math.round((st.val / totalStaged) * 100);
      if (stPct <= 0) continue;
      h += '<div class="profile-stage-seg ' + st.fillCls + '" style="width:' + stPct + '%" title="' + st.label + ': ' + st.val + '"></div>';
    }
    h += '</div>';
  } else {
    h += '<div class="profile-stage-hint">No words studied yet — your stage breakdown will appear here as you learn.</div>';
  }
  h += '<div class="profile-stage-legend">';
  for (var stl = 0; stl < stageItems.length; stl++) {
    var sl = stageItems[stl];
    h += '<div class="profile-stage-item"><span class="profile-stage-dot" style="background:' + sl.color + '"></span><span>' + sl.label + '</span><span class="profile-stage-count">' + sl.val + '</span></div>';
  }
  h += '</div></div>';

  // Reading Progress
  var readingSummary = null;
  if (window.__quran && typeof window.__quran.getReadingJourneySummary === 'function') {
    readingSummary = window.__quran.getReadingJourneySummary();
  }
  if (readingSummary) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('book-open') + 'Reading</div>';
    h += '<div class="profile-reading-grid">';
    h += '<div><span class="profile-bar-value">' + readingSummary.totalSurahsRead + '</span><span class="profile-pstat-label">Surahs Read</span></div>';
    h += '<div><span class="profile-bar-value">' + (readingSummary.totalAyahs || 0) + '</span><span class="profile-pstat-label">Ayahs Read</span></div>';
    h += '<div><span class="profile-bar-value">' + readingSummary.avgComprehension + '%</span><span class="profile-pstat-label">Avg Comp</span></div>';
    h += '</div></div>';
  }

  // SRS Health — internal SRS stats only become meaningful once there's
  // review history; gate behind the same 5-review minimum used for the Review
  // Center's retention stat. Ease is a raw tuning parameter, so it's shown
  // under a user-facing label with a direction hint.
  if ($totalReviews >= $rcMinReviews) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('heart') + 'SRS Health</div>';
    h += '<div class="profile-srs-grid">';
    h += '<div><span class="profile-bar-value ai-c-green">' + (srsStats.avgRetention || 0) + '%</span><span class="profile-pstat-label">Retention</span></div>';
    h += '<div><span class="profile-bar-value ai-c-blue">' + (srsStats.avgEaseFactor ? srsStats.avgEaseFactor.toFixed(2) : '2.50') + '</span><span class="profile-pstat-label">Review Ease</span><span class="profile-pstat-hint">higher = more stable</span></div>';
    h += '<div><span class="profile-bar-value" style="color:' + ((srsStats.overdue || 0) > 0 ? 'var(--red)' : 'var(--green)') + '\">' + (srsStats.overdue || 0) + '</span><span class="profile-pstat-label">Overdue</span></div>';
    h += '<div><span class="profile-bar-value" style="color:' + ((srsStats.leechCount || 0) > 0 ? 'var(--red)' : 'var(--text)') + '\">' + (srsStats.leechCount || 0) + '</span><span class="profile-pstat-label">Leeches</span></div>';
    h += '</div></div>';
  }

  // Review Forecast — a row of all-zero timeframes is zero-noise for a fresh
  // account; gate behind the same 5-review minimum used elsewhere.
  if ($totalReviews >= $rcMinReviews) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('calendar') + 'Review forecast</div>';
    var intervals = [0, 3, 7, 14, 30];
    var intervalLabels = ['Today', '3d', '7d', '14d', '30d'];
    var forecastColors = ['var(--gold)', 'var(--text-muted)', 'var(--text-muted)', 'var(--text-muted)', 'var(--text-muted)'];
    var forecastFills = ['profile-fill-gold', 'profile-fill-neutral', 'profile-fill-neutral', 'profile-fill-neutral', 'profile-fill-neutral'];
    // Iterate canonical words (SRS data is keyed by canonical cw_N ids after
    // loadSRS() migration — raw w_N lookups never match, which zeroed the
    // forecast). Same canonical-with-fallback pattern as getSRSStats.
    var forecastWords = (typeof getCanonicalWords === 'function' && getCanonicalWords().length > 0)
      ? getCanonicalWords() : (typeof ALL_WORDS !== 'undefined' ? ALL_WORDS : []);
    for (var ii = 0; ii < intervals.length; ii++) {
      var cutoff = now + intervals[ii] * 86400000;
      var cnt = 0;
      for (var wi = 0; wi < forecastWords.length; wi++) {
        var entry = srsData[forecastWords[wi].id];
        if (entry && entry.dueDate && entry.dueDate <= cutoff) cnt++;
      }
      h += '<div class="profile-bar-row"><span class="profile-forecast-dot" style="background:' + forecastColors[ii] + '"></span><span class="profile-bar-label" style="font-size:11px">' + intervalLabels[ii] + '</span><div class="profile-bar-track"><div class="profile-bar-fill ' + forecastFills[ii] + '" style="width:' + Math.min(100, Math.round((cnt / Math.max(1, forecastWords.length)) * 100)) + '%"></div></div><span class="profile-bar-value" style="font-size:11px">' + cnt + '</span></div>';
    }
    h += '</div>';
  }

  container.innerHTML = h;
}

// ═══════════════════════════════════════════════════════════════
// PROFILE — Insights Section (moved from Analytics)
// ═══════════════════════════════════════════════════════════════

function renderProfileInsights() {
  var container = document.getElementById('profile-insights');
  if (!container) return;

  var analytics = (window.__analytics && window.__analytics.getComprehensiveInsights) ? window.__analytics.getComprehensiveInsights() : null;
  var h = '';

  if (!analytics) {
    h += '<div style="padding:12px;text-align:center;font-size:11px;color:var(--text-muted)">' +
      'Start learning to unlock insights about your progress. Study words and complete reviews to build your learning profile.' +
      '</div>';
    container.innerHTML = h;
    return;
  }

  // Premium gate: check if advanced insights are available
  var _hasAdvanced = window.__premium && window.__premium.hasFeature(window.__premium.FEATURES.ADVANCED_INSIGHTS);

  var profile = analytics.profile;
  var periods = analytics.periods;

  // Locked panel for free users — Advanced Insights content (weekly/monthly
  // summaries, root breakdowns, forecasts) is premium-only. Free users see
  // ONLY the locked panel, never partial real data alongside a lock message.
  if (!_hasAdvanced) {
    h += '<div class="profile-subsection" style="border:1px solid var(--gold-dim);border-radius:var(--radius-card);padding:16px;text-align:center">';
    h += '<div style="font-size:24px;margin-bottom:6px">' + uiIcon('trend', true) + '</div>';
    h += '<div style="font-family:var(--serif);font-size:15px;color:var(--gold-light);margin-bottom:6px">Advanced Insights</div>';
    h += '<div style="font-size:12px;color:var(--text-muted);line-height:1.6;margin-bottom:12px">' +
      'Track your progress trends, view weekly and monthly summaries, and get personalized learning forecasts with Premium.' +
      '</div>';
    h += '<button class="btn btn-sm" type="button" onclick="if(window.__premium)window.__premium.requestUpgrade(\'advanced-insights\')">' + uiIcon('star') + 'Upgrade to Premium</button>';
    h += '</div>';
    container.innerHTML = h;
    return;
  }

  // Weekly Summary
  if (periods && periods.week) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('trend') + 'This Week</div>';
    h += '<div class="profile-insight-grid">';
    h += '<div><span class="profile-bar-value">+' + (periods.week.gainMastered || 0) + '</span><span class="profile-pstat-label">Words Gained</span></div>';
    h += '<div><span class="profile-bar-value">' + periods.week.totalReviews + '</span><span class="profile-pstat-label">Reviews</span></div>';
    h += '<div><span class="profile-bar-value">' + periods.week.daysActive + '</span><span class="profile-pstat-label">Active Days</span></div>';
    h += '<div><span class="profile-bar-value">' + (periods.week.avgReviewsPerDay || 0) + '</span><span class="profile-pstat-label">Avg/Day</span></div>';
    h += '</div></div>';
  }

  // Monthly Summary
  if (periods && periods.month) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('chart') + 'This Month</div>';
    h += '<div class="profile-insight-grid">';
    h += '<div><span class="profile-bar-value">+' + (periods.month.gainMastered || 0) + '</span><span class="profile-pstat-label">Words Gained</span></div>';
    h += '<div><span class="profile-bar-value">' + periods.month.totalReviews + '</span><span class="profile-pstat-label">Reviews</span></div>';
    h += '<div><span class="profile-bar-value">' + periods.month.daysActive + '</span><span class="profile-pstat-label">Active Days</span></div>';
    h += '</div></div>';
  }

  // Strong & Weak Roots
  if (profile) {
    if (profile.strongRoots && profile.strongRoots.length > 0) {
      h += '<div class="profile-subsection">';
      h += '<div class="profile-subsection-title">' + uiIcon('fire') + 'Strongest Roots</div>';
      for (var sri = 0; sri < Math.min(profile.strongRoots.length, 5); sri++) {
        var sr = profile.strongRoots[sri];
        h += '<div class="profile-bar-row"><span class="profile-bar-label" style="font-size:11px">' + sr.root + '</span><span style="font-size:11px;color:var(--text-muted);flex:1">' + (sr.rootMeaning || '') + '</span><span class="profile-bar-value" style="font-size:11px;color:var(--green)">' + sr.masteryScore + '%</span></div>';
      }
      h += '</div>';
    }
    if (profile.weakRoots && profile.weakRoots.length > 0) {
      h += '<div class="profile-subsection">';
      h += '<div class="profile-subsection-title">' + uiIcon('leaf') + 'Needs Practice</div>';
      for (var wri = 0; wri < Math.min(profile.weakRoots.length, 5); wri++) {
        var wr = profile.weakRoots[wri];
        h += '<div class="profile-bar-row"><span class="profile-bar-label" style="font-size:11px">' + wr.root + '</span><span style="font-size:11px;color:var(--text-muted);flex:1">' + (wr.rootMeaning || '') + '</span><span class="profile-bar-value" style="font-size:11px;color:var(--red)">' + wr.masteryScore + '%</span></div>';
      }
      h += '</div>';
    }

    // Quiz Performance
    var quizHistory = typeof loadQuizHistory === 'function' ? loadQuizHistory() : null;
    if (quizHistory && quizHistory.total > 0) {
      var qAcc = Math.round((quizHistory.correct / quizHistory.total) * 100);
      h += '<div class="profile-subsection">';
      h += '<div class="profile-subsection-title">' + uiIcon('edit') + 'Quiz Performance</div>';
      h += '<div class="profile-insight-grid">';
      h += '<div><span class="profile-bar-value">' + quizHistory.total + '</span><span class="profile-pstat-label">Questions</span></div>';
      h += '<div><span class="profile-bar-value">' + qAcc + '%</span><span class="profile-pstat-label">Accuracy</span></div>';
      h += '</div></div>';
    }

    // Learning trends (consistency)
    if (periods && periods.consistency !== undefined) {
      h += '<div class="profile-subsection">';
      h += '<div class="profile-subsection-title">' + uiIcon('target') + 'Consistency</div>';
      h += '<div class="profile-bar-row"><span class="profile-bar-label" style="font-size:11px">Active days</span><div class="profile-bar-track"><div class="profile-bar-fill" style="width:' + periods.consistency + '%;background:var(--gold)"></div></div><span class="profile-bar-value" style="font-size:11px">' + periods.consistency + '%</span></div>';
      h += '</div>';
    }

    // Forecasts
    if (analytics.forecasts) {
      h += '<div class="profile-subsection">';
      h += '<div class="profile-subsection-title">🔮 Forecasts</div>';
      h += '<div class="profile-insight-grid">';
      h += '<div><span class="profile-bar-value">' + (analytics.forecasts.predictedMastered['7'] || 0) + '</span><span class="profile-pstat-label">7 Day</span></div>';
      h += '<div><span class="profile-bar-value">' + (analytics.forecasts.predictedMastered['30'] || 0) + '</span><span class="profile-pstat-label">30 Day</span></div>';
      h += '<div><span class="profile-bar-value">' + (analytics.forecasts.predictedMastered['90'] || 0) + '</span><span class="profile-pstat-label">90 Day</span></div>';
      h += '</div></div>';
    }
  }

  // Milestone insight
  var coverage = typeof calculateCoverage === 'function' ? calculateCoverage() : null;
  var covPct = coverage ? coverage.coveragePercent : 0;
  var ms = typeof getMilestoneStatus === 'function' ? getMilestoneStatus(covPct) : null;
  if (ms && ms.nextMilestone) {
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('target') + 'Next Milestone</div>';
    h += '<div class="ai-card-sm" style="padding:8px 12px">';
    h += '<div class="ai-text-sm ai-c-gold" style="font-weight:500;margin-bottom:2px">' + dataIcon(ms.nextMilestone.icon) + ms.nextMilestone.label + '</div>';
    h += '<div class="ai-label-xs">~' + ms.wordsToNextMilestone + ' words, ~' + ms.lessonsToNextMilestone + ' lessons away</div>';
    h += '</div></div>';
  }

  container.innerHTML = h;
}

// ═══════════════════════════════════════════════════════════════
// PROFILE — About Section
// ═══════════════════════════════════════════════════════════════

/**
 * @param {Element} [container] - defaults to Profile's About tab; guests get
 *   it under the sign-in form (#auth-about). Only one copy exists at a time,
 *   so its element ids stay unique.
 */
function renderProfileAbout(container) {
  container = container || document.getElementById('profile-about');
  if (!container) return;
  var other = document.getElementById(container.id === 'auth-about' ? 'profile-about' : 'auth-about');
  if (other) other.innerHTML = '';

  var h = '';
  h += '<div class="pf-about-card">';
  h += '<div class="pf-about-header">';
  h += '<div class="pf-about-icon">' + uiIcon('book-open', true) + '</div>';
  h += '<div class="pf-about-info">';
  h += '<div class="pf-about-name">Bayan</div>';
  h += '<div class="pf-about-version">v2.0 · Understand the Quran, one word at a time</div>';
  h += '</div></div>';
  h += '<div class="pf-about-desc">Bayan is a free, open-source Quranic Arabic learning app. It uses spaced repetition, root analysis, and context-based learning to help you understand the Quran in its original language.</div>';
  h += '<div class="pf-about-mission"><span class="pf-about-mission-icon">' + uiIcon('target', true) + '</span> Our mission is to make Quranic Arabic accessible to everyone, anywhere, for free.</div>';

  // Quran Data Attribution
  h += '<div class="pf-about-attribution">';
  h += '<div class="pf-about-attrib-icon">📜</div>';
  h += '<div class="pf-about-attrib-text">';
  h += '<div class="pf-about-attrib-title">Quran Data Attribution</div>';
  // URLs split to avoid build.js comment stripper which strips // as line comments
  var $tanzilUrl = 'https:' + '/' + '/tanzil.net';
  var $ccUrl = 'https:' + '/' + '/creativecommons.org/licenses/by-sa/4.0/';
  h += '<div class="pf-about-attrib-line">Arabic text from <a href="' + $tanzilUrl + '" target="_blank" rel="noopener noreferrer">Tanzil Project</a> and The Noble Qur\'an Encyclopedia.</div>';
  h += '<div class="pf-about-attrib-line">English translation by <strong>Saheeh International</strong> (from Tanzil.net).</div>';
  var $ccByUrl = 'https:' + '/' + '/creativecommons.org/licenses/by/3.0/';
  h += '<div class="pf-about-attrib-line">Page index: <a href="' + $tanzilUrl + '" target="_blank" rel="noopener noreferrer">Tanzil Quran Metadata</a>, <a href="' + $ccByUrl + '" target="_blank" rel="noopener noreferrer">CC BY 3.0</a>.</div>';
  h += '<div class="pf-about-attrib-line" style="font-size:11px;color:var(--text-muted);margin-top:4px">Licensed under <a href="' + $ccUrl + '" target="_blank" rel="noopener noreferrer" style="color:var(--text-muted);text-decoration:underline">CC-BY-SA 4.0</a>.</div>';
  // Recitation and the Arabic font (Read Arabic from zero)
  var $everyayahUrl = 'https:' + '/' + '/everyayah.com';
  var $sheherazadeUrl = 'https:' + '/' + '/software.sil.org/scheherazade/';
  h += '<div class="pf-about-attrib-line">Recitation by <strong>Mahmoud Khalil Al-Husary</strong>, from <a href="' + $everyayahUrl + '" target="_blank" rel="noopener noreferrer">everyayah.com</a>.</div>';
  var $qalignUrl = 'https:' + '/' + '/github.com/cpfair/quran-align';
  var $ccBy4Url = 'https:' + '/' + '/creativecommons.org/licenses/by/4.0/';
  h += '<div class="pf-about-attrib-line">Word timings for the recitation from <a href="' + $qalignUrl + '" target="_blank" rel="noopener noreferrer">quran-align</a> by Collin Fair, <a href="' + $ccBy4Url + '" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</div>';
  h += '<div class="pf-about-attrib-line">Al-Husary, muʿallim (teaching) recitation · <a href="' + $everyayahUrl + '" target="_blank" rel="noopener noreferrer">everyayah.com</a></div>';
  var $quranComUrl = 'https:' + '/' + '/quran.com';
  h += '<div class="pf-about-attrib-line">Word-by-word audio (Quran reader and Read Arabic from zero) from <a href="' + $quranComUrl + '" target="_blank" rel="noopener noreferrer">quran.com</a>.</div>';
  h += '<div class="pf-about-attrib-line">Arabic set in Scheherazade New by <a href="' + $sheherazadeUrl + '" target="_blank" rel="noopener noreferrer">SIL International</a>, under the SIL Open Font License.</div>';
  h += '</div></div>';

  // Links
  h += '<div class="pf-about-links">';
  h += '<button class="pf-about-link" id="btn-help" type="button">' + uiIcon('help-circle') + 'How to use Bayan</button>';
  // URLs are split to avoid damage from build.js comment stripper which strips // as line comments
  var $ghUrl = 'https:' + '/' + '/github.com/adnankamal2708-hub/quran-ap';
  h += '<a class="pf-about-link pf-about-link-ext" href="' + $ghUrl + '" target="_blank" rel="noopener noreferrer">🌐 GitHub</a>';
  h += '<button class="pf-about-link" id="btn-send-feedback" type="button">' + uiIcon('message-circle') + 'Send Feedback</button>';
  h += '<span class="pf-about-link pf-about-link-static">📜 Open Source (MIT)</span>';
  h += '<a class="pf-about-link pf-about-link-ext" href="privacy-policy.html" target="_blank" rel="noopener noreferrer" id="profile-privacy-link">' + uiIcon('lock') + 'Privacy Policy</a>';
  h += '<a class="pf-about-link pf-about-link-ext" href="terms-of-service.html" target="_blank" rel="noopener noreferrer" id="profile-terms-link">📜 Terms of Service</a>';
  h += '</div>';

  h += '<div class="pf-about-footer">Made with ' + uiIcon('heart') + 'for the love of the Quran</div>';
  h += '</div>';

  container.innerHTML = h;

  // How to use Bayan (it can also show the welcome again)
  var helpBtn = document.getElementById('btn-help');
  if (helpBtn && typeof showHelp === 'function') helpBtn.onclick = showHelp;

  // Wire the Send Feedback button
  var fbBtn = document.getElementById('btn-send-feedback');
  if (fbBtn && window.__feedback && typeof window.__feedback.showModal === 'function') {
    fbBtn.onclick = function() {
      window.__feedback.showModal();
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// PROFILE — Achievements Section
// ═══════════════════════════════════════════════════════════════

function renderProfileAchievements() {
  var container = document.getElementById('profile-achievements');
  if (!container) return;

  var achievements = (window.__analytics && window.__analytics.getAllAchievements) ? window.__analytics.getAllAchievements() : [];
  var stats = (window.__analytics && window.__analytics.getAchievementStats) ? window.__analytics.getAchievementStats() : null;

  var earned = achievements.filter(function(a) { return a.earned; });
  var locked = achievements.filter(function(a) { return !a.earned; });
  var totalPct = stats ? stats.progressPercent : (achievements.length > 0 ? Math.round((earned.length / achievements.length) * 100) : 0);

  var h = '';

  if (achievements.length === 0) {
    h += '<div class="profile-ach-empty">' +
      '<div class="profile-ach-empty-icon">' + uiIcon('award', true) + '</div>' +
      '<div class="profile-ach-empty-text">Complete your first lesson to start earning achievements.</div>' +
      '<div class="profile-ach-empty-sub">Milestones are unlocked as you master words, maintain streaks, and progress through the Foundation Course.</div>' +
      '</div>';
  } else {
    // ── Premium Progress Summary ──
    h += '<div class="profile-ach-summary">';
    h += '<div class="profile-ach-summary-top">';
    h += '<div class="profile-ach-summary-icon">' + uiIcon('award', true) + '</div>';
    h += '<div class="profile-ach-summary-info">';
    h += '<div class="profile-ach-summary-title">Progress Summary</div>';
    h += '<div class="profile-ach-summary-sub">' + earned.length + ' of ' + achievements.length + ' unlocked</div>';
    h += '</div>';
    h += '<div class="profile-ach-summary-pct">' + totalPct + '%</div>';
    h += '</div>';
    h += '<div class="profile-ach-progress-track"><div class="profile-ach-progress-fill" style="width:' + totalPct + '%"></div></div>';

    // Category breakdown
    if (stats && stats.byCategory) {
      var catKeys = Object.keys(stats.byCategory);
      if (catKeys.length > 0) {
        h += '<div class="profile-ach-cats">';
        for (var cki = 0; cki < catKeys.length; cki++) {
          var cat = catKeys[cki];
          var catData = stats.byCategory[cat];
          var catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
          h += '<div class="profile-ach-cat-item">';
          h += '<span class="profile-ach-cat-label">' + catLabel + '</span>';
          h += '<span class="profile-ach-cat-count">' + catData.earned + '/' + catData.total + '</span>';
          h += '</div>';
        }
        h += '</div>';
      }
    }
    h += '</div>';

    // ── Completed Section ──
    if (earned.length > 0) {
      h += '<div class="profile-ach-section">';
      h += '<div class="profile-ach-section-header">';
      h += '<span class="profile-ach-section-icon">✓</span>';
      h += '<span class="profile-ach-section-title">Completed</span>';
      h += '<span class="profile-ach-section-count">' + earned.length + '</span>';
      h += '</div>';
      h += '<div class="profile-ach-grid">';
      for (var ei = 0; ei < earned.length; ei++) {
        var ea = earned[ei];
        h += '<div class="profile-ach-card earned">';
        h += '<div class="profile-ach-card-top">';
        h += '<div class="profile-ach-icon earned-icon">' + dataIcon(ea.icon || 'award', true) + '</div>';
        h += '<div class="profile-ach-card-info">';
        h += '<div class="profile-ach-title">' + ea.title + '</div>';
        h += '<div class="profile-ach-desc">' + ea.description + '</div>';
        h += '</div>';
        h += '<div class="profile-ach-check">✓</div>';
        h += '</div>';
        if (ea.earnedDate) {
          h += '<div class="profile-ach-date">Earned ' + ea.earnedDate + '</div>';
        }
        h += '</div>';
      }
      h += '</div></div>';
    }

    // ── In Progress Section ──
    var inProgress = [];
    var trulyLocked = [];
    var catEarnedMap = {};
    if (stats && stats.byCategory) {
      var ckeys = Object.keys(stats.byCategory);
      for (var czi = 0; czi < ckeys.length; czi++) {
        catEarnedMap[ckeys[czi]] = stats.byCategory[ckeys[czi]];
      }
    }
    for (var xi = 0; xi < locked.length; xi++) {
      var lc = locked[xi];
      var catInfo = catEarnedMap[lc.category];
      if (catInfo && catInfo.earned > 0 && catInfo.earned < catInfo.total) {
        inProgress.push(lc);
      } else {
        trulyLocked.push(lc);
      }
    }

    if (inProgress.length > 0) {
      h += '<div class="profile-ach-section">';
      h += '<div class="profile-ach-section-header">';
      h += '<span class="profile-ach-section-icon">' + uiIcon('target', true) + '</span>';
      h += '<span class="profile-ach-section-title">In Progress</span>';
      h += '<span class="profile-ach-section-count">' + inProgress.length + '</span>';
      h += '</div>';
      h += '<div class="profile-ach-grid">';
      for (var pi = 0; pi < inProgress.length; pi++) {
        var pa = inProgress[pi];
        h += '<div class="profile-ach-card in-progress">';
        h += '<div class="profile-ach-card-top">';
        h += '<div class="profile-ach-icon inprogress-icon">' + dataIcon(pa.icon || 'award', true) + '</div>';
        h += '<div class="profile-ach-card-info">';
        h += '<div class="profile-ach-title">' + pa.title + '</div>';
        h += '<div class="profile-ach-desc">' + pa.description + '</div>';
        h += '</div>';
        h += '</div>';
        h += '<div class="profile-ach-progress-row"><div class="profile-ach-progress-dot"></div><span class="profile-ach-progress-text">In progress</span></div>';
        h += '</div>';
      }
      h += '</div></div>';
    }

    // ── Locked Section ──
    if (trulyLocked.length > 0) {
      h += '<div class="profile-ach-section">';
      h += '<div class="profile-ach-section-header">';
      h += '<span class="profile-ach-section-icon">' + uiIcon('lock', true) + '</span>';
      h += '<span class="profile-ach-section-title">Locked</span>';
      h += '<span class="profile-ach-section-count">' + trulyLocked.length + '</span>';
      h += '</div>';
      h += '<div class="profile-ach-grid">';
      for (var li = 0; li < trulyLocked.length; li++) {
        var la = trulyLocked[li];
        h += '<div class="profile-ach-card locked">';
        h += '<div class="profile-ach-card-top">';
        h += '<div class="profile-ach-icon locked-icon">' + dataIcon(la.icon || 'award', true) + '</div>';
        h += '<div class="profile-ach-card-info">';
        h += '<div class="profile-ach-title">' + la.title + '</div>';
        h += '<div class="profile-ach-desc">' + la.description + '</div>';
        h += '</div>';
        h += '<div class="profile-ach-lock-icon">' + uiIcon('lock', true) + '</div>';
        h += '</div>';
        h += '</div>';
      }
      h += '</div></div>';
    }
  }

  container.innerHTML = h;
}


function renderProfileCalendar() {
  var container = document.getElementById('profile-calendar');
  if (!container) return;

  var srsStats = (window.__srs && window.__srs.getStats) ? window.__srs.getStats() : {};
  var streakData = typeof loadStreakData === 'function' ? loadStreakData() : { streak: 0 };
  var readingJourney = null;
  if (window.__quran && typeof window.__quran.getJourney === 'function') {
    readingJourney = window.__quran.getReadingJourneySummary();
  }

  var h = '';

  // Compact activity stats
  h += '<div class="profile-calendar-stats">';
  h += '<div class="profile-cal-stat"><span class="profile-bar-value">' + (srsStats.totalReviews || 0) + '</span><span class="profile-pstat-label">Total Reviews</span></div>';
  h += '<div class="profile-cal-stat"><span class="profile-bar-value">' + (srsStats.reviewsToday || 0) + '</span><span class="profile-pstat-label">Today</span></div>';
  h += '<div class="profile-cal-stat"><span class="profile-bar-value">' + streakData.streak + '</span><span class="profile-pstat-label">Day Streak</span></div>';
  h += '<div class="profile-cal-stat"><span class="profile-bar-value">' + (streakData.lastDate || '—') + '</span><span class="profile-pstat-label">Last Active</span></div>';
  h += '</div>';

  // Reading activity
  if (readingJourney) {
    var surahCount = readingJourney.surahs ? Object.keys(readingJourney.surahs).length : 0;
    h += '<div class="profile-subsection">';
    h += '<div class="profile-subsection-title">' + uiIcon('book-open') + 'Reading Activity</div>';
    h += '<div class="profile-insight-grid">';
    h += '<div><span class="profile-bar-value">' + surahCount + '</span><span class="profile-pstat-label">Surahs Read</span></div>';
    h += '<div><span class="profile-bar-value">' + (readingJourney.totalAyahsRead || 0) + '</span><span class="profile-pstat-label">Ayahs Read</span></div>';
    h += '<div><span class="profile-bar-value">' + (readingJourney.openings || 0) + '</span><span class="profile-pstat-label">Sessions</span></div>';
    h += '<div><span class="profile-bar-value">' + (readingJourney.readingStreak || 0) + '</span><span class="profile-pstat-label">Reading Streak</span></div>';
    h += '</div></div>';
  }

  // Learning milestones summary
  var fTotal = typeof getFoundationLessonCount === 'function' ? getFoundationLessonCount() : 0;
  var fCompleted = typeof getCompletedFoundationLessonCount === 'function' ? getCompletedFoundationLessonCount() : 0;
  var surahIds = typeof getSurahsWithVocabulary === 'function' ? getSurahsWithVocabulary() : [];
  var sCompleted = typeof getCompletedSurahCount === 'function' ? getCompletedSurahCount() : 0;

  h += '<div class="profile-subsection">';
  h += '<div class="profile-subsection-title">' + uiIcon('target') + 'Learning Milestones</div>';
  h += '<div style="display:flex;flex-direction:column;gap:6px">';
  h += '<div class="pui-milestone"><span>Foundation Lessons</span><span class="ai-c-gold">' + fCompleted + '/' + fTotal + '</span></div>';
  h += '<div class="pui-milestone"><span>Surahs Studied</span><span class="ai-c-gold">' + sCompleted + '/' + surahIds.length + '</span></div>';
  h += '</div></div>';

  container.innerHTML = h;
}

// ═══════════════════════════════════════════════════════════════
// PROFILE — Subtab Navigation
// ═══════════════════════════════════════════════════════════════

let _activeProfileTab = 'account';

function switchProfileTab(tabName) {
  _activeProfileTab = tabName;

  // Update tab buttons
  var tabBtns = document.querySelectorAll('.pf-tab');
  for (var i = 0; i < tabBtns.length; i++) {
    var btn = tabBtns[i];
    var isActive = btn.getAttribute('data-pf-tab') === tabName;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  }

  // Show/hide tab panels
  var panels = document.querySelectorAll('.pf-tab-content');
  for (var j = 0; j < panels.length; j++) {
    var panel = panels[j];
    var isActive = panel.getAttribute('data-pf-tab') === tabName;
    panel.classList.toggle('active', isActive);
  }

  // Render content for the newly active tab if needed
  if (tabName === 'progress') {
    renderProfileProgress();
    renderProfileInsights();
    renderProfileCalendar();
  } else if (tabName === 'achievements') {
    renderProfileAchievements();
  } else if (tabName === 'about') {
    renderProfileAbout();
  } else if (tabName === 'account' && typeof renderProfileView === 'function') {
    // Account info already rendered in renderFullProfile, refresh if needed
  }

  // Re-wire section-level events after content re-render.
  // The render* functions above use innerHTML which destroys any
  // previously attached event handlers on elements within the panels.
  if (typeof wireProfileSectionEvents === 'function') {
    wireProfileSectionEvents();
  }
}

// ── Wire profile tab clicks (event delegation on .pf-tab-bar parent) ──

let _lastTabBar = null;

function wireProfileTabEvents() {
  var bar = document.querySelector('.pf-tab-bar');
  if (!bar) return;
  // If the same DOM element is already wired, skip to avoid duplicates.
  // If renderFullProfile() replaces the entire profile HTML (innerHTML),
  // the old .pf-tab-bar is destroyed and a new one is created. In that
  // case, bar !== _lastTabBar, so we re-attach the delegation.
  if (bar === _lastTabBar) return;
  _lastTabBar = bar;

  // Use a single delegated listener instead of per-button onclick.
  // This is resilient against DOM re-renders, timing issues, and
  // accidental overwrites of onclick by other code paths.
  bar.addEventListener('click', function(e) {
    var btn = e.target.closest('.pf-tab');
    if (!btn) return;
    var tabName = btn.getAttribute('data-pf-tab');
    if (tabName) switchProfileTab(tabName);
  });
  // Keyboard support via delegated keydown
  bar.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var btn = e.target.closest('.pf-tab');
    if (!btn) return;
    e.preventDefault();
    var tabName = btn.getAttribute('data-pf-tab');
    if (tabName) switchProfileTab(tabName);
  });
}

// ═══════════════════════════════════════════════════════════════
// WIRE — Profile section events
// ═══════════════════════════════════════════════════════════════

function wireProfileSectionEvents() {
  function $pwire(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.onclick = fn;
    el.onkeydown = function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    };
  }

  // Profile path clicks (stats sections)
  var pathEls = document.querySelectorAll('.profile-bar-row.clickable');
  for (var pi = 0; pi < pathEls.length; pi++) {
    (function(el) {
      var action = el.getAttribute('data-action');
      el.onclick = function() {
        if (action === 'foundation' && typeof goToFoundationLesson === 'function') {
          goToFoundationLesson(typeof getCurrentFoundationLessonIndex === 'function' ? getCurrentFoundationLessonIndex() : 0);
        } else if (action === 'review' && typeof startReview === 'function') {
          startReview();
        } else if (action === 'list' && typeof switchView === 'function') {
          switchView('list');
        } else if (typeof switchView === 'function') {
          switchView('learn');
        }
      };
    })(pathEls[pi]);
  }
}

// ═══════════════════════════════════════════════════════════════
// UPDATE — renderProfileView to include all sections
// ═══════════════════════════════════════════════════════════════

// ── Loading/rendering guard to prevent race conditions ──
let _renderingProfile = false;
let _profileRenderAttempts = 0;
let _maxProfileRenderAttempts = 2;
let _profileRenderTimer = null;
let _profileShowingFallback = false;
let _retryScheduled = false;

/**
 * Render a meaningful fallback in the skeleton container when profile
 * rendering fails. This ensures the profile page NEVER appears blank.
 * 
 * Strategy: instead of hiding the skeleton (which leaves the profile
 * container empty), we replace the skeleton's inner content with an
 * informative error state that includes a retry button.
 */
function _showProfileFallback() {
  // Mark that fallback is active so the finally block won't hide it
  _profileShowingFallback = true;
  var skel = document.getElementById('profile-skeleton');
  if (!skel) return;
  // Replace skeleton placeholder shapes with a fallback message
  skel.innerHTML =
    '<div class="profile-skeleton-card" style="text-align:center;padding:40px 20px">' +
      '<div style="font-size:48px;margin-bottom:12px;opacity:0.6">' + uiIcon('book-open', true) + '</div>' +
      '<div style="font-size:16px;color:var(--gold-light,#e8c97a);margin-bottom:8px;font-weight:500">Bayan Profile</div>' +
      '<p style="font-size:12px;color:var(--text-muted,#8a8070);line-height:1.5;margin:0 auto 16px;max-width:280px">' +
        'Your profile was temporarily unavailable. Tap retry to try again.' +
      '</p>' +
      '<button class="btn" onclick="if(window.__profileUI&&window.__profileUI.renderFullProfile)window.__profileUI.renderFullProfile()" ' +
        'style="padding:8px 20px;font-size:12px;min-height:36px;cursor:pointer">↻ Retry</button>' +
    '</div>';
  // Keep the skeleton visible (active class) so the fallback shows
  skel.classList.add('active');
}

function _showProfileSkeleton() {
  var skel = document.getElementById('profile-skeleton');
  if (skel) skel.classList.add('active');
}

function _hideProfileSkeleton() {
  var skel = document.getElementById('profile-skeleton');
  if (skel) skel.classList.remove('active');
}

/**
 * Render the full Profile view with all sub-tabs.
 * Defensively guards against:
 *   - Auth not yet initialized (shows skeleton until auth resolves)
 *   - Double render calls (idempotency via _renderingProfile flag)
 *   - Null references (guarded DOM access)
 *   - async race between renderProfileView and updateAuthUI
 *   - ANY rendering error (shows fallback instead of blank page)
 *   - Rendering timeout (10s safeguard timer)
 */
async function renderFullProfile(preferredTab) {
  // Idempotency guard — prevent concurrent renders.
  // If a previous render is stuck (e.g., timed out), allow retry.
  if (_renderingProfile) {
    if (_profileRenderAttempts < _maxProfileRenderAttempts) {
      _renderingProfile = false;
    } else {
      return;
    }
  }
  _renderingProfile = true;
  _profileRenderAttempts++;

  // Reset to Account tab by default
  _activeProfileTab = preferredTab || 'account';

  try {
    // Cancel any stale render timer
    if (_profileRenderTimer) {
      clearTimeout(_profileRenderTimer);
      _profileRenderTimer = null;
    }

    // Show loading skeleton immediately — never leaves the view blank
    _showProfileSkeleton();

    // Set a safeguard timer: if rendering takes more than 10s total,
    // show fallback so the profile is never stuck at skeleton forever
    _profileRenderTimer = setTimeout(function () {
      if (_renderingProfile) {
        console.warn('[profile] renderFullProfile timed out (>10s) — showing fallback');
        _showProfileFallback();
        _renderingProfile = false;
      }
    }, 10000);

    // Wait for auth to be ready (up to 5 seconds)
    var authReady = false;
    var authWaitStart = Date.now();
    while (!authReady && (Date.now() - authWaitStart < 5000)) {
      if (typeof isAuthReady === 'function' && isAuthReady()) {
        authReady = true;
      } else {
        // Yield to event loop before checking again
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    }

    // Check current user status
    var user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;

    // ── Wire subtab navigation immediately ──
    // The .pf-tab-bar is static HTML, so the delegation listener
    // can be attached before async Firebase operations complete.
    // This ensures tabs are interactive even while profile content
    // is still loading from the server.
    // Always wire, regardless of auth state, because the tab bar
    // exists in the HTML unconditionally.
    wireProfileTabEvents();

    if (user) {
      // ── Logged in: render full profile content ──
      await renderProfileView();
      renderProfileProgress();
      renderProfileInsights();
      renderProfileAchievements();
      renderProfileCalendar();
      renderProfileAbout();

      // Activate the correct tab
      switchProfileTab(_activeProfileTab);

      // Wire section-level events (after DOM is populated)
      wireProfileSectionEvents();
    } else {
      // ── Not logged in: show auth view
      // Show auth form while still in profile view context
      if (typeof showAuthView === 'function') {
        // Profile-tab entry point — exposes Google sign-in (Stage A gate).
        showAuthView('login', { google: true });
      }
      renderProfileAbout(document.getElementById('auth-about'));

      // Switch to auth view — this ensures the login form is visible
      // and the profile skeleton is hidden naturally by the view switch.
      // We call switchView AFTER showAuthView so the auth forms are ready.
      //
      // Defer to the next microtask: when auth is already ready this branch
      // runs synchronously INSIDE the outer switchView('profile') call while
      // its re-entrant guard (_switchingView) is still held, which would make
      // this nested switchView('auth') a silent no-op and leave guests stuck
      // on the static profile view. The deferral guarantees the guard has
      // been released before switching.
      await Promise.resolve();
      if (typeof switchView === 'function') {
        switchView('auth', { navContext: 'profile' });
      }
    }
  } catch (e) {
    // Defensive: if anything fails, render fallback content
    // so the user NEVER sees a blank profile page.
    console.warn('[profile] renderFullProfile error:', e);

    // Auto-retry once if this is the first attempt
    if (_profileRenderAttempts < _maxProfileRenderAttempts) {
      console.log('[profile] Auto-retrying render in 1s...');
      _renderingProfile = false; // Release guard for retry
      var retryTab = _activeProfileTab;
      await new Promise(function (r) { setTimeout(r, 1000); });
      // Only retry if profile view is still the active view
      if (typeof currentView === 'undefined' || currentView === 'profile') {
        _retryScheduled = true; // Signal finally to preserve the retry's skeleton
        renderFullProfile(retryTab);
        return; // Return to original call's finally block
      }
    } else {
      // Render fallback UI so the profile is never blank
      console.warn('[profile] Max retries reached — showing fallback UI');
      _showProfileFallback();
    }
  } finally {
    // Ensure safeguard timer is cleared
    if (_profileRenderTimer) {
      clearTimeout(_profileRenderTimer);
      _profileRenderTimer = null;
    }
    // Always hide skeleton and release guard
    // BUT: if fallback was shown (on final failure), keep it visible
    // BUT: if a retry is in flight, don't hide its skeleton
    if (!_profileShowingFallback && !_retryScheduled) {
      _hideProfileSkeleton();
    }
    // Ensure content always starts at top after rendering completes
    // This prevents content from appearing below the viewport
    var _pContentEl = document.getElementById('content');
    if (_pContentEl) _pContentEl.scrollTop = 0;
    _profileShowingFallback = false;
    _retryScheduled = false;
    _renderingProfile = false;
  }
}

// ── Helper ────────────────────────────────────────────────────

function hideProfileMessage(el) {
  if (!el) return;
  el.textContent = '';
  el.style.display = 'none';
}

// ── Export ────────────────────────────────────────────────────

window.__profileUI = {
  init: initProfileUI,
  render: renderProfileView,
  renderFullProfile: renderFullProfile,
  renderProgress: renderProfileProgress,
  renderInsights: renderProfileInsights,
  renderAchievements: renderProfileAchievements,
  renderCalendar: renderProfileCalendar,
  renderAbout: renderProfileAbout,
  isRendering: function () { return _renderingProfile; },
};
