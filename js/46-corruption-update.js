//═════════════════
// THE CORRUPTION UPDATE (12.4, the same rules as the apps)
//═════════════════
// Damage types, enemies weak or strong to them, corruption as a weapon (and
// your own Darkness), enchantments, the Enchanter's Sanctum and Rubies.
// Numbers and words are the same as DungeonCore (DamageTypes.swift,
// CorruptionDamage.swift, Enchantments.swift). The game never says "super
// effective": the number shows it.

//── Damage types ──────────────────────────────────────────────────────────
var CU_TYPES = ['physical','fire','ice','storm','poison','holy','arcane','corruption'];
var CU_ICON = { physical:'⚔️', fire:'🔥', ice:'❄️', storm:'⚡', poison:'☠️', holy:'✨', arcane:'🔮', corruption:'🌑' };
var CU_VERY_WEAK = 2.5, CU_WEAK = 1.75, CU_RESISTS = 0.5, CU_SLIGHTLY = 0.75, CU_IMMUNE = 0, CU_ABSORBS = -0.5;

var CU_SKILL_WORDS = [
  ['corruption', ['corrupt','void','shadow','curse','cursed','hex','abyss','abyssal','soul','souls','dark','darkness','doom','necrotic','necro','unholy','lich','lichform','corpse','death','decay','nightmare','apocalypse']],
  ['holy', ['holy','divine','smite','radiant','sacred','light','prayer','judgment','judgement','blessed','blessing','consecrat','heaven','celestial','sanctified']],
  ['fire', ['fire','flame','flames','burn','burning','burns','ember','embers','inferno','blaze','blazing','ash','magma','pyre','scorch','immolat','molten','fireball','soulfire']],
  ['ice', ['ice','icy','frost','freeze','frozen','freezing','cold','glacier','glacial','snow','rime','blizzard','chill']],
  ['storm', ['storm','lightning','thunder','shock','tempest','wind','winds','tornado','gale','static','zap','cyclone','tesla','electric','thunderstrike']],
  ['poison', ['poison','poisoned','venom','venomous','toxic','toxin','plague','blight','acid','spore','spores','rot','flask','miasma']],
  ['arcane', ['arcane','mana','spell','rune','runes','time','astral','mystic','ether','aether','chrono','temporal','magic','missile']]
];
var CU_SKILL_OVERRIDES = {
  'soulfire':'fire','blood rage':'physical','shadow step':'physical','shadow strike':'physical','light step':'physical',
  'time out':'arcane','deadly poison':'poison','backstab':'physical','soul surge':'arcane','explosive flask':'fire',
  'crimson storm':'physical','crimson nova':'physical','rapid fire':'physical','rain of arrows':'physical','mana burn':'arcane',
  'fever dream':'poison','moonfire':'holy','sunfire':'holy','steam vent':'fire','death from afar':'physical',
  "hunter's end":'physical','remedy':'physical','black death':'poison'
};
var CU_WHOLE = ['light','ash','time','rot','hex','cold','dark','soul','spell','rune','wind','ice','static','doom','death','decay','lich'];

function cuWords(text) { return String(text || '').toLowerCase().split(/[^a-z\-]+/).filter(Boolean); }
function cuMatches(words, keys) {
  return keys.some(function(k) {
    return CU_WHOLE.indexOf(k) !== -1 ? words.indexOf(k) !== -1 : words.some(function(w) { return w.indexOf(k) === 0; });
  });
}
function cuSkillType(skill) {
  if (!skill) return 'physical';
  var name = String(skill.name || '').toLowerCase();
  if (CU_SKILL_OVERRIDES[name]) return CU_SKILL_OVERRIDES[name];
  var n = cuWords(name), d = cuWords(skill.desc);
  for (var i = 0; i < CU_SKILL_WORDS.length; i++) if (cuMatches(n, CU_SKILL_WORDS[i][1])) return CU_SKILL_WORDS[i][0];
  for (var j = 0; j < CU_SKILL_WORDS.length; j++) if (cuMatches(d, CU_SKILL_WORDS[j][1])) return CU_SKILL_WORDS[j][0];
  return 'physical';
}

//── What an enemy is weak or strong to ────────────────────────────────────
var CU_BOSSES = {
  'malachar the undying': { holy:CU_VERY_WEAK, corruption:CU_RESISTS, poison:CU_RESISTS },
  'malchar reborn': { holy:CU_VERY_WEAK, corruption:CU_RESISTS, fire:CU_RESISTS },
  'queen verdana': { fire:CU_WEAK, poison:CU_RESISTS },
  'the root mother': { fire:CU_WEAK, poison:CU_RESISTS },
  'the witch who remains': { holy:CU_WEAK, corruption:CU_RESISTS },
  'the howling alpha': { fire:CU_WEAK, poison:CU_WEAK },
  'the time eater': { arcane:CU_WEAK, physical:0.75, fire:0.75, ice:0.75, storm:0.75, poison:0.75, holy:0.75, corruption:0.75 },
  'the void reaper': { holy:CU_WEAK, corruption:CU_ABSORBS },
  'the shapeshifter': {},
  'the echo': { holy:CU_WEAK, physical:CU_SLIGHTLY },
  'the house itself': { fire:CU_WEAK, holy:CU_WEAK, physical:CU_RESISTS },
  'leviathan of the deep': { storm:CU_WEAK, fire:CU_RESISTS },
  'the leviathan': { storm:CU_WEAK, fire:CU_RESISTS, ice:CU_RESISTS },
  'the leviathan eye': { storm:CU_VERY_WEAK, fire:CU_RESISTS },
  'the drowned god': { storm:CU_WEAK, holy:CU_WEAK, fire:CU_RESISTS }
};
var CU_NAME_RULES = [
  [['void','shadow','abyss','umbral','null','rift','hollow-born'], { holy:CU_WEAK, corruption:CU_ABSORBS }],
  [['angel','saint','priest','seraph','holy','paladin','abbot','choir','templar','cleric','nun'], { corruption:CU_VERY_WEAK, holy:CU_RESISTS }],
  [['frost','ice','icy','snow','glacier','glacial','rime','frozen','winter','khyros','yeti','blizzard'], { fire:CU_WEAK, ice:CU_IMMUNE }],
  [['flame','fire','ember','ash','ashen','magma','infernal','cinder','pyre','pyrax','scorching','burning','molten','lava','salamander','imp'], { ice:CU_WEAK, fire:CU_IMMUNE }],
  [['storm','thunder','lightning','sky','wind','gale','tempest','harpy'], { ice:CU_WEAK, storm:CU_RESISTS }],
  [['drowned','tide','deep','leviathan','kraken','eel','siren','water','sunken','abyssal'], { storm:CU_WEAK, fire:CU_RESISTS }],
  [['plant','vine','thorn','bloom','root','fig','moss','spore','fungal','mushroom','briar','bramble','flower','blossom','treant','pollen','verdant'], { fire:CU_WEAK, poison:CU_RESISTS }],
  [['golem','construct','armored','armoured','stone','iron','colossus','statue','gargoyle','sentinel','engine','siege'], { physical:CU_RESISTS, storm:CU_WEAK }],
  [['skeleton','bone','bones','skull','lich','zombie','ghoul','corpse','revenant','wight','mummy','undying','deathless','grave'], { holy:CU_WEAK, poison:CU_IMMUNE, ice:CU_RESISTS }],
  [['ghost','wraith','spirit','phantom','specter','spectre','banshee','shade','wisp','haunt','poltergeist','apparition'], { holy:CU_WEAK, physical:CU_SLIGHTLY }],
  [['demon','devil','fiend','hellhound','succubus'], { holy:CU_WEAK, fire:CU_RESISTS }],
  [['wolf','spider','rat','bat','boar','bear','beast','hound','serpent','snake','swarm','crawler','scorpion','beetle','worm'], { fire:CU_WEAK, poison:CU_WEAK }]
];
var CU_TYPE_RULES = {
  undead: { holy:CU_WEAK, poison:CU_IMMUNE, ice:CU_RESISTS },
  spirit: { holy:CU_WEAK, physical:CU_SLIGHTLY },
  beast: { fire:CU_WEAK, poison:CU_WEAK },
  demon: { holy:CU_WEAK, fire:CU_RESISTS },
  elemental: { storm:CU_WEAK }
};
var CU_DUNGEON_RULES = {
  'The Ashbound Wastes': { fire:CU_RESISTS, ice:CU_WEAK },
  'The Infernal Descent': { fire:CU_RESISTS, ice:CU_WEAK },
  'Frosthold Abyss': { ice:CU_RESISTS, fire:CU_WEAK },
  'The Sunken Archives': { storm:CU_WEAK },
  'The Abyssal Deep': { storm:CU_WEAK, holy:CU_WEAK },
  'The Shadow World': { holy:CU_WEAK },
  'The Hollow': { holy:CU_WEAK },
  'The Whispering Forest': { fire:CU_WEAK },
  'The Sky Ruins': { fire:CU_WEAK, poison:CU_RESISTS },
  'Crypt of Malachar': { holy:CU_WEAK }
};

