//═════════════════
// ENDLESS DESCENT, BETTER (12.4.1, the same as the apps' AFKPlus.swift)
//═════════════════
// A stance (Aggressive, Balanced, Careful), a class skill to open every third
// fight, your weapon's enchantments and damage type (js/46), Rubies from
// enemies and bosses, and a milestone chest every 50 floors. js/22 calls these.

var AFK_STANCES = {
  aggressive: { name: 'Aggressive', dealt: 1.25, taken: 1.20, potionAt: 0.20, points: 1.20,
                summary: 'Hit 25% harder and earn 20% more points, but take 20% more damage and drink potions late.' },
  balanced:   { name: 'Balanced', dealt: 1, taken: 1, potionAt: 0.30, points: 1, summary: 'No change.' },
  careful:    { name: 'Careful', dealt: 0.85, taken: 0.80, potionAt: 0.45, points: 0.85,
                summary: 'Take 20% less damage and drink potions early, but hit 15% softer and earn 15% fewer points.' }
};

function afkStance() { return AFK_STANCES[AFK.stance] || AFK_STANCES.balanced; }
function afkStancePoints(n) { return Math.max(1, Math.round(n * afkStance().points)); }

function afkSetStance(id) {
  if (!AFK_STANCES[id]) return;
  AFK.stance = id;
  try { DDStore.setItem('dd_afk_stance', id); } catch (e) {}
  var st = afkStance();
  afkLog('🎯 Stance: ' + st.name + '. ' + st.summary, '#aaaaff');
  say('Stance set to ' + st.name + '. ' + st.summary);
  afkRenderStance();
}

// The weapon and armor worn when the run began (js/22 sets them).
function afkEnchants() {
  var w = AFK._weapon, a = AFK._armor, ids = [];
  if (typeof cuList === 'function') { if (w) ids = ids.concat(cuList(w)); if (a) ids = ids.concat(cuList(a)); }
  return ids;
}
function afkHas(id) { return afkEnchants().indexOf(id) !== -1; }
function afkAttackType() {
  if (typeof cuList !== 'function' || !AFK._weapon) return 'physical';
  var ids = cuList(AFK._weapon);
  for (var i = 0; i < ids.length; i++) { var k = cuKind(ids[i]); if (k && k.type) return k.type; }
  return 'physical';
}
function afkMult(type, name) {
  if (typeof cuMult !== 'function') return 1;
  var saved = DS ? DS.dungeon : null;
  try { if (DS) DS.dungeon = 'Endless Descent'; return cuMult(type, { name: name }); }
  finally { if (DS) DS.dungeon = saved; }
}

// One of your hits: { dmg (below zero: the foe drinks it in and heals), stun }.
function afkPlusHit(base, foeName, eHp, eMax) {
  var d = base * afkStance().dealt, stun = false;
  var m = afkMult(afkAttackType(), foeName);
  if (m < 0) return { dmg: -Math.round(d * -m), stun: false };
  d *= m;
  if (afkHas('executioner') && eHp <= eMax * 0.20) d *= 2.5;
  if (afkHas('sundering')) { var sn = Math.min(5, AFK._sunder || 0); d *= 1 + 0.06 * sn; AFK._sunder = Math.min(5, sn + 1); }
  if (afkHas('staggering-blow') && Math.random() < 0.20) { d *= 1.25; stun = true; }
  if (afkHas('rimebite') && Math.random() < 0.20) stun = true;
  if (afkHas('stormcall') && Math.random() < 0.15) d *= 1.5;
  if (afkHas('twinstrike') && Math.random() < 0.15) d *= 2;
  if (afkHas('emberbrand') && Math.random() < 0.25) d += eMax * 0.04;
  if (afkHas('venomkiss')) d += 6;
  var out = Math.max(1, Math.round(d));
  if (afkHas('bloodthirst') && AFK.hp < AFK.maxHp) AFK.hp = Math.min(AFK.maxHp, AFK.hp + Math.max(1, Math.round(out * 0.12)));
  return { dmg: out, stun: stun };
}

// A hit on you: { taken, thorns } (Briarguard sends 20% back).
function afkPlusHurt(raw) {
  var taken = raw > 0 ? Math.max(1, Math.round(raw * afkStance().taken)) : 0;
  return { taken: taken, thorns: afkHas('briarguard') && taken > 0 ? Math.max(1, Math.round(taken * 0.20)) : 0 };
}

