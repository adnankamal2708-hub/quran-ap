/**
 * exercise-listen-ui.js — the prompt of a listen-choose exercise
 * (rendered by js/ui/exercise-ui.js).
 */

// Play, and if the sound can't play (offline, not cached) the item's written
// stand-in (prompt.fallback: { ask?, arabic?, text? }) so it stays answerable.
function buildListenPrompt(item, ask) {
  var box = exerciseEl('div', 'ex-listen');
  var play = box.appendChild(exerciseEl('button', 'btn btn-outline ex-play'));
  play.type = 'button';
  play.innerHTML = uiIcon('play') + escapeHtml(t('audio.play'));
  var noted = false;
  play.addEventListener('click', function() {
    Promise.resolve(playAudio(item.prompt.audio)).then(function(ok) {
      var fallback = item.prompt.fallback;
      if (ok !== false || noted) return;
      noted = true;
      box.appendChild(exerciseEl('p', 'ex-audio-note', t(fallback ? 'audio.fallback' : 'audio.retry')));
      if (!fallback) return;
      play.hidden = true;
      if (fallback.ask && ask) ask.textContent = fallback.ask;
      if (fallback.arabic || fallback.text) box.appendChild(buildPromptBody({ type: 'read-choose', prompt: fallback }));
    });
  });
  return box;
}
