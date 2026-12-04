// ═══════════════════════════════════════════════════════════════
// mastery.js — when a word counts as known
//
// A word is known (counts toward "% of the Quran's words understood")
// from SRS stage 2. Stage 3 is the deeper "mastered" tier some screens
// mark separately. Loaded first in the data bundle, so every file can use it.
// ═══════════════════════════════════════════════════════════════

var SRS_KNOWN_STAGE = 2;

/** True when an SRS entry counts as a known word. */
function isKnownSrsEntry(entry) {
  return !!entry && entry.stage >= SRS_KNOWN_STAGE;
}