function cuBaseName(n) {
  n = String(n || '');
  var prefixes = ['Cursed ','Elite ','Ancient ','Enraged ','Corrupted '];
  for (var i = 0; i < prefixes.length; i++) if (n.indexOf(prefixes[i]) === 0) return n.slice(prefixes[i].length);
  return n;
}
var _cuCreatureTypes = null;
function cuCreatureType(name) {
  if (!_cuCreatureTypes) {
    _cuCreatureTypes = {};
    try {
      Object.keys(window).forEach(function(k) {
        var v; try { v = window[k]; } catch (e) { return; }
        if (Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object' && v[0].enemyType && v[0].name) {
          v.forEach(function(b) { if (b && b.name && b.enemyType) _cuCreatureTypes[b.name.toLowerCase()] = b.enemyType; });
        }
      });
      if (typeof BESTIARY_DATA !== 'undefined') BESTIARY_DATA.forEach(function(b) { if (b.name && b.enemyType) _cuCreatureTypes[b.name.toLowerCase()] = b.enemyType; });
    } catch (e) { console.warn('[corruption update] creature types', e); }
  }
  return _cuCreatureTypes[String(name || '').toLowerCase()] || null;
}
function cuGuard(a) {
  var out = {}; for (var k in a) out[k] = a[k];
  if (out.physical !== undefined && out.physical < CU_RESISTS) out.physical = CU_RESISTS;
  var seen = false;
  CU_TYPES.forEach(function(t) { if (out[t] === CU_IMMUNE) { if (seen) out[t] = CU_RESISTS; seen = true; } });
  return out;
}
function cuAffinities(e) {
  var name = cuBaseName(e && e.name), low = name.toLowerCase();
  if (CU_BOSSES[low]) return cuGuard(CU_BOSSES[low]);
  var out = {};
  function fill(a) { for (var t in a) if (out[t] === undefined) out[t] = a[t]; }
  var w = cuWords(name);
  CU_NAME_RULES.forEach(function(r) { if (cuMatches(w, r[0])) fill(r[1]); });
  var ct = (e && e.enemyType) || cuCreatureType(name);
  if (ct && CU_TYPE_RULES[ct]) fill(CU_TYPE_RULES[ct]);
  var dr = CU_DUNGEON_RULES[DS && DS.dungeon]; if (dr) fill(dr);
  return cuGuard(out);
}
function cuMult(type, e) { var a = cuAffinities(e); return a[type] === undefined ? 1 : a[type]; }

//── What you have learned (the Bestiary's memory) ─────────────────────────
function cuLearned() { return _jsonParseSafe(DDStore.getItem('dd_learned_affinities'), '{}'); }
function cuLearn(e, type, m) {
  var all = cuLearned(), key = cuBaseName(e.name);
  all[key] = all[key] || {};
  if (all[key][type] !== undefined) return;
  all[key][type] = m;
  DDStore.setItem('dd_learned_affinities', JSON.stringify(all));
}
function cuDescribe(l) {
  function names(f) { return CU_TYPES.filter(function(t) { return l[t] !== undefined && f(l[t]); }).map(function(t) { return CU_ICON[t] + ' ' + t.charAt(0).toUpperCase() + t.slice(1); }); }
  var parts = [], vw = names(function(m) { return m >= CU_VERY_WEAK; }), w = names(function(m) { return m > 1 && m < CU_VERY_WEAK; });
  var r = names(function(m) { return m > 0 && m < 1; }), i = names(function(m) { return m === 0; }), a = names(function(m) { return m < 0; });
  if (vw.length) parts.push('Very weak to ' + vw.join(', '));
  if (w.length) parts.push('Weak to ' + w.join(', '));
  if (r.length) parts.push('Resists ' + r.join(', '));
  if (i.length) parts.push('Immune to ' + i.join(', '));
  if (a.length) parts.push('Absorbs ' + a.join(', '));
  return parts.join(' · ');
}
function cuScholarCount() {
  var all = cuLearned(), n = 0;
  for (var k in all) { for (var t in all[k]) if (all[k][t] > 1) { n++; break; } }
  return n;
}

//── Rubies ────────────────────────────────────────────────────────────────
function getRubies() { var v = parseInt(DDStore.getItem('dd_rubies') || '0', 10); return isNaN(v) ? 0 : Math.max(0, v); }
function setRubies(n) { DDStore.setItem('dd_rubies', String(Math.max(0, Math.floor(n)))); try { cuUpdateRubyDisplay(); } catch (e) {} }
function addRubies(n) { if (n > 0) setRubies(getRubies() + n); }
function spendRubies(n) { if (getRubies() < n) return false; setRubies(getRubies() - n); return true; }
function cuUpdateRubyDisplay() {
  var el = document.getElementById('cu-ruby-display');
  if (el) el.textContent = '♦️ ' + getRubies() + ' Rubies';
}
function cuBossRubies(diff) {
  return { Wanderer:1, Ironblood:1, Condemned:2, Forsaken:2, Nightmare:3, Insane:3, Impossible:5 }[diff] || 1;
}

