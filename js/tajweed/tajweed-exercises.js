// ═══════════════════════════════════════════════════════════════
// tajweed-exercises.js — Exercises for the Tajweed lessons and the
// Tajweed placement test, generated from the makharij and lesson data
//
// buildTajweedLessonItems(lesson, seed) → exercise items
// buildTajweedBank(attempt)             → placement bank {0..3: items}
//
// Everything is deterministic for a given seed. Each item carries:
//   skill  tj-letter:<id>, the letter the question is about (for review)
//   tag    areas · points · qualities · confused, for placement strengths and gaps
// Wrong options are fair: points come from the answer's own area first, and a
// quality question never offers a second letter with that quality. The nose
// has no letters, so it is never asked. Wāw and yā also sound from the cavity
// as long vowels, so they are never set against the cavity.
// Listening items exist only for letters that have a recording (qaidaAudioUrl).
// Reuses the Qaida helpers (qaidaRandom, qaidaShuffle, _qaidaChoice).
// All English text comes from strings-en.js through t().
// ═══════════════════════════════════════════════════════════════

var TAJWEED_ITEMS_PER_LESSON = 12;
var TAJWEED_CHECK_ITEMS = 16;
var TAJWEED_CHECK_ITEMS_PER_LESSON = 2;
var TAJWEED_AREA_ITEMS = 8;
var TAJWEED_MAX_PER_AREA = 3;    // keeps one answer from dominating, so no two in a row can match
var TAJWEED_QUALITY_ITEMS_PER_QUALITY = 3;
var TAJWEED_BANK_ITEMS_PER_KIND = 6;
var TAJWEED_BANK_SEED_STEP = 6151;
var TAJWEED_MADD_LETTERS = ['waw', 'ya'];
// Heavy or light depending on context (ر in رَبّ, the lām of Allah, alif after a heavy letter),
// so never offered as a wrong option for a heavy question.
var TAJWEED_CONTEXT_HEAVY_LETTERS = ['ra', 'lam', 'alif'];
var TAJWEED_BANK_QUALITIES = ['heavy', 'whispered', 'qalqalah', 'whistling'];

// ── Letters and where they come from ────────────────────────────

function _tajweedAllLetters() {
  return TAJWEED_MAKHARIJ.map(function (m) { return m.letter; });
}

/**
 * Where a letter is pronounced: its TAJWEED_MAKHARIJ entry.
 * @param {string} id - a QAIDA_LETTERS id, or hamza
 * @returns {{letter: string, area: string, point: string}|null}
 */
function getTajweedMakhraj(id) {
  for (var i = 0; i < TAJWEED_MAKHARIJ.length; i++) {
    if (TAJWEED_MAKHARIJ[i].letter === id) return TAJWEED_MAKHARIJ[i];
  }
  return null;
}

function _tajweedChar(id) { return getTajweedLetter(id).char; }
function _tajweedLetterName(id) { return t(getTajweedLetter(id).nameKey); }
function _tajweedSkill(id) { return 'tj-letter:' + id; }

/** The letters paired with this one in TAJWEED_CONFUSED_PAIRS. */
function _tajweedPartners(id) {
  var out = [];
  TAJWEED_CONFUSED_PAIRS.forEach(function (pair) {
    if (pair[0] === id) out.push(pair[1]);
    else if (pair[1] === id) out.push(pair[0]);
  });
  return out;
}

/** Letters easiest to mix up with this one: its pairs, then its area, then the rest. */
function _tajweedNeighbours(id, rnd) {
  var area = getTajweedMakhraj(id).area;
  var others = _tajweedAllLetters().filter(function (l) { return l !== id; });
  var partners = _tajweedPartners(id);
  var sameArea = qaidaShuffle(others.filter(function (l) { return partners.indexOf(l) < 0 && getTajweedMakhraj(l).area === area; }), rnd);
  var rest = qaidaShuffle(others.filter(function (l) { return partners.indexOf(l) < 0 && getTajweedMakhraj(l).area !== area; }), rnd);
  return partners.concat(sameArea, rest);
}

/** Areas with letters, without the cavity for wāw and yā. */
function _tajweedAreasFor(id) {
  return TAJWEED_AREAS.filter(function (a) {
    return a !== 'nose' && !(a === 'cavity' && TAJWEED_MADD_LETTERS.indexOf(id) >= 0);
  });
}

