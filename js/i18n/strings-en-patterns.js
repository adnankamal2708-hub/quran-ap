/**
 * strings-en-patterns.js — English text for Word patterns
 * (js/ui/pattern-lesson-ui.js). Copied into STRINGS.en, so it is read with
 * t() like every other string.
 */

(function() {
  var PATTERN_STRINGS = {
    'pattern.title': 'Word patterns',
    'pattern.intro': 'Arabic builds words from a root of three letters set into a pattern. In a pattern, ف ع ل stand for the root\'s letters. Learn the pattern and you can work out words you have never seen.',
    'pattern.back': 'Back',
    'pattern.all': 'All patterns',
    'pattern.mould': 'The pattern',
    'pattern.examples': 'Words built on it',
    'pattern.root': 'Root {root}: {from}',
    'pattern.literal': 'Literally: {literal}',
    'pattern.practice': 'Practice',
    'pattern.progress': 'Question {n} of {total}',
    'pattern.which.ask': 'Which pattern is this word built on?',
    'pattern.workout.ask': 'A new word on this pattern, from a root meaning “{from}”. What does it mean?',
    'pattern.continue': 'Continue',
    'pattern.next': 'Next',
    'pattern.finish': 'Finish',
    'pattern.done': 'Pattern learned',
    'pattern.score': '{n} of {total} correct',
  };

  for (var key in PATTERN_STRINGS) {
    if (Object.prototype.hasOwnProperty.call(PATTERN_STRINGS, key)) STRINGS.en[key] = PATTERN_STRINGS[key];
  }
})();
