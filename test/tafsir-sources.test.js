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

console.log('\n📋 Al-Baghawi source file');
var crypto = require('crypto');
var BAGHAWI_FILE = path.join(ROOT, 'data-sources/baghawi-ar.json');
// Also recorded in data-sources/README.md; a change to the file must be deliberate
var BAGHAWI_SHA256 = '6855d0737c01742db2e4b5738849af47bc5950e74aa8a3df943ad4e077e253a5';
function baghawiVerses() { return JSON.parse(fs.readFileSync(BAGHAWI_FILE, 'utf8')).verses; }

t('the al-Baghawi file matches its recorded checksum', function () {
  var sha = crypto.createHash('sha256').update(fs.readFileSync(BAGHAWI_FILE)).digest('hex');
  assert.strictEqual(sha, BAGHAWI_SHA256);
  assert.ok(fs.readFileSync(path.join(ROOT, 'data-sources/README.md'), 'utf8').indexOf(sha) >= 0, 'README records it');
});

t('the al-Baghawi file has no markup or entities', function () {
  var verses = baghawiVerses();
  var bad = Object.keys(verses).filter(function (k) { return /<[^>]+>|&[a-z#0-9]+;/i.test(verses[k]); });
  assert.strictEqual(bad.length, 0, 'markup in ' + bad.slice(0, 5).join(', '));
});

t('every al-Baghawi word has a verseKey that the file covers', function () {
  var verses = baghawiVerses();
  var bad = RAW.filter(function (w) { return w.tafsirSource === 'baghawi' && !verses[w.verseKey]; });
  assert.strictEqual(bad.length, 0, bad.map(function (w) { return w.arabic + ' ' + w.verseKey; }).slice(0, 5).join(', '));
});

t('the file covers every verse of a word that still needs a note', function () {
  var verses = baghawiVerses();
  var missing = RAW.filter(function (w) { return w.tafsir === '' && w.verseKey && !verses[w.verseKey]; });
  assert.strictEqual(missing.length, 0, missing.map(function (w) { return w.verseKey; }).slice(0, 5).join(', '));
});

t('tafsirSource is missing or baghawi', function () {
  var bad = RAW.filter(function (w) { return w.tafsirSource !== undefined && w.tafsirSource !== 'baghawi'; });
  assert.strictEqual(bad.length, 0, bad.length + ' words');
});

t('the premium tafsir feature and the terms page name both scholars', function () {
  var premium = fs.readFileSync(path.join(ROOT, 'js/services/premium.js'), 'utf8');
  var line = /unlimitedTafsir:[^\n]*/.exec(premium)[0];
  assert.ok(/Ibn Kathir/.test(line) && /al-Baghawi/.test(line), line);
  var terms = fs.readFileSync(path.join(ROOT, 'terms-of-service.html'), 'utf8');
  assert.ok(terms.indexOf("excerpts from Ibn Kathir's tafsir (commentary)") < 0, 'terms intro names only Ibn Kathir');
  assert.ok(terms.indexOf("drawn from Ibn Kathir's published commentary.") < 0, 'terms IP list names only Ibn Kathir');
  assert.ok((terms.match(/al-Baghawi/g) || []).length >= 2, 'terms name al-Baghawi in both places');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