function _tajweedPointOk(point, id) {
  return point.id !== 'nose' && !(point.id === 'cavity' && TAJWEED_MADD_LETTERS.indexOf(id) >= 0);
}

// ── Item kinds ──────────────────────────────────────────────────

/** Where does this letter come from? Options are the areas. */
function _tajweedAreaItem(id, rnd) {
  var area = getTajweedMakhraj(id).area;
  var others = qaidaShuffle(_tajweedAreasFor(id).filter(function (a) { return a !== area; }), rnd);
  var names = others.map(function (a) { return t('tajweed.area.' + a + '.name'); });
  return _qaidaChoice({ ask: t('tajweed.ex.whichArea'), arabic: _tajweedChar(id) }, t('tajweed.area.' + area + '.name'), names, rnd,
    { skill: _tajweedSkill(id), tag: 'areas' });
}

/** Which point does this letter come from? Points of its own area come first among the wrong options. */
function _tajweedPointItem(id, rnd) {
  var mk = getTajweedMakhraj(id);
  var others = TAJWEED_POINTS.filter(function (p) { return p.id !== mk.point && _tajweedPointOk(p, id); });
  var sameArea = qaidaShuffle(others.filter(function (p) { return p.area === mk.area; }), rnd);
  var rest = qaidaShuffle(others.filter(function (p) { return p.area !== mk.area; }), rnd);
  var names = sameArea.concat(rest).map(function (p) { return t('tajweed.point.' + p.id); });
  return _qaidaChoice({ ask: t('tajweed.ex.whichPoint'), arabic: _tajweedChar(id) }, t('tajweed.point.' + mk.point), names, rnd,
    { skill: _tajweedSkill(id), tag: 'points' });
}

/** Which letter comes from this point? The wrong options come from other points, the same area first. */
function _tajweedFromPointItem(id, rnd) {
  var mk = getTajweedMakhraj(id);
  var others = _tajweedAllLetters().filter(function (l) {
    var m = getTajweedMakhraj(l);
    return m.point !== mk.point && !(mk.point === 'cavity' && TAJWEED_MADD_LETTERS.indexOf(l) >= 0);
  });
  var sameArea = qaidaShuffle(others.filter(function (l) { return getTajweedMakhraj(l).area === mk.area; }), rnd);
  var rest = qaidaShuffle(others.filter(function (l) { return getTajweedMakhraj(l).area !== mk.area; }), rnd);
  return _qaidaChoice({ text: t('tajweed.ex.whichFrom', { point: t('tajweed.point.' + mk.point) }) }, _tajweedChar(id),
    sameArea.concat(rest).map(_tajweedChar), rnd, { skill: _tajweedSkill(id), tag: 'points' });
}

/** Hear a letter, pick it. Null while the letter has no recording. */
function _tajweedListenItem(id, rnd, tag) {
  var url = qaidaAudioUrl(id);
  if (!url) return null;
  var item = _qaidaChoice({ ask: t('tajweed.ex.whichHeard'), audio: url }, _tajweedChar(id),
    _tajweedNeighbours(id, rnd).map(_tajweedChar), rnd, { skill: _tajweedSkill(id), tag: tag });
  item.type = 'listen-choose';
  item.prompt.fallback = { ask: t('qaida.ex.whichLetter', { name: _tajweedLetterName(id) }) };
  return item;
}

/** Name a letter among the letters it is mixed up with. */
function _tajweedPickLetterItem(id, rnd) {
  return _qaidaChoice({ text: t('qaida.ex.whichLetter', { name: _tajweedLetterName(id) }) }, _tajweedChar(id),
    _tajweedNeighbours(id, rnd).map(_tajweedChar), rnd, { skill: _tajweedSkill(id), tag: 'confused' });
}

/** The letter of a confused pair, heard when it has a recording and read otherwise. */
function _tajweedConfusedItem(id, listen, rnd) {
  return (listen && _tajweedListenItem(id, rnd, 'confused')) || _tajweedPickLetterItem(id, rnd);
}

