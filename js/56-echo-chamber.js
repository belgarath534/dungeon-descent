// ════════════════════════════════════════════════════════════════════════════
// 12.5 — THE ECHO CHAMBER, a sound memory event (Leo's idea; EchoChamber.swift
// in the apps).
//
// A round stone room plays a song of notes (C, E, G and high C, from the far
// left to the far right) and you play it back on four buttons. Four rounds,
// each the same song one note longer; harder difficulties start longer. You
// hear each round once, and may hear it once more. A wrong note: a growl from
// the dark, closer each time, and the round starts over. Three wrong notes:
// The Echo Beast. Every round done: a chest, bigger for a perfect song.
// The game lives in the run (DS._echo), so a reload brings you back to it.
// The notes play even with sound effects off: the event needs them.
// ════════════════════════════════════════════════════════════════════════════

var ECHO_NOTES = 4, ECHO_ROUNDS = 4, ECHO_MAX_MISSES = 3, ECHO_LISTENS = 2, ECHO_GAP = 0.75;
var ECHO_NOTE_NAMES = ['Low', 'Middle low', 'Middle high', 'High'];
var ECHO_NOTE_HINTS = ['From the far left.', 'From the left.', 'From the right.', 'From the far right.'];
var ECHO_PITCHES = [262, 330, 392, 523];
var ECHO_PANS = [-1, -0.4, 0.4, 1];
var ECHO_COLORS = ['#4466cc', '#44aa88', '#ccaa44', '#cc5566'];

function echoStartLength(d) {
  if (d === 'Nightmare' || d === 'Insane' || d === 'Impossible') return 5;
  if (d === 'Condemned' || d === 'Forsaken' || d === 'Endless') return 4;
  return 3;
}
// A song with no note three times in a row.
function echoSong(length) {
  var s = [];
  while (s.length < length) {
    var n = Math.floor(Math.random() * ECHO_NOTES);
    if (s.length >= 2 && s[s.length - 1] === n && s[s.length - 2] === n) continue;
    s.push(n);
  }
  return s;
}
function echoNewGame() {
  var start = echoStartLength(DS.diff);
  return { pattern: echoSong(start + ECHO_ROUNDS - 1), startLength: start, round: 0, entered: 0, misses: 0, listens: 0 };
}
function echoLength(g) { return g.startLength + g.round; }
function echoNotesNow(g) { return g.pattern.slice(0, echoLength(g)); }

// Plays this round's notes: false when you've heard them enough.
function echoListenRule(g) {
  if (!g || g.listens >= ECHO_LISTENS) return false;
  g.listens++; g.entered = 0;
  return true;
}
// A press: {kind:'right'|'round'|'wrong'|'monster'|'won', ...}
function echoPressRule(g, note) {
  var want = echoNotesNow(g);
  if (g.entered >= want.length) return null;
  if (note !== want[g.entered]) {
    g.misses++; g.entered = 0; g.listens = 0;
    if (g.misses >= ECHO_MAX_MISSES) return { kind: 'monster' };
    return { kind: 'wrong', left: ECHO_MAX_MISSES - g.misses };
  }
  g.entered++;
  if (g.entered < want.length) return { kind: 'right', count: g.entered, of: want.length };
  if (g.round + 1 >= ECHO_ROUNDS) return { kind: 'won', perfect: g.misses === 0 };
  g.round++; g.entered = 0; g.listens = 0;
  return { kind: 'round', next: g.round + 1, length: echoLength(g) };
}