//── Enchantments ──────────────────────────────────────────────────────────
var CU_ENCHANTS = [
  { id:'staggering-blow', name:'Staggering Blow', icon:'💫', slot:'weapon', desc:'20% chance the enemy reels: it loses its next attack and takes 25% extra impact damage.', cost:1500, cur:'gold' },
  { id:'emberbrand', name:'Emberbrand', icon:'🔥', slot:'weapon', desc:'Your attacks become Fire. 25% chance to set the enemy burning for 3 turns.', cost:2000, cur:'gold', type:'fire' },
  { id:'rimebite', name:'Rimebite', icon:'❄️', slot:'weapon', desc:'Your attacks become Ice. 20% chance to slow the enemy so it skips a turn.', cost:2000, cur:'gold', type:'ice' },
  { id:'stormcall', name:'Stormcall', icon:'⚡', slot:'weapon', desc:'Your attacks become Storm. 15% chance a bolt jumps for 50% more damage.', cost:2000, cur:'gold', type:'storm' },
  { id:'venomkiss', name:'Venomkiss', icon:'☠️', slot:'weapon', desc:'Your attacks become Poison. Each hit adds poison that hurts the enemy every turn, stacking up to 5.', cost:2000, cur:'gold', type:'poison' },
  { id:'hallowed', name:'Hallowed', icon:'✨', slot:'weapon', desc:'Your attacks become Holy. Deadly against the undead, spirits and demons.', cost:12, cur:'diamonds', type:'holy' },
  { id:'bloodthirst', name:'Bloodthirst', icon:'🩸', slot:'weapon', desc:'Heals you for 12% of the damage you deal.', cost:15, cur:'diamonds' },
  { id:'sundering', name:'Sundering', icon:'🪓', slot:'weapon', desc:'Each hit makes the enemy take 6% more damage, up to 30%.', cost:18, cur:'diamonds' },
  { id:'twinstrike', name:'Twinstrike', icon:'⚔️', slot:'weapon', desc:'15% chance to strike twice.', cost:20, cur:'diamonds' },
  { id:'executioner', name:'Executioner', icon:'🪦', slot:'weapon', desc:'Two and a half times the damage to enemies below 20% of their health.', cost:8, cur:'rubies' },
  { id:'corrupting', name:'Corrupting', icon:'🌑', slot:'weapon', desc:"Your attacks become Corruption: each hit fills the enemy's corruption meter, and builds your Darkness.", cost:12, cur:'rubies', type:'corruption' },
  { id:'briarguard', name:'Briarguard', icon:'🌿', slot:'armor', desc:'Enemies who hit you take 20% of the damage back.', cost:1800, cur:'gold' },
  { id:'warding-fire', name:'Warding (Fire)', icon:'🛡️', slot:'armor', desc:"Fire creatures' attacks hurt you 50% less.", cost:2200, cur:'gold', wards:'fire' },
  { id:'warding-ice', name:'Warding (Ice)', icon:'🛡️', slot:'armor', desc:"Ice creatures' attacks hurt you 50% less.", cost:2200, cur:'gold', wards:'ice' },
  { id:'warding-storm', name:'Warding (Storm)', icon:'🛡️', slot:'armor', desc:"Storm creatures' attacks hurt you 50% less.", cost:2200, cur:'gold', wards:'storm' },
  { id:'warding-poison', name:'Warding (Poison)', icon:'🛡️', slot:'armor', desc:"Poisonous creatures' attacks hurt you 50% less.", cost:2200, cur:'gold', wards:'poison' },
  { id:'warding-corruption', name:'Warding (Corruption)', icon:'🛡️', slot:'armor', desc:"Void creatures' attacks hurt you 50% less.", cost:2200, cur:'gold', wards:'corruption' },
  { id:'second-wind', name:'Second Wind', icon:'🌬️', slot:'armor', desc:'Once a fight, when you drop below 25% health, you heal 30%.', cost:15, cur:'diamonds' },
  { id:'clearmind', name:'Clearmind', icon:'🧘', slot:'armor', desc:'Your Darkness builds half as fast.', cost:6, cur:'rubies' }
];
var CU_REMOVE_COST = 300;
function cuKind(id) { return CU_ENCHANTS.filter(function(k) { return k.id === id; })[0] || null; }
function cuList(item) { return item && Array.isArray(item.enchants) ? item.enchants.filter(function(id) { return !!cuKind(id); }) : []; }
function cuRarityIndex(item) { var i = ['common','uncommon','rare','epic','legendary','mythic'].indexOf(item && item.rarity); return i < 0 ? 0 : i; }
function cuSlots(item) { var r = cuRarityIndex(item); return r >= 4 ? 3 : r >= 2 ? 2 : 1; }
function cuSlotOf(item) { return item && item.type === 'weapon' ? 'weapon' : item && item.type === 'armor' ? 'armor' : null; }
function cuPrice(k) { return k.cost + (k.cur === 'gold' ? ' gold' : k.cur === 'diamonds' ? ' diamonds' : ' Rubies'); }
function cuBalance(cur) { return cur === 'gold' ? getGlobalGold() : cur === 'diamonds' ? getDiamonds() : getRubies(); }
function cuSpend(cur, n) { return cur === 'gold' ? spendGlobalGold(n) : cur === 'diamonds' ? spendDiamonds(n) : spendRubies(n); }
function cuAvailable(item) {
  var s = cuSlotOf(item); if (!s) return [];
  var have = cuList(item);
  var out = CU_ENCHANTS.filter(function(k) { return k.slot === s && have.indexOf(k.id) === -1; });
  if (have.some(function(id) { return cuKind(id).type; })) out = out.filter(function(k) { return !k.type; });
  return out;
}
function cuDescribeItem(item) {
  var n = cuList(item).map(function(id) { var k = cuKind(id); return k.icon + ' ' + k.name; });
  return n.length ? 'Enchanted: ' + n.join(', ') : '';
}
function cuHas(id) {
  return (DS.equippedWeapon && cuList(DS.equippedWeapon).indexOf(id) !== -1) || (DS.equippedArmor && cuList(DS.equippedArmor).indexOf(id) !== -1);
}
function cuAttackType() {
  var w = DS.equippedWeapon; if (!w) return 'physical';
  var ids = cuList(w);
  for (var i = 0; i < ids.length; i++) { var k = cuKind(ids[i]); if (k && k.type) return k.type; }
  return 'physical';
}

