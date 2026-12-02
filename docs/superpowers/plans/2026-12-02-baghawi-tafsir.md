# Al-Baghawi Tafsir Notes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the 640 empty lesson-word tafsir notes with word-for-word quotes from al-Baghawi's *Maʿālim al-Tanzīl*, each with Bayan's English, and show the right scholar on the card.

**Architecture:** This mirrors the Ibn Kathir pipeline:
- a stored, checksummed source file (`data-sources/baghawi-ar.json`);
- quotes in the word data, marked `tafsirSource: 'baghawi'`;
- tests that check each quote against its own source;
- a card function that names the source.

First it fixes a bug found during planning. Lesson occurrences drop `tafsirEn`, so no English note (Ibn Kathir's included) reaches the card today.

**Tech Stack:** Vanilla JS (globals, concatenated by build-files.js), Node test files run by `node test/run-all.js`, quran.com API v4.

**Spec:** `docs/superpowers/specs/2026-12-02-baghawi-tafsir-design.md`

## Global Constraints

- Source: quran.com tafsir resource **94** (`ar-tafsir-al-baghawi`), Arabic only. Never copy any English or modern tafsir text.
- Quotes are word for word. A cut is marked `… ` at the start or ` …` at the end, and is mirrored in `tafsirEn`.
- A quote is at most **404** characters and has no Latin letters. `tafsirEn` has no Arabic letters.
- `tafsirSource` is either missing (Ibn Kathir) or exactly `'baghawi'`.
- Al-Baghawi notes go only on words whose `tafsir` is `''` today. The existing 569 Ibn Kathir notes don't change.
- Card credit: `Al-Baghawi, Maʿālim al-Tanzīl, on {verseKey}. Translated by Bayan from the Arabic.` It links only to `https://quran.com/{verseKey}/tafsirs/ar-tafsir-al-baghawi` ("Arabic original").
- Code files stay under 300 lines. Every new file is added to `build-files.js`, and every new test file to `test/run-all.js`.
- Git: stage by name only. Never stage `handoff.md`, `.claude/`, `AK/`, `Bayan (progress)/`, `output/`, `docs/plans/word-by-word-ayah.md`, or the build's line-ending changes to `js/data/occurrence-index.js` and `js/qaida/qaida-readability.js`. Ask the user before each commit and push. Messages are written with `-F` and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Update `handoff.md` (never committed) after each task.

## Review Focus

1. **A merged word with two lesson members, one Ibn Kathir and one al-Baghawi.** Each occurrence must show its own source's credit, not the group's first. Test: Task 1, "each occurrence keeps its own note and source".
2. **Source text with leftover markup or HTML entities** (`<p>`, `&nbsp;`, `&quot;`). Quotes would carry them, or fail to match. Test: Task 3, "the al-Baghawi file has no markup or entities".
3. **A lesson word with no `verseKey`.** It can't get a note, and the fetch script must skip it, not crash. Test: Task 3, "every al-Baghawi word has a verseKey that the file covers".
4. **An occurrence shown from `__currentOccurrence` vs `occurrences[0]`.** Both paths must pass the source. Test: Task 2, "the card shows al-Baghawi's credit for an al-Baghawi occurrence".
5. **The same Arabic quote used by two words with different English or a different source.** Test: Task 3 widens the existing "same quote, same English" check to compare the source too.

---

### Task 1: Occurrences carry the English note and its source

The bug: `buildCanonicalWords` (in `js/data-core/vocab-data.js:187-194`) copies `tafsir` into each occurrence but not `tafsirEn`, so `loadTafsir` (`word-card.js:859`) and the explorer (`explorer.js:739`) always get `''`. A check on 2026-12-02 found 0 of 1,353 occurrences with `tafsirEn`.

Fixing this will show the 569 Ibn Kathir English notes for the first time, which is the intended behaviour. Say so in the commit message.

**Files:**
- Modify: `js/data-core/vocab-data.js:187-194` (occurrence object) and the comment at line 123.
- Create: `test/tafsir-sources.test.js`, and register it in `test/run-all.js`.

**Interfaces:**
- Produces: each occurrence is `{surahId, verseKey, ayahA, ayahT, ayahR, tafsir, tafsirEn, tafsirSource}`. `tafsirEn` defaults to `''` and `tafsirSource` to `''`.

- [ ] **Step 1: Write failing tests** in `test/tafsir-sources.test.js`. Use `require('./load-vocabulary.js').loadVocabularyWords()` and the same `t()` helper style as `lesson-examples.test.js`.
  - `t('occurrences carry the English tafsir note')`: at least 500 occurrences across all canonical words have a non-empty `tafsirEn`.
  - `t('each occurrence keeps its own note and source')`: for every occurrence with a `tafsir`, a raw lesson word (from `ALL_WORDS`) has the same `verseKey` and `tafsir`, and the occurrence's `tafsirEn` and `tafsirSource` equal that word's (`tafsirSource` missing becomes `''`).
- [ ] **Step 2: Run** `node test/tafsir-sources.test.js`. Expected: both FAIL (0 occurrences with English).
- [ ] **Step 3: Implement.** Add `tafsirEn: gw.tafsirEn || ''` and `tafsirSource: gw.tafsirSource || ''` to the occurrence object, and update the line-123 comment.
- [ ] **Step 4: Run** `node test/tafsir-sources.test.js`, then `node test/run-all.js`. Expected: all pass.
- [ ] **Step 5: Browser check.** Rebuild, unregister the service worker and clear caches, open a lesson word with an Ibn Kathir note, and tap "Show tafsir". The English passage and credit line show. Check at 375 px and desktop, then reset the viewport.
- [ ] **Step 6: Commit, after the user says yes.** Stage `js/data-core/vocab-data.js test/tafsir-sources.test.js test/run-all.js`. Message: "Tafsir: show Bayan's English notes on the card".

### Task 2: The card names the right scholar

**Files:**
- Create: `js/ui/tafsir-card.js`. Move `tafsirHtml` here from `js/ui/components.js:213-237`; components.js is 396 lines, so this also shrinks it. Add the file to `build-files.js` right after `'js/ui/components.js'` (line 75).
- Modify: `js/ui/word-card.js:826` (label) and `:860` (pass source); `js/ui/explorer.js:737` (label) and `:740` (pass source).
- Modify: `test/lesson-examples.test.js:158` (load `js/ui/tafsir-card.js` instead of components.js), and the card tests at lines 160-175.

**Interfaces:**
- Consumes: `occ.tafsirSource` from Task 1.
- Produces: `tafsirHtml(english: string, verseKey: string, source?: string) -> string`. `source` is `'baghawi'` or empty/undefined (Ibn Kathir, unchanged output).

- [ ] **Step 1: Write failing tests** in `lesson-examples.test.js`'s "Tafsir card" section:
  - `t('an al-Baghawi passage names al-Baghawi and links only to his Arabic')`. Call `tafsirHtml('That is, …', '2:255', 'baghawi')`, then:
    - the output matches `/Al-Baghawi, Maʿālim al-Tanzīl, on 2:255\. Translated by Bayan from the Arabic\./`;
    - it contains `https://quran.com/2:255/tafsirs/ar-tafsir-al-baghawi`;
    - it does **not** contain `ibn-kathir`;
    - it does not contain `English (abridged)`.
  - `t('the card shows al-Baghawi\'s credit for an al-Baghawi occurrence')`. Load `word-card.js` with fakes, the way other word-card tests do (or, if that harness is too heavy, assert that the source text of `loadTafsir` passes `src.tafsirSource` and that `explorer.js` passes `occ.tafsirSource`, using a regex on the file).
  - `t('the tafsir buttons name no scholar')`: `word-card.js` and `explorer.js` don't contain `'Show tafsir (Ibn Kathir)'` or `'Load Ibn Kathir Tafsir'`.
  - The existing Ibn Kathir card tests stay as they are.
- [ ] **Step 2: Run** `node test/lesson-examples.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - Move the function and add the `source` branch.
  - The labels become `'Show tafsir'` / `'Hide tafsir'` in both files; the explorer keeps its `layers` icon.
  - Callers pass `src.tafsirSource` / `occ.tafsirSource`.
- [ ] **Step 4: Run** `node test/run-all.js`, then `npm run build`. Expected: all pass, and the build succeeds.
- [ ] **Step 5: Commit, after the user says yes.** Stage `js/ui/tafsir-card.js js/ui/components.js js/ui/word-card.js js/ui/explorer.js build-files.js test/lesson-examples.test.js`. Message: "Tafsir card: name the scholar quoted, ready for al-Baghawi".

### Task 3: Al-Baghawi source file and its checks

**Files:**
- Create: `scripts/fetch-baghawi.js`. It is run by hand and is not in the build.
- Create: `data-sources/baghawi-ar.json`.
- Modify: `data-sources/README.md`. Add a "baghawi-ar.json" section like the Ibn Kathir one, with the SHA-256.
- Modify: `test/lesson-examples.test.js:108-155`, so the quote checks use each word's own source.
- Modify: `test/tafsir-sources.test.js` (file checks).

**Interfaces:**
- Produces: `data-sources/baghawi-ar.json` = `{"source": "Al-Baghawi, Ma'alim al-Tanzil (Arabic, public domain), as served by api.quran.com/api/v4/tafsirs/94/by_ayah/{verse}. Plain text, markup removed.", "verses": {"s:v": text}}`. It covers every `verseKey` of a lesson word whose `tafsir` is `''`.

- [ ] **Step 1: Write failing tests** in `test/tafsir-sources.test.js`:
  - `t('the al-Baghawi file matches its recorded checksum')`: the SHA-256 of the file equals the constant `BAGHAWI_SHA256`, which also appears in `data-sources/README.md`.
  - `t('the al-Baghawi file has no markup or entities')`: no verse text matches `/<[^>]+>|&[a-z#0-9]+;/i`.
  - `t('every al-Baghawi word has a verseKey that the file covers')`: each raw lesson word with `tafsirSource === 'baghawi'` has a `verseKey` that is a key in the file.
  - `t('tafsirSource is missing or baghawi')`.
  - In `lesson-examples.test.js`:
    - change `'every tafsir quote is copied word for word from Ibn Kathir on that verse'` so it looks the quote up in `BAGHAWI` when `w.tafsirSource === 'baghawi'`, else in `IBN_KATHIR`;
    - rename it `'every tafsir quote is copied word for word from its source on that verse'`;
    - widen `'words sharing a quote share its English'` to compare `tafsirEn + '|' + (tafsirSource || '')`.
- [ ] **Step 2: Run** `node test/tafsir-sources.test.js`. Expected: FAIL (the file is missing).
- [ ] **Step 3: Implement `scripts/fetch-baghawi.js`.**
  - Load the words the way `test/lesson-examples.test.js:28-32` does.
  - Collect the unique `verseKey`s of words with `tafsir === ''`, skipping words without a `verseKey`.
  - For each key, GET `https://api.quran.com/api/v4/tafsirs/94/by_ayah/{key}`, wait 300 ms between calls, and retry once on failure.
  - Read `.tafsir.text`. Strip tags, decode `&nbsp; &quot; &amp; &#39;`, collapse whitespace, and trim.
  - Write the file with sorted keys and 2-space JSON, then print its SHA-256.
- [ ] **Step 4: Run** `node scripts/fetch-baghawi.js`. Put the printed SHA in the README and the test constant. Spot-check 3 verses against quran.com by eye.
- [ ] **Step 5: Run** `node test/run-all.js`. Expected: all pass.
- [ ] **Step 6: Commit, after the user says yes.** Stage `scripts/fetch-baghawi.js data-sources/baghawi-ar.json data-sources/README.md test/tafsir-sources.test.js test/lesson-examples.test.js`. Message: "Data source: al-Baghawi's tafsir in Arabic, with checks".

### Task 4: Candidate passages for review

**Files:**
- Create: `scripts/suggest-baghawi.js`.

**Interfaces:**
- Consumes: `data-sources/baghawi-ar.json`, and the lesson words.
- Produces: `output/baghawi-candidates.md`. `output/` is never committed. For each target word it lists the file, `arabic`, `english` and `verseKey`, then the sentences of that verse's al-Baghawi text that contain the word's letter skeleton (same `skeleton()` logic as `lesson-examples.test.js:46-48`). If none match, it shows the first 400 characters. Words are ordered by `occ` (highest first), so batches start with the most frequent words.

- [ ] **Step 1: Implement and run** `node scripts/suggest-baghawi.js`. Expected: 640 entries (fewer if some words lack a `verseKey`; the count is printed).
- [ ] **Step 2: Commit, after the user says yes.** Stage `scripts/suggest-baghawi.js`. Message: "Script: list al-Baghawi passages to pick tafsir notes from".

### Task 5: First batch of notes (about 50 words), then stop for the user's review

**Files:**
- Modify: the `js/data/words-*.js` files that hold the first 50 entries of `output/baghawi-candidates.md`.
- Modify: `test/lesson-examples.test.js:128-130`, raising the floor `>= 600` to the new total of words with a quote, rounded down to the nearest 10.

- [ ] **Step 1: Raise the floor first** to the target for this batch. Run `node test/lesson-examples.test.js`. Expected: FAIL.
- [ ] **Step 2: For each word, by hand:**
  - pick the passage where al-Baghawi explains this word or its phrase (forms: `قوله: (…)` then the explanation, or `(…) أي …`), and skip chains of narrators, proof verses and qirāʾāt;
  - cut it to ≤ 404 characters with `…`;
  - set `tafsir`, write `tafsirEn` (Bayan's own English: names transliterated, verse quotes in double quotes, the same `…` cuts), and set `tafsirSource: 'baghawi'`;
  - if no passage explains the word, leave `tafsir: ''` and record it in a "no passage" list for the user.
- [ ] **Step 3: Run** `node test/run-all.js`. Expected: all pass.
- [ ] **Step 4: Browser check.** Rebuild, clear the service worker and caches, then open 3 of the batch's words in a lesson and in the explorer. Each shows its English and the al-Baghawi credit and link. Check at 375 px, then reset the viewport.
- [ ] **Step 5: STOP. The user (or their chosen scholar) reviews** every Arabic pick and English line of this batch, plus the "no passage" list. Write the batch to `output/baghawi-batch-1-review.md` as a table: word, verse, Arabic quote, English. Apply their corrections.
- [ ] **Step 6: Commit, after the user says yes.** Stage the changed `js/data/words-*.js` files by name, plus `test/lesson-examples.test.js`. Message: "Tafsir notes: al-Baghawi for {n} words (batch 1)".

### Task 6: Remaining batches

Repeat Task 5 for the next batches of 50–100 words, taken in `output/baghawi-candidates.md` order, until every candidate is either given a note or listed as "no passage". Each batch has its own floor raise, review file, user review and commit ("… (batch N)"). The last batch also updates `data-sources/README.md`'s "Used by" note to mention `tafsirSource`, and the field comment at `js/data-core/vocab-data.js:34` to "Ibn Kathir or al-Baghawi tafsir excerpt (see tafsirSource)".