// ── Sound ───────────────────────────────────────────────────────────────────
function echoAudio() {
  try { if (typeof initWebAudio === 'function') initWebAudio(); } catch (e) {}
  if (!window.AUD || !AUD.ctx) return null;
  if (AUD.ctx.state === 'suspended') { try { AUD.ctx.resume(); } catch (e) {} }
  return AUD.ctx;
}
function echoVolume() { var v = AUD && AUD.sfxVol != null ? AUD.sfxVol : 0.8; return Math.max(0.6, v); }
function echoTone(ctx, freq, pan, dur, peak) {
  var t0 = ctx.currentTime + 0.01;
  var osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak * echoVolume(), t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(ctx.destination); }
  else g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function echoNote(n) {
  var ctx = echoAudio(); if (!ctx || n < 0 || n >= ECHO_NOTES) return;
  try {
    echoTone(ctx, ECHO_PITCHES[n], ECHO_PANS[n], 0.5, 0.5);
    // A soft octave on top, so it rings like stone rather than beeps.
    echoTone(ctx, ECHO_PITCHES[n] * 2, ECHO_PANS[n], 0.35, 0.1);
  } catch (e) {}
}
var _echoGrowlBuf = null;
function echoGrowl(missesLeft) {
  var ctx = echoAudio(); if (!ctx) return;
  var vol = (missesLeft >= 2 ? 0.35 : missesLeft === 1 ? 0.65 : 1) * echoVolume();
  function play(buf) {
    try {
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = vol; src.connect(g); g.connect(ctx.destination); src.start(0);
      setTimeout(function() { try { src.stop(); } catch (e) {} }, 2500);
    } catch (e) {}
  }
  if (_echoGrowlBuf) { play(_echoGrowlBuf); return; }
  try {
    fetch(_audioUrl('monster-growl.mp3')).then(function(r) { return r.arrayBuffer(); })
      .then(function(b) { return ctx.decodeAudioData(b); })
      .then(function(buf) { _echoGrowlBuf = buf; play(buf); })
      .catch(function() { echoTone(ctx, 70, 0, 1.2, 0.6); });
  } catch (e) {}
}
function echoMusic(on) {
  try { if (AUD && AUD.musicGain && AUD.ctx) AUD.musicGain.gain.setValueAtTime(on ? AUD.musicVol : 0, AUD.ctx.currentTime); } catch (e) {}
}

// ── The screen ──────────────────────────────────────────────────────────────
var _echoPlaying = false, _echoGen = 0, _echoLit = -1;
function echoStatus(g) {
  if (_echoPlaying) return 'Listen…';
  if (g.entered > 0) return g.entered + ' of ' + echoLength(g) + ' notes';
  return g.listens === 0 ? 'Press Play the notes' : 'Your turn: ' + echoLength(g) + ' notes';
}
function echoPlayLabel(g) {
  return g.listens === 0 ? 'Play the notes' : g.listens === 1 ? 'Hear them once more' : 'No more listening this round';
}
function echoRender(focusPlay) {
  var g = DS && DS._echo;
  var ov = document.getElementById('echo-overlay');
  if (!g) { if (ov) ov.remove(); return; }
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'echo-overlay';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'echo-title');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.98);z-index:9998;display:flex;align-items:center;justify-content:center;padding:24px;';
    ov.innerHTML = '<div style="max-width:440px;width:100%;text-align:center;display:flex;flex-direction:column;gap:16px;">' +
      '<div id="echo-round" style="font-family:Cinzel,serif;font-size:0.65rem;letter-spacing:0.25em;color:#8877cc;" aria-hidden="true"></div>' +
      '<h2 id="echo-title" style="font-family:Cinzel,serif;font-size:1.5rem;color:#aa99ff;text-shadow:0 0 14px rgba(170,153,255,0.5);margin:0;"></h2>' +
      '<div id="echo-status" style="font-family:Cinzel,serif;font-size:0.9rem;color:#ccc0ee;min-height:28px;" aria-hidden="true"></div>' +
      '<div id="echo-notes" role="group" aria-label="Notes, low on the left to high on the right" style="display:flex;gap:10px;"></div>' +
      '<button type="button" id="echo-play" style="width:100%;padding:18px;background:#120c22;border:2px solid #8877cc;color:#ccbbff;font-family:Cinzel,serif;font-size:0.95rem;letter-spacing:0.08em;cursor:pointer;"></button>' +
      '<div id="echo-misses" style="font-family:Cinzel,serif;font-size:0.7rem;color:#aa6677;"></div>' +
      '</div>';
    document.body.appendChild(ov);
    var notes = ov.querySelector('#echo-notes');
    for (var n = 0; n < ECHO_NOTES; n++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'echo-note'; b.dataset.note = n;
      b.setAttribute('aria-label', ECHO_NOTE_NAMES[n] + '. ' + ECHO_NOTE_HINTS[n]);
      b.innerHTML = '<div style="font-size:1.6rem;" aria-hidden="true">♪</div><div style="font-family:Cinzel,serif;font-size:0.62rem;" aria-hidden="true">' + ECHO_NOTE_NAMES[n] + '</div>';
      b.onclick = (function(k) { return function() { echoPress(k); }; })(n);
      notes.appendChild(b);
    }
    ov.querySelector('#echo-play').onclick = echoListen;
    ov.addEventListener('keydown', function(ev) {
      // 1 to 4 play the notes; Tab stays in the room; the game's other
      // shortcuts can't walk out of it.
      ev.stopPropagation();
      if (ev.key >= '1' && ev.key <= '4') { ev.preventDefault(); echoPress(+ev.key - 1); return; }
      if (ev.key === 'Tab') {
        var f = [].slice.call(ov.querySelectorAll('button:not([disabled])'));
        if (!f.length) return;
        var i = f.indexOf(document.activeElement);
        if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); }
        else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
      }
    });
  }
  var left = ECHO_MAX_MISSES - g.misses;
  ov.querySelector('#echo-round').textContent = 'ROUND ' + (g.round + 1) + ' OF ' + ECHO_ROUNDS;
  var title = ov.querySelector('#echo-title');
  title.textContent = 'The Echo Chamber';
  title.setAttribute('aria-label', 'The Echo Chamber. Round ' + (g.round + 1) + ' of ' + ECHO_ROUNDS + ', ' + echoLength(g) + ' notes. ' + left + ' wrong note' + (left === 1 ? '' : 's') + ' left.');
  ov.querySelector('#echo-status').textContent = echoStatus(g);
  [].forEach.call(ov.querySelectorAll('.echo-note'), function(b) {
    var n = +b.dataset.note, lit = _echoLit === n;
    b.disabled = _echoPlaying;
    b.style.cssText = 'flex:1;min-height:96px;color:#fff;cursor:pointer;border:2px solid ' + ECHO_COLORS[n] + ';background:' + ECHO_COLORS[n] + (lit ? '' : '47') + ';transform:scale(' + (lit ? 1.08 : 1) + ');transition:transform 0.12s,background 0.12s;';
  });
  var play = ov.querySelector('#echo-play');
  play.textContent = '▶ ' + echoPlayLabel(g);
  play.setAttribute('aria-label', echoPlayLabel(g));
  play.disabled = _echoPlaying || g.listens >= ECHO_LISTENS;
  ov.querySelector('#echo-misses').textContent = 'Wrong notes left: ' + new Array(left + 1).join('● ') + new Array(ECHO_MAX_MISSES - left + 1).join('○ ');
  ov.querySelector('#echo-misses').setAttribute('aria-label', left + ' wrong note' + (left === 1 ? '' : 's') + ' left');
  if (focusPlay) setTimeout(function() {
    var p = document.getElementById('echo-play');
    if (p && !p.disabled) p.focus(); else { var b = document.querySelector('#echo-overlay .echo-note'); if (b) b.focus(); }
  }, 120);
}

