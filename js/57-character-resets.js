// ════════════════════════════════════════════════════════════════════════════
// 12.5 — Character menu: start a Legacy hero's level or skills over
// (CharacterTuning.resetLevel / resetSkills in the apps; a player asked to
// "reset our level back to one or reset our skills and choose new ones").
// - Reset level: back to level 1 with no prestige star and no reward. Stars,
//   gold and items stay; the Dungeon Tier goes back to 1.
// - Forget skills: every learned skill goes; at the start of the next run
//   the hero chooses that many again, one at a time, from every class they
//   have (each at its own level, for a multiclass hero).
// ════════════════════════════════════════════════════════════════════════════

var CU_NOT_LEGACY = 'Only Legacy heroes keep their level and skills between runs. Every other run starts at level 1 with fresh skills anyway.';
function cuIsLegacy(ch) { return !!ch && ch.runMode === 'legacy'; }

function cuResetLevel(ch) {
  if (cuHasSavedRun(ch)) return { ok: false, msg: CU_BUSY };
  if (!cuIsLegacy(ch)) return { ok: false, msg: CU_NOT_LEGACY };
  var level = ch.persistLevel || 1;
  if (level <= 1) return { ok: false, msg: ch.name + ' is already level 1.' };
  ch.persistLevel = 1; ch.persistXp = 0; ch.persistSkills = [];
  delete ch.skillRepicks; delete ch.classLevels;
  ch.lpSpent = {};
  ch.floor = 1;
  if (ch.dungeonTier) ch.dungeonTier = 1;
  return { ok: true, msg: ch.name + ' goes from level ' + level + ' back to level 1, with new skills to learn along the way. Stars, gold and items stay. The Dungeon Tier is back to 1.' };
}

function cuResetSkills(ch) {
  if (cuHasSavedRun(ch)) return { ok: false, msg: CU_BUSY };
  if (!cuIsLegacy(ch)) return { ok: false, msg: CU_NOT_LEGACY };
  var skills = ch.persistSkills || [];
  var n = Math.max(0, skills.length - 1) + Math.max(0, ch.skillRepicks || 0);
  if (n <= 0) return { ok: false, msg: ch.name + ' has no learned skills to reset.' };
  ch.persistSkills = [];
  ch.skillRepicks = n;
  var classes = [ch.cls].concat(cuSecondClass(ch) ? [cuSecondClass(ch)] : []).map(mcName);
  return { ok: true, msg: ch.name + ' forgets ' + n + ' skill' + (n === 1 ? '' : 's') + '. At the start of your next run you\'ll choose ' + (n === 1 ? 'it' : 'them') + ' again, one at a time, from the ' + classes.join(' and ') + ' skills.' };
}
function cuCharResetLevel() { var ch = CHARS[CU_CHAR.pick]; if (ch) cuCharDone(cuResetLevel(ch)); }
function cuCharResetSkills() { var ch = CHARS[CU_CHAR.pick]; if (ch) cuCharDone(cuResetSkills(ch)); }

