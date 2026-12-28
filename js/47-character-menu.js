//═════════════════
// THE CHARACTER MENU, THE FAIRY'S BARGAIN AND THE RELIC ALTAR (12.4, the same as the apps)
//═════════════════
// The Character menu (main menu, after the Enchanter's Sanctum): put a
// character's level points back, change its difficulty, give it a second
// class whose skills are offered alongside its own. None of it works on a
// character with a run saved in the middle. The Fairy's Bargain and the
// Relic Altar are two rare rooms where power costs something, for the rest
// of the run.

var CU_DIFFICULTIES = ['Wanderer','Ironblood','Condemned','Forsaken','Nightmare','Insane','Impossible'];
function cuLives(d) { return d === 'Wanderer' ? 3 : 1; }
function cuHasSavedRun(ch) { return !!(ch && ch.midRunSave && !ch.completed && ch.midRunSave.floor >= 1); }
var CU_BUSY = 'Finish or leave your current run first. Stats, difficulty and class can only change between runs.';
function cuSpentPoints(ch) { var n = 0, s = (ch && ch.lpSpent) || {}; for (var k in s) n += s[k] || 0; return n; }
function cuSecondClass(ch) { return ch && ch.secondClass && ch.secondClass !== ch.cls && CLASS_SKILLS[ch.secondClass] ? ch.secondClass : null; }
function cuClassChoices(ch) { return Object.keys(CLASS_SKILLS).filter(function(c) { return c !== ch.cls && CLASS_SKILLS[c].length; }).sort(); }

function cuResetStats(ch) {
  if (cuHasSavedRun(ch)) return { ok:false, msg:CU_BUSY };
  var n = cuSpentPoints(ch);
  if (!n) return { ok:false, msg:ch.name + ' has no level points spent. Nothing to reset.' };
  ch.lpSpent = {};
  return { ok:true, msg:n + ' level point' + (n === 1 ? '' : 's') + " taken off " + ch.name + "'s stats. You can spend " + (n === 1 ? 'it' : 'them') + ' again at the start of your next run.' };
}
function cuSetDifficulty(ch, d) {
  if (cuHasSavedRun(ch)) return { ok:false, msg:CU_BUSY };
  if (CU_DIFFICULTIES.indexOf(d) === -1) return { ok:false, msg:d + ' is a mode, not a difficulty.' };
  if (ch.difficulty === d) return { ok:false, msg:ch.name + ' is already on ' + d + '.' };
  if (ch.difficulty === 'Endless') return { ok:false, msg:ch.name + ' is an Endless character. Make a new character for another difficulty.' };
  ch.difficulty = d;
  var l = cuLives(d);
  return { ok:true, msg:ch.name + ' now plays on ' + d + ': ' + l + (l === 1 ? ' life.' : ' lives.') };
}
function cuSetSecondClass(ch, cls) {
  if (cuHasSavedRun(ch)) return { ok:false, msg:CU_BUSY };
  if (!cls) {
    if (!cuSecondClass(ch)) return { ok:false, msg:ch.name + ' has no second class.' };
    delete ch.secondClass;
    return { ok:true, msg:ch.name + ' goes back to the ' + ch.cls + ' skills alone.' };
  }
  if (cuClassChoices(ch).indexOf(cls) === -1) return { ok:false, msg:cls + " can't be added to " + ch.name + '.' };
  ch.secondClass = cls;
  return { ok:true, msg:ch.name + ' now fights as a ' + ch.cls + " with the " + cls + "'s skills mixed in. Both classes' skills are offered at every level-up from the next run." };
}

