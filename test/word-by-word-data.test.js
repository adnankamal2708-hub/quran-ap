#!/usr/bin/env node
/**
 * word-by-word-data.test.js — the facts Word by Word shows for every ayah
 * (js/quran/word-by-word-data.js, written by scripts/build-word-by-word.js).
 *
 * Checks the file is current, covers all 6236 ayahs word for word, and that
 * the counts ("N times in the Quran, written exactly like this") are right:
 * recounted from the Quran text, plus hand-checked facts that fail if the
 * counting rule ever drifts.
 *
 * Run: node test/word-by-word-data.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var OUT = path.join(ROOT, 'js/quran/word-by-word-data.js');
var builder = require('../scripts/build-word-by-word.js');
var readability = require('../scripts/build-ayah-readability.js');
var occ = require('../scripts/build-occurrence-index.js');
var dailyAyahWords = require('../js/data-core/daily-ayah.js').dailyAyahWords;

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ✅ ' + name); }
  catch (e) { failed++; console.log('  ❌ ' + name + '\n     ' + (e.message || e).split('\n')[0]); }
}

var realLog = console.log;
console.log = function () {};
var inputs = readability.loadInputs();
console.log = realLog;
var Q = inputs.quranText;
var built = builder.buildWordByWord(Q, inputs.words, inputs.meanings);
var src = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
var ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(src, ctx);
var data = JSON.parse(JSON.stringify(ctx.window.__WORD_BY_WORD || {})); // plain arrays, comparable
var byId = {};
inputs.words.forEach(function (w) { byId[w.id] = w; });

// Every Quran word as written, with how often it is written exactly so
var exact = {}, byNorm = {};
for (var s = 1; s <= 114; s++) Q[s].verses.forEach(function (v) {
  v.text.split(/\s+/).filter(Boolean).forEach(function (tok) {
    exact[tok] = (exact[tok] || 0) + 1;
    var k = occ.normalizeArabic(tok);
    byNorm[k] = (byNorm[k] || 0) + 1;
  });
});
function ayah(ref) { var p = ref.split(':'); return data[p[0]][p[1] - 1]; }
function words(ref) { var p = ref.split(':'); return dailyAyahWords(Q[p[0]].verses[p[1] - 1].text, inputs.meanings[p[0]][p[1] - 1]); }
function countAt(ref, text) {
  var list = words(ref), i = list.map(function (w) { return w.text; }).indexOf(text);
  assert.ok(i >= 0, text + ' not in ' + ref);
  return ayah(ref)[1][i];
}
var countOf = builder.buildWordCounter(Q);

console.log('\n📋 The file');
t('the committed file is up to date', function () {
  assert.strictEqual(src.replace(/\r\n/g, '\n'), builder.generateFile(built));
});
t('all 114 surahs and 6236 ayahs', function () {
  var n = 0;
  for (var s = 1; s <= 114; s++) {
    assert.ok(Array.isArray(data[s]), 'surah ' + s);
    assert.strictEqual(data[s].length, Q[s].verses.length, 'surah ' + s);
    n += data[s].length;
  }
  assert.strictEqual(n, 6236);
});
t('every ayah: one entry and one count per word, in order', function () {
  for (var s = 1; s <= 114; s++) Q[s].verses.forEach(function (v, i) {
    var list = dailyAyahWords(v.text, inputs.meanings[s][i]);
    assert.strictEqual(data[s][i][0].length, list.length, s + ':' + v.id + ' entries');
    assert.strictEqual(data[s][i][1].length, list.length, s + ':' + v.id + ' counts');
  });
});

console.log('\n📋 Counts');
t('each count is a whole number of at least 1; null only for a joined word', function () {
  for (var s = 1; s <= 114; s++) Q[s].verses.forEach(function (v, i) {
    var list = dailyAyahWords(v.text, inputs.meanings[s][i]);
    data[s][i][1].forEach(function (c, k) {
      if (/\s/.test(list[k].text)) assert.strictEqual(c, null, s + ':' + v.id + ' #' + k);
      else assert.ok(Number.isInteger(c) && c >= 1, s + ':' + v.id + ' #' + k + ' = ' + c);
    });
  });
});
t('each count is between the exact spelling count and its letter group', function () {
  for (var s = 1; s <= 114; s++) Q[s].verses.forEach(function (v, i) {
    var list = dailyAyahWords(v.text, inputs.meanings[s][i]);
    data[s][i][1].forEach(function (c, k) {
      if (c === null) return;
      var tok = list[k].text;
      assert.ok(c >= exact[tok], s + ':' + v.id + ' ' + tok + ' ' + c + ' < ' + exact[tok]);
      assert.ok(c <= byNorm[occ.normalizeArabic(tok)], s + ':' + v.id + ' ' + tok);
    });
  });
});
t('a count is the same wherever the same spelling appears', function () {
  var seen = {};
  for (var s = 1; s <= 114; s++) Q[s].verses.forEach(function (v, i) {
    var list = dailyAyahWords(v.text, inputs.meanings[s][i]);
    data[s][i][1].forEach(function (c, k) {
      var tok = list[k].text;
      if (c === null) return;
      if (seen[tok] !== undefined) assert.strictEqual(c, seen[tok], tok);
      seen[tok] = c;
    });
  });
});

console.log('\n📋 Hand-checked facts');
t('112:1 قُلۡ هُوَ ٱللَّهُ أَحَدٌ: 293, 265, 2153, 30', function () {
  assert.deepStrictEqual(ayah('112:1')[1], [293, 265, 2153, 30]);
});
t('أَحَدٌ counts every ending of أحد on its own (30)', function () {
  assert.strictEqual(countOf('أَحَدٌ'), 30);
  assert.strictEqual(countOf('أَحَدٍ'), 30);
});
t('1:1 بِسۡمِ 3, ٱللَّهِ 2153, ٱلرَّحۡمَٰنِ 45, ٱلرَّحِيمِ 34', function () {
  assert.deepStrictEqual(ayah('1:1')[1], [3, 2153, 45, 34]);
});
t('1:2 ٱلۡحَمۡدُ 26, لِلَّهِ 116, رَبِّ 128, ٱلۡعَٰلَمِينَ 61', function () {
  assert.deepStrictEqual(ayah('1:2')[1], [26, 116, 128, 61]);
});
t('1:4 مَٰلِكِ 2 (with مَٰلِكَ 3:26), يَوۡمِ 217, ٱلدِّينِ 47', function () {
  assert.deepStrictEqual(ayah('1:4')[1], [2, 217, 47]);
});
t('مِنۡ (from) 2366 and مَنۡ (who) 393 are different words', function () {
  assert.strictEqual(countOf('مِنۡ'), 2366);
  assert.strictEqual(countOf('مَنۡ'), 393);
});
t('مَن in 2:255 is 393: مَنَّ (he favoured) is another word', function () {
  assert.strictEqual(words('2:255')[19].text, 'مَن');
  assert.strictEqual(ayah('2:255')[1][19], 393);
});
t('a doubled letter makes another word: إِن/إِنَّ, أَن/أَنَّ, عَلَى/عَلَيَّ', function () {
  [['إِن', 'إِنَّ'], ['أَن', 'أَنَّ'], ['عَلَى', 'عَلَيَّ'], ['كُن', 'كُنَّ']].forEach(function (pair) {
    var a = countOf(pair[0]), b = countOf(pair[1]);
    assert.ok(a + b <= byNorm[occ.normalizeArabic(pair[0])], pair.join(' / ') + ' counted twice');
  });
});
t('a shadda on the first letter is assimilation and still counts: مِّن = مِن', function () {
  assert.strictEqual(countOf('مِّن'), countOf('مِنۡ'));
});
t('the joined words have no count: 2:181, 8:6, 13:37, 37:130', function () {
  var joined = [];
  for (var s = 1; s <= 114; s++) data[s].forEach(function (a, i) {
    a[1].forEach(function (c, k) { if (c === null) joined.push(s + ':' + (i + 1) + '#' + k); });
  });
  assert.deepStrictEqual(joined, ['2:181#2', '8:6#3', '13:37#7', '37:130#2']);
});

console.log('\n📋 Lesson words');
t('entries agree with Today\'s ayah index wherever both tag an ayah', function () {
  var rctx = { window: {} };
  vm.createContext(rctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/quran/ayah-readability.js'), 'utf8'), rctx);
  var index = rctx.window.__AYAH_READABILITY;
  Object.keys(index).forEach(function (ref) { assert.strictEqual(JSON.stringify(ayah(ref)[0]), JSON.stringify(index[ref]), ref); });
});
t('every tagged word is a real lesson word with a single Arabic root', function () {
  for (var s = 1; s <= 114; s++) data[s].forEach(function (a, i) {
    a[0].forEach(function (e) {
      if (e === null) return;
      var w = byId['cw_' + String(e).replace('+', '')];
      assert.ok(w, s + ':' + (i + 1) + ' cw_' + e);
      assert.ok(String(w.root || '').indexOf('/') < 0, w.id + ' root ' + w.root);
    });
  });
});


console.log('\n' + '='.repeat(50));
console.log('Results: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
console.log('='.repeat(50));
process.exit(failed > 0 ? 1 : 0);
