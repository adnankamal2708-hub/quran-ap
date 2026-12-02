#!/usr/bin/env node
/**
 * suggest-baghawi.js — list al-Baghawi passages to pick tafsir notes from.
 *
 * For each lesson word with no tafsir note, shows the sentences of
 * al-Baghawi's text on its verse that contain the word (matched by its
 * letter skeleton, as in test/lesson-examples.test.js). Words are ordered by
 * how often they occur in the Quran, most frequent first, so batches start
 * with the words learners meet most. Run by hand; not part of the build.
 *
 * Writes output/baghawi-candidates.md (output/ is never committed).
 * Run: node scripts/suggest-baghawi.js
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var OUT = path.join(ROOT, 'output/baghawi-candidates.md');
var FALLBACK_CHARS = 400;
var MAX_SENTENCES = 4;

/** Lesson words with their file, plus the Arabic normaliser. */
function loadWords() {
  var ctx = vm.createContext({ ALL_WORDS: [] });
  ctx.window = ctx;
  var words = [];
  require('../build-files.js').getBuildFiles().DATA_FILES
    .filter(function (f) { return /^js\/data\//.test(f); })
    .forEach(function (f) {
      var before = ctx.ALL_WORDS.length;
      vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
      ctx.ALL_WORDS.slice(before).forEach(function (w) { words.push({ file: f, word: w }); });
    });
  return { words: words, norm: ctx.OCCURRENCE_INDEX_NORM };
}

/** Same skeleton as lesson-examples.test.js: letters only, no long vowels or leading particles. */
function skeleton(norm, arabic) {
  return norm(arabic).replace(/^(وال|فال|بال|كال|لل|ال|و|ف|ب|ل|ك)/, '').replace(/[اوى]/g, '');
}

function sentencesWith(text, norm, skel) {
  return text.split(/(?<=[.؛:])\s+/).filter(function (s) {
    return norm(s).replace(/[اوى]/g, '').indexOf(skel) >= 0;
  }).slice(0, MAX_SENTENCES);
}

function main() {
  var data = loadWords();
  var verses = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-sources/baghawi-ar.json'), 'utf8')).verses;
  var targets = data.words.filter(function (e) { return e.word.tafsir === '' && e.word.verseKey; });
  targets.sort(function (a, b) { return (b.word.occ || 0) - (a.word.occ || 0); });

  var lines = ['# Al-Baghawi candidates', '', targets.length + ' words without a tafsir note, most frequent first.', ''];
  var matched = 0;
  targets.forEach(function (e, i) {
    var w = e.word;
    var text = verses[w.verseKey] || '';
    var found = sentencesWith(text, data.norm, skeleton(data.norm, w.arabic));
    if (found.length) matched++;
    lines.push('## ' + (i + 1) + '. ' + w.arabic + ' — ' + w.english + ' (' + w.verseKey + ', occ ' + (w.occ || 0) + ')');
    lines.push('`' + e.file + '`', '');
    if (found.length) found.forEach(function (s) { lines.push('- ' + s); });
    else lines.push('- (no sentence names the word) ' + text.slice(0, FALLBACK_CHARS));
    lines.push('');
  });

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n'));
  console.log(targets.length + ' words listed, ' + matched + ' with a sentence naming the word');
  console.log('Wrote ' + path.relative(ROOT, OUT));
}

main();
