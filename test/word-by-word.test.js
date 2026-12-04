#!/usr/bin/env node
/**
 * word-by-word.test.js — going through one ayah a word at a time
 * (js/data-core/word-by-word.js, js/ui/word-by-word-steps.js,
 * js/ui/word-by-word-ui.js).
 *
 * The run and markup are tested as plain data and strings; the screen uses
 * a tiny fake DOM and stub loaders, so the test sees what is shown, played
 * and saved. The facts themselves are tested in word-by-word-data.test.js.
 *
 * Run: node test/word-by-word.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
(0, eval)(require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'data-core', 'mastery.js'), 'utf8')); // isKnownSrsEntry

var store = {};
global.window = globalThis;
global.localStorage = {
  getItem: function (k) { return store.hasOwnProperty(k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; },
};
function load(rel) { (0, eval)(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')); }
load('js/i18n/strings-en.js');
global.escapeHtml = function (s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};
global.uiIcon = function (name) { return '<svg data-icon="' + name + '"></svg>'; };
global.audioCreditHtml = function () { return '<p class="credit">Recitation</p>'; };
load('js/services/audio.js');
load('js/data-core/daily-ayah.js');
load('js/data-core/word-by-word.js');
load('js/ui/word-by-word-steps.js');
load('js/ui/quran-word-panel.js'); // quranWordReportText
load('js/ui/word-by-word-ui.js');

var passed = 0, failed = 0, pending = Promise.resolve();
function test(name, fn) {
  pending = pending.then(async function () {
    try { await fn(); passed++; console.log('  ✅ ' + name); }
    catch (e) { failed++; console.log('  ❌ ' + name + '\n     ' + (e.message || e).split('\n')[0]); }
  });
}
function section(name) { pending = pending.then(function () { console.log('\n📋 ' + name); }); }

var VERSE = { text: 'قُلۡ هُوَ ٱللَّهُ أَحَدٌ', w: ['Say', 'He', 'Allah', '(is) One'], translation: 'Say, He is Allah, One.' };
var DATA = [[885, 1059, 234, 26], [293, 265, 2153, 30]];
var WORDS = {
  cw_26: { id: 'cw_26', root: 'أ-ح-د', rootMeaning: 'One' },
  cw_234: { id: 'cw_234', root: '—', rootMeaning: '' },
  cw_885: { id: 'cw_885', root: 'ق-و-ل', rootMeaning: 'To say' },
  cw_1059: { id: 'cw_1059', root: 'ه/و', rootMeaning: '' },
};
var DEPS = {
  surahName: 'Al-Ikhlas',
  wordById: function (id) { return WORDS[id] || null; },
  isKnown: function (id) { return id === 'cw_234'; },
};
function run112() { return buildWordByWordRun('112:1', VERSE, DATA, DEPS); }

section('The run');
test('one word per screen, with meaning, count, root and audio position', function () {
  var run = run112();
  assert.strictEqual(run.ref, '112:1');
  assert.strictEqual(run.surah, 112);
  assert.strictEqual(run.ayah, 1);
  assert.strictEqual(run.step, 'word');
  assert.strictEqual(run.index, 0);
  assert.deepStrictEqual(run.words.map(function (w) { return w.text; }), VERSE.text.split(' '));
  assert.deepStrictEqual(run.words.map(function (w) { return w.count; }), [293, 265, 2153, 30]);
  assert.deepStrictEqual(run.words.map(function (w) { return w.positions; }), [[1], [2], [3], [4]]);
  assert.strictEqual(run.words[3].meaning, '(is) One');
  assert.strictEqual(run.words[3].root, 'أ ح د');
  assert.strictEqual(run.words[3].rootMeaning, 'One');
  assert.strictEqual(run.words[3].wordId, 'cw_26');
});
test('a root that is not one Arabic root is not shown', function () {
  var run = run112();
  assert.strictEqual(run.words[2].root, '');   // "—"
  assert.strictEqual(run.words[1].root, '');   // two roots
  assert.strictEqual(run.words[1].wordId, 'cw_1059'); // still opens its lesson
});
test('known only when the lesson word is learned', function () {
  assert.deepStrictEqual(run112().words.map(function (w) { return w.known; }), [false, false, true, false]);
});
test('null when the words do not line up, so a wrong word is never shown', function () {
  assert.strictEqual(buildWordByWordRun('112:1', null, DATA, DEPS), null);
  assert.strictEqual(buildWordByWordRun('112:1', { text: VERSE.text }, DATA, DEPS), null);
  assert.strictEqual(buildWordByWordRun('112:1', VERSE, null, DEPS), null);
  assert.strictEqual(buildWordByWordRun('112:1', VERSE, [[1, 2, 3], [1, 2, 3]], DEPS), null);
  assert.strictEqual(buildWordByWordRun('112:1', VERSE, [[1, 2, 3, 4], [1, 2, 3]], DEPS), null);
});
test('a joined word is one screen with the recording of both parts', function () {
  var v = { text: 'مِنۢ بَعۡدِ مَا جَآءَ', w: ['from', 'after', 0, 'came'], ws: { 3: 2 } };
  var run = buildWordByWordRun('2:1', v, [[null, null, null], [10, null, 5]], DEPS);
  assert.strictEqual(run.words.length, 3);
  assert.strictEqual(run.words[1].text, 'بَعۡدِ مَا');
  assert.strictEqual(run.words[1].count, null);
  assert.deepStrictEqual(run.words.map(function (w) { return w.positions; }), [[1], [2], [3, 4]]);
});
test('"+N" is وَ or فَ plus the lesson word, and says so', function () {
  var v = { text: 'وَٱللَّهُ فَٱللَّهُ قَالَ', w: ['And Allah', 'So Allah', 'said'] };
  var run = buildWordByWordRun('3:1', v, [['+234', '+234', null], [1, 1, 1]], DEPS);
  assert.strictEqual(run.words[0].prefix, 'وَ');
  assert.strictEqual(run.words[1].prefix, 'فَ');
  assert.strictEqual(run.words[2].prefix, '');
  assert.strictEqual(run.words[0].wordId, 'cw_234');
  assert.strictEqual(run.words[2].wordId, null);
});
test('a missing meaning or lesson word leaves those parts empty', function () {
  var v = { text: 'قُلۡ هُوَ', w: ['', 'He'] };
  var run = buildWordByWordRun('9:9', v, [[777, null], [1, 1]], DEPS);
  assert.strictEqual(run.words[0].meaning, '');
  assert.strictEqual(run.words[0].wordId, null);
  assert.strictEqual(run.words[0].root, '');
});

section('Moving through');
test('Next goes word by word, then to the whole ayah', function () {
  var run = run112();
  [1, 2, 3].forEach(function (i) { wordByWordNext(run); assert.strictEqual(run.index, i); });
  wordByWordNext(run);
  assert.strictEqual(run.step, 'ayah');
  wordByWordNext(run);
  assert.strictEqual(run.step, 'ayah');
});
test('Previous goes back, from the whole ayah to the last word', function () {
  var run = run112();
  wordByWordPrev(run);
  assert.strictEqual(run.index, 0);
  run.step = 'ayah';
  wordByWordPrev(run);
  assert.strictEqual(run.step, 'word');
  assert.strictEqual(run.index, 3);
});
test('Going to a word stays inside the ayah', function () {
  var run = run112();
  run.step = 'ayah';
  wordByWordGoTo(run, 2);
  assert.strictEqual(run.step, 'word');
  assert.strictEqual(run.index, 2);
  wordByWordGoTo(run, 99);
  assert.strictEqual(run.index, 3);
  wordByWordGoTo(run, -4);
  assert.strictEqual(run.index, 0);
});

section('Understood ayahs');
test('saved on this device and still there after a reload', function () {
  store = {};
  assert.strictEqual(isWordByWordDone('112:1'), false);
  markWordByWordDone('112:1');
  markWordByWordDone('112:1');
  assert.strictEqual(isWordByWordDone('112:1'), true);
  assert.deepStrictEqual(JSON.parse(store[WBW_DONE_KEY]), ['112:1']);
});
test('bad saved data is ignored, never thrown', function () {
  store = {};
  store[WBW_DONE_KEY] = '{oops';
  assert.deepStrictEqual(loadWordByWordDone(), {});
  store[WBW_DONE_KEY] = '{"a":1}';
  assert.deepStrictEqual(loadWordByWordDone(), {});
  store[WBW_DONE_KEY] = '["1:1", 5, "x", null, "2:255"]';
  assert.deepStrictEqual(loadWordByWordDone(), { '1:1': true, '2:255': true });
});

section('Word screen');
test('the word, its meaning, root, count, "Word 1 of 4" and the buttons', function () {
  var run = run112();
  run.index = 3;
  var h = wordByWordMarkup(run, { canListen: true, canPlay: true });
  assert.ok(h.indexOf('أَحَدٌ') >= 0);
  assert.ok(h.indexOf('(is) One') >= 0);
  assert.ok(h.indexOf('أ ح د') >= 0);
  assert.ok(h.indexOf('30 times, written exactly like this') >= 0);
  assert.ok(h.indexOf('Word 4 of 4') >= 0);
  assert.ok(h.indexOf('data-action="listen"') >= 0);
  assert.ok(h.indexOf('data-action="lesson"') >= 0);
  assert.ok(h.indexOf('data-action="report"') >= 0);
  assert.ok(h.indexOf('See the whole ayah') >= 0);
  assert.strictEqual((h.match(/data-action="goto"/g) || []).length, 4);
});
test('Previous is off on the first word; Next says Next', function () {
  var h = wordByWordMarkup(run112(), { canListen: true });
  assert.ok(/data-action="prev"[^>]*disabled/.test(h));
  assert.ok(h.indexOf('>Next<') >= 0 || h.indexOf('Next</') >= 0);
});
test('text is escaped', function () {
  var run = run112();
  run.words[0].meaning = '<img src=x>';
  run.surahName = '<b>';
  var h = wordByWordMarkup(run, {});
  assert.ok(h.indexOf('<img') < 0 && h.indexOf('<b>') < 0);
});
test('no root, no lesson, no Listen when there is none', function () {
  var run = run112();
  run.index = 2;
  var h = wordByWordMarkup(run, { canListen: false });
  assert.ok(h.indexOf('data-action="listen"') < 0);
  assert.ok(h.indexOf(t('wbw.root')) < 0);
  run.words[2].wordId = null;
  run.words[2].positions = [];
  h = wordByWordMarkup(run, { canListen: true });
  assert.ok(h.indexOf('data-action="lesson"') < 0);
  assert.ok(h.indexOf('data-action="listen"') < 0);
});
test('once in the Quran, no count for a joined word, known and وَ notes', function () {
  var run = run112();
  run.words[0].count = 1;
  run.words[0].known = true;
  run.words[0].prefix = 'وَ';
  var h = wordByWordMarkup(run, {});
  assert.ok(h.indexOf('Only here in the whole Quran') >= 0);
  assert.ok(h.indexOf(t('wbw.known')) >= 0);
  assert.ok(h.indexOf(t('wbw.prefixAnd')) >= 0);
  run.words[0].count = null;
  assert.ok(wordByWordMarkup(run, {}).indexOf(t('wbw.inQuran')) < 0);
});
test('a missing meaning shows a dash', function () {
  var run = run112();
  run.words[0].meaning = '';
  assert.ok(wordByWordMarkup(run, {}).indexOf('<p class="wbw-meaning">—</p>') >= 0);
});

section('Whole ayah screen');
test('every word to tap, known ones marked, the translation and "1 of 4"', function () {
  var run = run112();
  run.step = 'ayah';
  var h = wordByWordMarkup(run, { canPlay: true });
  assert.strictEqual((h.match(/data-action="tap"/g) || []).length, 4);
  assert.strictEqual((h.match(/is-known/g) || []).length, 1);
  assert.ok(h.indexOf('Say, He is Allah, One.') >= 0);
  assert.ok(h.indexOf('You know 1 of 4 words in this ayah') >= 0);
  assert.ok(h.indexOf('data-action="play"') >= 0);
  assert.ok(h.indexOf('data-action="done"') >= 0);
  assert.ok(h.indexOf('data-action="again"') >= 0);
  assert.ok(wordByWordMarkup(run, { canPlay: false }).indexOf('data-action="play"') < 0);
});

// ── The screen, with a fake DOM ──
var elements = {}, views = [], played = [], opened = [], reported = [];
function el(id) {
  return elements[id] || (elements[id] = { id: id, innerHTML: '', textContent: '', focus: function () { this.focused = true; } });
}
global.document = { getElementById: function (id) { return elements[id] || null; } };
// Like the real switchView: draws the view, then blurs whatever has focus (navigation.js)
global.switchView = function (v) {
  views.push(v);
  if (v === 'word-by-word') renderWordByWord();
  Object.keys(elements).forEach(function (id) { elements[id].focused = false; });
};
global.getQuranSurahInfo = function () { return { transliteration: 'Al-Ikhlas' }; };
global.loadQuranSurah = function () { return Promise.resolve(); };
global.getQuranVerse = function () { return VERSE; };
global.getCanonicalWordById = function (id) { return WORDS[id] || null; };
global.loadSRS = function () { return { cw_234: { stage: 2 } }; };
global.playAudioQueue = function (urls) { played.push(urls); };
global.playAudio = function (url) { played.push([url]); return Promise.resolve(true); };
global.stopAudio = function () {};
global.openExplorer = function (w) { opened.push(w.id); };
window.__feedback = { showModal: function (text) { reported.push(text); } };
window.__WORD_BY_WORD = { 112: [DATA] };
function click(action, i) {
  var btn = { getAttribute: function (a) { return a === 'data-action' ? action : String(i); } };
  el('view-word-by-word').onclick({ target: { closest: function () { return btn; } } });
}
function key(k) { el('view-word-by-word').onkeydown({ key: k, target: { closest: function () { return null; } }, preventDefault: function () {} }); }
function reset() { store = {}; elements = {}; views = []; played = []; opened = []; reported = []; el('view-word-by-word'); el('wbw-title'); }

section('The screen');
test('opens the verse at its first word and focuses it', async function () {
  reset();
  await openWordByWord(112, 1);
  assert.deepStrictEqual(views, ['word-by-word']);
  assert.ok(el('view-word-by-word').innerHTML.indexOf('Word 1 of 4') >= 0);
  assert.ok(el('wbw-title').focused, 'the word has focus, so the arrow keys work at once');
});
test('Next, arrow keys (left is next in Arabic) and tapping the strip', async function () {
  reset();
  await openWordByWord(112, 1);
  click('next');
  assert.ok(el('view-word-by-word').innerHTML.indexOf('Word 2 of 4') >= 0);
  key('ArrowLeft');
  assert.ok(el('view-word-by-word').innerHTML.indexOf('Word 3 of 4') >= 0);
  key('ArrowRight');
  assert.ok(el('view-word-by-word').innerHTML.indexOf('Word 2 of 4') >= 0);
  click('goto', 3);
  assert.ok(el('view-word-by-word').innerHTML.indexOf('Word 4 of 4') >= 0);
});
test('Listen plays the word, Open lesson opens it, Report fills the form', async function () {
  reset();
  await openWordByWord(112, 1);
  click('goto', 3);
  click('listen');
  assert.deepStrictEqual(played, [[wordAudioUrl(112, 1, 4)]]);
  click('lesson');
  assert.deepStrictEqual(opened, ['cw_26']);
  click('report');
  assert.strictEqual(reported.length, 1);
  assert.ok(reported[0].indexOf('112:1') >= 0 && reported[0].indexOf('أَحَدٌ') >= 0);
});
test('"I understood it" saves the ayah and returns to the reader at it', async function () {
  reset();
  await openWordByWord(112, 1);
  click('done');
  assert.strictEqual(isWordByWordDone('112:1'), true);
  assert.strictEqual(views[views.length - 1], 'quran');
  assert.strictEqual(_quranScrollVerse, '112:1');
});
test('Back returns to the reader without saving', async function () {
  reset();
  await openWordByWord(112, 1);
  click('back');
  assert.strictEqual(isWordByWordDone('112:1'), false);
  assert.strictEqual(views[views.length - 1], 'quran');
});
test('when the verse can\'t be lined up nothing opens', async function () {
  reset();
  window.__WORD_BY_WORD = { 112: [[[1], [1]]] };
  await openWordByWord(112, 1);
  assert.deepStrictEqual(views, []);
  window.__WORD_BY_WORD = { 112: [DATA] };
});
test('the reader button names the verse and shows when it is understood', function () {
  reset();
  var h = wordByWordButtonHtml(112, 1);
  assert.ok(h.indexOf('class="quran-ayah-wbw"') >= 0 && h.indexOf('data-verse="1"') >= 0);
  assert.ok(h.indexOf('aria-label="Go through verse 1 word by word"') >= 0);
  markWordByWordDone('112:1');
  h = wordByWordButtonHtml(112, 1);
  assert.ok(h.indexOf('quran-ayah-wbw is-done') >= 0 && h.indexOf('(understood)') >= 0);
  assert.ok(wordByWordButtonHtml(112, 2).indexOf('is-done') < 0, 'only that verse');
});
test('with no run the view goes back to the reader', function () {
  reset();
  _wbwRun = null;
  renderWordByWord();
  assert.deepStrictEqual(views, ['quran']);
});

pending.then(function () {
  console.log('\n' + '='.repeat(50));
  console.log('Results: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
  console.log('='.repeat(50));
  process.exit(failed > 0 ? 1 : 0);
});
