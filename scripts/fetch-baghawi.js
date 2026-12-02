#!/usr/bin/env node
/**
 * fetch-baghawi.js — download al-Baghawi's tafsir (Arabic) for the verses
 * of lesson words that have no tafsir note yet.
 *
 * Writes data-sources/baghawi-ar.json and prints its SHA-256, which goes in
 * data-sources/README.md and test/tafsir-sources.test.js. Run by hand; not
 * part of the build. Source: quran.com API v4, tafsir resource 94
 * (ar-tafsir-al-baghawi), Arabic original, public domain.
 *
 * Run: node scripts/fetch-baghawi.js
 */

var fs = require('fs');
var path = require('path');
var vm = require('vm');
var crypto = require('crypto');

var ROOT = path.join(__dirname, '..');
var OUT = path.join(ROOT, 'data-sources/baghawi-ar.json');
var API = 'https://api.quran.com/api/v4/tafsirs/94/by_ayah/';
var PAUSE_MS = 300;

/** The verseKeys of lesson words whose tafsir is still empty, sorted. */
function versesNeedingNotes() {
  var ctx = vm.createContext({ ALL_WORDS: [] });
  fs.readdirSync(path.join(ROOT, 'js/data')).sort().forEach(function (f) {
    if (/^words-.*\.js$/.test(f)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data', f), 'utf8'), ctx);
  });
  var keys = {};
  var skipped = 0;
  ctx.ALL_WORDS.forEach(function (w) {
    if (w.tafsir !== '') return;
    if (!w.verseKey) { skipped++; return; }
    keys[w.verseKey] = true;
  });
  if (skipped) console.log(skipped + ' words without a verseKey skipped');
  return Object.keys(keys).sort(function (a, b) {
    var x = a.split(':').map(Number), y = b.split(':').map(Number);
    return x[0] - y[0] || x[1] - y[1];
  });
}

/** Markup removed, common entities decoded, spaces collapsed; words unchanged. */
function plainText(html) {
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function fetchVerse(key) {
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      var res = await fetch(API + key);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var body = await res.json();
      return plainText(body.tafsir.text);
    } catch (e) {
      if (attempt === 1) throw new Error(key + ': ' + e.message);
      await pause(2000);
    }
  }
}

async function main() {
  var keys = versesNeedingNotes();
  console.log(keys.length + ' verses to fetch');
  var verses = {};
  for (var i = 0; i < keys.length; i++) {
    verses[keys[i]] = await fetchVerse(keys[i]);
    if ((i + 1) % 50 === 0) console.log('  ' + (i + 1) + '/' + keys.length);
    await pause(PAUSE_MS);
  }
  var data = {
    source: "Al-Baghawi, Ma'alim al-Tanzil (Arabic, public domain), as served by " +
      'api.quran.com/api/v4/tafsirs/94/by_ayah/{verse}. Plain text, markup removed.',
    verses: verses
  };
  fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');
  console.log('Wrote ' + path.relative(ROOT, OUT));
  console.log('SHA-256: ' + crypto.createHash('sha256').update(fs.readFileSync(OUT)).digest('hex'));
}

main().catch(function (e) { console.error(e.message); process.exit(1); });