function echoOpen(spoken) {
  echoMusic(false);
  _echoPlaying = false; _echoLit = -1;
  echoRender(true);
  if (spoken) setTimeout(function() { say(spoken); }, 300);
}

// Plays this round's notes, one after another.
function echoListen() {
  var g = DS && DS._echo;
  if (!g || _echoPlaying) return;
  if (!echoListenRule(g)) { say('You\'ve heard this round twice. Play it from memory.'); return; }
  try { saveProgress(); } catch (e) {}
  var notes = echoNotesNow(g), gen = ++_echoGen;
  _echoPlaying = true; echoRender(false);
  // A moment first, so the screen reader's click isn't on the first note.
  var start = 900;
  notes.forEach(function(n, i) {
    setTimeout(function() {
      if (gen !== _echoGen) return;
      _echoLit = n; echoNote(n); echoRender(false);
      setTimeout(function() { if (gen === _echoGen && _echoLit === n) { _echoLit = -1; echoRender(false); } }, 450);
    }, start + i * ECHO_GAP * 1000);
  });
  setTimeout(function() {
    if (gen !== _echoGen) return;
    _echoLit = -1; _echoPlaying = false; echoRender(false);
    say('Your turn. ' + notes.length + ' notes.');
    var b = document.querySelector('#echo-overlay .echo-note'); if (b) b.focus();
  }, start + notes.length * ECHO_GAP * 1000 + 100);
}

