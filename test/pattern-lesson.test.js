#!/usr/bin/env node
/**
 * pattern-lesson.test.js — "Word patterns": the pattern data
 * (js/data-core/sarf-patterns.js), the lesson builder
 * (js/exercises/pattern-lesson.js) and its screen (js/ui/pattern-lesson-ui.js).
 *
 * Runs on the real vocabulary and the real option picker. The screen tests
 * use the shared minimal DOM and a stub exercise renderer.
 *
 * Run: node test/pattern-lesson.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var mock = require('./shared-mock');
mock.setup();
global.window = globalThis;

var passed = 0;
var failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (e) {
    failed++;
    console.log('  ✗ ' + name);
    console.log('    ' + e.message);
  }
}

function load(rel) {
  var code = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  code = code.replace(/\bconst\s+/g, 'var ').replace(/\blet\s+/g, 'var ');
  (0, eval)(code);
}

load('js/i18n/strings-en.js');
load('js/i18n/strings-en-patterns.js');
load('js/data/occurrence-index.js');
load('js/data-core/vocab-data.js');
load('js/data/surahs.js');
fs.readdirSync(path.join(__dirname, '..', 'js', 'data')).filter(function(f) {
  return f.startsWith('words-') && f.endsWith('.js');
}).sort().forEach(function(f) { load('js/data/' + f); });
load('js/data-core/foundation.js');
load('js/data-core/lesson-system.js');
getCanonicalWords();
buildFoundationCourse();
load('js/data-core/app-facts.js');
load('js/vocabulary.js');
load('js/exercises/exercise-engine.js');
load('js/exercises/placement.js');
load('js/exercises/word-drills.js');
load('js/exercises/root-lesson.js');
load('js/data-core/sarf-patterns.js');
load('js/exercises/pattern-lesson.js');

console.log('\nPattern data');

test('pattern ids and templates are unique', function() {
  var ids = SARF_PATTERNS.map(function(p) { return p.id; });
  var templates = SARF_PATTERNS.map(function(p) { return p.template; });
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.strictEqual(new Set(templates).size, templates.length);
});

test('every example is a lesson word with that root', function() {
  var missing = [];
  SARF_PATTERNS.forEach(function(p) {
    p.examples.forEach(function(e) {
      if (!findPatternWord(e)) missing.push(p.template + ' ' + e.arabic);
    });
  });
  assert.deepStrictEqual(missing, []);
});

test('each pattern has at least three examples, each with teaching text', function() {
  SARF_PATTERNS.forEach(function(p) {
    assert.ok(p.examples.length >= 3, p.template);
    assert.ok(p.name && p.about, p.template + ' name and about');
    p.examples.forEach(function(e) {
      assert.ok(e.from && e.literal, e.arabic);
      assert.ok(!/[؀-ۿ]/.test(e.from), e.arabic + ': the question shows `from`, so it stays English');
    });
  });
});

test('no word is an example of two patterns', function() {
  var seen = {};
  SARF_PATTERNS.forEach(function(p) {
    p.examples.forEach(function(e) {
      var key = findPatternWord(e).id;
      assert.ok(!seen[key], e.arabic + ' in ' + seen[key] + ' and ' + p.template);
      seen[key] = p.template;
    });
  });
});

console.log('\nbuildPatternLesson');

test('an unknown pattern has no lesson', function() {
  assert.strictEqual(buildPatternLesson('nope'), null);
});

SARF_PATTERNS.forEach(function(p) {
  var lesson = buildPatternLesson(p.id);

  test(p.template + ': shows all but the last example, and asks about each', function() {
    assert.strictEqual(lesson.examples.length, p.examples.length - 1);
    assert.strictEqual(lesson.exercises.length, p.examples.length);
    lesson.exercises.forEach(function(item) { assert.strictEqual(validateExercise(item), null); });
  });

  test(p.template + ': "which pattern" questions have this template as the answer', function() {
    lesson.exercises.slice(0, -1).forEach(function(item) {
      assert.strictEqual(item.options[item.answer], p.template);
      assert.strictEqual(item.options.length, 4);
    });
  });

  test(p.template + ': the last question asks the held-back word\'s meaning, not shown before', function() {
    var last = lesson.exercises[lesson.exercises.length - 1];
    var word = findPatternWord(p.examples[p.examples.length - 1]);
    assert.strictEqual(last.wordId, word.id);
    assert.strictEqual(last.options[last.answer], word.english);
    assert.ok(last.prompt.ask.indexOf(p.examples[p.examples.length - 1].from) >= 0, 'gives the root sense');
    lesson.examples.forEach(function(e) { assert.notStrictEqual(e.word.id, word.id); });
  });

  test(p.template + ': no wrong option shares the held-back word\'s root', function() {
    var last = lesson.exercises[lesson.exercises.length - 1];
    var word = findPatternWord(p.examples[p.examples.length - 1]);
    var sameRoot = getCanonicalWords().filter(function(w) {
      return w.id !== word.id && patternRootKey(w.root) === patternRootKey(word.root);
    }).map(function(w) { return w.english; });
    last.options.forEach(function(option, i) {
      if (i !== last.answer) assert.ok(sameRoot.indexOf(option) < 0, option);
    });
  });
});

console.log('\nScreen');

// A view whose re-render drops the exercise and Next slots, as the real DOM does.
var _els = {};
function viewEl() {
  if (!_els.view) {
    var markup = '';
    var el = { id: 'view-pattern-lesson', onclick: null, focus: function() {} };
    Object.defineProperty(el, 'innerHTML', {
      get: function() { return markup; },
      set: function(v) { markup = v; delete _els['pattern-exercise']; delete _els['pattern-next']; },
    });
    _els.view = el;
  }
  return _els.view;
}
global.document = {
  getElementById: function(id) {
    if (id === 'view-pattern-lesson') return viewEl();
    if (id !== 'pattern-exercise' && id !== 'pattern-next') return null;
    if (!_els[id]) _els[id] = { id: id, innerHTML: '', focus: function() {} };
    return _els[id];
  },
};
global.escapeHtml = function(str) {
  return String(str || '').replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
require('./load-components')();
var rated = [];
var rendered = [];
global.switchView = function() { renderPatternLesson(); };
global.rateSRSWord = function(id, rating) { rated.push([id, rating]); };
global.renderExercise = function(container, item, onAnswer) { rendered.push({ item: item, onAnswer: onAnswer }); };
load('js/ui/pattern-lesson-ui.js');

function click(action, attrs) {
  var target = { getAttribute: function(n) { return n === 'data-action' ? action : (attrs || {})[n]; } };
  viewEl().onclick({ target: { closest: function() { return target; } } });
}

test('the list shows every pattern', function() {
  localStorage.clear();
  showPatternList();
  SARF_PATTERNS.forEach(function(p) { assert.ok(viewEl().innerHTML.indexOf(p.template) >= 0, p.template); });
  assert.strictEqual(getPatternPercent(), 0);
});

test('a full lesson: pattern, examples, every question, then marked finished', function() {
  localStorage.clear();
  rendered = [];
  rated = [];
  startPatternLesson('faeel');
  assert.ok(viewEl().innerHTML.indexOf('pattern-mould') >= 0, 'the pattern screen');
  click('continue');
  assert.ok(viewEl().innerHTML.indexOf('Literally') >= 0, 'the examples screen');
  click('continue');
  var total = buildPatternLesson('faeel').exercises.length;
  for (var i = 0; i < total; i++) {
    rendered[rendered.length - 1].onAnswer(true);
    click('next');
  }
  assert.strictEqual(rendered.length, total);
  assert.ok(viewEl().innerHTML.indexOf(total + ' of ' + total + ' correct') >= 0, 'the finish score');
  assert.deepStrictEqual(loadFinishedPatterns(), ['faeel']);
  assert.strictEqual(rated.length, 1, 'only the held-back word is rated');
  assert.ok(getPatternPercent() > 0);
});

test('Next does nothing before the question is answered', function() {
  rendered = [];
  startPatternLesson('faail');
  click('continue');
  click('continue');
  click('next');
  assert.strictEqual(rendered.length, 1);
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
