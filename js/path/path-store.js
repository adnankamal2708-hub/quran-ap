/**
 * path-store.js — My path state. One localStorage key, synced for premium
 * learners (sync-service.js: the most recently saved path wins, by savedAt).
 * Every read and write is wrapped in try/catch so a blocked or full storage
 * never breaks the app.
 */

var MY_PATH_KEY = 'quran_my_path';

function _myPathRead() {
  try {
    var raw = localStorage.getItem(MY_PATH_KEY);
    var value = raw ? JSON.parse(raw) : null;
    return value && value.version === MY_PATH_VERSION ? value : null;
  } catch (e) {
    return null;
  }
}

function _myPathWrite(value) {
  try {
    localStorage.setItem(MY_PATH_KEY, JSON.stringify(Object.assign({}, value, { savedAt: Date.now() })));
  } catch (e) { /* storage unavailable: the path lives for this visit only */ }
}

/** The saved path, or null when there is none (or only a dismissed invite). */
function loadMyPath() {
  var value = _myPathRead();
  return value && value.takenAt ? value : null;
}

function saveMyPath(state) {
  _myPathWrite(state);
}

function clearMyPath() {
  try { localStorage.removeItem(MY_PATH_KEY); } catch (e) { /* nothing stored */ }
}

function myPathDismissed() {
  var value = _myPathRead();
  return !!(value && value.dismissed);
}

function dismissMyPathInvite() {
  var value = _myPathRead() || { version: MY_PATH_VERSION };
  value.dismissed = true;
  _myPathWrite(value);
}
