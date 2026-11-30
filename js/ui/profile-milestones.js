// ═══════════════════════════════════════════════════════════════
// PROFILE — Milestones tab: what was reached, and the next step in each area
// Data: window.__milestones.get() (js/milestones.js)
// ═══════════════════════════════════════════════════════════════

var _MS_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-07-15' or '2026-6-29' → '15 Jul 2026' (read as written, no time-zone shift).
 *  Also used by the Progress tab (profile-ui.js). */
function formatShortDate(iso) {
  var p = String(iso || '').split('-');
  if (p.length !== 3) return '';
  return Number(p[2]) + ' ' + (_MS_MONTHS[Number(p[1]) - 1] || '') + ' ' + p[0];
}

function _msRow(left, right) {
  return '<li class="profile-ms-row"><span class="profile-ms-name">' + left +
    '</span><span class="profile-ms-value">' + right + '</span></li>';
}

function renderProfileMilestones() {
  var container = document.getElementById('profile-achievements');
  if (!container) return;
  var data = (window.__milestones && window.__milestones.get) ? window.__milestones.get() : null;
  if (!data) { container.innerHTML = ''; return; }

  var h = '';
  if (data.reached.length > 0) {
    h += '<section class="profile-ms-section"><h3 class="profile-ms-heading">Reached</h3><ul class="profile-ms-list">';
    data.reached.forEach(function(r) { h += _msRow(r.title, formatShortDate(r.date)); });
    h += '</ul></section>';
  } else {
    h += '<p class="profile-ms-intro">Milestones appear here as you learn.</p>';
  }
  if (data.next.length > 0) {
    h += '<section class="profile-ms-section"><h3 class="profile-ms-heading">Next</h3><ul class="profile-ms-list">';
    data.next.forEach(function(n) {
      h += _msRow(n.label, n.current + n.unit + ' of ' + n.target + n.unit);
    });
    h += '</ul></section>';
  }
  container.innerHTML = h;
}