//── Corruption (on enemies) and Darkness (on you) ─────────────────────────
function cuStage(m) { return m >= 100 ? 'Consumed' : m >= 50 ? 'Maddened' : m >= 25 ? 'Unsettled' : null; }
function cuDark() { return DS._cuDark || 0; }
function cuDarkBonus() { var d = cuDark(); return d >= 75 ? 1.3 : d >= 50 ? 1.2 : d >= 25 ? 1.1 : 1; }
function cuLoseControlChance() { var d = cuDark(); return d >= 75 ? 0.20 : d >= 50 ? 0.10 : 0; }
function cuAddDarkness(n) {
  var add = Math.max(1, Math.round(n * (cuHas('clearmind') ? 0.5 : 1))), before = cuDark(), now = Math.min(100, before + add);
  if (now >= 100) {
    var hurt = Math.max(1, Math.round(DS.maxHp * 0.25));
    DS.hp = Math.max(1, DS.hp - hurt); now = 50;
    DDStore.setItem('dd_cu_abyss', '1');
    addLog('🌑 The darkness breaks out of you! You take ' + hurt + ' damage. Darkness falls back to 50.');
    try { updatePlayerBar(); } catch (e) {}
  } else {
    [[25, 'You feel the darkness in you. You hit harder.'], [50, 'The darkness is strong now. You hit much harder, but it pulls at your hands.'],
     [75, 'The darkness is almost all of you. Drink a potion to clear it.']].forEach(function(p) {
      if (before < p[0] && now >= p[0]) addLog('🌑 Darkness ' + p[0] + '. ' + p[1]);
    });
  }
  DS._cuDark = now;
  DS._cuPeakDark = Math.max(DS._cuPeakDark || 0, now);
}
function cuGain(sp, veryWeak) {
  var base = sp ? 15 + Math.min(20, Math.round(sp * 0.67)) : 10;
  return veryWeak ? base * 2 : base;
}

// A Corruption hit of `dealt` lands on `e` (before its HP drops). Returns the
// damage to deal, which kills outright when the corruption consumes it.
function cuCorruptionHit(e, dealt, sp, veryWeak) {
  if (!(dealt > 0) || !(e.hp > 0)) return dealt;
  var before = e._cuCorr || 0, now = before + cuGain(sp, veryWeak);
  e._cuCorr = now;
  cuAddDarkness(5);
  if (now >= 100) {
    if (e.isBoss) {
      var burst = Math.max(1, Math.round(e.maxHp * 0.15));
      e.hp = Math.max(1, e.hp - burst); e._cuMad = 3; e._cuCorr = 0;
      addLog('🌀 The corruption floods ' + e.name + '! It tears at itself for ' + burst + ' corrupted damage and goes mad.');
    } else {
      var left = Math.max(0, e.hp - dealt);
      addLog('💀 The corruption consumes ' + e.name + '. ' + left + ' corrupted damage.');
      DDStore.setItem('dd_cu_consumed', String((parseInt(DDStore.getItem('dd_cu_consumed') || '0', 10) || 0) + 1));
      try { checkAchievements(); } catch (e2) {}
      return Math.max(dealt, e.hp);
    }
  } else if (before < 50 && now >= 50) addLog('🌀 ' + e.name + ' is Maddened. Corruption ' + now + '.');
  else if (before < 25 && now >= 25) addLog('🌑 ' + e.name + ' is Unsettled. Corruption ' + now + '.');
  return dealt;
}

// Your hit, after everything the game already does to it.
function cuTyped(dmg, isSkill) {
  var e = DS.enemy;
  if (!e || !(dmg > 0) || !(e.hp > 0)) return dmg;
  var skill = isSkill ? DS._lastSkill : null;
  var type = isSkill ? cuSkillType(skill) : cuAttackType();
  var sp = skill && skill.spCost ? skill.spCost : null;
  var m = cuMult(type, e);
  cuLearn(e, type, m);
  if (type === 'corruption' && isSkill) DS._cuCorrSkills = (DS._cuCorrSkills || 0) + 1;
  if (m < 0) {
    var heal = Math.round(dmg * -m);
    e.hp = Math.min(e.maxHp, e.hp + heal);
    addLog(CU_ICON[type] + ' ' + e.name + ' drinks in the ' + type + '. It heals ' + heal + ' HP.');
    try { updateEnemyBar(); } catch (er) {}
    return 0;
  }
  var d = dmg, bonus = cuDarkBonus();
  if (bonus !== 1) d = Math.round(d * bonus);
  if (m !== 1) d = Math.max(1, Math.round(d * m));
  if (!isSkill && DS.equippedWeapon) d = cuBeforeHit(e, d);
  if (type === 'corruption') d = cuCorruptionHit(e, d, sp, m >= CU_VERY_WEAK);
  // Darkness: past half, now and then the hit turns on you.
  var p = cuLoseControlChance();
  if (p > 0 && Math.random() < p) {
    var hurt = Math.max(1, Math.round(DS.maxHp * 0.05));
    DS.hp = Math.max(1, DS.hp - hurt);
    addLog('🌑 You lose control for a moment. The darkness bites you for ' + hurt + '.');
    try { updatePlayerBar(); } catch (er) {}
  }
  if (!isSkill && DS.equippedWeapon) cuAfterHit(e, d);
  return d;
}

// Executioner, Sundering, Staggering Blow, Stormcall, Twinstrike.
function cuBeforeHit(e, dmg) {
  var d = dmg;
  if (cuHas('executioner') && e.hp > 0 && e.hp <= e.maxHp * 0.20) { d *= 2.5; addLog('🪦 Executioner! The blow falls with the weight of a sentence.'); }
  if (cuHas('sundering')) {
    var st = Math.min(5, DS._cuSunder || 0);
    if (st > 0) d *= 1 + 0.06 * st;
    DS._cuSunder = Math.min(5, st + 1);
  }
  if (cuHas('staggering-blow') && Math.random() < 0.20) { d *= 1.25; e._cuStun = Math.max(e._cuStun || 0, 1); addLog('💫 Staggering Blow! ' + e.name + ' reels and loses its next attack.'); }
  if (cuHas('stormcall') && Math.random() < 0.15) { d *= 1.5; addLog('⚡ Stormcall: a bolt jumps from your weapon!'); }
  if (cuHas('twinstrike') && Math.random() < 0.15) { d *= 2; addLog('⚔️ Twinstrike! You strike twice.'); }
  return Math.round(d);
}
// Bloodthirst, Emberbrand, Rimebite, Venomkiss.
function cuAfterHit(e, dealt) {
  if (!(dealt > 0)) return;
  if (cuHas('bloodthirst') && DS.hp < DS.maxHp) {
    var heal = Math.max(1, Math.round(dealt * 0.12));
    DS.hp = Math.min(DS.maxHp, DS.hp + heal); addLog('🩸 Bloodthirst: you heal ' + heal + ' HP.');
    try { updatePlayerBar(); } catch (er) {}
  }
  if (e.hp - dealt <= 0) return;
  var dot = e._cuDot || { dmg:0, turns:0 };
  if (cuHas('emberbrand') && Math.random() < 0.25) { dot.dmg = Math.max(dot.dmg, Math.max(1, Math.round(e.maxHp * 0.04))); dot.turns = Math.max(dot.turns, 3); addLog('🔥 ' + e.name + ' catches fire!'); }
  if (cuHas('rimebite') && Math.random() < 0.20) { e._cuStun = Math.max(e._cuStun || 0, 1); addLog('❄️ Rimebite: ' + e.name + ' slows in the frost and skips its next turn.'); }
  if (cuHas('venomkiss')) { dot.dmg = Math.min(10, dot.dmg + 2); dot.turns = Math.max(dot.turns, 3); }
  e._cuDot = dot;
}

