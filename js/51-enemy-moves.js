//═════════════════
// 12.5: STRONGER BOSSES AND ENEMIES (EnemyMoves.swift, the same as the apps)
//═════════════════
// Bosses fight with a rotation: three moves picked for each boss (four on
// Nightmare and harder), then a big hit it warns you about one turn ahead.
// On the warning turn it gathers power instead of attacking; defend on the
// next turn and you brace against most of it. A boss uses a move every other
// turn, every turn below half health, and is enraged once below 30%.
// Enemies with no move of their own get one that fits them (fire, frost,
// poison, the dead, beasts, or a fighter's Guard Break), a quarter of the time.

var EM_MOVES = ['Crushing Blow','Toxic Claws','Dark Rally','Mind Spike','Flurry','War Cry','Stone Shield','Summon','Silence','Plunder'];
var EM_BIG_HITS = ['Cataclysm','Doom Strike','Annihilation','Final Verdict'];
var EM_BIG_HIT_MULT = 2.2;
var EM_NORMAL_CHANCE = 0.25;
// The dungeons' enemies with no move of their own (as the apps decide it).
var EM_NEEDS_MOVE = {};
["Abyssal Hunter","Ancient Death Knight","Ancient Dryad","Archon of Ash","Ash Titan","Bark Ghoul","Brine Golem","Corrupted Chimera","Crypt Champion","Cursed Dryad","Cursed Rabbit","Cursed Wolf","Drowned Paladin","Forest Shade","Forest Wraith","Glacier Warden","Hollow Branch","Leviathan Scout","Null Sovereign","Pale Drifter","Root Crawler","Root Golem","Ruin Gull","Shore Rat","The Branded One","The Deep Archivist","The Eternal Warden","The First Fear","The Forest Itself","The Frost Sovereign","The Head Archivist","The Hollow Architect","The Hollow Echo","The Hollow Patriarch","The Infernal Warden","The One That Watches","The Pale Leviathan","The Shapeless","The Séance Master","The Undying Flame","The Witch's Echo","Thorn Wisp","Thornwood Knight","Vel Ashara Chosen","Vine Shade","Void Champion","Void Colossus","Witch's Familiar"].forEach(function(n) { EM_NEEDS_MOVE[n] = true; });

// A stable number from a name, the same as the apps'.
function emSeed(name) {
  var s = 0;
  for (var ch of String(name)) s = (s * 31 + ch.codePointAt(0)) & 0x7fffffff;
  return s;
}
function emMoveCount() { return ['Nightmare','Insane','Impossible'].indexOf(DS.diff) !== -1 ? 4 : 3; }
// The boss's moves, always the same for the same boss.
function emBossMoves(name, count) {
  var pool = EM_MOVES.map(function(_, i) { return i; }), s = emSeed(name), out = [];
  for (var i = 0; i < (count || 3); i++) { out.push(pool.splice(s % pool.length, 1)[0]); s = Math.floor(s / 7) + 13; }
  return out;
}
function emBigHitName(name) { return EM_BIG_HITS[emSeed(name) % EM_BIG_HITS.length]; }
function emImmune() { return !!(DS._debuffImmune || (DS.golemRace && ACCESS.classTraits)); }
function emPoison(dmg, turns, name) {
  var p = DS.trapDoT;
  DS.trapDoT = { dmg: Math.max(dmg, p && p.turns > 0 ? p.dmg : 0), turns: Math.max(turns, p && p.turns > 0 ? p.turns : 0), name: name };
}
function emAvg(e) { return Math.max(1, (e.atk[0] + e.atk[1]) / 2); }

