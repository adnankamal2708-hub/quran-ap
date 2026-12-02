# Al-Baghawi as a second tafsir source: design

Date: 2026-12-02. Status: approved by the user on 2026-12-02.

## Intent

640 of the 1,209 lesson words with a `tafsir` field have an empty note. Ibn Kathir has no passage that explains those words, so nothing more can be quoted from him. The user wants those gaps filled from a second classical tafsir. They chose **al-Baghawi, *Maʿālim al-Tanzīl*** (Shāfiʿī, d. 516 AH). It is concise, it explains words one at a time, it sticks to what the early scholars said, and the Arabic original is public domain.

## Goals

- Every word that has no Ibn Kathir note gets an al-Baghawi note wherever al-Baghawi explains that word or its verse.
- Al-Baghawi notes are held to the same standard as the Ibn Kathir notes:
  - the Arabic passage is quoted word for word;
  - Bayan's own English translation goes with it;
  - the card names the source and links to the original;
  - tests check every quote against a stored, checksummed source file.
- The card always names the scholar whose words are shown.

## Non-goals

- No al-Baghawi notes on words that already have an Ibn Kathir note. One note per word.
- No live loading from quran.com.
- No change to the free daily tafsir limit.

## Anti-goals (a failure even if it works)

- A note that is reworded, summarised or made up rather than quoted.
- A quote put under the wrong scholar's name.
- Copying any copyrighted text (modern tafsirs, English translations).
- Weakening the existing Ibn Kathir checks.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Treat al-Baghawi exactly like Ibn Kathir: a stored source file, hand-picked quotes, Bayan's English, a `tafsirSource` field | 640 hand checks and translations, but it is offline, checkable and consistent | **Chosen** |
| B | Show al-Baghawi on every word, next to Ibn Kathir | More reading, but cards twice as long and about 1,200 translations | Rejected |
| C | Load al-Baghawi live from quran.com | No English, no offline use, no checks | Rejected (breaks the PWA and the data rules) |

## Design

### Source file
- `data-sources/baghawi-ar.json`, the same shape as `ibn-kathir-ar.json`: `{"source": ..., "verses": {"surah:verse": text}}`.
- It holds only the verses of words that need a note.
- It comes from `api.quran.com/api/v4/tafsirs/94/by_ayah/{verse}` (resource 94, `ar-tafsir-al-baghawi`). Markup is removed and the words are unchanged.
- Its SHA-256 goes in `data-sources/README.md`, in a new section written like the Ibn Kathir one.
- A small script, `scripts/fetch-baghawi.js`, downloads the file. It runs once by hand and is not part of the build.

### Picking a passage, per word
- Find where al-Baghawi quotes the word or its phrase and explains it. His usual forms are `قوله: (…)` followed by the explanation, or `(word) أي …`.
- Quote that passage. Cut it with `…` where needed, and keep it within the existing 404-character limit.
- Skip narrator chains, other verses quoted as proof, and variant readings (qirāʾāt) unless they are the explanation itself.
- A script may suggest candidate passages, but **every pick is made and checked by hand**.
- If al-Baghawi doesn't explain the word or its verse, the note stays empty. The card then shows only the links, as it does today.

### Word data
- Each word with an al-Baghawi note gets three fields: `tafsir` (the Arabic quote), `tafsirEn` (Bayan's English) and `tafsirSource: 'baghawi'`.
- Words without the new field are Ibn Kathir, so the 569 existing notes don't change.
- `tafsirSource` must travel wherever `tafsirEn` does, including occurrence objects.
- The data files are edited in batches of about 50–100 words, one commit per batch.

### Card (`tafsirHtml` in `js/ui/components.js`)
- `tafsirHtml(english, verseKey, source)` names the right scholar:
  - Ibn Kathir: unchanged.
  - Al-Baghawi: "Al-Baghawi, Maʿālim al-Tanzīl, on 2:255. Translated by Bayan from the Arabic." The only link is the Arabic original (`ar-tafsir-al-baghawi`), because quran.com has no English al-Baghawi.
- Callers in `word-card.js` and `explorer.js` pass the word's source.
- The button labels "Show tafsir (Ibn Kathir)" and "Load Ibn Kathir Tafsir" become source-neutral ("Show tafsir"), so they don't name the wrong scholar.
- Words with no note from either source keep today's Ibn Kathir links.

### Tests (`test/lesson-examples.test.js`)
- Every quote is found word for word in the file for its own source: al-Baghawi quotes in `baghawi-ar.json`, all others in `ibn-kathir-ar.json`.
- `tafsirSource` is either missing or `'baghawi'`. Nothing else is allowed.
- The existing rules (no English in the Arabic, length ≤ 404, matching `…` cuts, the same English for the same quote) apply to both sources.
- A card test checks the al-Baghawi credit line and link.
- The test "most words have a tafsir quote" keeps its floor of 600, and the floor goes up as batches land.
- The checksum of `baghawi-ar.json` is checked, as for the other source files.

### Review
Al-Baghawi notes reach users only after review. Before the first data batch merges, the user (or a scholar they choose) reviews the first batch's Arabic picks and English. Later batches follow the same pattern.

## Left to the builder

- The exact script for suggesting passages.
- The order of the batches. Suggested: the most frequent words first.
- The wording of the source-neutral button labels.
- Whether `vocab-data.js`'s field comment becomes "Ibn Kathir or al-Baghawi tafsir excerpt (see tafsirSource)".

## Constraints

- No build changes: data files are discovered automatically, and the source file is not shipped.
- Code files stay under 300 lines.
- Offline support is unaffected, because notes ship with the word data.
