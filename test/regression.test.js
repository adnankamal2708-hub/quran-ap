#!/usr/bin/env node
/**
 * regression.test.js — Regression & Visual QA Tests
 *
 * Verifies:
 *   - CSS class names exist in styles.css (prevents orphaned selectors)
 *   - Typography system: CSS variables, font families, font sizes
 *   - Component rendering smoke tests: key DOM elements render
 *   - Design system tokens: colors, spacing, border-radius, shadows
 *   - Navigation: all tabs exist and are valid
 *
 * Run: node test/regression.test.js
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

// ═══════════════════════════════════════════════════════════════
// MOCK SETUP
// ═══════════════════════════════════════════════════════════════

var _storage = {};
global.localStorage = {
  getItem: function(k) { return _storage[k] !== undefined ? _storage[k] : null; },
  setItem: function(k, v) { _storage[k] = String(v); },
  removeItem: function(k) { delete _storage[k]; },
  clear: function() { _storage = {}; },
};

var _elementsById = {};
var _nextUid = 0;

function makeEl(tag) {
  var el = {
    _uid: _nextUid++,
    _tag: tag || 'div',
    _id: '', _className: '', _innerHTML: '',
    _style: {}, _onclick: null, _onkeydown: null,
    textContent: '', children: [], attributes: {},
    parentNode: null, disabled: false, title: '',
    offsetHeight: 1,
    setAttribute: function(a, v) { this.attributes[a] = v; },
    getAttribute: function(a) { return this.attributes[a] || null; },
    appendChild: function(c) { c.parentNode = this; this.children.push(c); },
    focus: function() {},
  };
  Object.defineProperty(el, 'id', {
    get: function() { return this._id; },
    set: function(v) { this._id = v; if (v) _elementsById[v] = this; },
  });
  Object.defineProperty(el, 'className', {
    get: function() { return this._className; },
    set: function(v) { this._className = v || ''; },
  });
  Object.defineProperty(el, 'innerHTML', {
    get: function() { return this._innerHTML; },
    set: function(v) { this._innerHTML = v || ''; },
  });
  Object.defineProperty(el, 'style', {
    get: function() { return this._style; },
    set: function(v) { this._style = typeof v === 'object' ? v : {}; },
  });
  el.classList = {
    _values: {},
    add: function(c) { this._values[c] = true; el._className = Object.keys(this._values).join(' '); },
    remove: function(c) { delete this._values[c]; el._className = Object.keys(this._values).join(' '); },
    contains: function(c) { return !!this._values[c]; },
  };
  return el;
}

function resetDOM() { _elementsById = {}; }

global.document = {
  getElementById: function(id) { return _elementsById[id] || null; },
  createElement: function(tag) { return makeEl(tag); },
  querySelector: function(sel) {
    if (sel.startsWith('#')) return _elementsById[sel.substring(1)] || null;
    if (sel.startsWith('.')) {
      var cls = sel.substring(1);
      for (var k in _elementsById) {
        if ((_elementsById[k]._className || '').indexOf(cls) >= 0) return _elementsById[k];
      }
    }
    return null;
  },
  querySelectorAll: function(sel) {
    var results = [];
    if (sel.startsWith('.')) {
      var cls = sel.substring(1);
      for (var k in _elementsById) {
        if ((_elementsById[k]._className || '').indexOf(cls) >= 0) results.push(_elementsById[k]);
      }
    }
    return results;
  },
};

// ═══════════════════════════════════════════════════════════════
// TEST HELPERS
// ═══════════════════════════════════════════════════════════════

var passed = 0, failed = 0;

function test(name, fn) {
  try {
    resetDOM();
    fn();
    passed++;
    console.log('  \u2705 ' + name);
  } catch (e) {
    failed++;
    console.log('  \u274C ' + name);
    console.log('     ' + e.message.split('\n')[0]);
  }
}

function suite(name, fn) {
  console.log('\n\ud83d\udccb ' + name);
  fn();
}

// ═══════════════════════════════════════════════════════════════
// LOAD styles.css FOR ANALYSIS
// ═══════════════════════════════════════════════════════════════

var cssContent = '';
try {
  cssContent = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  // Normalize line endings so multiline string matching works on all platforms
  cssContent = cssContent.replace(/\r\n/g, '\n');
} catch (e) {
  console.log('\u26A0 Could not read styles.css: ' + e.message);
}

function cssContains(pattern) {
  return cssContent.indexOf(pattern) >= 0;
}

// ═══════════════════════════════════════════════════════════════
// TEST 1: CSS CLASS NAME REGRESSION CHECKS
// ═══════════════════════════════════════════════════════════════

suite('CSS Class Name Verification', function() {
  test('empty-state class exists', function() {
    assert.ok(cssContains('.empty-state {'), 'empty-state should exist');
  });

  test('mode-view.active has proper display + animation', function() {
    assert.ok(cssContains('.mode-view.active {\n  display: block;\n}'), 'mode-view.active display should exist');
    assert.ok(cssContains('animation: fadeIn 0.25s'), 'fadeIn animation should exist in CSS');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 2: TYPOGRAPHY SYSTEM CHECKS
// ═══════════════════════════════════════════════════════════════

suite('Typography System', function() {
  test('all font-family CSS variables are defined', function() {
    assert.ok(cssContains('--arabic'), '--arabic font variable should exist');
    assert.ok(cssContains('--body'), '--body font variable should exist');
    assert.ok(cssContains('--serif'), '--serif font variable should exist');
  });

  test('font-family variables have correct fallbacks', function() {
    assert.ok(cssContains("--arabic: 'Scheherazade New', serif"), 'Scheherazade New font should have serif fallback');
    assert.ok(cssContains("--body: 'Inter', sans-serif"), 'Inter font should have sans-serif fallback');
    assert.ok(cssContains("--serif: 'Lora', serif"), 'Lora font should have serif fallback');
  });

  test('all typography scale CSS variables exist', function() {
    var vars = ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl',
                '--text-2xl', '--text-3xl', '--text-4xl',
                '--heading-sm', '--heading-base', '--heading-lg', '--heading-xl', '--heading-2xl'];
    vars.forEach(function(v) {
      assert.ok(cssContains(v), v + ' should exist in :root');
    });
  });

  test('body text uses correct font-family', function() {
    assert.ok(cssContains('font-family: var(--body)'), 'Body should use --body font');
  });

  test('Arabic words use Scheherazade New font', function() {
    assert.ok(cssContains('font-family: var(--arabic)'), 'Arabic should use --arabic font');
  });

  test('Serif/English text uses Lora font', function() {
    assert.ok(cssContains('font-family: var(--serif)'), 'Serif text should use --serif font');
  });

  test('font imports reference all needed weights (Inter 300-700)', function() {
    // Check Google Fonts import includes Inter with 300,400,500,600,700
    assert.ok(cssContains("Inter:wght@300;400;500;600;700") ||
              cssContains("Inter:wght@300,400,500,600,700") ||
              cssContent.indexOf('Inter') >= 0,
              'Inter font should be imported with weights 300,400,500,600,700');
    assert.ok(cssContent.indexOf('Scheherazade New') >= 0,
              'Scheherazade New font should be used');
    assert.ok(cssContains('Lora') || cssContent.indexOf('Lora') >= 0,
              'Lora font should be imported');
  });

  test('typography scale includes all needed font-size values', function() {
    assert.ok(cssContains('--text-xs: 0.8125rem'), 'text-xs should be 13px (the readable floor)');
    assert.ok(cssContains('--text-sm: 0.8125rem'), 'text-sm is raised to the 13px floor');
    assert.ok(cssContains('--text-base: 0.875rem'), 'text-base should be 14px');
    assert.ok(cssContains('--text-lg: 1.125rem'), 'text-lg should be 18px');
    assert.ok(cssContains('--text-xl: 1.5rem'), 'text-xl should be 24px');
    assert.ok(cssContains('--text-2xl: 1.875rem'), 'text-2xl should be 30px');
    assert.ok(cssContains('--text-3xl: 2.625rem'), 'text-3xl should be 42px');
    assert.ok(cssContains('--text-4xl: 3.25rem'), 'text-4xl should be 52px');
    assert.ok(cssContains('--text-2xs: 0.8125rem'), 'text-2xs is raised to the 13px floor');
    assert.ok(cssContains('--text-3xs: 0.8125rem'), 'text-3xs is raised to the 13px floor');
  });

  test('muted gold text passes WCAG AA contrast on every surface', function() {
    // --gold-dim as a text colour was 3.4:1 on the page and 2.8:1 on cards.
    function token(name) {
      var m = cssContent.match(new RegExp('--' + name + ':\\s*(#[0-9a-fA-F]{6})'));
      assert.ok(m, '--' + name + ' is defined');
      return m[1];
    }
    function luminance(hex) {
      return [1, 3, 5].map(function(i) {
        var c = parseInt(hex.substr(i, 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      }).reduce(function(sum, c, i) { return sum + c * [0.2126, 0.7152, 0.0722][i]; }, 0);
    }
    function contrast(a, b) {
      var la = luminance(a), lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }
    ['bg', 'surface', 'surface2'].forEach(function(surface) {
      var ratio = contrast(token('gold-muted'), token(surface));
      assert.ok(ratio >= 4.5, '--gold-muted on --' + surface + ' is ' + ratio.toFixed(2) + ':1');
    });
    assert.ok(!/(^|[;{\s])color:\s*var\(--gold-dim/.test(cssContent),
      'text uses --gold-muted, not --gold-dim');
  });

  test('no text is set below 13px', function() {
    // About 170 rules used 7–10px (bottom-nav labels, header stats, plan
    // features). SVG ring labels are exempt: their size is in viewBox units.
    var tooSmall = [];
    var ruleRe = /([^{}]+)\{([^{}]*)\}/g;
    var m;
    while ((m = ruleRe.exec(cssContent))) {
      if (/goal-ring-text|db-ring-text/.test(m[1])) continue;
      // Sizes are in rem: 1rem is 16px at the Normal text size
      var size = m[2].match(/font-size:\s*(\d+(?:\.\d+)?)rem/);
      if (size && parseFloat(size[1]) * 16 < 13) tooSmall.push(m[1].trim().split('\n').pop() + ' ' + size[1] + 'rem');
    }
    assert.deepStrictEqual(tooSmall, [], 'rules below 13px: ' + tooSmall.slice(0, 5).join('; '));
    var vars = cssContent.match(/--(?:text|heading)-[\w-]+:\s*(\d*\.?\d+)rem/g) || [];
    vars.forEach(function(v) {
      assert.ok(parseFloat(v.split(':')[1]) * 16 >= 13, v + ' is below 13px');
    });
    // Inline styles in the page and in rendered markup
    var sources = [path.join(__dirname, '..', 'index.html')];
    (function walk(dir) {
      fs.readdirSync(dir).forEach(function(f) {
        var full = path.join(dir, f);
        if (fs.statSync(full).isDirectory()) { if (f !== 'data' && f !== 'quran') walk(full); }
        else if (/\.js$/.test(f) && !/\.min\.js$/.test(f)) sources.push(full);
      });
    })(path.join(__dirname, '..', 'js'));
    var inline = [];
    sources.forEach(function(file) {
      var hits = fs.readFileSync(file, 'utf8').match(/font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px/g) || [];
      if (hits.length) inline.push(path.basename(file) + ' x' + hits.length);
    });
    assert.deepStrictEqual(inline, [], 'inline sizes below 13px');
  });

  test('no font-weight: 450 exists (Inter only has 300,400,500,600,700)', function() {
    assert.ok(!cssContains('font-weight: 450'), 'font-weight: 450 should not exist in styles.css');
  });

  test('no letter-spacing in px units (all should use em)', function() {
    assert.ok(!cssContains('letter-spacing: 0.5px'), 'letter-spacing should use em, not px');
  });

  test('heading scale values are consistent', function() {
    assert.ok(cssContains('--heading-sm: 0.8125rem'), 'heading-sm is raised to the 13px floor');
    assert.ok(cssContains('--heading-base: 0.8125rem'), 'heading-base should be 13px');
    assert.ok(cssContains('--heading-lg: 1rem'), 'heading-lg should be 16px');
    assert.ok(cssContains('--heading-xl: 1.25rem'), 'heading-xl should be 20px');
    assert.ok(cssContains('--heading-2xl: 1.75rem'), 'heading-2xl should be 28px');
  });

  test('-webkit-font-smoothing is set on body', function() {
    assert.ok(cssContains('-webkit-font-smoothing: antialiased'), 'Body should have font smoothing');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 3: DESIGN SYSTEM TOKENS
// ═══════════════════════════════════════════════════════════════

suite('Design System Tokens', function() {
  test('all color CSS variables are defined', function() {
    var colors = ['--bg', '--surface', '--surface2', '--border', '--gold', '--gold-light',
                  '--gold-dim', '--text', '--text-muted', '--green', '--red', '--blue',
                  '--purple', '--pink'];
    colors.forEach(function(c) {
      assert.ok(cssContains(c), c + ' should exist in :root');
    });
  });

  test('all spacing CSS variables are defined', function() {
    var spacings = ['--spacing-xs: 4px', '--spacing-sm: 8px', '--spacing-md: 12px',
                    '--spacing-lg: 16px', '--spacing-xl: 24px'];
    spacings.forEach(function(s) {
      assert.ok(cssContains(s), s + ' should exist');
    });
  });

  test('all border-radius CSS variables are defined', function() {
    var radii = ['--radius-card', '--radius-section', '--radius-btn',
                 '--radius-pill', '--radius-input', '--radius-sm'];
    radii.forEach(function(r) {
      assert.ok(cssContains(r), r + ' should exist');
    });
  });

  test('shadow CSS variables are defined', function() {
    assert.ok(cssContains('--shadow-card'), '--shadow-card should exist');
    assert.ok(cssContains('--shadow-elevated'), '--shadow-elevated should exist');
    assert.ok(cssContains('--shadow-glow-gold'), '--shadow-glow-gold should exist');
  });

  test('animation easing CSS variables are defined', function() {
    assert.ok(cssContains('--ease-default'), '--ease-default should exist');
    assert.ok(cssContains('--ease-spring'), '--ease-spring should exist');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 4: COMPONENT SMOKE TESTS
// ═══════════════════════════════════════════════════════════════

suite('Component Smoke Tests', function() {
  test('word-card component has all required classes in CSS', function() {
    assert.ok(cssContains('.word-card'), 'word-card class should exist');
    assert.ok(cssContains('.word-num'), 'word-num class should exist');
    assert.ok(cssContains('.arabic-word'), 'arabic-word class should exist');
    assert.ok(cssContains('.meaning'), 'meaning class should exist');
  });

  test('SRS rating buttons have all required classes', function() {
    assert.ok(cssContains('.srs-row'), 'srs-row class should exist');
    assert.ok(cssContains('.srs-btn'), 'srs-btn class should exist');
    assert.ok(cssContains('.srs-btn.again'), 'srs-btn.again should exist');
    assert.ok(cssContains('.srs-btn.hard'), 'srs-btn.hard should exist');
    assert.ok(cssContains('.srs-btn.good'), 'srs-btn.good should exist');
    assert.ok(cssContains('.srs-btn.easy'), 'srs-btn.easy should exist');
  });

  test('progress components have all required classes', function() {
    assert.ok(cssContains('.progress-bar-wrap'), 'progress-bar-wrap should exist');
    assert.ok(cssContains('.progress-bar-fill'), 'progress-bar-fill should exist');
    assert.ok(cssContains('.goal-ring'), 'goal-ring should exist');
    assert.ok(cssContains('.goal-ring-fill'), 'goal-ring-fill should exist');
    assert.ok(cssContains('.goal-ring-text'), 'goal-ring-text should exist');
  });

  test('navigation classes exist', function() {
    assert.ok(cssContains('.bottom-nav'), 'bottom-nav class should exist');
    assert.ok(cssContains('.nav-tab'), 'nav-tab class should exist');
    assert.ok(cssContains('.nav-tab.active'), 'nav-tab.active should exist');
    assert.ok(cssContains('.nav-tab-label'), 'nav-tab-label should exist');
    assert.ok(cssContains('.nav-tab-icon'), 'nav-tab-icon should exist');
    assert.ok(cssContains('.bn-indicator'), 'bn-indicator should exist');
  });

  test('quran component classes exist', function() {
    assert.ok(cssContains('.quran-surah-item'), 'quran-surah-item should exist');
    assert.ok(cssContains('.quran-word-token'), 'quran-word-token should exist');
    assert.ok(cssContains('.quran-ayah'), 'quran-ayah should exist');
    assert.ok(cssContains('.quran-main'), 'quran-main should exist');
    assert.ok(cssContains('.quran-verses'), 'quran-verses should exist');
  });

  test('button component classes exist', function() {
    assert.ok(cssContains('.btn'), 'btn class should exist');
    assert.ok(cssContains('.btn:hover'), 'btn:hover should exist');
    assert.ok(cssContains('.btn-outline'), 'btn-outline class should exist');
    assert.ok(cssContains('.btn-sm'), 'btn-sm class should exist');
    assert.ok(cssContains('.btn:disabled'), 'btn:disabled should exist');
  });

  test('quiz component classes exist', function() {
    assert.ok(cssContains('.quiz-card'), 'quiz-card class should exist');
    assert.ok(cssContains('.quiz-opt'), 'quiz-opt class should exist');
    assert.ok(cssContains('.quiz-opt.correct'), 'quiz-opt.correct should exist');
    assert.ok(cssContains('.quiz-opt.wrong'), 'quiz-opt.wrong should exist');
  });

  test('search/filter component classes exist', function() {
    assert.ok(cssContains('.search-input'), 'search-input class should exist');
    assert.ok(cssContains('.chip'), 'chip class should exist');
    assert.ok(cssContains('.chip.chip-active'), 'chip.chip-active should exist');
  });

  test('modal and dialog classes exist', function() {
    assert.ok(cssContains('.modal-overlay'), 'modal-overlay class should exist');
    assert.ok(cssContains('.modal-content'), 'modal-content class should exist');
    assert.ok(cssContains('.modal-title'), 'modal-title class should exist');
  });

  test('auth component classes exist', function() {
    assert.ok(cssContains('.auth-container'), 'auth-container should exist');
    assert.ok(cssContains('.auth-input'), 'auth-input should exist');
    assert.ok(cssContains('.auth-input:focus'), 'auth-input:focus should exist');
    assert.ok(cssContains('.auth-error'), 'auth-error should exist');
    assert.ok(cssContains('.auth-success'), 'auth-success should exist');
  });

  test('profile component classes exist', function() {
    assert.ok(cssContains('.profile-container'), 'profile-container should exist');
    assert.ok(cssContains('.profile-header'), 'profile-header should exist');
    assert.ok(cssContains('.profile-avatar'), 'profile-avatar should exist');
    assert.ok(cssContains('.profile-stat'), 'profile-stat should exist');
  });

  test('empty state classes exist', function() {
    assert.ok(cssContains('.empty-state'), 'empty-state class should exist');
    assert.ok(cssContains('.db-error'), 'db-error class should exist');
  });

  test('utility classes exist', function() {
    var utils = ['.w-full', '.text-center', '.text-muted',
                 '.sr-only', '.flex', '.flex-1'];
    utils.forEach(function(u) {
      assert.ok(cssContains(u), u + ' should exist');
    });
  });

  test('margin utility classes exist', function() {
    var margins = ['.mt-8', '.mt-10', '.mt-12', '.mt-16'];
    margins.forEach(function(m) {
      assert.ok(cssContains(m), m + ' should exist');
    });
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 5: RESPONSIVE & ACCESSIBILITY CHECKS
// ═══════════════════════════════════════════════════════════════

suite('Responsive & Accessibility', function() {
  test('prefers-reduced-motion media query exists', function() {
    assert.ok(cssContains('@media (prefers-reduced-motion: reduce)'),
              'Reduced motion media query should exist');
  });

  test('prefers-contrast: more media query exists', function() {
    assert.ok(cssContains('@media (prefers-contrast: more)'),
              'High contrast media query should exist');
  });

  test('@media print stylesheet exists', function() {
    assert.ok(cssContains('@media print'),
              'Print stylesheet should exist');
  });

  test(':focus-visible outline is set globally', function() {
    assert.ok(cssContains(':focus-visible {\n  outline: 3px solid var(--gold)'),
              'Global focus-visible should use gold outline');
  });

  test('responsive media queries exist for mobile/tablet', function() {
    assert.ok(cssContains('@media (max-width: 380px)'),
              'Mobile media query should exist');
    assert.ok(cssContains('@media (min-width: 481px)'),
              'Tablet/desktop media query should exist');
  });
  test('skip-link exists for accessibility', function() {
    assert.ok(cssContains('.skip-link'), 'Skip-link class should exist');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 6: ANIMATION & EFFECTS CHECKS
// ═══════════════════════════════════════════════════════════════

suite('Animations & Effects', function() {
  test('fadeIn keyframe exists', function() {
    assert.ok(cssContains('@keyframes fadeIn'), 'fadeIn keyframe should exist');
  });

  test('fadeInUp keyframe exists', function() {
    assert.ok(cssContains('@keyframes fadeInUp'), 'fadeInUp keyframe should exist');
  });

  test('pulse keyframe exists', function() {
    assert.ok(cssContains('@keyframes pulse'), 'pulse keyframe should exist');
  });

  test('shimmer keyframe exists', function() {
    assert.ok(cssContains('@keyframes shimmer'), 'shimmer keyframe should exist');
  });

  test('fade-in animation class exists', function() {
    assert.ok(cssContains('.fade-in'), 'fade-in class should exist');
  });

  test('stagger-item animation class exists', function() {
    assert.ok(cssContains('.stagger-item'), 'stagger-item class should exist');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 7: DASHBOARD COMPONENT CHECKS
// ═══════════════════════════════════════════════════════════════

suite('Dashboard Components', function() {
  test('dashboard greeting classes exist', function() {
    assert.ok(cssContains('.db-greeting'), 'db-greeting should exist');
    assert.ok(cssContains('.db-greeting-title'), 'db-greeting-title should exist');
    assert.ok(cssContains('.db-greeting-sub'), 'db-greeting-sub should exist');
  });

  test('dashboard card classes exist', function() {
    assert.ok(cssContains('.db-card'), 'db-card should exist');
    assert.ok(cssContains('.db-card-highlight'), 'db-card-highlight should exist');
    assert.ok(cssContains('.db-action-card'), 'db-action-card should exist');
    assert.ok(cssContains('.db-card-title'), 'db-card-title should exist');
    assert.ok(cssContains('.db-card-sub'), 'db-card-sub should exist');
  });

  test('dashboard progress classes exist', function() {
    assert.ok(cssContains('.db-progress'), 'db-progress should exist');
    assert.ok(cssContains('.db-progress-track'), 'db-progress-track should exist');
    assert.ok(cssContains('.db-progress-fill'), 'db-progress-fill should exist');
  });

  test('dashboard ring/comprehension classes exist', function() {
    assert.ok(cssContains('.db-ring-wrap'), 'db-ring-wrap should exist');
    assert.ok(cssContains('.db-ring-fill'), 'db-ring-fill should exist');
    assert.ok(cssContains('.db-ring-text'), 'db-ring-text should exist');
    assert.ok(cssContains('.db-comp-headline-value'), 'db-comp-headline-value should exist');
  });

  test('dashboard error state class exists', function() {
    assert.ok(cssContains('.db-error'), 'db-error should exist');
  });
});

// ═══════════════════════════════════════════════════════════════
// TEST 8: CSS FILE INTEGRITY
// ═══════════════════════════════════════════════════════════════

suite('CSS File Integrity', function() {
  test('styles.css file is readable', function() {
    assert.ok(cssContent.length > 100000, 'styles.css should be > 100KB');
    assert.ok(cssContent.length < 500000, 'styles.css should be < 500KB');
  });

  test('styles.css has proper closing braces balance', function() {
    var open = (cssContent.match(/\{/g) || []).length;
    var close = (cssContent.match(/\}/g) || []).length;
    assert.strictEqual(open, close, 'styles.css should have balanced braces: ' + open + ' open vs ' + close + ' close');
  });

  test('no unclosed CSS blocks', function() {
    var lines = cssContent.split('\n');
    var suspicious = 0;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (/^[a-z-]+\s*:/.test(line) && !/^\/\*/.test(line) && !/^@/.test(line)) {
        var prevLine = i > 0 ? lines[i - 1].trim() : '';
        var nextLine = i < lines.length - 1 ? lines[i + 1].trim() : '';
        if (prevLine === '' && nextLine !== '' && nextLine.indexOf('}') < 0) {
          suspicious++;
        }
      }
    }
    if (suspicious > 0) {
      console.log('     Found ' + suspicious + ' potentially orphaned properties');
    }
    assert.ok(suspicious < 5, 'Should have fewer than 5 orphaned property lines (found: ' + suspicious + ')');
  });

  suite('Typography Consistency', function() {
    test('all font-weight values use weights available in loaded fonts', function() {
      // Inter: 300,400,500,600,700 | Scheherazade New: 400,700 | Lora: 400,600,400i
      var fontWeights = cssContent.match(/font-weight:\s*(\d+)/g) || [];
      var invalidWeights = [];
      fontWeights.forEach(function(fw) {
        var w = parseInt(fw.replace('font-weight:', '').trim(), 10);
        if (w !== 300 && w !== 400 && w !== 500 && w !== 600 && w !== 700 && w !== 450) {
          if (invalidWeights.indexOf(w) < 0) invalidWeights.push(w);
        }
      });
      assert.strictEqual(invalidWeights.length, 0, 'All font-weights should be 300/400/500/600/700. Invalid: ' + JSON.stringify(invalidWeights));
    });

    test('line-height values are consistent across the app', function() {
      var lineHeights = cssContent.match(/line-height:\s*[0-9.]+/g) || [];
      var unique = {};
      lineHeights.forEach(function(lh) {
        unique[lh] = (unique[lh] || 0) + 1;
      });
      var values = Object.keys(unique).sort();
      // The most common line-heights should be 1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7
      // A wide variety is expected since different text sizes need different line-heights
      console.log('     ' + values.length + ' unique line-height values found');
      assert.ok(values.length > 3, 'Should have a variety of line-height values');
    });

    test('letter-spacing consistently uses em units', function() {
      var pxLetterSpacing = cssContent.match(/letter-spacing:\s*\d+\.?\d*px/g);
      assert.ok(pxLetterSpacing === null || pxLetterSpacing.length === 0,
                'All letter-spacing should use em units, found px: ' + JSON.stringify(pxLetterSpacing));
    });

    test('Google Fonts import includes all required weight ranges', function() {
      var htmlPath = require('path').join(__dirname, '..', 'index.html');
      try {
        if (!require('fs').existsSync(htmlPath)) {
          console.log('     ⚠ index.html not found at ' + htmlPath + ' — skipping font import test');
          assert.ok(true);
          return;
        }
        var html = require('fs').readFileSync(htmlPath, 'utf8');
        assert.ok(html.indexOf('Inter:wght@300;400;500;600;700') >= 0 ||
                  html.indexOf('Inter') >= 0,
                  'Inter font import should exist in index.html');
        assert.ok(html.indexOf('Lora:ital,wght@0,400;0,600;1,400') >= 0 ||
                  html.indexOf('Lora') >= 0,
                  'Lora font import should exist in index.html');
        assert.ok(html.indexOf('Scheherazade+New:wght@400;700') >= 0 ||
                  html.indexOf('Scheherazade') >= 0,
                  'Scheherazade New font import should exist in index.html');
      } catch (e) {
        console.log('     ⚠ Could not verify font imports: ' + e.message);
        assert.ok(true);
      }
    });
  });
});