// One of the four note buttons.
function echoPress(note) {
  var g = DS && DS._echo;
  if (!g || _echoPlaying) return;
  echoNote(note);
  var r = echoPressRule(g, note);
  if (!r) return;
  if (r.kind === 'right') {
    try { vibe && vibe(VIBE.tap || 10); } catch (e) {}
    echoRender(false);
    return;
  }
  if (r.kind === 'round') {
    try { saveProgress(); } catch (e) {}
    var line = 'Round ' + r.next + ' of ' + ECHO_ROUNDS + '. The song grows: ' + r.length + ' notes.';
    addLog('🎵 ' + line);
    setTimeout(function() { try { sfx('sfx-confirm'); } catch (e) {} }, 600);
    echoRender(true);
    setTimeout(function() { say('Right! ' + line + ' Press Play the notes.'); }, 1200);
    return;
  }
  if (r.kind === 'wrong') {
    try { saveProgress(); } catch (e) {}
    echoGrowl(r.left);
    var w = 'Wrong note. Something growls in the dark, closer now. ' + r.left + ' wrong note' + (r.left === 1 ? '' : 's') + ' left. The round starts over.';
    addLog('🎵 ' + w);
    echoRender(true);
    setTimeout(function() { say(w + ' Press Play the notes.'); }, 1400);
    return;
  }
  _echoGen++;
  if (r.kind === 'monster') { echoBeast(); return; }
  echoChest();
}

// Three wrong notes: the room's listener.
function echoBeast() {
  echoGrowl(0);
  DS._echo = null;
  echoRender(false); echoMusic(true);
  var line = 'A third wrong note. The singing stops. Out of the dark comes the thing that was listening.';
  addLog('🎵 ' + line);
  var e = { name: 'The Echo Beast', icon: '🦇', hp: 110, atk: [16, 26], gold: [30, 45], xp: 50, desc: 'It has no eyes. It found you by the wrong notes.' };
  // Deeper floors make it stronger, as they do every monster.
  var f = Math.max(0, (DS.floor || 1) - 1);
  e.hp = Math.round(e.hp * (1 + f * 0.08)); e.atk = [Math.round(e.atk[0] * (1 + f * 0.05)), Math.round(e.atk[1] * (1 + f * 0.05))];
  e.maxHp = e.hp;
  try { e = applyTierScaling(e); } catch (x) {}
  DS.enemy = e;
  setEvent('danger', line);
  say(line + ' ' + e.name + ', ' + e.hp + ' HP.');
  setTimeout(function() { startCombat(false); }, 1500);
}

function echoLootPool() {
  var d = DS.dungeon, t = {
    'The Ashbound Wastes': 'ASH_LOOT', 'Frosthold Abyss': 'FROST_LOOT', 'The Sunken Archives': 'SUNKEN_LOOT', 'The Hollow': 'HOLLOW_LOOT',
    'The Infernal': 'INFERNAL_LOOT', 'The Whispering Forest': 'WHISPER_LOOT', 'The Shadow World': 'SHADOW_LOOT', 'The Sky Ruins': 'SKY_LOOT'
  }[d];
  var pool = (t && window[t]) || window.LOOT || [];
  return pool.filter(function(i) { return i && i.type !== 'gem'; });
}

