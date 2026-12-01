// ═══════════════════════════════════════════════════════════════
// saved-verses-ui.js — The Save button on each verse and the
// "Saved verses" list on the Quran tab
//
// Each verse in the reader has a bookmark button beside its play button
// (drawn by js/ui/quran.js, labelled here). The list sits above the surah
// list, newest first; a tap opens the reader at that verse. Storage and
// the free limit: js/data-core/saved-verses.js.
// ═══════════════════════════════════════════════════════════════

function _savedVerseKey(verse) {
  return (typeof _quranSurahId !== 'undefined' ? _quranSurahId : '') + ':' + verse;
}

/** Draw every Save button in the reader to match what is saved. */
function syncSavedVerseButtons() {
  var buttons = document.querySelectorAll('#quran-verses .quran-ayah-save');
  for (var i = 0; i < buttons.length; i++) {
    var verse = parseInt(buttons[i].getAttribute('data-verse'), 10);
    var saved = isVerseSaved(_savedVerseKey(verse));
    buttons[i].innerHTML = uiIcon('bookmark', true);
    buttons[i].setAttribute('aria-pressed', saved ? 'true' : 'false');
    buttons[i].setAttribute('aria-label', t(saved ? 'reader.unsaveVerse' : 'reader.saveVerse', { n: verse }));
  }
}

/** A verse's Save button: save it, or unsave it if it is saved. */
function toggleVerseSave(verse) {
  var result = toggleSavedVerse(_savedVerseKey(verse));
  syncSavedVerseButtons();
  if (typeof showToast !== 'function') return;
  if (result === 'limit') showToast(t('reader.saveLimit', { n: APP_FACTS.limits.savedVerses }), 'warning', 4000);
  else if (result === 'saved') showToast(t('reader.saved', { n: verse }), 'success', 2500);
  else showToast(t('reader.unsaved', { n: verse }), 'info', 2500);
}

// The newest few stay in view; the rest fold away, so a full list does not
// push the surahs off the first screen.
var SAVED_VERSES_SHOWN = 3;

function _savedVerseItemHtml(key) {
  var parts = key.split(':');
  var info = typeof _getSurahInfo === 'function' ? _getSurahInfo(+parts[0]) : null;
  var name = info ? info.name : t('saved.surah', { n: parts[0] });
  var k = escapeHtml(key);
  return '<li class="saved-verse-row"><button type="button" class="saved-verse-item" data-verse-key="' + k + '">' +
    uiIcon('bookmark', true) + '<span>' + escapeHtml(t('saved.item', { surah: name, n: parts[1] })) + '</span>' +
    '<span class="saved-verse-ref" aria-hidden="true">' + k + '</span></button>' +
    '<button type="button" class="saved-verse-remove" data-verse-key="' + k + '" aria-label="' +
    escapeHtml(t('saved.remove', { surah: name, n: parts[1] })) + '">' + uiIcon('x', true) + '</button></li>';
}

/**
 * The list for the top of the surah list; '' when nothing is saved.
 * @param {boolean} [moreOpen] - keep the folded part open (a redraw after Remove)
 */
function savedVersesListHtml(moreOpen) {
  var keys = savedVerseList();
  if (!keys.length) return '';
  var html = '<section class="saved-verses" aria-labelledby="saved-verses-title">' +
    '<h3 class="saved-verses-title" id="saved-verses-title">' + escapeHtml(t('saved.title')) + '</h3>' +
    '<ul class="saved-verses-list">' + keys.slice(0, SAVED_VERSES_SHOWN).map(_savedVerseItemHtml).join('') + '</ul>';
  var rest = keys.slice(SAVED_VERSES_SHOWN);
  if (rest.length) {
    html += '<details class="saved-verses-more"' + (moreOpen ? ' open' : '') + '><summary>' +
      escapeHtml(t('saved.more', { n: rest.length })) + '</summary>' +
      '<ul class="saved-verses-list">' + rest.map(_savedVerseItemHtml).join('') + '</ul></details>';
  }
  return html + '</section>';
}

/** Remove a verse from the list; nothing if it is not saved (a double tap). */
function removeSavedVerse(key) {
  if (!isVerseSaved(key)) return;
  toggleSavedVerse(key);
  if (typeof showToast === 'function') showToast(t('saved.removed', { ref: key }), 'info', 2500);
}

/** Open the reader at a saved verse. */
function openSavedVerse(key) {
  var surah = parseInt(key.split(':')[0], 10);
  if (!surah) return;
  _quranScrollVerse = key;
  openSurahForReading(surah);
}

/** Connect the list's buttons (called after the surah list is drawn). */
function wireSavedVersesList(container) {
  var items = container.querySelectorAll('.saved-verse-item');
  for (var i = 0; i < items.length; i++) {
    items[i].onclick = function () { openSavedVerse(this.getAttribute('data-verse-key')); };
  }
  var removes = container.querySelectorAll('.saved-verse-remove');
  for (var j = 0; j < removes.length; j++) {
    removes[j].onclick = function () {
      var at = Array.prototype.indexOf.call(container.querySelectorAll('.saved-verse-remove'), this);
      removeSavedVerse(this.getAttribute('data-verse-key'));
      _redrawSavedVersesList(container, at);
    };
  }
}

/** Redraw the list in place after a Remove; the folded part stays as it was. */
function _redrawSavedVersesList(container, at) {
  var section = container.querySelector('.saved-verses');
  if (!section) return;
  var more = section.querySelector('.saved-verses-more');
  var html = savedVersesListHtml(!!(more && more.open));
  if (!html) { section.remove(); return; }
  section.outerHTML = html;
  wireSavedVersesList(container);
  // Focus would fall to the page top; keep it on the same row of the list.
  var left = container.querySelectorAll('.saved-verse-remove');
  if (left.length) left[Math.min(at, left.length - 1)].focus();
}