// The type an enemy's attacks carry: what it is immune to or drinks in.
function cuAttackElement(e) {
  var a = cuAffinities(e);
  for (var i = 0; i < CU_TYPES.length; i++) { var t = CU_TYPES[i]; if (t !== 'physical' && a[t] !== undefined && a[t] <= 0) return t; }
  return null;
}

(function() {
  // Your hit: attacks, heavy attacks and skills all pass through here.
  var _pd = fxPlayerDamage;
  window.fxPlayerDamage = fxPlayerDamage = function(dmg, isSkill) {
    var out = _pd.apply(this, arguments);
    try { out = cuTyped(out, isSkill); } catch (e) { console.warn('[corruption update] hit', e); }
    return out;
  };

  // The enemy's turn: burning and poison, reeling, madness, and Warding.
  var _et = fxEnemyTurn;
  window.fxEnemyTurn = fxEnemyTurn = function(e) {
    DS._cuHpTurn = DS.hp; // for the one-hit cap in fxAfterTaken
    var r = _et.apply(this, arguments);
    try {
      if (r === 'dead' || !e) return r;
      // 12.4.1: community enemies made to regenerate heal at the start of their turn.
      if (e._regenPct > 0 && e.hp > 0 && e.hp < e.maxHp) {
        var rg = Math.min(e.maxHp - e.hp, Math.max(1, Math.round(e.maxHp * e._regenPct)));
        e.hp += rg;
        addLog('🩸 ' + e.name + ' regenerates ' + rg + ' HP.');
        try { updateEnemyBar(); } catch (er) {}
      }
      var dot = e._cuDot;
      if (dot && dot.turns > 0 && e.hp > 0) {
        dot.turns--;
        e.hp = Math.max(0, e.hp - dot.dmg);
        addLog('🔥 ' + e.name + ' suffers ' + dot.dmg + ' from burning and poison.');
        try { updateEnemyBar(); } catch (er) {}
        if (e.hp <= 0) return 'dead';
      }
      if (r.skip) return r;
      if (e._cuStun > 0) { e._cuStun--; addLog('💫 ' + e.name + ' is still reeling and cannot attack.'); return { skip:true, mult:r.mult }; }
      var meter = e._cuCorr || 0, mad = meter >= 50 || (e._cuMad || 0) > 0;
      if (e._cuMad > 0) e._cuMad--;
      if (mad) {
        if (Math.random() < 0.25) {
          var selfHit = rnd(e.atk[0], e.atk[1]);
          e.hp = Math.max(0, e.hp - selfHit);
          addLog('🌀 ' + e.name + ' claws at itself in madness for ' + selfHit + '!');
          try { updateEnemyBar(); } catch (er) {}
          return e.hp <= 0 ? 'dead' : { skip:true, mult:r.mult };
        }
        if (Math.random() < 0.15) { addLog('🌀 ' + e.name + ' screams at something only it can see.'); return { skip:true, mult:r.mult }; }
      } else if (meter >= 25 && Math.random() < 0.20) {
        addLog('🌑 ' + e.name + ' flinches at a shadow and misses.');
        return { skip:true, mult:r.mult };
      }
      // Warding turns aside the type its attacks carry.
      if (DS.equippedArmor) {
        var el = cuAttackElement(e);
        if (el && cuList(DS.equippedArmor).some(function(id) { var k = cuKind(id); return k && k.wards === el; })) {
          addLog('🛡️ Your warding turns aside the ' + el + '.');
          return { skip:false, mult:r.mult * 0.5 };
        }
      }
    } catch (err) { console.warn('[corruption update] enemy turn', err); }
    return r;
  };

  // After you are hit: Briarguard and Second Wind.
  var _at = fxAfterTaken;
  window.fxAfterTaken = fxAfterTaken = function(e, taken) {
    // 12.4.1: no one-shots. One hit takes at most 35% of your max HP (it has
    // already been taken off, so the rest is given back).
    try {
      // The most of your health one hit can take, by difficulty (as in the apps):
      // 35% on Wanderer up to 60% on Impossible.
      var capShare = { Ironblood: 0.40, Condemned: 0.45, Forsaken: 0.50, Nightmare: 0.55, Insane: 0.55, Impossible: 0.60 }[DS.diff] || 0.35;
      var capHit = Math.max(1, Math.round((DS.maxHp || 100) * capShare));
      if (taken > capHit && typeof DS._cuHpTurn === 'number') {
        DS.hp = Math.max(0, Math.min(DS.maxHp, DS._cuHpTurn - capHit));
        taken = capHit;
        try { updatePlayerBar(); } catch (er) {}
      }
    } catch (err) {}
    var killed = _at.apply(this, [e, taken]);
    try {
      if (!(taken > 0) || !DS.equippedArmor) return killed;
      if (cuHas('briarguard') && e && e.hp > 0) {
        var back = Math.max(1, Math.round(taken * 0.20));
        e.hp = Math.max(0, e.hp - back);
        addLog('🌿 Briarguard: thorns tear ' + e.name + ' for ' + back + '.');
        try { updateEnemyBar(); } catch (er) {}
        killed = true;
      }
      if (cuHas('second-wind') && DS.hp > 0 && !DS._cuSecondWind && DS.hp < DS.maxHp * 0.25) {
        DS._cuSecondWind = true;
        var heal = Math.round(DS.maxHp * 0.30);
        DS.hp = Math.min(DS.maxHp, DS.hp + heal);
        addLog('🌬️ Second Wind! You find your breath and heal ' + heal + ' HP.');
      }
    } catch (err) { console.warn('[corruption update] after taken', err); }
    return killed;
  };

  // A new fight: Sundering and Second Wind start fresh.
  var _sc = startCombat;
  window.startCombat = startCombat = function() {
    DS._cuSunder = 0; DS._cuSecondWind = false;
    return _sc.apply(this, arguments);
  };

  // A new run: no Darkness, nothing learned about corruption skills.
  var _init = initDungeon;
  window.initDungeon = initDungeon = function() {
    var r = _init.apply(this, arguments);
    DS._cuDark = 0; DS._cuPeakDark = 0; DS._cuCorrSkills = 0;
    return r;
  };

  // Any potion burns the darkness out of you; a Tome is for the Sanctum.
  var _use = useItem;
  window.useItem = useItem = function(i) {
    var item = DS.inventory && DS.inventory[i];
    if (item && item.type === 'enchanted-tome') {
      say('Take the Enchanted Tome to the Enchanter\'s Sanctum on the main menu for a free enchantment.');
      return;
    }
    var wasPotion = item && (item.type === 'potion' || item.type === 'sp-potion' || /potion|elixir/i.test(item.name || ''));
    var r = _use.apply(this, arguments);
    try {
      if (wasPotion && cuDark() > 0 && DS.inventory[i] !== item) {
        DS._cuDark = 0;
        addLog('The potion burns the darkness out of you. Your mind is clear.');
      }
    } catch (err) {}
    return r;
  };

  // The enemy bar says its corruption.
  var _ueb = updateEnemyBar;
  window.updateEnemyBar = updateEnemyBar = function() {
    var r = _ueb.apply(this, arguments);
    try {
      var e = DS.enemy, el = document.getElementById('dg-enemy-hp');
      if (e && el && e._cuCorr > 0) {
        var st = cuStage(e._cuCorr);
        el.textContent += ' · 🌑 Corruption ' + e._cuCorr + (st ? ' ' + st : '');
        el.setAttribute('aria-label', e.name + ' health: ' + e.hp + ' of ' + e.maxHp + '. Corruption ' + e._cuCorr + (st ? ', ' + st : ''));
      }
    } catch (err) {}
    return r;
  };

  // Examine reads what you have learned.
  var _ex = examineEnemy;
  window.examineEnemy = examineEnemy = function() {
    var r = _ex.apply(this, arguments);
    try {
      var e = DS.enemy; if (!e) return r;
      var line = cuDescribe(cuLearned()[cuBaseName(e.name)] || {});
      if (line) addLog('🔍 What you have learned: ' + line + '.');
      if (e._cuCorr > 0) addLog('🌑 Corruption ' + e._cuCorr + (cuStage(e._cuCorr) ? ', ' + cuStage(e._cuCorr) : '') + '.');
      if (cuDark() > 0) addLog('🌑 Your Darkness: ' + cuDark() + '.');
    } catch (err) {}
    return r;
  };

  // The Bestiary shows what you have learned on each card.
  var _rb = renderBestiaryActual;
  window.renderBestiaryActual = renderBestiaryActual = function() {
    var r = _rb.apply(this, arguments);
    try {
      var learned = cuLearned();
      document.querySelectorAll('#bestiary-grid .be-card.unlocked').forEach(function(card) {
        var label = card.getAttribute('aria-label') || '', name = label.split('. ')[0];
        var line = cuDescribe(learned[name] || {});
        if (!line) return;
        var d = document.createElement('div');
        d.style.cssText = 'font-size:0.62rem;color:#cc9966;font-style:italic;margin-top:6px;';
        d.textContent = line;
        card.appendChild(d);
        card.setAttribute('aria-label', label + ' ' + line + '.');
      });
    } catch (err) {}
    return r;
  };

  // Rubies and Enchanted Tomes when something dies.
  var _ed = enemyDead;
  window.enemyDead = enemyDead = function() {
    try {
      var e = DS.enemy;
      if (e) {
        var rubies = 0;
        if (e.isBoss) rubies = cuBossRubies(DS.diff);
        else if (e.isElite) rubies = Math.random() < 0.15 ? 1 : 0;
        else rubies = Math.random() < (hasUpgrade('cu-ruby-hunter') ? 0.05 : 0.03) ? 1 : 0;
        if (rubies > 0) { addRubies(rubies); addLog('♦️ ' + (rubies === 1 ? 'A Ruby glints' : rubies + ' Rubies glint') + ' where ' + e.name + ' fell.'); }
        var _tf = hasUpgrade('cu-tome-finder') ? 2 : 1;
        if ((e.isBoss && Math.random() < 0.20 * _tf) || (e.isElite && Math.random() < 0.05 * _tf)) {
          var tome = { name:'Enchanted Tome', icon:'📕', type:'enchanted-tome', desc:'A free enchantment of a random kind. Take it to the Enchanter\'s Sanctum.' };
          DS.inventory.push(tome); try { addToGlobalInventory(tome); } catch (er) {}
          addLog('📕 An Enchanted Tome! Take it to the Enchanter\'s Sanctum for a free enchantment.');
        }
        try { checkAchievements(); } catch (er) {}
      }
    } catch (err) { console.warn('[corruption update] rewards', err); }
    return _ed.apply(this, arguments);
  };

  // A won dungeon: Clear Mind.
  var _sv = showVictory;
  window.showVictory = showVictory = function() {
    try {
      if ((DS._cuCorrSkills || 0) > 0 && (DS._cuPeakDark || 0) <= 25) DDStore.setItem('dd_cu_clearmind', '1');
    } catch (err) {}
    var r = _sv.apply(this, arguments);
    try { checkAchievements(); } catch (err) {}
    return r;
  };

  // The Mine: Ruby Shards from depth 3, Rubies from depth 5.
  if (typeof mineCollectItem === 'function') {
    var _mc = mineCollectItem;
    window.mineCollectItem = mineCollectItem = function(loot) {
      var ok = _mc.apply(this, arguments);
      try {
        var depth = (typeof _mineState !== 'undefined' && _mineState.depth) || 0;
        if (ok && depth >= 3 && Math.random() < (depth >= 5 ? 0.12 : 0.07)) {
          var n = depth >= 5 && Math.random() < 0.2 ? 3 : 1;
          addRubies(n);
          if (typeof mineAddLog === 'function') mineAddLog('♦️ ' + (n === 1 ? (depth >= 5 ? 'A Ruby' : 'A Ruby Shard') : 'Rubies ×3') + '!', '#ee4466');
          say(n === 1 ? 'Found a Ruby.' : 'Found three Rubies.');
          checkAchievements();
        }
      } catch (err) {}
      return ok;
    };
  }
})();