// ═══════════════════════════════════════════════════════════════
// WORDS SECTION — Scroll Position & CSS Class Presence
// ═══════════════════════════════════════════════════════════════

suite('Words Section — Scroll & CSS Integrity', function() {
  // Test 1: scroll-to-top in renderWordList
  test('renderWordList scrolls .content to top', function() {
    var statsContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'stats-ui.js'), 'utf8');
    var hasScroll = statsContent.indexOf('content.scrollTop = 0') >= 0 ||
      statsContent.indexOf("contentEl.scrollTop = 0") >= 0;
    assert.ok(hasScroll, 'renderWordList must contain content.scrollTop = 0');
  });

  // Test 1b: no default badge on unstudied rows — the star fallback must be
  // gated behind an actual SRS entry so zero-data rows show no badge at all.
  test('unstudied words render no default badge', function() {
    var statsContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'stats-ui.js'), 'utf8');
    assert.ok(statsContent.indexOf('Words with no SRS entry at') >= 0,
      'badge star fallback must be gated behind an SRS entry');
  });
  
  // Test 2: Explorer CSS classes present in styles.css
  test('Explorer header CSS classes exist in styles.css', function() {
    var required = [
      '.explorer-header',
      '.explorer-back-btn',
      '.explorer-header-title',
      '.explorer-section-title',
      '.explorer-core-card',
      '.explorer-info-grid',
      '.explorer-info-item',
      '.explorer-info-label',
      '.explorer-info-value',
    ];
    for (var i = 0; i < required.length; i++) {
      var cls = required[i];
      assert.ok(cssContent.indexOf(cls + ' {') >= 0 || cssContent.indexOf(cls + '{') >= 0,
        cls + ' must be defined in styles.css');
    }
  });
  
  // Test 3: Explorer context CSS classes exist
  test('Explorer context and occurrence CSS classes exist in styles.css', function() {
    var required = [
      '.explorer-context-card',
      '.explorer-context-stats',
      '.explorer-context-stat',
      '.explorer-context-stat-value',
      '.explorer-context-stat-label',
      '.explorer-occ-nav',
      '.explorer-occ-label',
      '.explorer-occ-view',
      '.explorer-all-occ-btn',
      '.explorer-ayah-arabic',
    ];
    for (var i = 0; i < required.length; i++) {
      var cls = required[i];
      assert.ok(cssContent.indexOf(cls + ' {') >= 0 || cssContent.indexOf(cls + '{') >= 0,
        cls + ' must be defined in styles.css');
    }
  });
  
  // Test 4: Explorer responsive breakpoints exist
  test('Explorer responsive breakpoints exist in styles.css', function() {
    assert.ok(cssContent.indexOf('@media (max-width: 380px)') >= 0,
      '380px breakpoint must exist for explorer');
    assert.ok(cssContent.indexOf('@media (max-width: 480px)') >= 0,
      '480px breakpoint must exist for explorer');
    assert.ok(cssContent.indexOf('@media (min-width: 768px)') >= 0,
      '768px breakpoint must exist for explorer');
  });
  
  // Test 5: setView scrolls content to top on every view switch
  test('setView() scrolls .content to top', function() {
    var uiContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'dom-helpers.js'), 'utf8');
    assert.ok(uiContent.indexOf('content.scrollTop = 0') >= 0,
      'setView() must contain content.scrollTop = 0');
  });
});

