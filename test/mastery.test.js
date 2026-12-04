#!/usr/bin/env node
/**
 * mastery.test.js — one rule for "this word is known" (counts toward % of
 * the Quran): isKnownSrsEntry() in js/data-core/mastery.js. No other file
 * repeats the stage threshold.
 *
 * Run: node test/mastery.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');
vm.runInThisContext(fs.readFileSync(path.join(root, 'js', 'data-core', 'mastery.js'), 'utf8'));

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('\n🌱 Known words');

test('a word is known from SRS stage 2', function() {
  assert.strictEqual(isKnownSrsEntry(null), false);
  assert.strictEqual(isKnownSrsEntry(undefined), false);
  assert.strictEqual(isKnownSrsEntry({ stage: 0 }), false);
  assert.strictEqual(isKnownSrsEntry({ stage: 1 }), false);
  assert.strictEqual(isKnownSrsEntry({ stage: 2 }), true);
  assert.strictEqual(isKnownSrsEntry({ stage: 3 }), true);
});

test('no other file repeats the known-word threshold', function() {
  var repeats = [];
  (function walk(dir) {
    fs.readdirSync(dir).forEach(function(f) {
      var full = path.join(dir, f);
      if (fs.statSync(full).isDirectory()) { if (f !== 'quran') walk(full); return; }
      if (!/\.js$/.test(f) || /\.min\.js$/.test(f) || f === 'mastery.js') return;
      fs.readFileSync(full, 'utf8').split('\n').forEach(function(line, i) {
        if (/^\s*(\/\/|\*)/.test(line)) return;
        if (/\.stage\s*>=\s*2\b/.test(line)) repeats.push(path.relative(root, full) + ':' + (i + 1));
      });
    });
  })(path.join(root, 'js'));
  assert.deepStrictEqual(repeats, []);
});

test('mastery.js loads first, before every file that uses it', function() {
  var files = require(path.join(root, 'build-files.js')).getBuildFiles().DATA_FILES;
  assert.strictEqual(files[0], 'js/data-core/mastery.js');
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total');
if (failed > 0) process.exit(1);