//── Achievements ──────────────────────────────────────────────────────────
(function() {
  function flag(k) { return DDStore.getItem(k) === '1'; }
  [
    { id:'ach-consumed', name:'Consumed', icon:'💀', desc:'The corruption took it whole.', hint:'Consume an enemy with corruption.', check:function() { return (parseInt(DDStore.getItem('dd_cu_consumed') || '0', 10) || 0) >= 1; } },
    { id:'ach-into-abyss', name:'Into the Abyss', icon:'🌑', desc:'You looked into the dark, and it looked back.', hint:'Reach 100 Darkness yourself.', check:function() { return flag('dd_cu_abyss'); } },
    { id:'ach-clear-mind', name:'Clear Mind', icon:'🧘', desc:'You used the dark and never let it use you.', hint:'Win a dungeon using Corruption skills without your Darkness passing 25.', check:function() { return flag('dd_cu_clearmind'); } },
    { id:'ach-elemental-scholar', name:'Elemental Scholar', icon:'📚', desc:'You know what every creature fears.', hint:'Learn a weakness of 50 different enemies.', check:function() { return cuScholarCount() >= 50; } },
    { id:'ach-spellforged', name:'Spellforged', icon:'✨', desc:'Three enchantments, one item, no regrets.', hint:'Put 3 enchantments on one item.', check:function() { return flag('dd_cu_spellforged'); } },
    { id:'ach-ruby-hoard', name:'Ruby Hoard', icon:'♦️', desc:'A dragon would be proud.', hint:'Hold 50 Rubies.', check:function() { return getRubies() >= 50; } }
  ].forEach(function(a) {
    if (ACHIEVEMENTS.some(function(x) { return x.id === a.id; })) return;
    a.gold = 150; a.trophies = 3;
    ACHIEVEMENTS.push(a);
  });
})();

//── The Enchanter's Sanctum ───────────────────────────────────────────────
var CU_SANCTUM = { page:'list', pick:null, msg:'' };