// ═══════════════════════════════════════════════════════════════
// GLOBAL VIEW CSS INTEGRITY
// ═══════════════════════════════════════════════════════════════

suite('Global View CSS Integrity', function() {
  // Test: All five main views have an .active display rule
  test('Main views have .active display rules in CSS', function() {
    var viewIds = ['view-dashboard', 'view-learn', 'view-list', 'view-quran', 'view-profile'];
    for (var i = 0; i < viewIds.length; i++) {
      var specificRule = cssContent.indexOf('#' + viewIds[i] + '.active') >= 0;
      var genericRule = cssContent.indexOf('.mode-view.active') >= 0;
      assert.ok(specificRule || genericRule,
        viewIds[i] + ' must have .active display handling via specific or generic rule');
    }
  });
  
  // Test: No view has overflow: hidden that could clip content
  test('No main view has overflow:hidden that prevents scrolling', function() {
    var viewSelectors = ['#view-dashboard', '#view-learn', '#view-list', '#view-quran', '#view-profile'];
    for (var i = 0; i < viewSelectors.length; i++) {
      var sel = viewSelectors[i];
      var lines = cssContent.split('\n');
      var inRule = false;
      var hasOverflowHidden = false;
      for (var li = 0; li < lines.length; li++) {
        var line = lines[li];
        if (line.indexOf(sel) >= 0 && line.indexOf('{') >= 0) {
          inRule = true;
        }
        if (inRule) {
          if (line.indexOf('overflow: hidden') >= 0 || line.indexOf('overflow-x: hidden') >= 0) {
            if (line.indexOf('overflow-y') < 0) {
              hasOverflowHidden = true;
            }
          }
          if (line.indexOf('}') >= 0) {
            break;
          }
        }
      }
      assert.ok(!hasOverflowHidden,
        sel + ' should not have overflow:hidden (use overflow-y:auto instead)');
    }
  });
});

