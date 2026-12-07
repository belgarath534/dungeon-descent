// ════════════════════════════════════════════════════════════════════════════
// 12.5 — the Jinn, made of smokeless fire (Races.swift in the apps):
//   +INT (+5 max SP), fire and wind (storm) hits +20%, +20% against frost
//   enemies, a 10% chance to turn to smoke and dodge (15% in The Sky Ruins),
//   30% less damage from fire enemies, 15% more from water creatures and
//   spirits (the dead). Gusts can't knock them down.
// Uses emKind from js/51 and cuTyped / cuSkillType / cuAttackType from js/46.
// ════════════════════════════════════════════════════════════════════════════

(function jinnData() {
  var desc = '+INT · Fire and wind +20% · Turns to smoke';
  if (typeof _RACES !== 'undefined' && _RACES.indexOf('Jinn') === -1) _RACES.push('Jinn');
  if (typeof _ccRaces !== 'undefined' && _ccRaces.indexOf('Jinn') === -1) _ccRaces.push('Jinn');
  if (typeof _raceDescs !== 'undefined') _raceDescs.Jinn = desc;
})();

var JINN_WATER_WORDS = ['eel', 'siren', 'kraken', 'shark', 'tide', 'wave', 'drown', 'sea', 'water', 'coral', 'angler', 'leviathan', 'merrow', 'jelly', 'squid', 'octo', 'crab', 'deep one', 'naga', 'hydra', 'abyssal'];
function jinnIs() { return typeof DS !== 'undefined' && DS && DS.race === 'Jinn'; }
function jinnKind(e) { return e && typeof emKind === 'function' ? emKind(e.name || '') : 'fighter'; }
function jinnIsWater(e) {
  var n = String((e && e.name) || '').toLowerCase();
  return JINN_WATER_WORDS.some(function(w) { return n.indexOf(w) !== -1; });
}

// Your hits: fire and storm +20%, and +20% against frost enemies.
function jinnDealt(dmg, type, e) {
  if (!jinnIs() || !(dmg > 0)) return dmg;
  var m = 1;
  if (type === 'fire' || type === 'storm') m *= 1.2;
  if (jinnKind(e) === 'frost') m *= 1.2;
  return m === 1 ? dmg : Math.round(dmg * m);
}

// Hits on you: 30% less from fire enemies, 15% more from water and the dead.
function jinnTaken(taken, e) {
  if (!jinnIs() || !(taken > 0)) return taken;
  var k = jinnKind(e);
  if (k === 'fire') return Math.max(1, Math.round(taken * 0.70));
  if (jinnIsWater(e) || k === 'dead') return Math.round(taken * 1.15);
  return taken;
}

function jinnDodgeChance() {
  return (typeof skyActive === 'function' && skyActive()) ? 0.15 : 0.10;
}

(function jinnHooks() {
  // +INT: 5 more SP, at the start of a run.
  var origInit = window.initDungeon;
  if (typeof origInit === 'function' && !origInit._jinn) {
    var w = function(ch) {
      var r = origInit.apply(this, arguments);
      if (ch && ch.race === 'Jinn' && DS) { DS.maxSp = (DS.maxSp || 0) + 5; DS.sp = (DS.sp || 0) + 5; }
      return r;
    };
    w._jinn = true;
    window.initDungeon = w;
  }

  // Your damage, after its type is known.
  var origTyped = window.cuTyped;
  if (typeof origTyped === 'function' && !origTyped._jinn) {
    var t = function(dmg, isSkill) {
      var d = origTyped.apply(this, arguments);
      if (!jinnIs() || !(d > 0) || !DS.enemy) return d;
      var type = 'physical';
      try { type = isSkill ? cuSkillType(DS._lastSkill) : cuAttackType(); } catch (x) {}
      return jinnDealt(d, type, DS.enemy);
    };
    t._jinn = true;
    window.cuTyped = t;
  }

  // Enemy hits: smoke, then fire, water and spirits.
  var origBefore = window.skyBeforeHit;
  window.skyBeforeHit = function(e, taken) {
    if (jinnIs() && e && taken > 0) {
      if (Math.random() < jinnDodgeChance()) {
        addLog('💨 You turn to smoke, and ' + e.name + '\'s attack passes through you!');
        try { say('Smoke. Dodged!'); } catch (x) {}
        return 0;
      }
      taken = jinnTaken(taken, e);
    }
    return typeof origBefore === 'function' ? origBefore(e, taken) : taken;
  };
})();
