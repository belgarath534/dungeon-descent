// ════════════════════════════════════════════════════════════════════════════
// 12.5 — the equipped spirit fights in Endless Descent (AFKSpirit.swift in
// the apps; a player asked whether it helped down there. It didn't).
// Strikes, shells, armor, burns, weakening, Serpent Guard and kill healing
// work in Endless and Spire Beyond fights. Shops, gold and traps don't exist
// there, so the spirits that work with those bring Descent Points on kills.
// Hooks: js/48's afkPlusSkill (a fight starts), afkPlusHit (your hit),
// afkPlusHurt (its hit) and afkPlusRuby (a kill).
// ════════════════════════════════════════════════════════════════════════════

function afkSpiritNow() {
  if (typeof AFK === 'undefined' || !AFK.running) return null;
  var ch = CHARS[AFK.charIdx];
  var sp = ch && ch.lastSpirit ? getSpiritById(ch.lastSpirit) : null;
  if (!sp || (AFK.level || 1) < (sp.minLevel || 0)) return null;
  return sp;
}

// At the start of a fight: shells, armor, burns and weakening.
function afkSpiritStart(eMax) {
  var f = { shield: 0, burn: 0, burnTurns: 0, guardUp: false, defBonus: 0, weaken: 1, opening: 0 };
  var sp = afkSpiritNow(); if (!sp) return f;
  switch (sp.id) {
    case 'frost-sprite': f.weaken = 0.90; break;
    case 'stone-turtle': f.shield = 15; break;
    case 'inferno-hawk': f.burn = 8; f.burnTurns = 2; break;
    case 'crystal-serpent': f.burn = 8; f.burnTurns = 4; break;
    case 'ash-titan-spirit': f.burn = 8; f.burnTurns = 3; break;
    case 'glacial-wolf': f.defBonus = 4; break;
    case 'frost-sovereign-spirit': f.defBonus = 5; break;
    case 'shadow-stalker': f.weaken = 0.80; break;
    case 'grave-hound': f.weaken = 0.85; break;
    case 'medusa-spirit': f.guardUp = true; break;
    case 'birthday-spirit': f.opening = Math.max(1, Math.round((eMax || 0) * 0.10)); break;
  }
  return f;
}

// After your hit, while the enemy stands: the spirit strikes, burns, stuns or drains.
function afkSpiritAfterHit(pDmg, foeName, f) {
  var sp = afkSpiritNow(); if (!sp) return { dmg: 0, stun: false };
  var dmg = 0, stun = false;
  if (typeof sp.onAttack === 'function') {
    var s = 0; try { s = sp.onAttack(pDmg, foeName) || 0; } catch (e) {}
    if (s > 0) dmg += Math.max(1, Math.round(s));
  }
  if (f.burnTurns > 0) { dmg += f.burn; f.burnTurns--; }
  if (sp.id === 'thunder-moth' && Math.random() < 0.20) stun = true;
  if (sp.id === 'glacial-wolf' && Math.random() < 0.10) stun = true;
  if (sp.id === 'void-wraith' && typeof sp.onAttack === 'function') AFK.hp = Math.min(AFK.maxHp, AFK.hp + 8);
  return { dmg: dmg, stun: stun };
}

// When the enemy hits you: weakening, Serpent Guard, the Void Moth's wings, armor and shells.
function afkSpiritGuard(eDmg, f) {
  var sp = afkSpiritNow();
  if (!sp || !(eDmg > 0)) return eDmg;
  if (f.weaken !== 1) eDmg = Math.max(1, Math.round((eDmg + (AFK.def || 0)) * f.weaken) - (AFK.def || 0));
  if (f.guardUp) { f.guardUp = false; return 0; }
  if (sp.id === 'void-moth' && Math.random() < 0.15) return 0;
  var d = Math.max(0, eDmg - f.defBonus);
  if (f.shield > 0) { var soak = Math.min(f.shield, d); f.shield -= soak; d -= soak; }
  return d;
}

// A kill: healing spirits heal; gold and shop spirits bring Descent Points.
function afkSpiritKill() {
  var sp = afkSpiritNow(); if (!sp) return 0;
  switch (sp.id) {
    case 'ash-phoenix': AFK.hp = Math.min(AFK.maxHp, AFK.hp + 12); break;
    case 'death-knight-spirit': AFK.hp = Math.min(AFK.maxHp, AFK.hp + 5); break;
    case 'easter-bunny': if (Math.random() < 0.20) AFK.hp = Math.min(AFK.maxHp, AFK.hp + 10); break;
    case 'shadow-crow': case 'market-sprite': return 1;
    case 'the-lantern': return 2;
  }
  return 0;
}

(function endlessSpiritHooks() {
  var fight = null, foe = '';
  var oSkill = window.afkPlusSkill;
  if (typeof oSkill === 'function') {
    window.afkPlusSkill = afkPlusSkill = function(name, eMax) {
      var r = oSkill.apply(this, arguments) || 0;
      foe = name || '';
      fight = afkSpiritStart(eMax);
      if (fight.opening) { r += fight.opening; afkLog('🎂 Your spirit opens the fight: ' + fight.opening + ' damage.', '#aaddff'); }
      return r;
    };
  }
  var oHit = window.afkPlusHit;
  if (typeof oHit === 'function') {
    window.afkPlusHit = afkPlusHit = function(pDmg, name, eHp) {
      var h = oHit.apply(this, arguments);
      try {
        if (fight && h && h.dmg > 0 && eHp - h.dmg > 0) {
          var s = afkSpiritAfterHit(h.dmg, name, fight);
          if (s.dmg > 0) h.dmg += Math.min(s.dmg, Math.max(0, eHp - h.dmg));
          if (s.stun) h.stun = true;
        }
      } catch (e) {}
      return h;
    };
  }
  var oHurt = window.afkPlusHurt;
  if (typeof oHurt === 'function') {
    window.afkPlusHurt = afkPlusHurt = function(eDmg) {
      try { if (fight) eDmg = afkSpiritGuard(eDmg, fight); } catch (e) {}
      return oHurt.call(this, eDmg);
    };
  }
  var oRuby = window.afkPlusRuby;
  if (typeof oRuby === 'function') {
    window.afkPlusRuby = afkPlusRuby = function() {
      var r = oRuby.apply(this, arguments);
      try { var pts = afkSpiritKill(); if (pts > 0) AFK.points += pts; } catch (e) {}
      fight = null;
      return r;
    };
  }
  // The run's opening line.
  var oStart = window.startAFKRun;
  window.startAFKRun = startAFKRun = function() {
    var r = oStart.apply(this, arguments);
    try {
      if (!AFK.running) return r;
      var ch = CHARS[AFK.charIdx], sp = ch && ch.lastSpirit ? getSpiritById(ch.lastSpirit) : null;
      if (sp) afkLog((AFK.level || 1) >= (sp.minLevel || 0) ? sp.icon + ' ' + sp.name + ' descends with you. ' + (sp.ability || '') : sp.icon + ' ' + sp.name + ' sleeps until level ' + sp.minLevel + '.', '#aaddff');
    } catch (e) {}
    return r;
  };
})();