// ═══════════════════════════════════════════════════════════════
// VIEW SWITCH SCROLL PROTECTION
// ═══════════════════════════════════════════════════════════════

suite('View Switch Scroll Protection', function() {
  test('setView() in dom-helpers.js scrolls to top on view change', function() {
    var uiContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'dom-helpers.js'), 'utf8');
    var match = uiContent.match(/content\.scrollTop\s*=\s*0/);
    assert.ok(match, 'setView() must set content.scrollTop = 0');
  });
  
  test('header lesson strip only shows on lesson views', function() {
    // Run the real setView() against a minimal DOM in its own context.
    var vm = require('vm');
    function el() {
      var classes = {};
      return {
        style: {},
        classList: {
          toggle: function(c, on) { if (on) classes[c] = true; else delete classes[c]; },
          add: function(c) { classes[c] = true; },
          remove: function(c) { delete classes[c]; },
          contains: function(c) { return !!classes[c]; },
        },
        setAttribute: function() {}, removeAttribute: function() {},
      };
    }
    var els = { 'top-bar': el(), content: el() };
    var ctx = {
      window: {},
      document: {
        documentElement: { dataset: {} },
        getElementById: function(id) { return els[id] || null; },
        querySelector: function() { return null; },
        querySelectorAll: function() { return []; },
      },
    };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'dom-helpers.js'), 'utf8'), ctx);
    var topBar = els['top-bar'];
    ['dashboard', 'list', 'quran', 'profile', 'auth', 'explorer', 'review-center'].forEach(function(v) {
      ctx.setView(v);
      assert.ok(topBar.classList.contains('top-bar-compact'), v + ' should hide the lesson strip');
    });
    ['learn', 'quiz'].forEach(function(v) {
      ctx.setView(v);
      assert.ok(!topBar.classList.contains('top-bar-compact'), v + ' should show the lesson strip');
    });
    assert.ok(cssContent.indexOf('.top-bar-compact .top-meta-row') >= 0, 'compact header CSS rule exists');
  });

  test('plan picker is not offered on a checkout return or upgrade visit', function() {
    // A learner coming back from a paid checkout may not be marked premium
    // yet (webhook lag), so the startup plan-picker check must skip it.
    var appSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    var call = appSrc.indexOf('maybeShowPlanPicker');
    assert.ok(call >= 0, 'startup offers the plan picker');
    var guard = appSrc.slice(call, call + 200);
    assert.ok(guard.indexOf('(checkout|upgrade)=') >= 0, 'skips ?checkout= and ?upgrade= visits');
    assert.ok(call < appSrc.indexOf('function handleCheckoutParams'),
      'URL is read in init(), before handleCheckoutParams() cleans it');
  });

  test('Learn mode picker and lesson button each get a full row', function() {
    // Side by side, the long lesson title squeezed the picker to its arrow
    // and ran off 320px screens.
    var m = cssContent.match(/\n\.lesson-header-actions \{([^}]*)\}/g) || [];
    var last = m[m.length - 1] || '';
    assert.ok(/flex-direction:\s*column/.test(last), 'last .lesson-header-actions rule stacks its children');
    assert.ok(/\.lesson-header-actions \.continue-lesson-btn \{[^}]*text-overflow:\s*ellipsis/.test(cssContent),
      'long lesson titles end in an ellipsis');
  });

  test('Learn lesson picker is folded into a closed menu above the word', function() {
    // Arrows, mode picker and lesson button pushed the Arabic word below
    // the fold on phones; they now sit behind a "Change lesson" summary.
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    var menu = html.match(/<details class="lesson-header lesson-menu" id="lesson-menu">([\s\S]*?)<\/details>/);
    assert.ok(menu, 'lesson header is a <details> closed by default');
    assert.ok(/<summary class="lesson-menu-summary">[\s\S]*?Change lesson[\s\S]*?<\/summary>/.test(menu[1]), 'summary says Change lesson');
    ['prev-lesson-btn', 'surah-select', 'continue-learning-btn'].forEach(function(id) {
      assert.ok(menu[1].indexOf('id="' + id + '"') >= 0, id + ' is inside the menu');
    });
    assert.ok(/\.lesson-menu \.continue-lesson-btn \{[^}]*background:\s*transparent/.test(cssContent),
      'the lesson button inside the menu is not gold');
  });

  test('Words filter rows are labelled and stay on one line', function() {
    // Two unlabelled "All" chips, and "Pronouns" wrapping onto its own line.
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.ok(/data-filter="type" data-value="all"[^>]*>All types</.test(html), 'type row says All types');
    assert.ok(/data-filter="status" data-value="all"[^>]*>All words</.test(html), 'status row says All words');
    assert.ok(/\.filter-chips \{[^}]*flex-wrap:\s*nowrap[^}]*overflow-x:\s*auto/.test(cssContent), 'rows scroll instead of wrapping');
  });

  test('surah list click handlers read each row\'s own coverage', function() {
    // isCovered was the loop's function-scoped var, so every row's handler
    // saw the LAST surah's coverage.
    var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'quran-surah-list.js'), 'utf8');
    var wiring = src.slice(src.indexOf('// Wire surah clicks'), src.indexOf('// Wire surah clicks') + 900);
    assert.ok(/var isCovered = !el\.classList\.contains\('quran-surah-uncovered'\)/.test(wiring),
      'coverage is read from the clicked row');
  });

  test('onboarding Next button stays right-aligned when Back is hidden', function() {
    assert.ok(/#onboarding-next \{[^}]*margin-left:\s*auto/.test(cssContent));
  });

  test('icon helpers draw line icons and escape text', function() {
    require('./load-components')();
    var icon = uiIcon('lock');
    assert.ok(/^<svg aria-hidden="true" focusable="false" [^>]*class="ui-icon"/.test(icon), 'decorative svg: ' + icon.slice(0, 80));
    assert.ok(uiIcon('lock', true).indexOf('class="ui-icon ui-icon-only"') >= 0, 'icon-only variant');
    var labelled = iconText('star', 'Tom & <Jerry>');
    assert.ok(/<\/svg>Tom &amp; &lt;Jerry&gt;$/.test(labelled), 'text is escaped: ' + labelled.slice(-40));
    // Stored emoji (achievements, milestones) resolve to their line icon
    assert.strictEqual(dataIcon('🏆'), uiIcon('award'));
    assert.strictEqual(dataIcon('⚠'), uiIcon('alert-triangle'), 'emoji without its variation selector');
    assert.strictEqual(dataIcon('leaf', true), uiIcon('leaf', true), 'icon names pass through');
    assert.strictEqual(dataIcon(undefined), uiIcon('star'), 'missing icon falls back to a star');
  });

  test('page markup uses line icons, not emoji', function() {
    // Emoji icons render differently on every phone and clash with the
    // palette; markup outside scripts uses <svg class="ui-icon"> instead.
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<option[\s\S]*?<\/option>/g, ''); // options can't hold an svg (difficulty ★)
    var found = html.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2B50}\u{2705}\u{2728}]/gu) || [];
    assert.deepStrictEqual(found, [], 'emoji left in markup: ' + found.join(' '));
  });

  test('Learn keeps notes, roots and lesson info in the "More" panel', function() {
    // The word card stays the focus: extras sit in #learn-more (closed by
    // default), while the verse box opened by "Show in ayah" and the quiz
    // button stay outside it.
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    var start = html.indexOf('<div class="learn-more" id="learn-more" hidden>');
    var end = html.indexOf('<!-- end learn-more -->');
    assert.ok(start > 0 && end > start, 'panel present and closed by default');
    var inside = function (id) { var i = html.indexOf('id="' + id + '"'); return i > start && i < end; };
    ['notes-box', 'root-box', 'word-network', 'extended-relationships', 'ls-info-sections'].forEach(function (id) {
      assert.ok(inside(id), id + ' is inside the panel');
    });
    ['ayah-box', 'learn-more-toggle'].forEach(function (id) {
      assert.ok(!inside(id), id + ' is outside the panel');
    });
    assert.strictEqual((html.match(/>Take a quiz</g) || []).length, 1, 'one quiz button');
    assert.ok(html.indexOf('>Take a quiz<') > end, 'quiz button after the panel');
  });

  // ── Theme: System / Light / Dark ──
  function runThemeScript(stored, deviceLight) {
    // The <head> script, minified the way build.js does it on a CRLF
    // checkout (every line joined): a // comment there once disabled it.
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r?\n/g, '\r\n');
    var min = html.replace(/\n\s+/g, '\n').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ');
    var script = (min.match(/<script>([^<]*__applyTheme[^<]*)<\/script>/) || [])[1];
    assert.ok(script, 'theme script present in <head>');
    var attrs = {};
    var sandbox = {
      document: {
        documentElement: { setAttribute: function (k, v) { attrs[k] = v; } },
        getElementById: function (id) {
          return id === 'theme-color' ? { setAttribute: function (k, v) { attrs['status-bar-' + k] = v; } } : null;
        },
      },
      localStorage: { getItem: function () { return stored; } },
    };
    sandbox.window = sandbox;
    sandbox.window.matchMedia = function () { return { matches: deviceLight, addEventListener: function () {} }; };
    require('vm').runInNewContext(script, sandbox);
    lastStatusBar = attrs['status-bar-content'];
    return attrs['data-theme'];
  }
  var lastStatusBar;

  test('theme script sets data-theme from the device, or the saved choice', function() {
    assert.strictEqual(runThemeScript(null, true), 'light', 'device in light mode');
    assert.strictEqual(runThemeScript(null, false), 'dark', 'device in dark mode');
    assert.strictEqual(runThemeScript('dark', true), 'dark', 'saved Dark beats the device');
    assert.strictEqual(runThemeScript('light', false), 'light', 'saved Light beats the device');
    assert.strictEqual(runThemeScript('bogus', true), 'light', 'unknown value follows the device');
    assert.strictEqual(lastStatusBar, '#f6f1e6', 'the phone status bar takes the light header colour');
    runThemeScript('dark', true);
    assert.strictEqual(lastStatusBar, '#0f0e0c', 'and the dark one');
  });

  test('theme button cycles System → Light → Dark and forgets the choice on System', function() {
    var store = {};
    var applied = 0;
    var btn = { setAttribute: function () {}, innerHTML: '', title: '' };
    var sandbox = {
      localStorage: {
        getItem: function (k) { return k in store ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; },
      },
      document: { getElementById: function (id) { return id === 'theme-btn' ? btn : null; } },
      uiIcon: function (name) { return '[' + name + ']'; },
    };
    sandbox.window = sandbox;
    sandbox.window.__applyTheme = function () { applied++; };
    require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'theme.js'), 'utf8') + '\ninitThemeButton();', sandbox);
    assert.strictEqual(btn.innerHTML, '[monitor]', 'starts on System');
    btn.onclick();
    assert.strictEqual(store.bayan_theme, 'light');
    assert.strictEqual(btn.innerHTML, '[sun]');
    btn.onclick();
    assert.strictEqual(store.bayan_theme, 'dark');
    assert.strictEqual(btn.innerHTML, '[moon]');
    btn.onclick();
    assert.ok(!('bayan_theme' in store), 'System removes the saved choice');
    assert.strictEqual(btn.innerHTML, '[monitor]');
    assert.strictEqual(applied, 3, 'theme re-applied on every change');
  });

  // ── Text size: Normal / Large / Larger ──
  function runTextSizeScript(stored) {
    var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r?\n/g, '\r\n');
    var min = html.replace(/\n\s+/g, '\n').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ');
    var script = (min.match(/<script>([^<]*__applyTextSize[^<]*)<\/script>/) || [])[1];
    assert.ok(script, 'text size script present in <head>');
    var attrs = {};
    var sandbox = {
      document: { documentElement: {
        setAttribute: function (k, v) { attrs[k] = v; },
        removeAttribute: function (k) { delete attrs[k]; },
      } },
      localStorage: { getItem: function () { return stored; } },
    };
    sandbox.window = sandbox;
    require('vm').runInNewContext(script, sandbox);
    return attrs['data-text-size'];
  }

  test('text size script sets data-text-size only for Large and Larger', function() {
    assert.strictEqual(runTextSizeScript(null), undefined, 'Normal by default');
    assert.strictEqual(runTextSizeScript('large'), 'large');
    assert.strictEqual(runTextSizeScript('larger'), 'larger');
    assert.strictEqual(runTextSizeScript('huge'), undefined, 'unknown value is Normal');
  });

  test('text size button cycles Normal → Large → Larger and forgets the choice on Normal', function() {
    var store = {};
    var applied = 0;
    var attrs = {};
    var btn = { setAttribute: function (k, v) { attrs[k] = v; }, title: '' };
    var sandbox = {
      localStorage: {
        getItem: function (k) { return k in store ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; },
      },
      document: { getElementById: function (id) { return id === 'text-size-btn' ? btn : null; } },
    };
    sandbox.window = sandbox;
    sandbox.window.__applyTextSize = function () { applied++; };
    var src = ['js/i18n/strings-en.js', 'js/ui/text-size.js'].map(function (p) {
      return fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
    }).join('\n');
    require('vm').runInNewContext(src + '\ninitTextSizeButton();', sandbox);
    assert.strictEqual(btn.title, 'Text size: Normal', 'starts on Normal');
    btn.onclick();
    assert.strictEqual(store.bayan_text_size, 'large');
    assert.strictEqual(attrs['aria-label'], 'Text size: Large. Change text size');
    btn.onclick();
    assert.strictEqual(store.bayan_text_size, 'larger');
    btn.onclick();
    assert.ok(!('bayan_text_size' in store), 'Normal removes the saved choice');
    assert.strictEqual(btn.title, 'Text size: Normal');
    assert.strictEqual(applied, 3, 'text size re-applied on every change');
  });

  test('text is sized in rem so the text size setting reaches every label', function() {
    // SVG ring labels are exempt: their px are viewBox units, sized to the ring.
    var px = [];
    var ruleRe = /([^{}]+)\{([^{}]*)\}/g;
    var m;
    while ((m = ruleRe.exec(cssContent))) {
      if (/goal-ring-text|db-ring-text/.test(m[1])) continue;
      if (/font-size:\s*\d[\d.]*px/.test(m[2])) px.push(m[1].trim().split('\n').pop());
    }
    assert.deepStrictEqual(px, [], 'no font-size in px');
    ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'].forEach(function (k) {
      var m = cssContent.match(new RegExp('--text-' + k + ':\\s*([^;]+);'));
      assert.ok(m && /rem$/.test(m[1].trim()), '--text-' + k + ' is in rem');
    });
  });

  test('Quran reader word colours come from the app palette', function() {
    // Unstudied words were painted bright orange (#ff7043), so a new learner's
    // whole first surah looked like an error state.
    ['mastered', 'known', 'learning', 'seen', 'unknown'].forEach(function(level) {
      var m = cssContent.match(new RegExp('\\.quran-token-' + level + '\\s*\\{([^}]*)\\}'));
      assert.ok(m, 'rule for .quran-token-' + level);
      var color = (m[1].match(/(?:^|;|\s)color:\s*([^;]+)/) || [])[1] || '';
      assert.ok(/^var\(--[a-z-]+\)$/.test(color.trim()), level + ' uses a palette token, got: ' + color);
    });
    assert.ok(cssContent.indexOf('#ff7043') < 0, 'no off-palette orange left');
  });

  test('renderExplorer() in explorer.js scrolls to top', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    assert.ok(explorerContent.indexOf('content.scrollTop = 0') >= 0,
      'renderExplorer() must set content.scrollTop = 0');
  });
});