// Second Wind: once a fight, +30% max HP when you drop under 25%.
function afkPlusSecondWind(state) {
  if (!afkHas('second-wind') || state.wind || AFK.hp <= 0 || AFK.hp >= AFK.maxHp * 0.25) return;
  state.wind = true;
  AFK.hp = Math.min(AFK.maxHp, AFK.hp + Math.round(AFK.maxHp * 0.30));
  afkLog('🌬️ Second Wind! You heal to ' + AFK.hp + ' HP.', '#88ffaa');
}

// Every third fight opens with a class skill: about 1.5 to 2 hits, typed by
// its name; a healing skill heals.
function afkPlusSkill(foeName, eMax) {
  AFK._fights = (AFK._fights || 0) + 1;
  if (AFK._fights % 3 !== 0) return 0;
  var pool = (typeof CLASS_SKILLS !== 'undefined' && CLASS_SKILLS[AFK.cls]) || [];
  var learned = pool.filter(function(s) { return (AFK.skills || []).indexOf(s.effect) !== -1; });
  var list = learned.length ? learned : pool.slice(0, 3);
  if (!list.length) return 0;
  var sk = list[(AFK._fights / 3 - 1) % list.length];
  var heals = /heal|mend|restore|regenerat|renew|prayer|blessing/i.test((sk.name || '') + ' ' + (sk.desc || ''));
  var dmg = 0, heal = 0;
  if (heals) {
    heal = Math.round(AFK.maxHp * 0.12);
    AFK.hp = Math.min(AFK.maxHp, AFK.hp + heal);
  } else {
    var type = typeof cuSkillType === 'function' ? cuSkillType(sk) : 'physical';
    var m = afkMult(type, foeName);
    dmg = m < 0 ? 0 : Math.max(1, Math.round(AFK.atk * 1.8 * afkStance().dealt * m));
  }
  afkLog((sk.icon || '✨') + ' ' + sk.name + '! ' + (dmg ? dmg + ' damage' : '+' + heal + ' HP'), '#ffcc66');
  return dmg;
}

// Rubies: 3% an enemy; every boss gives one, more the deeper it is.
function afkPlusRuby(boss) {
  var n = boss ? 1 + Math.floor(afkDepth() / 100) : (Math.random() < 0.03 ? 1 : 0);
  if (!n) return;
  AFK.rubiesFound = (AFK.rubiesFound || 0) + n;
  try { addRubies(n); } catch (e) {}
  afkLog('♦️ ' + (n === 1 ? 'A Ruby' : n + ' Rubies') + '!', '#ff5577');
  say('Found ' + (n === 1 ? 'a Ruby' : n + ' Rubies') + '.');
}

// The milestone chest, on reaching each 50th floor.
function afkPlusChest() {
  if (AFK.floor <= 1 || AFK.floor % 50 !== 0 || (AFK._chestFloor || 0) >= AFK.floor) return;
  AFK._chestFloor = AFK.floor;
  var dd = afkDepth(), diamonds = 2 + Math.floor(dd / 50), rubies = 1 + Math.floor(dd / 100), pts = 100 + dd;
  AFK.points += pts;
  AFK.rubiesFound = (AFK.rubiesFound || 0) + rubies;
  try { addDiamonds(diamonds); } catch (e) {}
  try { addRubies(rubies); } catch (e) {}
  afkLog('🎁 MILESTONE CHEST — floor ' + AFK.floor + '! +' + diamonds + ' diamonds, +' + rubies + ' Rub' + (rubies === 1 ? 'y' : 'ies') + ', +' + pts + ' points.', '#ffdd44');
  say('Milestone chest on floor ' + AFK.floor + '! ' + diamonds + ' diamonds, ' + rubies + (rubies === 1 ? ' Ruby' : ' Rubies') + ' and ' + pts + ' descent points.');
}