// The boss's turn in its rotation. m: { mult, extra, ignoreDef, skip }.
// Returns true when it used a move (its old chance-based special doesn't roll).
function emBossTurn(e, m, log) {
  if (!e.isBoss) return false;
  var big = emBigHitName(e.name);
  if (e._emWindup) {
    e._emWindup = false;
    if (DS.defending) log.push('🛡️ ' + e.name + ' unleashes ' + big + '! You braced in time and weather most of it.');
    else { m.mult *= EM_BIG_HIT_MULT; m.ignoreDef = true; log.push('💥 ' + e.name + ' unleashes ' + big + '! It smashes through your guard.'); }
    return true;
  }
  if (e._emMinion > 0) { e._emMinion--; m.extra += Math.max(2, Math.floor(e.atk[1] / 3)); log.push('Its minion attacks too.'); }
  if (!e._emEnraged && e.hp * 10 < e.maxHp * 3) {
    e._emEnraged = true;
    var lo = Math.round(e.atk[0] * 1.25), hi = Math.round(e.atk[1] * 1.25);
    e.atk = [lo, Math.max(lo, hi)];
    log.push('😡 ' + e.name + ' is enraged! Its attacks hit 25% harder for the rest of the fight.');
  }
  var desperate = e.hp * 2 < e.maxHp;
  if (!desperate && e._emTurns % 2 !== 0) return false;
  var step = e._emStep || 0;
  e._emStep = step + 1;
  var moves = emBossMoves(e.name, emMoveCount());
  var cycle = moves.length + 1;
  if (step % cycle === moves.length) {
    e._emWindup = true; m.skip = true;
    log.push('⚠️ ' + e.name + ' gathers its power for ' + big + '. Defend next turn to brace against it!');
    return true;
  }
  var move = moves[step % cycle];
  switch (move) {
    case 0: m.ignoreDef = true; m.mult *= 1.2; log.push('⚡ ' + e.name + ' uses Crushing Blow! It ignores your defense.'); break;
    case 1:
      var bleed = Math.max(4, Math.round(DS.maxHp * 0.04));
      if (emImmune()) log.push('⚡ ' + e.name + " uses Toxic Claws, but the poison can't touch you.");
      else { emPoison(bleed, 3, '☠️ Toxic Claws'); log.push('⚡ ' + e.name + ' uses Toxic Claws! You are poisoned for ' + bleed + ' a turn for 3 turns.'); }
      break;
    case 2:
      var heal = Math.max(1, Math.round(e.maxHp * 0.06));
      e.hp = Math.min(e.maxHp, e.hp + heal); updateEnemyBar();
      log.push('⚡ ' + e.name + ' uses Dark Rally and recovers ' + heal + ' HP.'); break;
    case 3:
      var drain = Math.min(DS.sp, 12); DS.sp -= drain; updateXPBar();
      log.push('⚡ ' + e.name + ' uses Mind Spike! You lose ' + drain + ' SP.'); break;
    case 4: m.extra += rnd(e.atk[0], e.atk[1]); log.push('⚡ ' + e.name + ' uses Flurry and strikes twice!'); break;
    case 5:
      if ((e._emWarCries || 0) < 2) {
        e._emWarCries = (e._emWarCries || 0) + 1;
        var wl = Math.round(e.atk[0] * 1.1), wh = Math.round(e.atk[1] * 1.1);
        e.atk = [wl, Math.max(wl, wh)];
        log.push('⚡ ' + e.name + ' lets out a War Cry! Its attacks grow stronger for the rest of the fight.');
      } else { m.mult *= 1.3; log.push('⚡ ' + e.name + ' roars and strikes harder!'); }
      break;
    case 6: e._emGuard = true; log.push('⚡ ' + e.name + ' uses Stone Shield! It will block your next hit.'); break;
    case 7: e._emMinion = 3; log.push('⚡ ' + e.name + ' uses Summon and calls a minion! It will attack alongside it for 3 turns.'); break;
    case 8: DS._emSilenced = true; log.push('⚡ ' + e.name + " uses Silence! You can't use skills on your next turn."); break;
    case 9:
      var n = Math.min(DS.gold || 0, Math.max(10, Math.floor((DS.gold || 0) / 20)));
      if (n > 0 && spendGlobalGold(n)) { DS.gold = getGlobalGold(); e._emPlundered = (e._emPlundered || 0) + n; log.push('⚡ ' + e.name + ' uses Plunder and steals ' + n + ' gold! Defeat it to get it back.'); }
      else log.push('⚡ ' + e.name + ' tries to Plunder you, but your purse is empty.');
      break;
  }
  return true;
}

var EM_KINDS = [
  ['fire', ['fire','flame','ember','infernal','lava','magma','ash','burn','imp','hell','inferno','cinder','scorch','blaze','pyre','smoke','salamander','phoenix','brimstone','molten','demon','sun']],
  ['frost', ['frost','ice','snow','blizzard','cold','frozen','glacier','rime','yeti','winter','hail','chill','tundra']],
  ['poison', ['spider','rat','snake','serpent','toxic','venom','spore','slime','plague','rot','bog','swamp','scorpion','fung','mold','moss','leech','eel','jelly','ooze','blight','thorn','vine','root','beetle','wasp','centipede','worm','toad']],
  ['dead', ['skeleton','ghost','wraith','shade','ghoul','zombie','lich','specter','spectre','bone','banshee','phantom','revenant','soul','spirit','mummy','crypt','grave','corpse','undead','shadow','void','echo','hollow','doll','wisp','haunt','drowned']],
  ['beast', ['wolf','bear','hound','beast','boar','cat','bat','harpy','griffin','gryphon','drake','wyrm','dragon','troll','ogre','golem','giant','brute','colossus','crab','shark','kraken','stalker','lurker','hydra','horror','behemoth','gargoyle','raven','crow','owl','hawk','eagle']]
];
function emKind(name) {
  var n = String(name).toLowerCase();
  for (var i = 0; i < EM_KINDS.length; i++) if (EM_KINDS[i][1].some(function(w) { return n.indexOf(w) !== -1; })) return EM_KINDS[i][0];
  return 'fighter';
}
function emNeedsMove(e) { return !e.isBoss && !!EM_NEEDS_MOVE[e.name] && !(typeof ENEMY_SPECIALS !== 'undefined' && ENEMY_SPECIALS[e.name]); }

