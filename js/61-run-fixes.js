// ════════════════════════════════════════════════════════════════════════════
// 12.5 — run fixes found by players and by the Android port's bot.
// - The Clock: when its strike killed you and a Phoenix Feather, a life or a
//   class revive brought you back, the fight stayed on The Clock with no ticks
//   and no window to strike, so it could never end. A new cycle starts now.
// - Shared gear: a run keeps the copy of a weapon or armor it started with.
//   Resuming a run now swaps in saved copies that grew while it waited (on
//   another character), and the log says what caught up. Ending a run already
//   keeps the higher level (12.4.1).
// ════════════════════════════════════════════════════════════════════════════

// js/23 sets this without declaring it; reading it before the first Clock fight threw.
var _timeDescenderInterval = window._timeDescenderInterval || null;

// ── The Clock: one cycle of three ticks, then the window to strike ──
function timeDescenderNewCycle() {
  if (!DS.enemy || !DS.enemy.isClock || DS.hp <= 0) return;
  if (_timeDescenderInterval) return;
  DS._clockAttackWindow = false;
  if (hasChronoArmor()) { DS._clockAttackWindow = true; setCombatBtns(true); updateSkillButtons(); return; }
  setCombatBtns(false);
  addLog('⏰ You rise, and the clock starts over. Brace yourself.');
  say('You are back. The clock starts a new cycle.');
  var prev = AUD.current;
  if (AUD.current) { var old = AUD.tracks[AUD.current]; if (old) { try { old.pause(); } catch (e) {} } AUD.current = null; }
  playTrack('time-descender');
  var ticks = 0;
  _timeDescenderInterval = setInterval(function() {
    if (!DS.enemy || !DS.enemy.isClock) { clearInterval(_timeDescenderInterval); _timeDescenderInterval = null; return; }
    if (ticks >= 3) {
      clearInterval(_timeDescenderInterval); _timeDescenderInterval = null;
      var td = AUD.tracks['time-descender']; if (td) { try { td.pause(); td.currentTime = 0; } catch (e) {} }
      AUD.current = null; playTrack(prev || battleTrack());
      addLog('⏱ The clock pauses. Attack now.');
      say('The clock pauses. Your turn. Attack precisely.');
      ['cbtn-attack', 'cbtn-defend', 'cbtn-heavy'].forEach(function(id) {
        var b = document.getElementById(id); if (b) { b.disabled = false; b.style.opacity = id === 'cbtn-heavy' ? '0.6' : '1'; }
      });
      DS._clockAttackWindow = true;
      setTimeout(function() { var a = document.getElementById('cbtn-attack'); if (a) a.focus(); }, 150);
      return;
    }
    ticks++;
    var dmg = rnd(18, 28); if (DS.defending) dmg = Math.max(1, Math.round(dmg * 0.5));
    DS.hp = Math.max(0, DS.hp - dmg); updatePlayerBar(); updateTopBar();
    sayLog('⏰ Tick ' + ticks + ' of 3. ' + dmg + ' damage. HP: ' + DS.hp + '/' + DS.maxHp + '.');
    if (DS.hp <= 0) { clearInterval(_timeDescenderInterval); _timeDescenderInterval = null; setTimeout(function() { handleDeath(); }, 400); }
  }, 5000);
}

(function clockRevive() {
  var orig = window.handleDeath;
  if (typeof orig !== 'function') return;
  window.handleDeath = handleDeath = function() {
    var clock = DS && DS.enemy && DS.enemy.isClock ? DS.enemy : null;
    var r = orig.apply(this, arguments);
    if (clock) {
      // Revives speak first; then, if you're standing in front of the same Clock, it starts over.
      setTimeout(function() {
        try { if (DS.hp > 0 && DS.enemy === clock && !DS._clockAttackWindow && !_timeDescenderInterval) timeDescenderNewCycle(); } catch (e) {}
      }, 2500);
    }
    return r;
  };
})();

