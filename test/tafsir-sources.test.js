#!/usr/bin/env node
/**
 * tafsir-sources.test.js — tafsir notes reach the card with their source
 *
 * Lesson words carry a tafsir quote (Arabic), Bayan's English of it
 * (tafsirEn) and, for al-Baghawi, tafsirSource: 'baghawi'. The card reads
 * them from each occurrence of the canonical word, so every occurrence must
 * keep its own lesson word's note and source.
 *
 * Run: node test/tafsir-sources.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ✅ ' + name); }
  catch (e) { failed++; console.log('  ❌ ' + name); console.log('     ' + String(e.message || e).split('\n').slice(0, 12).join('\n     ')); }
}

// The raw lesson words, one per lesson, in their own context
var raw = vm.createContext({ ALL_WORDS: [] });
fs.readdirSync(path.join(ROOT, 'js/data')).sort().forEach(function (f) {
  if (/^words-.*\.js$/.test(f)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data', f), 'utf8'), raw, { filename: f });
});
var RAW = raw.ALL_WORDS;
var CANONICAL = require('./load-vocabulary.js').loadVocabularyWords();
var OCCURRENCES = [];
CANONICAL.forEach(function (w) { (w.occurrences || []).forEach(function (o) { OCCURRENCES.push(o); }); });

console.log('\n📋 Tafsir notes reach the card');

t('occurrences carry the English tafsir note', function () {
  var withEnglish = OCCURRENCES.filter(function (o) { return o.tafsirEn; }).length;
  assert.ok(withEnglish >= 500, withEnglish + ' occurrences have English');
});

t('each occurrence keeps its own note and source', function () {
  var bad = OCCURRENCES.filter(function (o) {
    if (!o.tafsir) return false;
    var match = RAW.some(function (w) {
      return w.verseKey === o.verseKey && w.tafsir === o.tafsir &&
        (w.tafsirEn || '') === o.tafsirEn && (w.tafsirSource || '') === o.tafsirSource;
    });
    return !match;
  });
  assert.strictEqual(bad.length, 0, bad.length + ' occurrences differ from their lesson word, e.g. ' +
    (bad[0] && bad[0].verseKey));
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