// Every weapon and armor you own: equipped first, then the global bag.
function cuGear() {
  var out = [];
  var w = _jsonParseSafe(DDStore.getItem('dd_equipped_weapon'), 'null'), a = _jsonParseSafe(DDStore.getItem('dd_equipped_armor'), 'null');
  if (w) out.push({ src:'weapon', item:w, equipped:true });
  if (a) out.push({ src:'armor', item:a, equipped:true });
  getGlobalInventory().forEach(function(it, i) {
    if (cuSlotOf(it)) out.push({ src:'bag', index:i, item:it, equipped:false });
  });
  return out;
}
function cuSaveGear(entry) {
  if (entry.src === 'weapon') {
    DDStore.setItem('dd_equipped_weapon', JSON.stringify(entry.item));
    if (DS.equippedWeapon) DS.equippedWeapon.enchants = entry.item.enchants;
  } else if (entry.src === 'armor') {
    DDStore.setItem('dd_equipped_armor', JSON.stringify(entry.item));
    if (DS.equippedArmor) DS.equippedArmor.enchants = entry.item.enchants;
  } else {
    var inv = getGlobalInventory();
    if (inv[entry.index]) { inv[entry.index] = entry.item; saveGlobalInventory(inv); }
  }
}
function cuTomeCount() { return getGlobalInventory().filter(function(i) { return i.type === 'enchanted-tome'; }).length; }
function cuSpendTome() {
  var inv = getGlobalInventory(), i = inv.findIndex(function(x) { return x.type === 'enchanted-tome'; });
  if (i === -1) return false;
  inv.splice(i, 1); saveGlobalInventory(inv);
  if (DS.inventory) { var j = DS.inventory.findIndex(function(x) { return x.type === 'enchanted-tome'; }); if (j !== -1) DS.inventory.splice(j, 1); }
  return true;
}
function cuEsc(s) { return String(s).replace(/[&<>"']/g, function(c) { return '&#' + c.charCodeAt(0) + ';'; }); }

function cuEnsureSanctum() {
  var ov = document.getElementById('ov-sanctum');
  if (ov) return ov;
  ov = document.createElement('div');
  ov.id = 'ov-sanctum';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', "The Enchanter's Sanctum");
  ov.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.97);z-index:925;flex-direction:column;align-items:center;padding:24px;overflow-y:auto;';
  document.body.appendChild(ov);
  return ov;
}
function cuSanctumButton(label, aria, onclick, enabled) {
  return '<button onclick="' + onclick + '" ' + (enabled === false ? 'disabled ' : '') + 'aria-label="' + cuEsc(aria) + '" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;font-family:Cinzel,serif;font-size:0.7rem;background:' +
    (enabled === false ? '#0a0a0a' : '#120a1a') + ';border:1px solid ' + (enabled === false ? '#333' : '#8855cc') + ';color:' + (enabled === false ? '#555' : '#d8b8ff') + ';cursor:' + (enabled === false ? 'default' : 'pointer') + ';">' + label + '</button>';
}
function cuSanctumHeader() {
  return '<div style="font-family:Cinzel,serif;font-size:0.65rem;color:#ccaaff;text-align:center;margin-bottom:10px;" aria-label="You have ' + getGlobalGold() + ' gold, ' + getDiamonds() + ' diamonds and ' + getRubies() + ' Rubies.">💰 ' + getGlobalGold() + ' · 💎 ' + getDiamonds() + ' · <span id="cu-ruby-display">♦️ ' + getRubies() + ' Rubies</span></div>';
}
function openSanctum() {
  var ov = cuEnsureSanctum();
  CU_SANCTUM.page = 'list'; CU_SANCTUM.pick = null; CU_SANCTUM.msg = '';
  ov.style.display = 'flex';
  try { playTrack('sanctum'); } catch (e) {}
  cuRenderSanctum();
  say("The Enchanter's Sanctum. Morwen waits. " + cuGear().length + ' items you can enchant. Gold ' + getGlobalGold() + ', diamonds ' + getDiamonds() + ', Rubies ' + getRubies() + '.');
}
function closeSanctum() {
  var ov = document.getElementById('ov-sanctum'); if (ov) ov.style.display = 'none';
  try { playTrack(getMenuTrack()); } catch (e) {}
  say("Left the Enchanter's Sanctum.");
}
function cuRenderSanctum() {
  var ov = cuEnsureSanctum();
  var h = '<div style="width:100%;max-width:520px;">' +
    '<button onclick="closeSanctum()" aria-label="Close the Sanctum and return to the main menu" style="font-family:Cinzel,serif;font-size:0.65rem;color:#888;background:none;border:none;cursor:pointer;margin-bottom:12px;">← Back to Menu</button>' +
    '<h2 style="font-family:Cinzel,serif;color:#cc99ff;font-size:1rem;margin:0 0 4px;text-align:center;" tabindex="-1" id="cu-sanctum-title">🔮 The Enchanter\'s Sanctum</h2>' +
    '<p style="font-style:italic;color:#aa88cc;text-align:center;margin:0 0 12px;font-size:0.8rem;">Morwen turns plain steel into something that remembers.</p>' + cuSanctumHeader();
  if (CU_SANCTUM.msg) h += '<div role="status" style="color:#ffdd88;text-align:center;margin:6px 0 10px;font-size:0.8rem;">' + cuEsc(CU_SANCTUM.msg) + '</div>';
  var gear = cuGear();
  if (CU_SANCTUM.page === 'list') {
    var tomes = cuTomeCount();
    if (tomes) h += '<div style="color:#ddb8ff;text-align:center;margin-bottom:8px;font-size:0.75rem;">📕 You have ' + tomes + ' Enchanted Tome' + (tomes === 1 ? '' : 's') + '. Pick an item to use one.</div>';
    if (!gear.length) h += '<p style="color:#888;text-align:center;">You have no weapon or armor yet. Buy some at the Blacksmith.</p>';
    gear.forEach(function(g, i) {
      var it = g.item, n = cuList(it).length, s = cuSlots(it);
      var label = (g.equipped ? '✔ ' : '') + (it.icon || '') + ' ' + cuEsc(it.name) + ' — ' + (it.rarityLabel || 'Common') + ' · ' + n + '/' + s + ' enchantments';
      var aria = (g.equipped ? 'Equipped. ' : '') + it.name + ', ' + (it.rarityLabel || 'Common') + ', ' + (it.type === 'weapon' ? 'weapon' : 'armor') + ', ' + n + ' of ' + s + ' enchantment slots used. ' + cuDescribeItem(it);
      h += cuSanctumButton(label, aria, 'cuSanctumPick(' + i + ')');
    });
  } else {
    var g = gear[CU_SANCTUM.pick];
    if (!g) { CU_SANCTUM.page = 'list'; return cuRenderSanctum(); }
    var it = g.item, have = cuList(it), slots = cuSlots(it);
    h += '<h3 style="font-family:Cinzel,serif;color:#ffdd88;font-size:0.8rem;margin:6px 0;">' + (it.icon || '') + ' ' + cuEsc(it.name) + ' — ' + (it.rarityLabel || 'Common') + ' · ' + have.length + '/' + slots + ' slots</h3>';
    have.forEach(function(id) {
      var k = cuKind(id);
      h += '<div style="border:1px solid #553377;padding:8px 10px;margin:6px 0;color:#d8c8ee;font-size:0.75rem;" tabindex="0" aria-label="' + cuEsc(k.name + '. ' + k.desc) + '">' + k.icon + ' <b>' + k.name + '</b> — ' + k.desc + '</div>' +
        cuSanctumButton('Remove ' + k.name + ' (' + CU_REMOVE_COST + ' gold, nothing back)', 'Remove ' + k.name + ' for ' + CU_REMOVE_COST + ' gold. You get nothing back.', "cuSanctumRemove('" + id + "')", getGlobalGold() >= CU_REMOVE_COST);
    });
    if (have.length < slots) {
      if (cuTomeCount() && cuAvailable(it).length) h += cuSanctumButton('📕 Use an Enchanted Tome (free, a random enchantment)', 'Use an Enchanted Tome for a free random enchantment. You have ' + cuTomeCount() + '.', 'cuSanctumTome()');
      cuAvailable(it).forEach(function(k) {
        var can = cuBalance(k.cur) >= k.cost;
        h += cuSanctumButton(k.icon + ' ' + k.name + ' — ' + cuPrice(k) + '<br><span style="font-size:0.62rem;color:#bba0dd;text-transform:none;">' + k.desc + '</span>',
          'Add ' + k.name + ' for ' + cuPrice(k) + '. ' + k.desc + (can ? '' : ' You cannot afford it.'), "cuSanctumAdd('" + k.id + "')", can);
      });
    } else {
      h += '<p style="color:#aa88cc;font-style:italic;font-size:0.75rem;">No free slot. Remove an enchantment, or find a rarer item.</p>';
    }
    h += '<button onclick="cuSanctumBack()" aria-label="Back to your items" style="margin-top:10px;font-family:Cinzel,serif;font-size:0.65rem;color:#aaa;background:none;border:1px solid #444;padding:8px 14px;cursor:pointer;">← Your items</button>';
  }
  ov.innerHTML = h + '</div>';
}
function cuSanctumSay(msg, focusTitle) {
  CU_SANCTUM.msg = msg; cuRenderSanctum(); say(msg);
  if (focusTitle) setTimeout(function() { var t = document.getElementById('cu-sanctum-title'); if (t) t.focus(); }, 60);
}
function cuSanctumPick(i) { CU_SANCTUM.pick = i; CU_SANCTUM.page = 'item'; CU_SANCTUM.msg = ''; cuRenderSanctum(); var g = cuGear()[i]; if (g) say(g.item.name + '. ' + (cuDescribeItem(g.item) || 'No enchantments yet.') + ' ' + cuList(g.item).length + ' of ' + cuSlots(g.item) + ' slots used.'); setTimeout(function() { var t = document.getElementById('cu-sanctum-title'); if (t) t.focus(); }, 60); }
function cuSanctumBack() { CU_SANCTUM.page = 'list'; CU_SANCTUM.msg = ''; cuRenderSanctum(); say('Your items.'); setTimeout(function() { var t = document.getElementById('cu-sanctum-title'); if (t) t.focus(); }, 60); }

function cuEnchantNow(entry, id, free) {
  var k = cuKind(id), it = entry.item, have = cuList(it);
  if (!k || cuSlotOf(it) !== k.slot) return "That enchantment doesn't go on " + it.name + '.';
  if (have.indexOf(id) !== -1) return it.name + ' already has ' + k.name + '.';
  if (have.length >= cuSlots(it)) return it.name + ' has no free enchantment slot. Remove one first, or find a rarer item.';
  if (k.type && have.some(function(x) { return cuKind(x).type; })) return it.name + ' already has a damage type. Remove it first.';
  if (!free) {
    if (cuBalance(k.cur) < k.cost) return k.name + ' costs ' + cuPrice(k) + '. You have ' + cuBalance(k.cur) + '.';
    cuSpend(k.cur, k.cost);
  }
  it.enchants = have.concat([id]);
  cuSaveGear(entry);
  if (it.enchants.length >= 3) { DDStore.setItem('dd_cu_spellforged', '1'); try { checkAchievements(); } catch (e) {} }
  try { var a = new Audio('audio/sfx-enchant.mp3'); a.volume = (AUD && AUD.sfxVol) || 0.8; a.play().catch(function() {}); } catch (e) { try { sfx('sfx-unlock'); } catch (e2) {} }
  return k.icon + ' ' + it.name + ' is enchanted with ' + k.name + '. ' + k.desc;
}
function cuSanctumAdd(id) {
  var g = cuGear()[CU_SANCTUM.pick]; if (!g) return;
  cuSanctumSay(cuEnchantNow(g, id, false));
}
function cuSanctumTome() {
  var g = cuGear()[CU_SANCTUM.pick]; if (!g) return;
  var choices = cuAvailable(g.item);
  if (!choices.length || cuList(g.item).length >= cuSlots(g.item)) { cuSanctumSay(g.item.name + ' has no room for another enchantment.'); return; }
  if (!cuSpendTome()) { cuSanctumSay('You have no Enchanted Tome.'); return; }
  var pick = choices[Math.floor(Math.random() * choices.length)];
  cuSanctumSay(cuEnchantNow(g, pick.id, true));
}
function cuSanctumRemove(id) {
  var g = cuGear()[CU_SANCTUM.pick]; if (!g) return;
  var k = cuKind(id);
  if (!k || cuList(g.item).indexOf(id) === -1) { cuSanctumSay(g.item.name + " doesn't have that enchantment."); return; }
  if (!spendGlobalGold(CU_REMOVE_COST)) { cuSanctumSay('Removing an enchantment costs ' + CU_REMOVE_COST + ' gold.'); return; }
  g.item.enchants = cuList(g.item).filter(function(x) { return x !== id; });
  if (!g.item.enchants.length) delete g.item.enchants;
  cuSaveGear(g);
  cuSanctumSay(k.name + ' fades from ' + g.item.name + '.');
}

// The menu button, after the Blacksmith.
(function() {
  function addButton() {
    if (document.getElementById('menu-btn-sanctum')) return;
    var bs = document.getElementById('menu-btn-blacksmith');
    if (!bs || !bs.parentNode) return;
    var b = document.createElement('button');
    b.className = 'menu-btn'; b.id = 'menu-btn-sanctum';
    b.setAttribute('data-lang', "Enchanter's Sanctum"); b.setAttribute('data-pt', 'Santuário do Encantador');
    b.setAttribute('aria-label', "Enchanter's Sanctum, enchant your weapons and armor with fire, ice, storm, poison, holy and corruption");
    b.style.cssText = 'color:#cc99ff;border-color:#553377;';
    b.innerHTML = "<span>🔮 Enchanter's Sanctum</span>";
    b.onclick = openSanctum;
    bs.parentNode.insertBefore(b, bs.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
