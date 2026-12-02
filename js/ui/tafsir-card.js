// ═══════════════════════════════════════════════════════════════
// tafsir-card.js — The tafsir note under a verse, with its source
// ═══════════════════════════════════════════════════════════════

// Each source: the credit line and its quran.com links. quran.com has no
// English al-Baghawi, so his note links to the Arabic only.
var TAFSIR_SOURCES = {
  ibnKathir: {
    work: 'Ibn Kathir, Tafsir al-Quran al-Azim', short: 'Ibn Kathir',
    links: [['ar-tafsir-ibn-kathir', 'Arabic original'], ['en-tafisr-ibn-kathir', 'English (abridged)']]
  },
  baghawi: {
    work: 'Al-Baghawi, Maʿālim al-Tanzīl', short: 'Al-Baghawi',
    links: [['ar-tafsir-al-baghawi', 'Arabic original']]
  }
};

/**
 * A tafsir note on a verse, shared by the lesson word card and the word
 * explorer. Shows Bayan's own English translation of a passage of the
 * scholar's Arabic (public domain; the exact Arabic is the word's `tafsir`
 * field). English translations on quran.com are under copyright, so they
 * are linked, not shown. A word with no fitting passage shows the links alone.
 * @param {string} english - translated passage, or '' for none
 * @param {string} verseKey - e.g. '2:255'
 * @param {string} [source] - 'baghawi', or empty for Ibn Kathir
 * @returns {string} HTML
 */
function tafsirHtml(english, verseKey, source) {
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var src = TAFSIR_SOURCES[source] || TAFSIR_SOURCES.ibnKathir;
  var base = 'https://quran.com/' + encodeURIComponent(verseKey).replace('%3A', ':') + '/tafsirs/';
  var links = 'Sources: ' + src.links.map(function (l) {
    return '<a href="' + base + l[0] + '" target="_blank" rel="noopener">' + l[1] + '</a>';
  }).join(' · ');
  return (english ? '<p class="tafsir-quote">' + esc(english) + '</p>' : '') +
    '<p class="tafsir-source">' + (english
      ? src.work + ', on ' + esc(verseKey) + '. Translated by Bayan from the Arabic.<br>'
      : src.short + ' on ' + esc(verseKey) + '. ') +
    links + '</p>';
}