(function() {
  // The menu: a "Level and skills" section after the level points.
  var origRender = window.cuRenderCharMenu;
  window.cuRenderCharMenu = cuRenderCharMenu = function() {
    var r = origRender.apply(this, arguments);
    try {
      var ch = CU_CHAR.pick !== null ? CHARS[CU_CHAR.pick] : null;
      var ov = document.getElementById('cu-char-overlay') || (document.getElementById('cu-char-title') || {}).parentNode;
      if (!ch || !ov) return r;
      var box = document.getElementById('cu-char-title').parentNode;
      var busy = cuHasSavedRun(ch), legacy = cuIsLegacy(ch), lv = ch.persistLevel || 1;
      var learned = Math.max(0, (ch.persistSkills || []).length - 1) + Math.max(0, ch.skillRepicks || 0);
      var sec = document.createElement('div');
      sec.innerHTML = '<h4 style="font-family:Cinzel,serif;color:#ccc;font-size:0.72rem;margin:12px 0 4px;">Level and skills</h4>' +
        '<p style="color:#bbb;font-size:0.8rem;margin:0 0 4px;">' + (legacy
          ? 'Start ' + cuEsc2(ch.name) + ' over at level 1 without a prestige, or forget the learned skills and choose them again next run.' + (ch.skillRepicks ? ' ' + ch.skillRepicks + ' forgotten skill' + (ch.skillRepicks === 1 ? '' : 's') + ' to choose next run.' : '')
          : cuEsc2(CU_NOT_LEGACY)) + '</p>' +
        cuCharBtn('⤺ Reset level to 1', lv > 1 ? 'Reset level. ' + ch.name + ' goes from level ' + lv + ' back to level 1. Stars, gold and items stay.' : 'Reset level. ' + ch.name + ' is already level 1.', 'cuCharResetLevel()', !busy && legacy && lv > 1) +
        cuCharBtn('✨ Forget my skills', learned ? 'Forget skills. Choose ' + learned + ' skills again at the start of the next run.' : 'Forget skills. No learned skills to forget.', 'cuCharResetSkills()', !busy && legacy && learned > 0);
      // After the level points section (before Difficulty).
      var heads = box.querySelectorAll('h4'), diff = null;
      for (var i = 0; i < heads.length; i++) if (heads[i].textContent === 'Difficulty') diff = heads[i];
      if (diff) box.insertBefore(sec, diff); else box.appendChild(sec);
    } catch (e) { console.warn('[character resets] menu', e); }
    return r;
  };

  // A prestige starts these over too.
  var origPrestige = window.doPrestige;
  if (typeof origPrestige === 'function') {
    window.doPrestige = doPrestige = function(i) {
      var r = origPrestige.apply(this, arguments);
      try { var ch = CHARS[i]; if (ch && ch.persistLevel === 1) { delete ch.skillRepicks; delete ch.classLevels; saveChars(); } } catch (e) {}
      return r;
    };
  }

  // ── Choosing the forgotten skills again, at the start of the next run ──
  function offerRepick() {
    if (!DS || !(DS._skillRepicks > 0)) return;
    if (document.getElementById('skill-choice-overlay').classList.contains('open')) return;
    var known = DS.unlockedSkills || [];
    DS.skillPool = (DS.skillPool || []).filter(function(e) { return known.indexOf(e) === -1; });
    var c = offerSkillChoices();
    if (!c || !c.length) { DS._skillRepicks = 0; say('No more skills to choose.'); return; }
    showSkillChoice(c);
    var sub = document.getElementById('skill-choice-sub');
    if (sub) sub.textContent = 'Choose a forgotten skill again: ' + DS._skillRepicks + ' to go.';
  }
  window.cuOfferRepick = offerRepick;

  var origInit = window.initDungeon;
  window.initDungeon = initDungeon = function(ch) {
    var r = origInit.apply(this, arguments);
    try {
      DS._skillRepicks = (ch && cuIsLegacy(ch) && ch.skillRepicks > 0 && !cuHasSavedRun(ch)) ? ch.skillRepicks : 0;
      if (DS._skillRepicks) {
        var n = DS._skillRepicks;
        setTimeout(function() {
          addLog('✨ Choose your ' + n + ' forgotten skill' + (n === 1 ? '' : 's') + ' again.');
          offerRepick();
        }, 2600);
      }
    } catch (e) {}
    return r;
  };
  var origPick = window.pickSkill;
  window.pickSkill = pickSkill = function() {
    var repick = DS && DS._skillRepicks > 0;
    var r = origPick.apply(this, arguments);
    if (repick) {
      DS._skillRepicks--;
      try { saveCharPersistentLevel(DS.level, DS.xp, DS.unlockedSkills, DS.maxHp, DS.atkBonus, _charIdx); } catch (e) {}
      if (DS._skillRepicks > 0) setTimeout(offerRepick, 900);
    }
    return r;
  };

  // The count travels with the character's skills, and with a saved run.
  var origPersist = window.saveCharPersistentLevel;
  window.saveCharPersistentLevel = saveCharPersistentLevel = function(level, xp, skills, maxHp, atkBonus, charIdx) {
    var r = origPersist.apply(this, arguments);
    try {
      var ch = CHARS[charIdx !== undefined ? charIdx : _charIdx];
      if (ch && DS && cuIsLegacy(ch) && ch.persistLevel === level) {
        if (DS._skillRepicks > 0) ch.skillRepicks = DS._skillRepicks; else delete ch.skillRepicks;
        saveChars();
      }
    } catch (e) {}
    return r;
  };
  var origSave = window.saveProgress;
  window.saveProgress = saveProgress = function() {
    var r = origSave.apply(this, arguments);
    try { var ch = CHARS[_charIdx]; if (ch && ch.midRunSave) { ch.midRunSave._skillRepicks = DS._skillRepicks || 0; saveChars(); } } catch (e) {}
    return r;
  };
  var origRestore = window.restoreMidRun;
  window.restoreMidRun = restoreMidRun = function(ch) {
    var s = ch && ch.midRunSave ? ch.midRunSave : null;
    var r = origRestore.apply(this, arguments);
    try {
      DS._skillRepicks = s && s._skillRepicks > 0 ? s._skillRepicks : 0;
      if (DS._skillRepicks) setTimeout(offerRepick, 2600);
    } catch (e) {}
    return r;
  };
})();
