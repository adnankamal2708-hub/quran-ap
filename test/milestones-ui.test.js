#!/usr/bin/env node
/**
 * milestones-ui.test.js — the Profile Milestones tab
 * (renderProfileMilestones in js/ui/profile-milestones.js).
 *
 * Run: node test/milestones-ui.test.js
 */
var assert = require('assert');
var fs = require('fs');
var path = require('path');

var _el = { innerHTML: '' };
global.document = { getElementById: function(id) { return id === 'profile-achievements' ? _el : null; } };
global.window = {};
global.uiIcon = function(name) { return '<svg data-icon="' + name + '"></svg>'; };

eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'profile-milestones.js'), 'utf8'));

var _data;
global.window.__milestones = { get: function() { return _data; } };
function render(data) { _data = data; _el.innerHTML = ''; renderProfileMilestones(); return _el.innerHTML; }

var USER = {
  reached: [
    { id: 'review_100', title: '100 reviews', date: '2026-11-29' },
    { id: 'foundation_first', title: 'First Foundation lesson', date: '2026-07-15' },
  ],
  next: [
    { area: 'mastery', label: 'Words mastered', title: '50 words mastered', current: 16, target: 50, unit: '' },
    { area: 'coverage', label: "Quran's words understood", title: "10% of the Quran's words", current: 3.8, target: 10, unit: '%' },
  ],
};

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('milestones-ui');

test('lists what was reached, with a readable date', function() {
  var html = render(USER);
  assert.ok(html.indexOf('Reached') >= 0);
  assert.ok(html.indexOf('100 reviews') >= 0 && html.indexOf('29 Nov 2026') >= 0);
  assert.ok(html.indexOf('15 Jul 2026') >= 0);
  assert.ok(html.indexOf('2026-07-15') < 0, 'no raw date');
});

test('shows the next step in each area with the current number', function() {
  var html = render(USER);
  assert.ok(html.indexOf('Next') >= 0);
  assert.ok(html.indexOf('Words mastered') >= 0 && html.indexOf('16 of 50') >= 0);
  assert.ok(html.indexOf('3.8% of 10%') >= 0);
});

test('has none of the game trappings', function() {
  var html = render(USER).toLowerCase();
  ['unlocked', 'locked', 'achievement', 'earned', 'progress summary', 'data-icon="lock"', 'data-icon="award"'].forEach(function(s) {
    assert.ok(html.indexOf(s) < 0, 'no "' + s + '"');
  });
});

test('a new learner sees only the next steps, with a line saying what this is', function() {
  var html = render({ reached: [], next: USER.next });
  assert.ok(html.indexOf('Reached') < 0);
  assert.ok(html.indexOf('16 of 50') >= 0);
  assert.ok(/as you learn/i.test(html));
});

test('renders nothing broken when the milestones module is missing', function() {
  global.window.__milestones = null;
  _el.innerHTML = 'x';
  renderProfileMilestones();
  assert.ok(_el.innerHTML.indexOf('undefined') < 0);
  global.window.__milestones = { get: function() { return _data; } };
});

console.log('\nResults: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