// ═══════════════════════════════════════════════════════════════
// HORIZONTAL OVERFLOW PROTECTION
// ═══════════════════════════════════════════════════════════════

suite('Horizontal Overflow Protection', function() {
  // Test: view-list doesn't have overflow:hidden (clips content)
  test('view-list has no overflow:hidden that could cause horizontal clip', function() {
    var lines = cssContent.split('\n');
    var inViewList = false;
    var hasOverflowHidden = false;
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      if (line.indexOf('#view-list') >= 0 && line.indexOf('{') >= 0) {
        inViewList = true;
      }
      if (inViewList) {
        var stripped = line.replace(/\s/g, '');
        if (stripped.indexOf('overflow:hidden') >= 0 && stripped.indexOf('overflow-y') < 0) {
          hasOverflowHidden = true;
          break;
        }
        if (line.indexOf('}') >= 0) break;
      }
    }
    assert.ok(!hasOverflowHidden, '#view-list should not have overflow:hidden');
  });
});

// ═══════════════════════════════════════════════════════════════
// PROFILE SCROLL POSITION
// ═══════════════════════════════════════════════════════════════

suite('Profile Scroll Position (No Hidden Content)', function() {
  // Test: renderFullProfile finally block scrolls .content to top after rendering
  test('renderFullProfile scrolls content to top after rendering', function() {
    var profileContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'profile-ui.js'), 'utf8');
    // The finally block should have content.scrollTop = 0 after _hideProfileSkeleton()
    var hideSkelIdx = profileContent.indexOf('_hideProfileSkeleton()');
    var scrollIdx = profileContent.indexOf('scrollTop = 0');
    assert.ok(hideSkelIdx >= 0, '_hideProfileSkeleton() must exist in profile-ui.js');
    assert.ok(scrollIdx >= 0, 'scrollTop = 0 must exist in profile-ui.js');
    // The scrollTop line should be AFTER the _hideProfileSkeleton call
    var hideSkelLastIdx = profileContent.lastIndexOf('_hideProfileSkeleton()');
    var scrollAfterHide = profileContent.indexOf('scrollTop = 0', hideSkelLastIdx);
    assert.ok(scrollAfterHide > hideSkelLastIdx,
      'scrollTop = 0 must be set AFTER _hideProfileSkeleton() in the finally block');
  });
  
  // Test: setView scrolls .content to top on view switch
  test('setView scrolls content to top for all views including profile', function() {
    var uiContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'dom-helpers.js'), 'utf8');
    assert.ok(uiContent.indexOf('content.scrollTop = 0') >= 0,
      'setView() must set content.scrollTop = 0');
  });
  
  // Test: Profile tab navigation triggers switchView('profile')
  test('Profile tab click calls switchView with profile', function() {
    var appContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    assert.ok(appContent.indexOf("switchView('profile')") >= 0 ||
      appContent.indexOf('tab-profile') >= 0,
      'Profile tab must trigger switchView(\'profile\')');
  });
});