// Every round done: a chest with gold and items (better, and one more, for a
// perfect song; one more on the harder difficulties).
function echoChest() {
  var g = DS._echo, perfect = g.misses === 0, start = g.startLength;
  DS._echo = null;
  echoRender(false); echoMusic(true);
  var gold = 25 + (DS.floor || 1) * 6;
  if (perfect) gold += Math.floor(gold / 2);
  DS.gold += gold; try { addGlobalGold(gold); } catch (e) {}
  var lines = [perfect
    ? '🎵 The last note rings out, perfect, and the whole chamber sings it back. A chest rises out of the floor.'
    : '🎵 The last note rings out and the chamber falls silent. A chest rises out of the floor.', '+' + gold + ' gold.'];
  var count = 2 + (perfect ? 1 : 0) + (start >= 4 ? 1 : 0);
  var lowest = perfect ? 2 : 1; // at least uncommon; rare for a perfect song
  var pool = echoLootPool();
  for (var i = 0; i < count && pool.length; i++) {
    var item = JSON.parse(JSON.stringify(pool[Math.floor(Math.random() * pool.length)]));
    if ((item.type === 'weapon' || item.type === 'armor') && typeof WEAPON_RARITIES !== 'undefined') {
      var tier = typeof rollWeaponRarity === 'function' ? rollWeaponRarity() : WEAPON_RARITIES[0];
      var idx = WEAPON_RARITIES.findIndex(function(x) { return tier && x.id === tier.id; });
      if (idx < lowest) tier = WEAPON_RARITIES[lowest];
      item = item.type === 'weapon' ? applyRarityToWeapon(item, tier) : applyRarityToArmor(item, tier);
    }
    var label = (item.raritySymbol ? item.raritySymbol + ' ' + item.rarityLabel + ' ' : '') + item.name;
    if ((item.type === 'weapon' || item.type === 'armor') && DS.inventory.some(function(x) { return x.name === item.name; })) {
      lines.push('Another ' + item.name + ', which you already carry. It fades back into the dark.');
      continue;
    }
    DS.inventory.push(item);
    try { applyItem(item); } catch (e) {}
    lines.push('You got ' + (item.icon ? item.icon + ' ' : '') + label + '.');
  }
  try { incrementAchievementStat(perfect ? 'echoChamberPerfect' : 'echoChamberCleared', 1); } catch (e) {}
  try { sfx('sfx-loot'); vibe(VIBE.loot); } catch (e) {}
  var msg = lines.join(' ');
  addLog(msg);
  try { addRunLog(perfect ? 'The Echo Chamber: a perfect song.' : 'The Echo Chamber: the song is done.', 'good'); } catch (e) {}
  try { updateTopBar(); updatePlayerBar(); renderInv(); } catch (e) {}
  setEvent('good', msg);
  say(msg);
  try { saveProgress(); } catch (e) {}
}

// ── The event ──────────────────────────────────────────────────────────────
var ECHO_CHAMBER_EVENT = { id: 'echo-chamber', weight: 1, type: 'encounter',
  title: '🎵 The Echo Chamber',
  text: 'A round room of smooth black stone. When you step in, the walls answer you: a low note from your far left, a high one from your far right, and two between. Something set this room to sing. Something else is breathing in the dark beyond it.',
  choices: [
    { label: 'Step in and listen', outcome: function() {
      DS._echo = echoNewGame();
      var msg = 'You step inside and the door grinds shut. The notes will play, and you play them back. ' + ECHO_ROUNDS + ' rounds, starting with ' + DS._echo.startLength +
        ' notes, each round one note longer. Get one wrong and something in the dark growls. Get ' + ECHO_MAX_MISSES + ' wrong and it comes for you.';
      addLog('🎵 ' + msg);
      setEvent('encounter', msg);
      echoOpen(msg + ' Press Play the notes when you\'re ready. Headphones help: each note comes from its own side.');
    }},
    { label: 'Leave it be', outcome: function() {
      var m = 'You back away. As you go, the chamber hums one last note, low and patient, as if it will wait for you.';
      setEvent('', m); say(m); addRunLog(m, 'info');
    }}
  ]
};

(function echoHooks() {
  if (typeof DUNGEON_EVENTS !== 'undefined') DUNGEON_EVENTS.push(ECHO_CHAMBER_EVENT);
  // The game is saved with the run, and comes back with it.
  var origSave = window.saveProgress;
  window.saveProgress = saveProgress = function() {
    var r = origSave.apply(this, arguments);
    try {
      var ch = CHARS[_charIdx];
      if (ch && ch.midRunSave) { ch.midRunSave._echo = DS._echo || null; saveChars(); }
    } catch (e) {}
    return r;
  };
  var origRestore = window.restoreMidRun;
  window.restoreMidRun = restoreMidRun = function(ch) {
    var s = ch && ch.midRunSave ? ch.midRunSave : null;
    var r = origRestore.apply(this, arguments);
    try {
      DS._echo = null;
      if (r !== false && s && s._echo && s._echo.pattern) {
        DS._echo = s._echo;
        DS._echo.entered = 0;
        setTimeout(function() { echoOpen('The Echo Chamber. You are still inside. Round ' + (DS._echo.round + 1) + ' of ' + ECHO_ROUNDS + '. Press Play the notes.'); }, 1500);
      }
    } catch (e) {}
    return r;
  };
  // Leaving the run closes the room.
  var origInit = window.initDungeon;
  window.initDungeon = initDungeon = function() {
    _echoGen++; _echoPlaying = false;
    var r = origInit.apply(this, arguments);
    if (DS) DS._echo = null;
    var ov = document.getElementById('echo-overlay'); if (ov) ov.remove();
    return r;
  };
})();
