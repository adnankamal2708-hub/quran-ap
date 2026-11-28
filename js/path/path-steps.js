/**
 * path-steps.js — My path: the habit steps, their smaller versions and the
 * self-check questions. Text lives in js/i18n/strings-en-path.js under
 * path.step.<id> and path.q.<id>.
 *
 * Step: { id, q, obligation, season, smaller, lessons: [{ track, lesson? }] }
 * Areas are in priority order; steps inside an area are in path order.
 */

/** Until a qualified scholar has reviewed the steps, the path shows a note. */
var MY_PATH_SCHOLAR_REVIEWED = false;

function _myPathStep(id, q, flags, lessons) {
  flags = flags || {};
  return {
    id: id,
    q: q,
    obligation: !!flags.obligation,
    season: flags.season || null,
    smaller: flags.smaller || null,
    lessons: lessons || []
  };
}

var MY_PATH_AREAS = [
  { id: 'prayer', steps: [
    _myPathStep('p-five', 'five', { obligation: true, smaller: 'p-five-one' },
      [{ track: 'salah', lesson: 's1-1' }, { track: 'salah' }]),
    _myPathStep('p-ontime', 'ontime', { obligation: true }),
    _myPathStep('p-fajr-sunnah', 'fajrSunnah'),
    _myPathStep('p-rawatib', 'rawatib', { smaller: 'p-rawatib-one' }),
    _myPathStep('p-witr', 'witr', null, [{ track: 'salah', lesson: 's4-5' }]),
    _myPathStep('p-tahajjud', 'tahajjud', { smaller: 'p-tahajjud-two' })
  ] },
  { id: 'quran', steps: [
    _myPathStep('q-daily', 'read', { smaller: 'q-daily-ayah' }, [{ track: 'words' }]),
    _myPathStep('q-understand', 'understand', null, [{ track: 'words' }, { track: 'understanding' }]),
    _myPathStep('q-memorise', 'memorise', null, ['s2-4', 's2-5', 's2-6', 's2-7', 's2-8'].map(function(id) {
      return { track: 'salah', lesson: id };
    }))
  ] },
  { id: 'dhikr', steps: [
    _myPathStep('d-after-salah', 'afterSalah', { smaller: 'd-after-one' }),
    _myPathStep('d-morning-evening', 'adhkar', { smaller: 'd-morning' })
  ] },
  { id: 'fasting', steps: [
    _myPathStep('f-ramadan', 'ramadan', { obligation: true, season: 'ramadan' }),
    _myPathStep('f-mon-thu', 'voluntary', { smaller: 'f-one-day' }),
    _myPathStep('f-white-days', 'whiteDays')
  ] }
];

/** Smaller versions, offered after several "Not yet" weeks. */
var MY_PATH_SMALLER = {
  'p-five-one': { id: 'p-five-one', of: 'p-five' },
  'p-rawatib-one': { id: 'p-rawatib-one', of: 'p-rawatib' },
  'p-tahajjud-two': { id: 'p-tahajjud-two', of: 'p-tahajjud' },
  'q-daily-ayah': { id: 'q-daily-ayah', of: 'q-daily' },
  'd-after-one': { id: 'd-after-one', of: 'd-after-salah' },
  'd-morning': { id: 'd-morning', of: 'd-morning-evening' },
  'f-one-day': { id: 'f-one-day', of: 'f-mon-thu' }
};

/** options: ids in order; ok = the one "already doing this" answer; small = ids that start on the smaller step. */
function _myPathQuestion(id, options, ok, small) {
  return {
    id: id,
    options: options.concat('skip').map(function(o) {
      return { id: o, ok: o === ok, small: (small || []).indexOf(o) >= 0 };
    })
  };
}

var _MY_PATH_HABIT_OPTIONS = ['usually', 'sometimes', 'no'];

var MY_PATH_QUESTIONS = [
  _myPathQuestion('five', ['all', 'most', 'few'], 'all', ['few']),
  _myPathQuestion('ontime', ['usually', 'sometimes', 'rarely'], 'usually'),
  _myPathQuestion('fajrSunnah', _MY_PATH_HABIT_OPTIONS, 'usually'),
  _myPathQuestion('rawatib', _MY_PATH_HABIT_OPTIONS, 'usually', ['no']),
  _myPathQuestion('witr', _MY_PATH_HABIT_OPTIONS, 'usually'),
  _myPathQuestion('tahajjud', _MY_PATH_HABIT_OPTIONS, 'usually', ['no']),
  _myPathQuestion('read', ['daily', 'weekly', 'rarely'], 'daily', ['rarely']),
  _myPathQuestion('understand', ['most', 'some', 'little'], 'most'),
  _myPathQuestion('memorise', ['many', 'few', 'fatiha'], 'many'),
  _myPathQuestion('afterSalah', _MY_PATH_HABIT_OPTIONS, 'usually', ['no']),
  _myPathQuestion('adhkar', _MY_PATH_HABIT_OPTIONS, 'usually', ['no']),
  _myPathQuestion('ramadan', ['all', 'most', 'notYet'], 'all'),
  _myPathQuestion('voluntary', _MY_PATH_HABIT_OPTIONS, 'usually', ['no']),
  _myPathQuestion('whiteDays', _MY_PATH_HABIT_OPTIONS, 'usually')
];
