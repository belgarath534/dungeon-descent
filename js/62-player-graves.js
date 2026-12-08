// ════════════════════════════════════════════════════════════════════════════
// 12.5 — PLAYER GRAVES (Graves.swift in the apps). Real deaths from the
// worldwide Obituary turn up as graves in other players' runs. You can leave
// the fallen hero a gift (50 gold, a Mystery Coin or an item from your bag),
// pay your respects, or walk on. The gift waits online, and the hero's player
// gets it the next time they open the game: no account needed, because the
// device remembers the ids of its own deaths.
// Firestore: deaths (the Obituary) and graveGifts, the same as the apps.
// Gifts come from other players' devices, so nothing in one is trusted.
// ════════════════════════════════════════════════════════════════════════════

var GRAVE_GOLD_GIFT = 50, GRAVES_PER_RUN = 3, GRAVES_MINE_LIMIT = 30;
var GRAVE_KEYS = { pool: 'dd_grave_pool', mine: 'dd_my_graves', visited: 'dd_graves_visited', claimed: 'dd_grave_gifts_claimed' };
var GRAVE_KEEPER_TYPES = ['music-player', 'enchanter', 'soul-trap', 'skill-orb', 'quest'];

function graveLoad(k) { try { var v = JSON.parse(DDStore.getItem(k) || 'null'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function graveSave(k, v) { try { DDStore.setItem(k, JSON.stringify(v)); } catch (e) {} }
function graveDb() {
  try { if (!window._fbDb && typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length && window._ddFirestore) window._fbDb = window._ddFirestore(); } catch (e) {}
  return window._fbDb || null;
}
function graveMine() { return graveLoad(GRAVE_KEYS.mine); }
function graveRememberMine(id) {
  var m = graveMine().filter(function(x) { return x !== id; });
  m.push(id); graveSave(GRAVE_KEYS.mine, m.slice(-GRAVES_MINE_LIMIT));
}
function graveMarkVisited(id) {
  var v = graveLoad(GRAVE_KEYS.visited);
  if (v.indexOf(id) === -1) { v.push(id); graveSave(GRAVE_KEYS.visited, v.slice(-300)); }
}
function graveBadWord(s) { try { return chatContainsBadWord(String(s || '')); } catch (e) { return false; } }

// Graves for a new run: not this device's own, not visited before, the run's own dungeon first.
function gravesForRun(dungeon) {
  var skip = graveMine().concat(graveLoad(GRAVE_KEYS.visited));
  var open = graveLoad(GRAVE_KEYS.pool).filter(function(g) { return g && g.id && g.name && skip.indexOf(g.id) === -1; });
  var here = open.filter(function(g) { return g.dungeon === dungeon; });
  var elsewhere = open.filter(function(g) { return g.dungeon !== dungeon; });
  return here.concat(elsewhere).slice(0, GRAVES_PER_RUN);
}

// The items that can be given: not legendaries, relics or one-of-a-kind keepers.
function graveCanGive(i) {
  if (!i || !i.name) return false;
  if (i.legendary || i.bossRelic || i.type === 'relic' || /mountainbreaker/i.test(i.name)) return false;
  return GRAVE_KEEPER_TYPES.indexOf(i.type) === -1;
}
function graveGiftable() { return (DS.inventory || []).filter(graveCanGive).slice(0, 8); }

// ── The event ──
function graveShow(title, text, choices) {
  // resolveEvent clears _activeEvent after the outcome runs, so a follow-up step waits a beat.
  setTimeout(function() {
    _activeEvent = { id: 'player-grave', title: title, text: text, choices: choices };
    setEvent('encounter', title + ' — ' + text);
    var html = choices.map(function(c, i) {
      return '<button class="dg-act-btn" onclick="resolveEvent(' + i + ')" aria-label="' + c.label.replace(/"/g, '&quot;') + '" style="margin-top:6px;">' + c.label + '</button>';
    }).join('');
    document.getElementById('dg-event').innerHTML += '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' + html + '</div>';
    say(title + '. ' + text + ' ' + choices.map(function(c) { return c.label; }).join(' or ') + '.');
    var first = document.querySelector('#dg-event .dg-act-btn'); if (first) first.focus();
  }, 0);
}
function graveSay(msg, good) { setEvent(good ? 'good' : '', msg); say(msg); try { addRunLog(msg, 'info'); } catch (e) {} }

function graveClose(g) {
  DS._graves = (DS._graves || []).filter(function(x) { return x.id !== g.id; });
  graveMarkVisited(g.id);
}
function graveBless() {
  var heal = Math.max(1, Math.floor(DS.maxHp / 4));
  DS.hp = Math.min(DS.maxHp, DS.hp + heal);
  DS.atkBonus = (DS.atkBonus || 0) + 2;
  try { updatePlayerBar(); updateTopBar(); } catch (e) {}
  return ' A warm hand rests on your shoulder, then is gone. The Mourner\'s Blessing: you heal ' + heal + ' HP and gain plus 2 attack for the rest of this run.';
}
function graveFrom() { var ch = CHARS[_charIdx]; return String((ch && ch.name) || 'A stranger').slice(0, 40); }

function graveSendGift(g, gift) {
  var db = graveDb(); if (!db) return;
  var data = { graveId: String(g.id).slice(0, 40), from: graveFrom(), gold: gift.gold || 0, coins: gift.coins || 0, timestamp: Date.now() };
  if (gift.item) {
    var s = JSON.stringify(gift.item);
    if (s.length <= 4000) data.item = s;
  }
  try { db.collection('graveGifts').add(data).catch(function(e) { console.warn('[graves] gift not sent', e && e.message); }); } catch (e) {}
}

function graveOpen(g) {
  var where = g.dungeon ? ' of ' + g.dungeon : '';
  var title = '🪦 A Fallen Hero\'s Grave';
  var text = 'A fresh grave, marked with a cracked shield and a name scratched in by hand. Here lies ' + g.name + ', a ' + g.cls + ', who fell on floor ' + g.floor + where + ' to ' + g.killedBy + '. Another player, in another dungeon just like this one. The dirt is still loose.';
  graveShow(title, text, [
    { label: 'Leave ' + GRAVE_GOLD_GIFT + ' gold', outcome: function() {
      if ((DS.gold || 0) < GRAVE_GOLD_GIFT) { say('You don\'t have ' + GRAVE_GOLD_GIFT + ' gold to leave. The grave waits.'); graveOpen(g); return; }
      DS.gold -= GRAVE_GOLD_GIFT; try { addGlobalGold(-GRAVE_GOLD_GIFT); } catch (e) {}
      graveClose(g); graveSendGift(g, { gold: GRAVE_GOLD_GIFT });
      graveSay('You press ' + GRAVE_GOLD_GIFT + ' gold into the loose dirt for ' + g.name + '.' + graveBless(), true);
    }},
    { label: 'Leave a Mystery Coin', outcome: function() {
      var coins = parseInt(DDStore.getItem('dd_mystery_coins') || '0', 10) || 0;
      if (coins < 1) { say('You don\'t have a Mystery Coin to leave. The grave waits.'); graveOpen(g); return; }
      DDStore.setItem('dd_mystery_coins', String(coins - 1));
      graveClose(g); graveSendGift(g, { coins: 1 });
      graveSay('You set a Mystery Coin on top of ' + g.name + '\'s grave. It glints once in the dark.' + graveBless(), true);
    }},
    { label: 'Leave an item from your bag', outcome: function() {
      var items = graveGiftable();
      if (!items.length) { say('You have nothing in your bag you can leave. The grave waits.'); graveOpen(g); return; }
      graveItems(g, items);
    }},
    { label: 'Pay your respects', outcome: function() {
      graveClose(g);
      DS.sp = Math.min(DS.maxSp || 100, (DS.sp || 0) + 10);
      try { updatePlayerBar(); } catch (e) {}
      graveSay('You kneel and say ' + g.name + '\'s name out loud, so the dungeon hears it once more. You feel steadier. Plus 10 SP.', true);
    }},
    { label: 'Walk on', outcome: function() {
      graveClose(g);
      graveSay('You walk on. ' + g.name + ' stays where they fell.');
    }}
  ]);
}

function graveItems(g, items) {
  var choices = items.map(function(it) {
    return { label: it.name + (it.level ? ', level ' + it.level : ''), outcome: function() {
      var at = DS.inventory.indexOf(it);
      if (at === -1) { graveOpen(g); return; }
      DS.inventory.splice(at, 1);
      try { renderInv(); } catch (e) {}
      graveClose(g); graveSendGift(g, { item: it });
      graveSay('You lay the ' + it.name + ' on ' + g.name + '\'s grave. It will be waiting for them.' + graveBless(), true);
    }};
  });
  choices.push({ label: 'Never mind', outcome: function() { say('You put it back in your bag.'); graveOpen(g); } });
  graveShow('🪦 A Gift for ' + g.name, 'What will you leave for ' + g.name + '? It will be waiting for them the next time they return.', choices);
}

var PLAYER_GRAVE_EVENT = { id: 'player-grave', weight: 3, type: 'encounter', title: '🪦 A Fallen Hero\'s Grave', text: '', choices: [],
  customTrigger: function() {
    var g = (DS._graves || [])[0];
    if (!g) return false;
    graveOpen(g);
    return true;
  }
};

// ── Receiving gifts ──
function graveCleanItem(item) {
  if (!item || typeof item !== 'object' || !graveCanGive(item)) return null;
  var out = {};
  Object.keys(item).forEach(function(k) {
    var v = item[k];
    if (k === 'atkRange' || k === 'legendary' || k === 'bossRelic') return;
    if (typeof v === 'string') out[k] = v.slice(0, 240);
    else if (typeof v === 'number' && isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v;
    else if (Array.isArray(v) && v.length <= 4 && v.every(function(n) { return typeof n === 'number' && isFinite(n); })) out[k] = v.slice();
  });
  function cap(k, hi, lo) { if (typeof out[k] === 'number') out[k] = Math.min(Math.max(lo || 0, out[k]), hi); }
  out.name = String(out.name || 'A gift').slice(0, 60);
  out.icon = String(out.icon || '🎁').slice(0, 4);
  out.desc = String(out.desc || '').slice(0, 240);
  cap('level', 50, 1); cap('defBase', 20); cap('atkBonus', 25); cap('defBonus', 15); cap('atk', 50); cap('def', 20);
  cap('heal', 100); cap('healPct', 1); cap('sp', 50); cap('gold', 100); cap('cost', 5000); cap('atkBoost', 25); cap('turns', 10);
  if (out.atkBase) out.atkBase = out.atkBase.slice(0, 2).map(function(n) { return Math.min(Math.max(0, n), 40); });
  out.id = 'grave-gift-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  return out;
}
function graveCleanGift(raw) {
  var g = { graveId: String(raw.graveId || ''), gold: Math.min(Math.max(0, parseInt(raw.gold, 10) || 0), GRAVE_GOLD_GIFT),
    coins: Math.min(Math.max(0, parseInt(raw.coins, 10) || 0), 1), item: null };
  if (raw.item) { try { g.item = graveCleanItem(typeof raw.item === 'string' ? JSON.parse(raw.item) : raw.item); } catch (e) {} }
  var from = String(raw.from || '').slice(0, 40).trim();
  g.from = !from || graveBadWord(from) ? 'A stranger' : from;
  return g.gold > 0 || g.coins > 0 || g.item ? g : null;
}
// Hands out gifts that reached this device's graves, each once. Returns one line per gift.
function graveReceive(docs) {
  var mine = graveMine(), claimed = graveLoad(GRAVE_KEYS.claimed), lines = [];
  docs.forEach(function(d) {
    if (mine.indexOf(d.data.graveId) === -1 || claimed.indexOf(d.id) !== -1) return;
    claimed.push(d.id);
    var g = graveCleanGift(d.data); if (!g) return;
    var what;
    if (g.gold > 0) { try { addGlobalGold(g.gold); } catch (e) {} what = g.gold + ' gold'; }
    else if (g.coins > 0) {
      DDStore.setItem('dd_mystery_coins', String((parseInt(DDStore.getItem('dd_mystery_coins') || '0', 10) || 0) + g.coins));
      what = 'a Mystery Coin';
    } else { addToGlobalInventory(g.item); what = g.item.name + '. It\'s in your saved items'; }
    lines.push('🪦 ' + g.from + ' found your grave and left you ' + what + '.');
  });
  graveSave(GRAVE_KEYS.claimed, claimed.slice(-500));
  return lines;
}

// ── Online: the pool of graves, and gifts left at yours ──
function graveLoadPool() {
  var db = graveDb(); if (!db) return Promise.resolve(false);
  return db.collection('deaths').orderBy('timestamp', 'desc').limit(60).get().then(function(snap) {
    var pool = [];
    snap.forEach(function(doc) {
      var x = doc.data() || {}, name = String(x.name || ''), killedBy = String(x.killedBy || 'unknown causes');
      if (!name || name === 'Unknown' || graveBadWord(name) || graveBadWord(killedBy)) return;
      pool.push({ id: doc.id, name: name.slice(0, 40), cls: String(x.cls || 'Warrior'), dungeon: String(x.dungeon || ''),
        killedBy: killedBy.slice(0, 80), floor: parseInt(x.floor, 10) || 1 });
    });
    graveSave(GRAVE_KEYS.pool, pool);
    return true;
  }).catch(function(e) { console.warn('[graves] pool', e && e.message); return false; });
}
function graveCollectGifts() {
  var db = graveDb(), mine = graveMine();
  if (!db || !mine.length) return Promise.resolve([]);
  return db.collection('graveGifts').where('graveId', 'in', mine.slice(-30)).limit(100).get().then(function(snap) {
    var docs = []; snap.forEach(function(d) { docs.push({ id: d.id, data: d.data() || {} }); });
    var lines = graveReceive(docs);
    lines.forEach(function(l, i) { setTimeout(function() { say(l); try { showToast(l); } catch (e) {} }, 4000 + i * 4000); });
    return lines;
  }).catch(function(e) { console.warn('[graves] gifts', e && e.message); return []; });
}

(function graveHooks() {
  // Your own deaths: the Obituary entry's id is remembered, for gifts.
  window.postDeathToObituary = postDeathToObituary = function(deathData) {
    try {
      var db = graveDb(); if (!db) return;
      db.collection('deaths').add({
        name: deathData.name || 'Unknown', cls: deathData.cls || 'Warrior', floor: deathData.floor || 1,
        dungeon: deathData.dungeon || 'Unknown', killedBy: deathData.killedBy || 'unknown causes',
        kills: deathData.kills || 0, gold: deathData.gold || 0,
        date: deathData.date || new Date().toLocaleDateString(), timestamp: Date.now()
      }).then(function(ref) { if (ref && ref.id) graveRememberMine(ref.id); })
        .catch(function(e) { console.warn('Obituary post failed:', e.message || e); });
    } catch (e) { console.warn('Obituary post error:', e); }
  };

  // The run's graves, chosen at the start and kept with a saved run.
  var origInit = window.initDungeon;
  window.initDungeon = initDungeon = function() {
    var r = origInit.apply(this, arguments);
    try { DS._graves = gravesForRun(DS.dungeon); } catch (e) { DS._graves = []; }
    return r;
  };
  var origSave = window.saveProgress;
  window.saveProgress = saveProgress = function() {
    var r = origSave.apply(this, arguments);
    try { var ch = CHARS[_charIdx]; if (ch && ch.midRunSave) { ch.midRunSave._graves = DS._graves || []; saveChars(); } } catch (e) {}
    return r;
  };
  var origRestore = window.restoreMidRun;
  window.restoreMidRun = restoreMidRun = function(ch) {
    var s = ch && ch.midRunSave ? ch.midRunSave : null;
    var r = origRestore.apply(this, arguments);
    try { DS._graves = s && Array.isArray(s._graves) ? s._graves : gravesForRun(DS.dungeon); } catch (e) {}
    return r;
  };

  // A grave can be found in any dungeon while the run still has one.
  var origRoll = window.rollDungeonEvent;
  window.rollDungeonEvent = rollDungeonEvent = function() {
    var has = DS && DS._graves && DS._graves.length;
    if (has) { PLAYER_GRAVE_EVENT.dungeons = [DS.dungeon]; DUNGEON_EVENTS.push(PLAYER_GRAVE_EVENT); }
    try { return origRoll.apply(this, arguments); }
    finally { if (has) { var i = DUNGEON_EVENTS.indexOf(PLAYER_GRAVE_EVENT); if (i !== -1) DUNGEON_EVENTS.splice(i, 1); } }
  };

  // At launch: load the graves, then check for gifts (Firebase starts after the page).
  var tries = 0;
  (function start() {
    if (graveDb()) { graveLoadPool(); graveCollectGifts(); return; }
    if (++tries < 10) setTimeout(start, 3000);
  })();
})();