//── A second class's skills, wherever the game looks a skill up ───────────
var CU_SKILLS_BASE = {};
Object.keys(CLASS_SKILLS).forEach(function(c) { CU_SKILLS_BASE[c] = CLASS_SKILLS[c].slice(); });
function cuApplyCombo(cls, second) {
  Object.keys(CU_SKILLS_BASE).forEach(function(c) { CLASS_SKILLS[c] = CU_SKILLS_BASE[c].slice(); });
  if (cls && second && second !== cls && CU_SKILLS_BASE[second] && CU_SKILLS_BASE[cls]) {
    var have = CU_SKILLS_BASE[cls].map(function(s) { return s.effect; });
    CLASS_SKILLS[cls] = CU_SKILLS_BASE[cls].concat(CU_SKILLS_BASE[second].filter(function(s) { return have.indexOf(s.effect) === -1; }));
  }
}
var cuInInit = false, cuInitSecond = null;
(function() {
  // While a run is being set up the character says which class is mixed in;
  // afterwards (and in a resumed run) the run itself does (DS._cuSecond).
  function ensure() {
    if (typeof DS === 'undefined' || !DS || !DS.cls) return;
    cuApplyCombo(DS.cls, cuInInit ? cuInitSecond : DS._cuSecond);
  }
  ['getUnlockedSkills','getSkillByEffect','offerSkillChoices','initSkillPool'].forEach(function(name) {
    var orig = window[name]; if (typeof orig !== 'function') return;
    window[name] = function() { ensure(); return orig.apply(this, arguments); };
  });
  var _init = initDungeon;
  window.initDungeon = initDungeon = function(ch) {
    var second = cuSecondClass(ch);
    cuInInit = true; cuInitSecond = second;
    cuApplyCombo(ch && ch.cls, second);
    try {
      var r = _init.apply(this, arguments);
      DS._cuSecond = second || null;
      return r;
    } finally { cuInInit = false; }
  };
})();

//── The Fairy's Bargain and the Relic Altar ───────────────────────────────
function cuTrade(hp, atk, def, msg, label) {
  if (hp) { DS.maxHp = Math.max(30, DS.maxHp + hp); DS.hp = hp > 0 ? Math.min(DS.maxHp, DS.hp + hp) : Math.min(DS.hp, DS.maxHp); DS.hp = Math.max(1, DS.hp); }
  if (atk) DS.atkBonus = Math.max(0, (DS.atkBonus || 0) + atk);
  if (def) DS.defBonus = Math.max(-3, (DS.defBonus || 0) + def);
  _rareRoomDone('good', msg + ' for the rest of this run.');
}
var FAIRY_BARGAIN_EVENT = { id:'fairy-bargain', weight:1, type:'encounter',
  title:"🧚 The Fairy's Bargain",
  text:'A fairy no bigger than a lantern hangs in the air, laughing at you. "I can give you what you\'re missing," she says. "I only take what you can spare."',
  choices: [
    { label:'Trade strength for life: plus 25 max HP, minus 2 attack', outcome:function() { cuTrade(25, -2, 0, 'The fairy kisses the air and your arms feel lighter, your chest fuller. Plus 25 max HP, minus 2 attack,'); } },
    { label:'Trade life for strength: plus 3 attack, minus 15 max HP', outcome:function() { cuTrade(-15, 3, 0, 'She pinches something out of you, and your fists burn. Plus 3 attack, minus 15 max HP,'); } },
    { label:'Trade armor for sharpness: plus 3 attack, minus 2 defense', outcome:function() { cuTrade(0, 3, -2, 'She taps your armor and it goes thin, and your blade goes keen. Plus 3 attack, minus 2 defense,'); } },
    { label:'Send her away', outcome:function() { _rareRoomDone('good', 'You wave her away. She sticks out her tongue and is gone.'); } }
  ] };