/** Which of these letters has the quality? The wrong options are letters without it, its pairs first. */
function _tajweedQualityItem(quality, id, rnd) {
  var having = TAJWEED_QUALITIES[quality];
  var without = _tajweedNeighbours(id, rnd).filter(function (l) {
    return having.indexOf(l) < 0 && !(quality === 'heavy' && TAJWEED_CONTEXT_HEAVY_LETTERS.indexOf(l) >= 0);
  });
  return _qaidaChoice({ text: t('tajweed.ex.which.' + quality) }, _tajweedChar(id), without.map(_tajweedChar), rnd,
    { skill: _tajweedSkill(id), tag: 'qualities' });
}

// ── Lessons ─────────────────────────────────────────────────────

function _tajweedRandomItem(list, rnd) {
  return list[Math.floor(rnd() * list.length)];
}

/** One letter from each area that has letters, then more at random. */
function _tajweedAreaItems(letters, rnd) {
  var picked = [];
  TAJWEED_AREAS.forEach(function (area) {
    var inArea = letters.filter(function (l) { return getTajweedMakhraj(l).area === area; });
    if (inArea.length > 0) picked.push(_tajweedRandomItem(inArea, rnd));
  });
  qaidaShuffle(letters.filter(function (l) { return picked.indexOf(l) < 0; }), rnd).forEach(function (l) {
    var sameArea = picked.filter(function (p) { return getTajweedMakhraj(p).area === getTajweedMakhraj(l).area; }).length;
    if (picked.length < TAJWEED_AREA_ITEMS && sameArea < TAJWEED_MAX_PER_AREA) picked.push(l);
  });
  return qaidaShuffle(picked, rnd).map(function (l) { return _tajweedAreaItem(l, rnd); });
}

/**
 * Every letter first, once, with the kind of question rotating from letter to
 * letter (point, picked or heard from its point, area); then the other kinds
 * for each letter. Cut at the lesson cap, every letter has still been asked.
 */
function _tajweedPointItems(letters, rnd) {
  var builders = [
    _tajweedPointItem,
    function (l, r) { return _tajweedListenItem(l, r, 'points') || _tajweedFromPointItem(l, r); },
    _tajweedAreaItem,
  ];
  var order = qaidaShuffle(letters, rnd);
  var offset = Math.floor(rnd() * builders.length);
  var first = order.map(function (l, i) { return builders[(i + offset) % builders.length](l, rnd); });
  var more = [];
  order.forEach(function (l, i) {
    builders.forEach(function (build, k) {
      if (k !== (i + offset) % builders.length) more.push(build(l, rnd));
    });
  });
  return first.concat(qaidaShuffle(more, rnd));
}

/**
 * Reorders items so that no two in a row have the same correct answer, placing
 * the commonest answer first. When only items with the last answer remain, the
 * next one is taken as it comes.
 */
function _tajweedSpreadAnswers(items) {
  var rest = items.slice();
  var out = [];
  var answerOf = function (item) { return item.options[item.answer]; };
  while (rest.length > 0) {
    var last = out.length > 0 ? answerOf(out[out.length - 1]) : null;
    var next = 0;
    var bestCount = 0;
    for (var i = 0; i < rest.length; i++) {
      var answer = answerOf(rest[i]);
      if (answer === last) continue;
      var count = rest.filter(function (r) { return answerOf(r) === answer; }).length;
      if (count > bestCount) { next = i; bestCount = count; }
    }
    out.push(rest.splice(next, 1)[0]);
  }
  return out;
}

function _tajweedQualityItems(lesson, rnd) {
  var items = [];
  lesson.qualities.forEach(function (quality) {
    qaidaShuffle(TAJWEED_QUALITIES[quality], rnd).slice(0, TAJWEED_QUALITY_ITEMS_PER_QUALITY).forEach(function (l) {
      items.push(_tajweedQualityItem(quality, l, rnd));
    });
  });
  return items;
}

function _tajweedConfusedItems(rnd) {
  return TAJWEED_CONFUSED_PAIRS.map(function (pair, i) {
    return _tajweedConfusedItem(pair[rnd() < 0.5 ? 0 : 1], i % 2 === 0, rnd);
  });
}

/** Two items from each earlier lesson of the level, mixed. */
function _tajweedCheckItems(lesson, rnd) {
  var picked = [];
  getTajweedLevelLessons(lesson.level).forEach(function (l) {
    if (l.kind === 'check') return;
    var items = qaidaShuffle(_tajweedItemsFor(l, Math.floor(rnd() * 1e9)), rnd);
    picked = picked.concat(items.slice(0, TAJWEED_CHECK_ITEMS_PER_LESSON));
  });
  return qaidaShuffle(picked, rnd);
}