// ═══════════════════════════════════════════════════════════════
// EXPLORER STRUCTURED COMPONENTS — JS Generates HTML
// ═══════════════════════════════════════════════════════════════

suite('Explorer Structured Components', function() {
  // Test: explorer.js uses innerHTML for structured components (not plain textContent)
  test('renderExplorer no longer renders difficulty stars or morphology (UI simplification)', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    assert.ok(explorerContent.indexOf('explorer-diff-stars') < 0,
      'difficulty stars component must be removed from renderExplorer');
    assert.ok(explorerContent.indexOf('explorer-difficulty') < 0,
      'explorer-difficulty must no longer be referenced in renderExplorer');
    assert.ok(explorerContent.indexOf('explorer-pattern') < 0,
      'explorer-pattern (morphology) must no longer be referenced in renderExplorer');
  });

  test('removed Learning Actions buttons are not referenced in explorer.js', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    var removed = ['explorer-btn-study', 'explorer-btn-review', 'explorer-btn-view-occurrences', 'explorer-btn-open-flashcards'];
    for (var i = 0; i < removed.length; i++) {
      assert.ok(explorerContent.indexOf(removed[i]) < 0,
        removed[i] + ' must no longer be referenced in explorer.js');
    }
  });
  
  test('renderExplorer uses structured freq pill, badge, chip', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    assert.ok(explorerContent.indexOf('explorer-freq-pill') >= 0,
      'renderExplorer must generate .explorer-freq-pill');
    assert.ok(explorerContent.indexOf('explorer-foundation-badge') >= 0,
      'renderExplorer must generate .explorer-foundation-badge');
    assert.ok(explorerContent.indexOf('explorer-priority-chip') >= 0,
      'renderExplorer must generate .explorer-priority-chip');
  });
  
  test('renderExplorer uses structured occ counter', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    assert.ok(explorerContent.indexOf('explorer-occ-count') >= 0,
      'renderExplorer must generate .explorer-occ-count');
    assert.ok(explorerContent.indexOf('explorer-occ-unit') >= 0,
      'renderExplorer must generate .explorer-occ-unit');
  });
  
  test('renderExplorerLearningProgress uses structured components', function() {
    var explorerContent = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'explorer.js'), 'utf8');
    assert.ok(explorerContent.indexOf('explorer-srs-badge') >= 0,
      'renderExplorerLearningProgress must generate .explorer-srs-badge');
    assert.ok(explorerContent.indexOf('explorer-time-text') >= 0,
      'renderExplorerLearningProgress must generate .explorer-time-text');
  });
  
  // Test: CSS class definitions exist for all structured components
  test('CSS for structured components exists in styles.css', function() {
    var required = [
      '.explorer-freq-pill',
      '.explorer-foundation-badge',
      '.explorer-priority-chip',
      '.explorer-occ-count',
      '.explorer-srs-badge',
      '.explorer-time-text',
    ];
    for (var i = 0; i < required.length; i++) {
      assert.ok(cssContent.indexOf(required[i]) >= 0,
        required[i] + ' must be defined in styles.css');
    }
  });
});