var RELIC_ALTAR_EVENT = { id:'relic-altar', weight:1, type:'encounter',
  title:'🗿 The Relic Altar',
  text:'Three relics rest on a stone altar, each worn smooth by the hands that took it. Each gives something, and each takes something back. They are yours for the rest of this run.',
  choices: [
    { label:'Stoneheart Idol: plus 4 defense, minus 10 max HP', outcome:function() { cuTrade(-10, 0, 4, '🗿 You take the Stoneheart Idol. It is heavy, and cold, and you feel harder to hurt. Plus 4 defense, minus 10 max HP,'); } },
    { label:"Titan's Heart: plus 30 max HP, minus 1 attack", outcome:function() { cuTrade(30, -1, 0, "❤️ You take the Titan's Heart. It beats once in your hand. Plus 30 max HP, minus 1 attack,"); } },
    { label:'Wolfclaw Charm: plus 3 attack, minus 2 defense', outcome:function() { cuTrade(0, 3, -2, '🐺 You take the Wolfclaw Charm. You feel quick and careless. Plus 3 attack, minus 2 defense,'); } },
    { label:'Leave the relics', outcome:function() { _rareRoomDone('good', 'You leave the relics where they lie. The altar does not mind.'); } }
  ] };
DUNGEON_EVENTS.push(FAIRY_BARGAIN_EVENT, RELIC_ALTAR_EVENT);