function _tajweedItemsFor(lesson, seed) {
  var rnd = qaidaRandom(seed);
  var letters = lesson.letters.length > 0 ? lesson.letters : _tajweedAllLetters();
  if (lesson.topic === 'areas') return _tajweedAreaItems(letters, rnd);
  if (lesson.topic === 'points') return _tajweedPointItems(letters, rnd);
  if (lesson.topic === 'qualities') return _tajweedQualityItems(lesson, rnd);
  if (lesson.topic === 'confused') return _tajweedConfusedItems(rnd);
  if (lesson.kind === 'check') return _tajweedCheckItems(lesson, rnd);
  return [];
}

/**
 * The exercises for one lesson. The reading check uses up to
 * TAJWEED_CHECK_ITEMS; other lessons keep their order (new material first)
 * and use at most TAJWEED_ITEMS_PER_LESSON.
 * @param {Object} lesson - from TAJWEED_LESSONS
 * @param {number} seed
 * @returns {Object[]} exercise items
 */
function buildTajweedLessonItems(lesson, seed) {
  if (!lesson) return [];
  var items = _tajweedItemsFor(lesson, seed).slice(0, lesson.kind === 'check' ? TAJWEED_CHECK_ITEMS : TAJWEED_ITEMS_PER_LESSON);
  return _tajweedSpreadAnswers(items);
}

// ── Placement test bank ─────────────────────────────────────────

/**
 * The Tajweed placement bank, one list per level:
 *   0 areas and qualities · 1 points and confused letters ·
 *   2 and 3 empty (the track has only the Beginner level so far).
 * One area question per area, and TAJWEED_BANK_ITEMS_PER_KIND each of
 * qualities, points and confused letters, so every run asks 10 to 20
 * questions. The attempt number seeds it, so a retake asks different questions.
 */
function buildTajweedBank(attempt) {
  var rnd = qaidaRandom(TAJWEED_BANK_SEED_STEP * (attempt + 1));
  var letters = _tajweedAllLetters();
  var bank = { 0: [], 1: [], 2: [], 3: [] };

  TAJWEED_AREAS.filter(function (a) { return a !== 'nose'; }).forEach(function (area) {
    var inArea = letters.filter(function (l) { return getTajweedMakhraj(l).area === area; });
    bank[0].push(_tajweedAreaItem(_tajweedRandomItem(inArea, rnd), rnd));
  });
  // The qualities in turn, each question about a letter not asked yet
  var qualityLetters = [];
  for (var q = 0; q < TAJWEED_BANK_ITEMS_PER_KIND; q++) {
    var quality = TAJWEED_BANK_QUALITIES[q % TAJWEED_BANK_QUALITIES.length];
    var fresh = TAJWEED_QUALITIES[quality].filter(function (l) { return qualityLetters.indexOf(l) < 0; });
    qualityLetters.push(_tajweedRandomItem(fresh, rnd));
    bank[0].push(_tajweedQualityItem(quality, qualityLetters[q], rnd));
  }

  qaidaShuffle(TAJWEED_POINTS.filter(function (p) { return p.letters.length > 0; }), rnd)
    .slice(0, TAJWEED_BANK_ITEMS_PER_KIND).forEach(function (point) {
      bank[1].push(_tajweedPointItem(_tajweedRandomItem(point.letters, rnd), rnd));
    });
  var confused = [];
  qaidaShuffle(TAJWEED_CONFUSED_PAIRS, rnd).slice(0, TAJWEED_BANK_ITEMS_PER_KIND).forEach(function (pair) {
    var id = pair[rnd() < 0.5 ? 0 : 1];
    if (confused.indexOf(id) >= 0) id = pair[0] === id ? pair[1] : pair[0]; // a letter in two pairs is asked once
    confused.push(id);
    bank[1].push(_tajweedConfusedItem(id, true, rnd));
  });

  bank[0] = _tajweedSpreadAnswers(qaidaShuffle(bank[0], rnd));
  bank[1] = _tajweedSpreadAnswers(qaidaShuffle(bank[1], rnd));
  return bank;
}
