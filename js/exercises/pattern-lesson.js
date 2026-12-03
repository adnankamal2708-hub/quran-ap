/**
 * pattern-lesson.js — builds a "Word patterns" lesson (js/data-core/sarf-patterns.js).
 *
 * Pure: no DOM, no storage. A PatternLesson is
 *   { id, template, name, about, examples:Example[], exercises:Item[] }
 * where an Example is { word, letters, from, literal } with `word` the
 * canonical vocabulary entry. The last listed example is not shown: the
 * practice asks its meaning, giving its root's sense, so the learner works
 * it out from the pattern. The other examples each get a "which pattern?" question.
 * The screen is js/ui/pattern-lesson-ui.js. Depends on vocab-data.js,
 * placement.js, exercise-engine.js, root-lesson.js and i18n at call time.
 */

var PATTERN_LESSON_TAG = 'pattern';
var PATTERN_OPTION_COUNT = 4;

/** Root letters only, so 'ش-هـ-د' and 'ش-ه-د' match. */
function patternRootKey(root) {
  return String(root || '').replace(/[^ء-غف-ي]/g, '');
}

/** The canonical word an example names: same letters, same root. */
function findPatternWord(example) {
  var form = window.OCCURRENCE_INDEX_NORM(example.arabic);
  var root = patternRootKey(example.root);
  var words = getCanonicalWords();
  for (var i = 0; i < words.length; i++) {
    var word = words[i];
    if (patternRootKey(word.root) === root && window.OCCURRENCE_INDEX_NORM(word.arabic) === form) return word;
  }
  return null;
}

function findSarfPattern(id) {
  for (var i = 0; i < SARF_PATTERNS.length; i++) {
    if (SARF_PATTERNS[i].id === id) return SARF_PATTERNS[i];
  }
  return null;
}

/** The pattern's examples with their vocabulary words; unknown words are left out. */
function patternExamples(pattern) {
  var examples = [];
  pattern.examples.forEach(function(example) {
    var word = findPatternWord(example);
    if (!word || !word.english) return;
    examples.push({ word: word, letters: splitRootLetters(example.root), from: example.from, literal: example.literal });
  });
  return examples;
}

/**
 * The right template and the next ones in the list, so every question for a
 * pattern offers the same set, in shuffled order.
 */
function patternTemplateOptions(pattern) {
  var start = SARF_PATTERNS.indexOf(pattern);
  var options = [];
  for (var i = 0; options.length < PATTERN_OPTION_COUNT && i < SARF_PATTERNS.length; i++) {
    options.push(SARF_PATTERNS[(start + i) % SARF_PATTERNS.length].template);
  }
  return shuffleArray(options);
}

function buildWhichPatternItem(pattern, example) {
  var options = patternTemplateOptions(pattern);
  return {
    type: 'read-choose',
    prompt: { arabic: example.word.arabic, ask: t('pattern.which.ask') },
    options: options,
    answer: options.indexOf(pattern.template),
    tag: PATTERN_LESSON_TAG,
  };
}

/**
 * Example words of the other patterns, as distractors. Words of the same
 * root are left out: their meaning is too close to be fairly wrong.
 */
function patternDistractorPool(pattern, word) {
  var root = patternRootKey(word.root);
  var pool = [];
  SARF_PATTERNS.forEach(function(other) {
    if (other === pattern) return;
    patternExamples(other).forEach(function(example) {
      if (patternRootKey(example.word.root) !== root) pool.push(example.word);
    });
  });
  return shuffleArray(pool);
}

function buildWorkItOutItem(pattern, example) {
  var item = buildMeaningItem(example.word, patternDistractorPool(pattern, example.word));
  item.prompt.ask = t('pattern.workout.ask', { from: example.from });
  item.wordId = example.word.id;
  item.tag = PATTERN_LESSON_TAG;
  return item;
}

/** The lesson for a pattern id, or null for an unknown id. */
function buildPatternLesson(id) {
  var pattern = findSarfPattern(id);
  if (!pattern) return null;
  var all = patternExamples(pattern);
  var shown = all.slice(0, -1);
  var heldBack = all[all.length - 1];

  var exercises = shown.map(function(example) { return buildWhichPatternItem(pattern, example); });
  if (heldBack) exercises.push(buildWorkItOutItem(pattern, heldBack));

  return {
    id: pattern.id,
    template: pattern.template,
    name: pattern.name,
    about: pattern.about,
    examples: shown,
    exercises: exercises.filter(function(item) { return validateExercise(item) === null; }),
  };
}