//── The Character menu ────────────────────────────────────────────────────
var CU_CHAR = { pick:null, msg:'' };
function cuEsc2(s) { return String(s).replace(/[&<>"']/g, function(c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function cuEnsureCharMenu() {
  var ov = document.getElementById('ov-character');
  if (ov) return ov;
  ov = document.createElement('div');
  ov.id = 'ov-character';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Character');
  ov.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.97);z-index:925;flex-direction:column;align-items:center;padding:24px;overflow-y:auto;';
  document.body.appendChild(ov);
  return ov;
}
function cuCharBtn(label, aria, onclick, enabled, current) {
  return '<button onclick="' + onclick + '" ' + (enabled === false ? 'disabled ' : '') + 'aria-label="' + cuEsc2(aria) + '" style="display:flex;justify-content:space-between;width:100%;text-align:left;margin:6px 0;padding:10px 12px;font-family:Cinzel,serif;font-size:0.7rem;background:' +
    (enabled === false ? '#0a0a0a' : '#0f0a14') + ';border:1px solid ' + (current ? 'var(--gold)' : enabled === false ? '#333' : '#665588') + ';color:' + (current ? 'var(--gold)' : enabled === false ? '#666' : '#d8c8ee') + ';cursor:' + (enabled === false ? 'default' : 'pointer') + ';">' + label + '</button>';
}
function openCharacterMenu() {
  var ov = cuEnsureCharMenu();
  CU_CHAR.pick = CHARS.length === 1 ? 0 : null; CU_CHAR.msg = '';
  ov.style.display = 'flex';
  cuRenderCharMenu();
  say('Character. Put your level points back, change your difficulty, or add a second class.');
}
function closeCharacterMenu() {
  var ov = document.getElementById('ov-character'); if (ov) ov.style.display = 'none';
  say('Closed the Character menu.');
}
function cuRenderCharMenu() {
  var ov = cuEnsureCharMenu();
  var h = '<div style="width:100%;max-width:520px;"><button onclick="closeCharacterMenu()" aria-label="Close the Character menu and return to the main menu" style="font-family:Cinzel,serif;font-size:0.65rem;color:#888;background:none;border:none;cursor:pointer;margin-bottom:12px;">← Back to Menu</button>' +
    '<h2 id="cu-char-title" tabindex="-1" style="font-family:Cinzel,serif;color:var(--gold);font-size:1rem;margin:0 0 4px;text-align:center;">🧙 Character</h2>' +
    '<p style="font-style:italic;color:#aaa;text-align:center;margin:0 0 12px;font-size:0.8rem;">Not happy with how a character turned out? Put its level points back, change its difficulty, give it a second class, or start its level or skills over.</p>';
  var ch = CU_CHAR.pick !== null ? CHARS[CU_CHAR.pick] : null;
  if (!ch) {
    if (!CHARS.length) h += '<p style="color:#888;text-align:center;">You have no characters yet. Make one from Play, then come back.</p>';
    CHARS.forEach(function(c, i) {
      h += cuCharBtn('<span>' + cuEsc2(c.name) + ' — ' + cuEsc2(c.race) + ' ' + cuEsc2(c.cls) + '</span><span style="color:#888;">Lv ' + (c.persistLevel || 1) + ' · ' + cuEsc2(c.difficulty) + (cuHasSavedRun(c) ? ' · run in progress' : '') + '</span>',
        c.name + ', ' + c.race + ' ' + c.cls + ', level ' + (c.persistLevel || 1) + ', ' + c.difficulty + '.' + (cuHasSavedRun(c) ? ' Run in progress.' : ''), 'cuCharPick(' + i + ')');
    });
  } else {
    var busy = cuHasSavedRun(ch), n = cuSpentPoints(ch), second = cuSecondClass(ch);
    if (CHARS.length > 1) h += '<button onclick="cuCharPick(null)" aria-label="Back to all your characters" style="font-family:Cinzel,serif;font-size:0.65rem;color:#aaa;background:none;border:1px solid #444;padding:6px 12px;cursor:pointer;margin-bottom:8px;">← All characters</button>';
    h += '<h3 style="font-family:Cinzel,serif;color:var(--gold);font-size:0.85rem;margin:6px 0;">' + cuEsc2(ch.name) + ' — ' + cuEsc2(ch.race) + ' ' + cuEsc2(ch.cls) + (second ? ' + ' + cuEsc2(second) : '') + '</h3>' +
      '<div style="font-size:0.7rem;color:#aa9955;margin-bottom:8px;">Level ' + (ch.persistLevel || 1) + ' · ' + cuEsc2(ch.difficulty) + '</div>';
    if (busy) h += '<p style="color:#cc8866;font-size:0.8rem;">' + cuEsc2(ch.name) + ' has a run in progress. Finish it, or leave it from the dungeon menu, before changing anything here.</p>';
    var labels = { strength:'Strength', stamina:'Stamina', defense:'Defense', intelligence:'Intelligence', agility:'Agility', luck:'Luck' };
    var parts = Object.keys(ch.lpSpent || {}).filter(function(k) { return ch.lpSpent[k] > 0; }).map(function(k) { return (labels[k] || k) + ' ' + ch.lpSpent[k]; });
    h += '<h4 style="font-family:Cinzel,serif;color:#ccc;font-size:0.72rem;margin:12px 0 4px;">Level points</h4><p style="color:#bbb;font-size:0.8rem;margin:0 0 4px;">' + (n ? n + ' spent: ' + parts.join(', ') + '.' : 'No level points spent.') + '</p>' +
      cuCharBtn('↺ Reset my stats', n ? 'Reset stats. Take back the ' + n + ' level points you spent so you can spend them again.' : 'Reset stats. Nothing to reset.', 'cuCharReset()', !busy && n > 0);
    h += '<h4 style="font-family:Cinzel,serif;color:#ccc;font-size:0.72rem;margin:12px 0 4px;">Difficulty</h4>';
    // 12.8 (The Big Guy): what each difficulty means.
    var _dd = { Wanderer: '3 lives, normal enemy damage. Recommended for new players.', Ironblood: '1 life, 10 percent more enemy damage.',
      Condemned: '1 life, 25 percent more enemy damage.', Forsaken: '1 life, 50 percent more enemy damage. Most never return.',
      Nightmare: '1 life, 75 percent more damage, and enemies found nowhere else in the game.',
      Insane: 'A sanity bar drains as you descend; at zero the dungeon ends. New enemies and a corrupted screen. Not recommended.',
      Impossible: 'One life, no revives. Enemies have 120 percent more health and hit 2.2 times as hard. No potions in a fight, and potions heal half. No merchant on floors 4 to 6. Double gold and experience.' };
    CU_DIFFICULTIES.forEach(function(d) {
      var here = ch.difficulty === d, l = cuLives(d);
      h += cuCharBtn('<span>' + d + '</span><span style="color:#aa9955;">' + (here ? 'current' : l + (l === 1 ? ' life' : ' lives')) + '</span>',
        d + '.' + (here ? ' Current difficulty. ' : ' ') + (_dd[d] || '') + (here ? '' : ' Press to switch to it.'), "cuCharDifficulty('" + d + "')", !busy && !here && ch.difficulty !== 'Endless', here);
      if (_dd[d]) h += '<p aria-hidden="true" style="color:#888;font-size:0.72rem;margin:-2px 0 6px;font-style:italic;">' + _dd[d] + '</p>';
    });
    h += '<h4 style="font-family:Cinzel,serif;color:#ccc;font-size:0.72rem;margin:12px 0 4px;">Second class</h4><p style="color:#bbb;font-size:0.8rem;margin:0 0 4px;">' +
      (second ? cuEsc2(ch.cls) + ' and ' + cuEsc2(second) + '. Each class has its own level: after level ' + ((ch.runMode === 'legacy') ? 10 : 3) + ', every level-up asks which class grows.' : 'Add another class, the D&D way: it gets its own level, its skills, its trait at its level 3 and its own path at level 5.') + '</p>';
    if (second) h += cuCharBtn('✕ Remove the second class', 'Remove the second class and go back to ' + ch.cls + ' skills only', 'cuCharSecond(null)', !busy);
    cuClassChoices(ch).forEach(function(c) {
      h += cuCharBtn('<span>' + cuEsc2(c) + '</span>' + (second === c ? '<span style="color:#aa9955;">current</span>' : ''),
        c + '.' + (second === c ? ' Current second class.' : ' Press to add it as ' + ch.name + "'s second class."), "cuCharSecond('" + c.replace(/'/g, "\\'") + "')", !busy && second !== c, second === c);
    });
  }
  if (CU_CHAR.msg) h += '<div role="status" style="color:#c0a0ff;text-align:center;margin:12px 0;font-size:0.8rem;">' + cuEsc2(CU_CHAR.msg) + '</div>';
  ov.innerHTML = h + '</div>';
}
function cuCharDone(out) {
  CU_CHAR.msg = out.msg;
  if (out.ok) { try { saveChars(); } catch (e) {} try { sfx('sfx-confirm'); } catch (e) {} } else { try { sfx('sfx-select'); } catch (e) {} }
  cuRenderCharMenu(); say(out.msg);
  setTimeout(function() { var t = document.getElementById('cu-char-title'); if (t) t.focus(); }, 60);
}
function cuCharPick(i) {
  CU_CHAR.pick = i; CU_CHAR.msg = ''; cuRenderCharMenu();
  if (i !== null && CHARS[i]) say(CHARS[i].name + ', ' + CHARS[i].race + ' ' + CHARS[i].cls + ', ' + CHARS[i].difficulty + '.');
  setTimeout(function() { var t = document.getElementById('cu-char-title'); if (t) t.focus(); }, 60);
}
function cuCharReset() { var ch = CHARS[CU_CHAR.pick]; if (ch) cuCharDone(cuResetStats(ch)); }
function cuCharDifficulty(d) { var ch = CHARS[CU_CHAR.pick]; if (ch) cuCharDone(cuSetDifficulty(ch, d)); }
function cuCharSecond(c) { var ch = CHARS[CU_CHAR.pick]; if (ch) cuCharDone(cuSetSecondClass(ch, c)); }

// The menu button, after the Enchanter's Sanctum.
(function() {
  function addButton() {
    if (document.getElementById('menu-btn-character')) return;
    var anchor = document.getElementById('menu-btn-sanctum') || document.getElementById('menu-btn-blacksmith');
    if (!anchor || !anchor.parentNode) return;
    var b = document.createElement('button');
    b.className = 'menu-btn'; b.id = 'menu-btn-character';
    b.setAttribute('data-lang', 'Character'); b.setAttribute('data-pt', 'Personagem');
    b.setAttribute('aria-label', 'Character, reset your stats, change your difficulty or add a second class');
    b.style.cssText = 'color:#ffcc66;border-color:#665522;';
    b.innerHTML = '<span>🧙 Character</span>';
    b.onclick = openCharacterMenu;
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
