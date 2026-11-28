/**
 * strings-en-path.js — English text for My path (js/path/path-steps.js).
 * Copied into STRINGS.en, so it is read with t() like every other string.
 * Tone: plain and warm, no levels, no exclamation marks.
 */

(function() {
  var PATH_STRINGS = {
    'path.name': 'My path',
    'path.finish.title': 'Here’s where we’ll start together',
    'path.finish.steps': 'Your first steps',
    'path.finish.lesson': 'A lesson to go with them',
    'path.finish.go': 'Go to Home',
    'path.review': 'These steps are awaiting review by a qualified scholar.',
    'path.check.title': 'Find your next step',
    'path.check.intro': 'A few quick questions about your daily practice. There are no wrong answers, and your answers stay on this phone.',
    'path.check.start': 'Start',
    'path.check.count': '{n} of {total}',
    'path.check.prev': 'Back',
    'path.area.prayer': 'Prayer',
    'path.area.quran': 'Quran',
    'path.area.dhikr': 'Remembrance',
    'path.area.fasting': 'Fasting',
    'path.done': 'Done',
    'path.back': 'Home',
    'path.src': 'Source: {src}',
    'path.retake': 'Retake the check',
    'path.card.invite': 'Find your next step',
    'path.card.inviteSub': 'A few questions about your daily practice, then a path that starts where you are.',
    'path.card.start': 'Start',
    'path.card.notNow': 'Not now',
    'path.card.title': 'This week',
    'path.card.open': 'Open my path',
    'path.card.retake': 'It has been a while since your check. Retake it to refresh your path?',
    'path.card.retakeGo': 'Retake',
    'path.card.retakeLater': 'Later',
    'path.checkin.title': 'Your weekly check-in',
    'path.checkin.q': 'How did it go this week?',
    'path.checkin.mostly': 'Mostly',
    'path.checkin.sometimes': 'Sometimes',
    'path.checkin.notYet': 'Not yet',
    'path.checkin.excused': 'Excused',
    'path.smaller.title': 'Would a smaller step help for now?',
    'path.smaller.offer': 'Try this for a while instead: {step}',
    'path.smaller.accept': 'Try the smaller step',
    'path.smaller.keep': 'Keep this one',
    'path.allDone': 'You’re keeping all of these. Keep going, and retake the check whenever you like.',

    // ── Prayer ──
    'path.step.p-five': 'Pray all five daily prayers',
    'path.step.p-five.why': 'The five prayers are the first duty after faith, and the daily meeting with Allah that everything else is built on.',
    'path.step.p-five.src': 'Quran 4:103; Sahih al-Bukhari 8',
    'path.step.p-five-one': 'Add the one prayer you most often miss',
    'path.step.p-five-one.why': 'One prayer kept every day is a real step. Once it feels natural, the next one is easier.',
    'path.step.p-five-one.src': 'Quran 4:103; Sahih al-Bukhari 8',
    'path.step.p-ontime': 'Pray each prayer at the start of its time',
    'path.step.p-ontime.why': 'The Prophet ﷺ named prayer on time as the deed most loved by Allah.',
    'path.step.p-ontime.src': 'Sahih al-Bukhari 527',
    'path.step.p-fajr-sunnah': 'Pray the two sunnah rakʿahs before Fajr',
    'path.step.p-fajr-sunnah.why': 'Two short rakʿahs that the Prophet ﷺ said are better than this world and everything in it.',
    'path.step.p-fajr-sunnah.src': 'Sahih Muslim 725',
    'path.step.p-rawatib': 'Pray the regular sunnah prayers with each fard',
    'path.step.p-rawatib.why': 'Twelve sunnah rakʿahs a day, and a house is built for you in Paradise.',
    'path.step.p-rawatib.src': 'Sahih Muslim 728',
    'path.step.p-rawatib-one': 'Add the sunnah of one more prayer',
    'path.step.p-rawatib-one.why': 'Start with one prayer’s sunnah. Each one is part of the twelve rakʿahs the Prophet ﷺ encouraged.',
    'path.step.p-rawatib-one.src': 'Sahih Muslim 728',
    'path.step.p-witr': 'Pray witr every night',
    'path.step.p-witr.why': 'Witr closes the night’s prayer. Allah is One and loves what is odd in number.',
    'path.step.p-witr.src': 'Sunan Abi Dawud 1416',
    'path.step.p-witr.madhab': 'In the Ḥanafī school witr is wājib (required); in the other schools it is a strongly confirmed sunnah.',
    'path.step.p-tahajjud': 'Pray tahajjud at night',
    'path.step.p-tahajjud.why': 'After the obligatory prayers, the best prayer is the prayer in the night.',
    'path.step.p-tahajjud.src': 'Quran 17:79; Sahih Muslim 1163',
    'path.step.p-tahajjud-two': 'Pray two rakʿahs at night, once a week',
    'path.step.p-tahajjud-two.why': 'A small night prayer, kept regularly, is how the habit of tahajjud begins.',
    'path.step.p-tahajjud-two.src': 'Quran 17:79; Sahih Muslim 1163',

    // ── Quran ──
    'path.step.q-daily': 'Read some Quran every day',
    'path.step.q-daily.why': 'The Quran will come on the Day of Resurrection as an intercessor for those who read it.',
    'path.step.q-daily.src': 'Sahih Muslim 804',
    'path.step.q-daily-ayah': 'Read one ayah a day',
    'path.step.q-daily-ayah.why': 'One ayah a day keeps you connected to the Quran, and it often turns into more.',
    'path.step.q-daily-ayah.src': 'Sahih Muslim 804',
    'path.step.q-understand': 'Learn the meaning of what you recite',
    'path.step.q-understand.why': 'The Quran was sent down so that people reflect on its verses. Knowing the words makes that possible.',
    'path.step.q-understand.src': 'Quran 38:29',
    'path.step.q-memorise': 'Memorise a few short surahs',
    'path.step.q-memorise.why': 'The best of people are those who learn the Quran and teach it, and short surahs give your prayers variety.',
    'path.step.q-memorise.src': 'Sahih al-Bukhari 5027',

    // ── Dhikr ──
    'path.step.d-after-salah': 'Say the remembrance after each prayer',
    'path.step.d-after-salah.why': 'SubhanAllah, alhamdulillah and Allahu akbar, 33 times each, after every prayer.',
    'path.step.d-after-salah.src': 'Sahih Muslim 597',
    'path.step.d-after-one': 'Say it after one prayer a day',
    'path.step.d-after-one.why': 'Start with the prayer where you have the most time, then add the others.',
    'path.step.d-after-one.src': 'Sahih Muslim 597',
    'path.step.d-morning-evening': 'Say the morning and evening adhkār',
    'path.step.d-morning-evening.why': 'Allah asks us to remember Him often and glorify Him morning and evening.',
    'path.step.d-morning-evening.src': 'Quran 33:41–42',
    'path.step.d-morning': 'Say the morning adhkār only',
    'path.step.d-morning.why': 'Mornings first. A calm start to the day, and the evening can follow later.',
    'path.step.d-morning.src': 'Quran 33:41–42',

    // ── Fasting ──
    'path.step.f-ramadan': 'Fast all of Ramadan',
    'path.step.f-ramadan.why': 'Fasting Ramadan is a pillar of Islam, prescribed so that we grow in taqwā.',
    'path.step.f-ramadan.src': 'Quran 2:183–185',
    'path.step.f-mon-thu': 'Fast on Mondays and Thursdays',
    'path.step.f-mon-thu.why': 'Deeds are presented to Allah on these days, and the Prophet ﷺ liked to be fasting then.',
    'path.step.f-mon-thu.src': 'Jamiʿ at-Tirmidhi 747; Sahih Muslim 1162',
    'path.step.f-one-day': 'Fast one day a week',
    'path.step.f-one-day.why': 'Pick a Monday or a Thursday. One day a week is a steady, gentle start.',
    'path.step.f-one-day.src': 'Jamiʿ at-Tirmidhi 747; Sahih Muslim 1162',
    'path.step.f-white-days': 'Fast the three white days each month',
    'path.step.f-white-days.why': 'The 13th, 14th and 15th of each Islamic month. Three days every month is like fasting all year round.',
    'path.step.f-white-days.src': 'Sahih al-Bukhari 1979; Jamiʿ at-Tirmidhi 761',

    // ── Questions ──
    'path.q.five': 'How many of the five daily prayers do you pray?',
    'path.q.five.all': 'All five',
    'path.q.five.most': 'Most of them',
    'path.q.five.few': 'A few, or none yet',
    'path.q.five.skip': 'I’d rather not say',
    'path.q.ontime': 'Do you pray them on time?',
    'path.q.ontime.usually': 'Usually',
    'path.q.ontime.sometimes': 'Sometimes',
    'path.q.ontime.rarely': 'Rarely',
    'path.q.ontime.skip': 'I’d rather not say',
    'path.q.read': 'How often do you read the Quran?',
    'path.q.read.daily': 'Every day',
    'path.q.read.weekly': 'A few times a week',
    'path.q.read.rarely': 'Rarely',
    'path.q.read.skip': 'I’d rather not say',
    'path.q.understand': 'How much of what you recite do you understand?',
    'path.q.understand.most': 'Most of it',
    'path.q.understand.some': 'Some of it',
    'path.q.understand.little': 'Very little so far',
    'path.q.understand.skip': 'I’d rather not say',
    'path.q.memorise': 'How many surahs do you know by heart?',
    'path.q.memorise.many': 'Many short surahs',
    'path.q.memorise.few': 'A few',
    'path.q.memorise.fatiha': 'Al-Fātiḥah only',
    'path.q.memorise.skip': 'I’d rather not say',
    'path.q.ramadan': 'Last Ramadan, how many days did you fast?',
    'path.q.ramadan.all': 'All of it, or all I was able to',
    'path.q.ramadan.most': 'Most days',
    'path.q.ramadan.notYet': 'Not yet',
    'path.q.ramadan.skip': 'I’d rather not say'
  };

  // The eight yes/no habit questions share their answers.
  var HABIT_QUESTIONS = {
    fajrSunnah: 'Do you pray the two sunnah rakʿahs before Fajr?',
    rawatib: 'Do you pray the sunnah prayers before or after the fard?',
    witr: 'Do you pray witr at night?',
    tahajjud: 'Do you pray tahajjud?',
    afterSalah: 'Do you say SubhanAllah, alhamdulillah and Allahu akbar after prayer?',
    adhkar: 'Do you say the morning and evening adhkār?',
    voluntary: 'Do you fast on Mondays or Thursdays?',
    whiteDays: 'Do you fast the three white days of the month?'
  };
  Object.keys(HABIT_QUESTIONS).forEach(function(q) {
    PATH_STRINGS['path.q.' + q] = HABIT_QUESTIONS[q];
    PATH_STRINGS['path.q.' + q + '.usually'] = 'Usually';
    PATH_STRINGS['path.q.' + q + '.sometimes'] = 'Sometimes';
    PATH_STRINGS['path.q.' + q + '.no'] = 'Not yet';
    PATH_STRINGS['path.q.' + q + '.skip'] = 'I’d rather not say';
  });

  for (var key in PATH_STRINGS) {
    if (Object.prototype.hasOwnProperty.call(PATH_STRINGS, key)) STRINGS.en[key] = PATH_STRINGS[key];
  }
})();