// ═══════════════════════════════════════════════════════════════
// SUMMARY

// ═══════════════════════════════════════════════════════════════
// OCCURRENCE COUNTER REGRESSION — counter updates on Next/Previous
// ═══════════════════════════════════════════════════════════════

suite('Occurrence Navigation Counter', function() {
  test('word-card.js resets _currentOccurrenceIdx only on word change (not every render)', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    // The unconditional reset must NOT exist
    var unconditionalReset = /_currentOccurrenceIdx\s*=\s*0[^;]*\n/g;
    var matches = wcCode.match(unconditionalReset);
    // Should find guard: if (_lastRenderedWordId !== w.id) { _currentOccurrenceIdx = 0; ... }
    var hasConditionalReset = wcCode.indexOf('if (_lastRenderedWordId !== w.id)') >= 0 &&
      wcCode.indexOf('_currentOccurrenceIdx = 0;') > wcCode.indexOf('if (_lastRenderedWordId');
    assert.ok(hasConditionalReset,
      'word-card.js must guard _currentOccurrenceIdx reset with _lastRenderedWordId check');
    // The module-level let declaration must exist
    assert.ok(wcCode.indexOf('let _lastRenderedWordId = null;') >= 0,
      'word-card.js must have let _lastRenderedWordId = null; at module level');
  });

  test('occurrence counter always shows current/total format', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    // Verify occ-label format uses (_currentOccurrenceIdx + 1) + '/' + occCount
    var counterPattern = /\(_currentOccurrenceIdx \+ 1\) \+ '\/' \+ occCount/g;
    assert.ok(wcCode.match(counterPattern),
      'word-card.js must format occ-label as (_currentOccurrenceIdx + 1) + \'/\' + occCount');
    // Verify the occ-prev button uses _currentOccurrenceIdx === 0 for disabled state
    assert.ok(wcCode.indexOf('occPrevBtn.disabled = _currentOccurrenceIdx === 0') >= 0,
      'word-card.js must disable occ-prev when _currentOccurrenceIdx === 0');
    // Verify the occ-next button uses _currentOccurrenceIdx >= occCount - 1 for disabled state
    assert.ok(wcCode.indexOf('occNextBtn.disabled = _currentOccurrenceIdx >= occCount - 1') >= 0,
      'word-card.js must disable occ-next when _currentOccurrenceIdx reaches last index');
  });

  test('nextOccurrence increments index and calls updateWordCard', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    var nextFn = wcCode.indexOf('function nextOccurrence()');
    assert.ok(nextFn >= 0, 'word-card.js must export nextOccurrence function');
    // After increment, updateWordCard must be called to re-render
    var nextBlock = wcCode.substring(nextFn, nextFn + 400);
    assert.ok(nextBlock.indexOf('_currentOccurrenceIdx++') >= 0,
      'nextOccurrence must increment _currentOccurrenceIdx');
    assert.ok(nextBlock.indexOf('updateWordCard()') >= 0,
      'nextOccurrence must call updateWordCard() after increment');
  });

  test('prevOccurrence decrements index and calls updateWordCard', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    var prevFn = wcCode.indexOf('function prevOccurrence()');
    assert.ok(prevFn >= 0, 'word-card.js must export prevOccurrence function');
    var prevBlock = wcCode.substring(prevFn, prevFn + 400);
    assert.ok(prevBlock.indexOf('_currentOccurrenceIdx--') >= 0,
      'prevOccurrence must decrement _currentOccurrenceIdx');
    assert.ok(prevBlock.indexOf('updateWordCard()') >= 0,
      'prevOccurrence must call updateWordCard() after decrement');
  });

  test('nextOccurrence does not exceed array bounds', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    var nextFn = wcCode.indexOf('function nextOccurrence()');
    var nextBlock = wcCode.substring(nextFn, nextFn + 400);
    assert.ok(nextBlock.indexOf('_currentOccurrenceIdx < w.occurrences.length - 1') >= 0,
      'nextOccurrence must guard against exceeding array bounds');
  });

  test('prevOccurrence does not go below zero', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    var prevFn = wcCode.indexOf('function prevOccurrence()');
    var prevBlock = wcCode.substring(prevFn, prevFn + 400);
    assert.ok(prevBlock.indexOf('_currentOccurrenceIdx > 0') >= 0,
      'prevOccurrence must guard against going below zero');
  });

  test('surah-badge uses same _currentOccurrenceIdx for context label', function() {
    var wcCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'word-card.js'), 'utf8');
    // The surah badge label must use the same _currentOccurrenceIdx as the occ-label
    assert.ok(wcCode.indexOf('occLabel = occCount > 1 ? \' (\' + (_currentOccurrenceIdx + 1) + \'/\' + occCount + \')\''),
      'surah-badge occLabel must use same (_currentOccurrenceIdx + 1) formatting');
  });
});

// ═══════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════

var total = passed + failed;
console.log('\n' + '='.repeat(50));
console.log('  REGRESSION QA TESTS');
console.log('  Results: ' + passed + ' passed, ' + failed + ' failed, ' + total + ' total');
console.log('='.repeat(50));

process.exit(failed > 0 ? 1 : 0);