// A normal enemy's move, a quarter of the time.
function emNormalTurn(e, m, log) {
  if (!emNeedsMove(e) || Math.random() >= EM_NORMAL_CHANCE) return false;
  var dot = Math.max(3, Math.floor(e.atk[1] / 4));
  switch (emKind(e.name)) {
    case 'fire':
      if (emImmune()) log.push('⚡ ' + e.name + ' uses Searing Strike!');
      else { emPoison(dot, 2, '🔥 Searing Strike'); log.push('⚡ ' + e.name + ' uses Searing Strike! You burn for ' + dot + ' a turn for 2 turns.'); }
      break;
    case 'frost':
      var drain = Math.min(DS.sp, 6); DS.sp -= drain; updateXPBar();
      log.push('⚡ ' + e.name + ' uses Frostbite! The cold steals ' + drain + ' SP.'); break;
    case 'poison':
      if (emImmune()) log.push('⚡ ' + e.name + ' uses Venom Bite!');
      else { emPoison(dot, 3, '☠️ Venom Bite'); log.push('⚡ ' + e.name + ' uses Venom Bite! You are poisoned for ' + dot + ' a turn for 3 turns.'); }
      break;
    case 'dead':
      var heal = Math.max(2, Math.round(e.maxHp * 0.08));
      e.hp = Math.min(e.maxHp, e.hp + heal); updateEnemyBar();
      log.push('⚡ ' + e.name + ' uses Soul Siphon and heals ' + heal + ' HP.'); break;
    case 'beast': m.mult *= 1.5; log.push('⚡ ' + e.name + ' uses Savage Blow!'); break;
    default: m.ignoreDef = true; log.push('⚡ ' + e.name + ' uses Guard Break! It ignores your defense.');
  }
  return true;
}

(function enemyMoves125() {
  // The enemy's turn (after an attack or a skill): its move, if it has one.
  var origTurn = window.fxEnemyTurn;
  window.fxEnemyTurn = fxEnemyTurn = function(e, fromAttack) {
    DS._emSilenced = false; // a Silence lasts the one turn it was cast before
    var r = origTurn.apply(this, arguments);
    if (!e || r === 'dead' || !r || r.skip || e.hp <= 0 || (typeof _multiCombatActive !== 'undefined' && _multiCombatActive)) return r;
    e._emTurns = (e._emTurns || 0) + 1;
    e._emMoved = false; e._emIgnoreDef = false;
    var m = { mult: 1, extra: 0, ignoreDef: false, skip: false }, log = [];
    if (emBossTurn(e, m, log) || emNormalTurn(e, m, log)) e._emMoved = true;
    log.forEach(function(l) { addLog(l); });
    if (log.length) say(log.join(' '));
    if (m.skip) { r.skip = true; return r; }
    var mult = m.mult * (1 + m.extra / emAvg(e));
    // The skill path has no defense-piercing flag: a pierce counts as a quarter more.
    if (m.ignoreDef && !fromAttack) mult *= 1.25;
    r.mult = (r.mult || 1) * mult;
    e._emIgnoreDef = m.ignoreDef && !!fromAttack;
    return r;
  };
  // A boss that used a move doesn't roll its old special too; a pierce ignores defense.
  var origSpecial = window.checkEnemySpecial;
  window.checkEnemySpecial = checkEnemySpecial = function(e, rawDmg) {
    var res = e && e._emMoved ? { dmg: rawDmg, skipPlayer: false } : origSpecial.apply(this, arguments);
    if (e && e._emIgnoreDef) { e._emIgnoreDef = false; res.ignoreDef = true; }
    return res;
  };
  // Stone Shield blocks your next hit, and shatters.
  var origOnHit = window.applyEnemyMechanicsOnHit;
  window.applyEnemyMechanicsOnHit = applyEnemyMechanicsOnHit = function(e, dmg) {
    if (e && e._emGuard && dmg > 0) {
      e._emGuard = false;
      addLog('🛡️ ' + e.name + "'s Stone Shield blocks your hit, and shatters.");
      return 0;
    }
    return origOnHit.apply(this, arguments);
  };
  var origRun = window.runSkillSpec;
  window.runSkillSpec = runSkillSpec = function(skill, e) {
    var r = origRun.apply(this, arguments);
    if (r && e && e._emGuard && r.dmg > 0) {
      e._emGuard = false; r.dmg = 0;
      r.msg += ' ' + e.name + "'s Stone Shield blocks it, and shatters.";
    }
    return r;
  };
  // Silenced: no skills this turn.
  var origUse = window.useSkill;
  window.useSkill = useSkill = function() {
    if (DS._emSilenced && DS.inCombat) { say("You're silenced. You can't use skills this turn. Attack or defend."); return; }
    return origUse.apply(this, arguments);
  };
  // A boss gives back the gold it stole.
  var origDead = window.enemyDead;
  window.enemyDead = enemyDead = function() {
    var e = DS.enemy;
    if (e && e._emPlundered > 0) {
      var p = e._emPlundered; e._emPlundered = 0;
      addGlobalGold(p); DS.gold = getGlobalGold();
      addLog('💰 You take back the ' + p + ' gold ' + e.name + ' stole.');
    }
    return origDead.apply(this, arguments);
  };
})();