// The stance buttons, above the potion button.
function afkRenderStance() {
  var host = document.getElementById('afk-stance');
  if (!host) {
    var potion = document.getElementById('afk-potion-btn');
    if (!potion || !potion.parentNode) return;
    host = document.createElement('div');
    host.id = 'afk-stance';
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'Stance');
    host.style.cssText = 'margin:8px 0;';
    potion.parentNode.parentNode.insertBefore(host, potion.parentNode);
  }
  var cur = AFK.stance || 'balanced';
  host.innerHTML = '<div style="font-family:Cinzel,serif;font-size:0.6rem;color:#909090;letter-spacing:0.15em;margin-bottom:4px;" aria-hidden="true">STANCE</div>' +
    '<div style="display:flex;gap:6px;">' + ['aggressive', 'balanced', 'careful'].map(function(id) {
      var st = AFK_STANCES[id], on = id === cur;
      return '<button class="menu-btn" onclick="afkSetStance(\'' + id + '\')" aria-pressed="' + on + '" aria-label="' + st.name + ' stance. ' + st.summary + '" style="flex:1;font-size:0.68rem;padding:8px;' + (on ? 'border-color:var(--gold);color:var(--gold);' : '') + '">' + st.name + '</button>';
    }).join('') + '</div>' +
    '<div style="font-size:0.7rem;color:#8888aa;font-style:italic;margin-top:4px;" aria-hidden="true">' + afkStance().summary + '</div>' +
    (AFK.rubiesFound ? '<div style="font-family:Cinzel,serif;font-size:0.65rem;color:#ffaacc;margin-top:4px;">♦️ ' + AFK.rubiesFound + ' Rubies this run</div>' : '');
}

// ── The Spire Beyond (12.4.1): this engine, past floor 1800 ──
// How deep the run is for difficulty and rewards: the floor in Endless; in
// the Beyond, floors past the summit plus 40 (as hard as Endless floor 40,
// then harder; its enemies hit and last 1.5 times as much).
function afkDepth() { return AFK.beyond ? AFK.floor - 1800 + 40 : AFK.floor; }
function afkBeyondBest() { return parseInt(DDStore.getItem('dd_spire_beyond') || '1800', 10) || 1800; }
function afkBeyondFoes() {
  var t = (typeof SPIRE_ENEMIES !== 'undefined') ? [].concat(SPIRE_ENEMIES.t4 || [], SPIRE_ENEMIES.t5 || []) : [];
  if (!t.length) return (ENEMIES.t3 || ENEMIES.t2);
  return t.map(function(e) { return { name: 'Beyond ' + e.name, icon: e.icon, hp: Math.round(e.hp / 3),
    atk: [Math.max(1, Math.round(e.atk[0] / 3)), Math.max(1, Math.round(e.atk[1] / 3))] }; });
}
function afkBeyondBoss(depth) {
  var list = (typeof SPIRE_BOSSES !== 'undefined' && SPIRE_BOSSES.length) ? SPIRE_BOSSES : AFK_BOSSES;
  var b = list[Math.floor(depth / 25) % list.length];
  return { name: 'Echo of ' + b.name.replace(/^The /, 'the '), icon: b.icon, hpMult: 2.5 + depth / 200, atkMult: 1.7 + depth / 400,
           pts: 150, color: '#ffcc66', msg: 'Something from the Spire below followed you up.' };
}
// "Climb the Spire Beyond" on the Endless setup screen, once the Time Eater falls.
function afkRenderBeyondButton() {
  var begin = document.querySelector('#screen-afk-setup button[onclick="startAFKRun()"]');
  if (!begin) return;
  var btn = document.getElementById('afk-beyond-btn');
  var open = typeof spireBeyondUnlocked === 'function' && spireBeyondUnlocked();
  if (!open) { if (btn) btn.remove(); return; }
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'afk-beyond-btn';
    btn.className = 'menu-btn';
    btn.style.cssText = 'width:100%;padding:14px;margin-bottom:8px;border-color:#ffcc66;color:#ffcc66;';
    btn.onclick = function() { startAFKRun(true); };
    begin.parentNode.insertBefore(btn, begin.nextSibling);
  }
  btn.textContent = '🗼 Climb the Spire Beyond (best: floor ' + afkBeyondBest() + ')';
  btn.setAttribute('aria-label', 'Climb the Spire Beyond, an automatic climb past floor 1800. Your best is floor ' + afkBeyondBest() + '.');
}