// ── Shared gear: a resumed run catches up to saved copies that grew ──
function sharedGearSavedCopies() {
  var out = [];
  try { out = getGlobalInventory().slice(); } catch (e) {}
  ['dd_equipped_weapon', 'dd_equipped_armor'].forEach(function(k) {
    try { var it = JSON.parse(DDStore.getItem(k) || 'null'); if (it) out.push(it); } catch (e) {}
  });
  return out.filter(function(i) { return i && (i.type === 'weapon' || i.type === 'armor') && i.name; });
}
function sharedGearBest(item, saved) {
  var best = null;
  saved.forEach(function(s) {
    if (s.type === item.type && s.name === item.name && (s.level || 1) > ((best || item).level || 1)) best = s;
  });
  return best;
}
function sharedGearCatchUp() {
  var saved = sharedGearSavedCopies(), caught = [];
  if (!saved.length || !DS) return caught;
  (DS.inventory || []).forEach(function(it, i) {
    if (!it || (it.type !== 'weapon' && it.type !== 'armor')) return;
    var b = sharedGearBest(it, saved);
    if (b) { caught.push(it.name + ' level ' + (it.level || 1) + ' to ' + (b.level || 1)); DS.inventory[i] = JSON.parse(JSON.stringify(b)); }
  });
  var w = DS.equippedWeapon, bw = w ? sharedGearBest(w, saved) : null;
  if (bw) {
    var oldAtk = getWeaponAtk(w), newAtk = getWeaponAtk(bw);
    DS.atkBonus = Math.max(0, (DS.atkBonus || 0) - Math.floor((oldAtk[0] + oldAtk[1]) / 2) + Math.floor((newAtk[0] + newAtk[1]) / 2));
    DS.equippedWeapon = JSON.parse(JSON.stringify(bw)); DS.equippedWeaponAtk = newAtk;
    caught.push(bw.name + ' level ' + (w.level || 1) + ' to ' + (bw.level || 1));
  }
  var a = DS.equippedArmor, ba = a ? sharedGearBest(a, saved) : null;
  if (ba) {
    var oldDef = getArmorDef(a), newDef = getArmorDef(ba);
    DS.defBonus = Math.max(0, (DS.defBonus || 0) - oldDef + newDef);
    DS.equippedArmor = JSON.parse(JSON.stringify(ba)); DS.equippedArmorDef = newDef;
    caught.push(ba.name + ' level ' + (a.level || 1) + ' to ' + (ba.level || 1));
  }
  return caught;
}

(function sharedGearResume() {
  var orig = window.restoreMidRun;
  if (typeof orig !== 'function') return;
  window.restoreMidRun = restoreMidRun = function() {
    var r = orig.apply(this, arguments);
    try {
      var caught = sharedGearCatchUp();
      if (caught.length) {
        var line = '⚒ Your gear grew while this run waited: ' + caught.join(', ') + '.';
        addLog(line);
        setTimeout(function() { say(line); }, 3000);
        updateTopBar();
      }
    } catch (e) { console.warn('[shared gear] catch-up', e); }
    return r;
  };
})();

// ── Event monsters scale with the floor like every other enemy ──
// (the Siren and the Sunken Ship's monster came at their floor 1 strength).
function scaleEventEnemy(e) {
  if (!e || !DS) return e;
  var f = DS.floor || 1;
  var ng = DS.ngPlus ? (1.20 + ((CHARS[_charIdx] && CHARS[_charIdx].ngPlusCount || 1) - 1) * 0.05) : 1.0;
  if (DS.diff === 'Endless' && f > 10) ng *= 1 + Math.floor((f - 10) / 10) * 0.15;
  try { if (isVRPunishmentActive()) ng *= 1.50; } catch (x) {}
  try { var ev = getEventBonuses(); if (ev && ev.enemyMult) ng *= ev.enemyMult; } catch (x) {}
  var dc = DS.dailyChallenge === 'ironDay' ? 1.50 : 1.0;
  var lvl = DS.level || 1, lv = lvl > 1 ? 1 + (lvl - 1) * 0.08 : 1.0;
  e.hp = Math.round(e.hp * (1 + (f - 1) * 0.09) * ng * dc * lv);
  e.maxHp = e.hp;
  e.atk = [Math.round(e.atk[0] * (1 + (f - 1) * 0.06) * ng * lv), Math.round(e.atk[1] * (1 + (f - 1) * 0.06) * ng * lv)];
  return e;
}
