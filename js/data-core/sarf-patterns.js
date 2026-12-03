// ═══════════════════════════════════════════════════════════════
// sarf-patterns.js — The word patterns taught in "Word patterns"
//
// A pattern is a mould: ف, ع and ل stand for a root's three letters, and
// the vowels and added letters around them give the word its kind of
// meaning (the doer, the place, more/most...). Each pattern lists lesson
// words that are built on it, matched to the vocabulary by their Arabic and
// root (test/pattern-lesson.test.js checks every one is there). The word's
// meaning comes from the vocabulary; `from` and `literal` are the lesson's
// own teaching text. The last example of each pattern is held back for
// the practice: the learner works out its meaning from the pattern.
// ═══════════════════════════════════════════════════════════════

var SARF_PATTERNS = [
  {
    id: 'faail', template: 'فَاعِل', name: 'The doer',
    about: 'The one who does the action.',
    examples: [
      { arabic: 'الْخَالِقُ', root: 'خ-ل-ق', from: 'to create', literal: 'the one who creates' },
      { arabic: 'الْوَارِثُ', root: 'و-ر-ث', from: 'to inherit', literal: 'the one who inherits' },
      { arabic: 'الْقَادِرُ', root: 'ق-د-ر', from: 'to have power', literal: 'the one who has power' },
      { arabic: 'سَائِلٌ', root: 'س-أ-ل', from: 'to ask', literal: 'one who asks' }
    ]
  },
  {
    id: 'mafool', template: 'مَفْعُول', name: 'The one it is done to',
    about: 'The person or thing the action is done to.',
    examples: [
      { arabic: 'الْمَعْرُوفِ', root: 'ع-ر-ف', from: 'to know, recognise', literal: 'what is recognised (as right)' },
      { arabic: 'مَجْنُونٍ', root: 'ج-ن-ن', from: 'to cover, hide', literal: 'one whose mind is covered' },
      { arabic: 'مَرْصُوصٌ', root: 'ر-ص-ص', from: 'to press together', literal: 'pressed together' },
      { arabic: 'الْمَسْجُورِ', root: 'س-ج-ر', from: 'to fill up', literal: 'filled up' }
    ]
  },
  {
    id: 'faeel', template: 'فَعِيل', name: 'A lasting quality',
    about: 'Someone who has the quality, fully and always. Many of the names of Allah use it.',
    examples: [
      { arabic: 'عَلِيمٌ', root: 'ع-ل-م', from: 'to know', literal: 'always knowing' },
      { arabic: 'رَّحِيمٞ', root: 'ر-ح-م', from: 'to have mercy', literal: 'always merciful' },
      { arabic: 'سَمِيعٌ', root: 'س-م-ع', from: 'to hear', literal: 'always hearing' },
      { arabic: 'بَصِيرٌ', root: 'ب-ص-ر', from: 'to see', literal: 'always seeing' }
    ]
  },
  {
    id: 'faaal', template: 'فَعَّال', name: 'Again and again',
    about: 'One who does the action a great deal, again and again. The doubled middle letter (shadda) is the sign.',
    examples: [
      { arabic: 'الْغَفَّارُ', root: 'غ-ف-ر', from: 'to forgive', literal: 'the one who forgives again and again' },
      { arabic: 'التَّوَّابُ', root: 'ت-و-ب', from: 'to turn back (in repentance)', literal: 'the one who turns back to people again and again' },
      { arabic: 'الرَّزَّاقُ', root: 'ر-ز-ق', from: 'to provide', literal: 'the one who provides again and again' },
      { arabic: 'الْوَهَّابُ', root: 'و-ه-ب', from: 'to give freely', literal: 'the one who gives again and again' }
    ]
  },
  {
    id: 'afal', template: 'أَفْعَل', name: 'More, most',
    about: 'Comparing: more of the quality than others, or the most of all.',
    examples: [
      { arabic: 'أَكۡبَرُ', root: 'ك-ب-ر', from: 'to be big, great', literal: 'greater, greatest' },
      { arabic: 'أَقۡرَبُ', root: 'ق-ر-ب', from: 'to be near', literal: 'nearer, nearest' },
      { arabic: 'أَحْسَنُ', root: 'ح-س-ن', from: 'to be good', literal: 'better, best' },
      { arabic: 'أَشَدُّ', root: 'ش-د-د', from: 'to be strong, severe', literal: 'stronger, most severe' }
    ]
  },
  {
    id: 'mufil', template: 'مُفْعِل', name: 'The doer, from an أَفْعَلَ verb',
    about: 'The doer of a verb on the pattern أَفْعَلَ (like أَسْلَمَ, to submit). Many people: ـُونَ or ـِينَ at the end.',
    examples: [
      { arabic: 'الْمُحْسِنِينَ', root: 'ح-س-ن', from: 'to do good', literal: 'those who do good' },
      { arabic: 'ٱلۡمُفۡسِدِينَ', root: 'ف-س-د', from: 'to cause corruption', literal: 'those who cause corruption' },
      { arabic: 'ٱلۡمُشۡرِكِينَ', root: 'ش-ر-ك', from: 'to set up partners (with Allah)', literal: 'those who set up partners' },
      { arabic: 'مُسۡلِمُونَ', root: 'س-ل-م', from: 'to submit', literal: 'those who submit' }
    ]
  },
  {
    id: 'mafal', template: 'مَفْعَل', name: 'The place',
    about: 'Where (or when) the action happens. It is also met as مَفْعِل.',
    examples: [
      { arabic: 'الْمَسْجِدِ', root: 'س-ج-د', from: 'to prostrate', literal: 'the place of prostration' },
      { arabic: 'مَسْكَنِهِمْ', root: 'س-ك-ن', from: 'to dwell', literal: 'their place of dwelling' },
      { arabic: 'ٱلۡمَصِيرُ', root: 'ص-ي-ر', from: 'to come to, end up', literal: 'the place one ends up' },
      { arabic: 'مَخْرَجًا', root: 'خ-ر-ج', from: 'to go out', literal: 'a place of going out' }
    ]
  }
];
