// ════════════════════════════════════════════════════════════════════════════
// 12.6 — HEIST MODE (Lair.swift, LairStore.swift and LairView.swift in the apps)
// Build a Lair (monsters from the dungeons you've reached, traps, events and
// a puzzle, in the order you choose) to guard a vault that fills with gold
// while you're away, and raid other players' Lairs to steal from theirs.
// Lairs live where the apps keep them: the Realtime Database,
// "pvp_rooms/<lair id>", kind "lair", with raids under "raids". The plan is
// the same JSON the iPhone and Android write, so everyone raids everyone.
// A raid is a run of one floor: the Lair's rooms in order, then the vault.
// It never costs the hero a life, a level or their gold: only the entry fee.
// ════════════════════════════════════════════════════════════════════════════

var LAIR = { maxMonsters: 15, maxTraps: 15, maxEvents: 5, maxPuzzles: 1, maxBosses: 1, nameLimit: 30,
  entryFee: 25, stealShare: 0.30, jammedShare: 0.5, shieldHours: 4, levelRange: 5, capHours: 24, key: 'dd_lair' };
var LAIR_UI = { tab: 'lair', section: 'monsters', source: null, plan: null, owner: '', msg: '', charIdx: -1,
  all: [], loading: false, failed: false };

function _lzE(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function _lzNow() { return Date.now() / 1000; }
function _lzRoot() { return window._fbRtdb ? window._fbRtdb.ref('pvp_rooms') : null; }
function _lzHex(n) { var s = ''; while (s.length < n) s += Math.random().toString(16).slice(2); return s.slice(0, n); }
function _lzUuid() { var h = _lzHex(32).toUpperCase(); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); }
function _lzBad(s) { try { return chatContainsBadWord(String(s || '')) || (typeof ecContainsBadWord === 'function' && ecContainsBadWord(String(s || ''))); } catch (e) { return false; } }
function _lzPlural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

// ── The pieces ──
var LAIR_TIERS = ['t1', 't2', 't3', 'elites', 'bosses'];
function lairTierLabel(t) { return { t1: 'Common', t2: 'Strong', t3: 'Deadly', elites: 'Elite', bosses: 'Boss' }[t] || 'Custom'; }
function lairPool(dungeon) {
  var m = { 'Crypt of Malachar': 'ENEMIES', 'The Ashbound Wastes': 'ASH_ENEMIES', 'Frosthold Abyss': 'FROST_ENEMIES',
    'The Sunken Archives': 'SUNKEN_ENEMIES', 'The Hollow': 'HOLLOW_ENEMIES', 'The Whispering Forest': 'WHISPER_ENEMIES',
    'The Infernal Descent': 'INFERNAL_ENEMIES', 'The Abyssal Deep': 'ABYSSAL_ENEMIES', 'The Shadow World': 'SHADOW_ENEMIES',
    'The Sky Ruins': 'SKY_ENEMIES' }[dungeon];
  return (m && window[m]) || null;
}
function lairTemplates(dungeon, tier) {
  if (tier === 'elites') return (typeof ELITE_ENEMIES !== 'undefined' && ELITE_ENEMIES[dungeon]) || [];
  var p = lairPool(dungeon); if (!p) return [];
  return (tier === 'bosses' ? p.bossPool : p[tier]) || [];
}
function lairMonster(tier, dungeon, t) {
  var a = Array.isArray(t.atk) ? t.atk : [t.atk || 5, t.atk || 5];
  var m = { tier: tier, dungeon: dungeon, name: String(t.name), icon: t.icon || '👹', hp: Math.max(1, Math.round(t.hp || 30)),
    atkLo: Math.max(1, Math.round(a[0])), atkHi: Math.max(Math.round(a[0]), Math.round(a[1])) };
  if (t.desc) m.desc = String(t.desc);
  return m;
}
function lairMonsters(dungeon) {
  return LAIR_TIERS.map(function(tier) {
    return { tier: tier, list: lairTemplates(dungeon, tier).filter(function(t) { return t && t.name; }).map(function(t) { return lairMonster(tier, dungeon, t); }) };
  });
}
// One of your community enemies: as it was made.
function lairCustom(ce) {
  var atk = Array.isArray(ce.atk) ? (ce.atk[0] + ce.atk[1]) / 2 : (ce.atk || 6);
  var m = { tier: 'custom', dungeon: '', name: String(ce.name), icon: ce.icon || '👤', hp: Math.max(1, Math.round(ce.hp || 30)),
    atkLo: Math.max(1, Math.floor(atk * 0.8)), atkHi: Math.max(1, Math.floor(atk * 1.2)) };
  if (ce.desc) m.desc = String(ce.desc);
  if (ce.creator) m.creator = String(ce.creator);
  m.atkHi = Math.max(m.atkLo, m.atkHi);
  return m;
}

// The game's traps (pushing back hurts instead), then traps made for Lairs.
var LAIR_TRAPS = (function() {
  var list = [], icons = { poison: '🧪', burn: '🔥', sp: '🌀', freeze: '❄️', pushback: '💨' };
  ['crypt', 'ashbound', 'frosthold', 'nightmare'].forEach(function(k) {
    ((typeof TRAP_TYPES !== 'undefined' && TRAP_TYPES[k]) || []).forEach(function(t) {
      var id = 'game-' + t.name.toLowerCase().replace(/ /g, '-');
      if (list.some(function(x) { return x.id === id; })) return;
      var push = t.effect === 'pushback';
      list.push({ id: id, name: t.name, icon: icons[t.effect] || '⚠️', desc: t.msg, damage: push ? Math.max(t.damage, 12) : t.damage,
        effect: push ? 'none' : t.effect, turns: t.turns, msg: t.msg });
    });
  });
  return list.concat([
    { id: 'lair-blade', name: 'Swinging Blade', icon: '🪓', desc: 'A blade swings out of the dark. 18 damage.', damage: 18, effect: 'none', turns: 0, msg: 'A blade swings out of the dark and cuts you for 18 damage!' },
    { id: 'lair-pit', name: 'Spike Pit', icon: '🕳️', desc: 'The floor gives way over spikes. 22 damage.', damage: 22, effect: 'none', turns: 0, msg: 'The floor gives way! You land on spikes for 22 damage!' },
    { id: 'lair-ceiling', name: 'Crushing Ceiling', icon: '🧱', desc: 'The ceiling drops. 26 damage.', damage: 26, effect: 'none', turns: 0, msg: 'The ceiling drops on you! 26 damage!' },
    { id: 'lair-gas', name: 'Poison Gas', icon: '☠️', desc: 'Green gas fills the room. 6 damage a turn for 4 turns.', damage: 4, effect: 'poison', turns: 4, msg: 'Green gas fills the room. You\'re poisoned for 4 turns.' },
    { id: 'lair-glyph', name: 'Flame Glyph', icon: '🔥', desc: 'A glyph bursts into flame. 10 damage, then burning.', damage: 10, effect: 'burn', turns: 3, msg: 'A glyph bursts into flame! 10 damage, and you\'re burning.' },
    { id: 'lair-frost', name: 'Frost Rune', icon: '❄️', desc: 'A rune freezes you in place: you lose your first move in the next fight.', damage: 8, effect: 'freeze', turns: 0, msg: 'A frost rune freezes you! 8 damage, and you\'re frozen.' },
    { id: 'lair-leech', name: 'Soul Leech', icon: '🌀', desc: 'A glyph drains your spirit. Minus 8 SP.', damage: 0, effect: 'sp', turns: 0, msg: 'A glyph drains your spirit. You lose 8 SP.' },
    { id: 'lair-alarm', name: 'Alarm Bell', icon: '🔔', desc: 'A bell rings out. The next monster is ready for you: 25% more HP.', damage: 0, effect: 'alarm', turns: 0, msg: 'A bell rings out through the Lair! The next monster knows you\'re coming.' }
  ]);
})();
function lairTrap(id) { return LAIR_TRAPS.filter(function(t) { return t.id === id; })[0] || null; }

// The game's events a Lair can hold (the same ids as the apps).
var LAIR_EVENTS = [
  ['shrine', '⛩ Ancient Shrine', 'Any dungeon'], ['chest', '📦 Mysterious Chest', 'Any dungeon'], ['wounded', '🩸 Wounded Adventurer', 'Any dungeon'],
  ['inscription', '📜 Ancient Inscription', 'Any dungeon'], ['julio', '🧍 A Familiar Stranger (Julio)', 'Any dungeon'],
  ['fairy-bargain', '🧚 The Fairy\'s Bargain', 'Any dungeon'], ['relic-altar', '🗿 The Relic Altar', 'Any dungeon'],
  ['abyssal-singing', '🧜 The Singing', 'The Abyssal Deep'], ['abyssal-crack', '🌊 Pressure Crack', 'The Abyssal Deep'],
  ['abyssal-ship', '⚓ The Sunken Ship', 'The Abyssal Deep'], ['abyssal-shrine', '✨ Bioluminescent Shrine', 'The Abyssal Deep'],
  ['weeping-child', '👶 The Weeping Child', 'The Hollow'], ['weeping-mother', '👩 The Weeping Mother', 'The Hollow'],
  ['shadow-mirror', '🪞 The Mirror', 'The Shadow World'], ['shadow-voice', '🗣 The Voice', 'The Shadow World'],
  ['shadow-handwriting', '✍️ The Handwriting', 'The Shadow World'], ['shadow-offering', '🎁 The Offering', 'The Shadow World'],
  ['shadow-two-doors', '🚪 The Two Doors', 'The Shadow World'], ['sky-ivy', '🌿 Strangling Ivy', 'The Sky Ruins'],
  ['sky-spore', '🍄 Spore Pod', 'The Sky Ruins'], ['sky-thornwall', '🌹 Thornwall', 'The Sky Ruins'], ['sky-siren', '🌸 Siren Bloom', 'The Sky Ruins']
].map(function(e) { return { id: e[0], name: e[1], from: e[2] }; });
function lairEventInfo(id) { return LAIR_EVENTS.filter(function(e) { return e.id === id; })[0] || null; }
// The web's own copy of an event, if it has one.
function lairWebEvent(id) {
  var all = (typeof DUNGEON_EVENTS !== 'undefined' ? DUNGEON_EVENTS : []).slice();
  if (typeof FAIRY_BARGAIN_EVENT !== 'undefined') all.push(FAIRY_BARGAIN_EVENT);
  if (typeof RELIC_ALTAR_EVENT !== 'undefined') all.push(RELIC_ALTAR_EVENT);
  return all.filter(function(e) { return e && e.id === id; })[0] || null;
}
function lairEventPlayable(id) {
  return !!lairWebEvent(id) || (id === 'weeping-child' && typeof triggerWeepingChild === 'function') || (id === 'weeping-mother' && typeof triggerWeepingMother === 'function');
}

var LAIR_PUZZLES = [
  { id: 'riddle-gate', name: 'Riddle Gate', icon: '🗝️', desc: 'A stone face asks the raider a riddle. A wrong answer jams the vault: they take half as much.' },
  { id: 'rune-lock', name: 'Rune Lock', icon: '🔢', desc: 'Glowing runes count out a pattern; the raider picks the next one. A wrong answer jams the vault and rings the alarm.' },
  { id: 'lever-room', name: 'Three Levers', icon: '🎚️', desc: 'Three levers, and a hint scratched on the wall. The wrong lever jams the vault and drops a trap.' }
];
function lairPuzzle(id) { return LAIR_PUZZLES.filter(function(p) { return p.id === id; })[0] || null; }
function _lzRoll(n) { return Math.floor(Math.random() * n); }
function _lzShuffled(right, wrong) {
  var a = [right].concat(wrong);
  for (var i = a.length - 1; i > 0; i--) { var j = _lzRoll(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
  return { answers: a, correct: Math.max(0, a.indexOf(right)) };
}
function lairQuestion(id) {
  if (id === 'rune-lock') {
    var start = 1 + _lzRoll(9), step = 2 + _lzRoll(6), seq = [0, 1, 2, 3].map(function(i) { return start + i * step; }), next = start + 4 * step;
    var s = _lzShuffled(String(next), [String(next + step), String(next - 1)]);
    return { q: 'The runes glow one by one: ' + seq.join(', ') + '. Which rune comes next?', answers: s.answers, correct: s.correct };
  }
  if (id === 'lever-room') {
    var hints = [['Scratched on the wall: the one that is not first and not last.', 1], ['Scratched on the wall: where the sun sets.', 0], ['Scratched on the wall: the hand most people write with.', 2]];
    var h = hints[_lzRoll(hints.length)];
    return { q: 'Three levers stand in a row. ' + h[0] + ' Which do you pull?', answers: ['The left lever', 'The middle lever', 'The right lever'], correct: h[1] };
  }
  var r = (typeof BOSS_RIDDLES !== 'undefined' && BOSS_RIDDLES.length) ? BOSS_RIDDLES[_lzRoll(BOSS_RIDDLES.length)] : { q: 'What has keys but opens no locks?', a: ['A piano', 'A door', 'A map'], correct: 0 };
  var right = r.a[r.correct || 0], s2 = _lzShuffled(right, r.a.filter(function(x, i) { return i !== (r.correct || 0); }));
  return { q: r.q, answers: s2.answers, correct: s2.correct };
}

// ── The plan ──
function lairStep(kind, ref, monster) { var s = { id: _lzUuid(), kind: kind, ref: ref }; if (monster) s.monster = monster; return s; }
function lairCount(p, k) { return p.steps.filter(function(s) { return s.kind === k; }).length; }
function lairBosses(p) { return p.steps.filter(function(s) { return s.monster && s.monster.tier === 'bosses'; }).length; }
function lairSummary(p) {
  var parts = [_lzPlural(lairCount(p, 'monster'), 'monster', 'monsters'), _lzPlural(lairCount(p, 'trap'), 'trap', 'traps'),
    _lzPlural(lairCount(p, 'event'), 'event', 'events'), lairCount(p, 'puzzle') ? 'a puzzle' : 'no puzzle'];
  return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + '.';
}
function lairStepLabel(s) {
  if (s.kind === 'monster') {
    var m = s.monster; if (!m) return 'Monster: ' + s.ref;
    return 'Monster: ' + m.icon + ' ' + m.name + ', ' + lairTierLabel(m.tier) + (m.dungeon ? ', from ' + m.dungeon : m.creator ? ', made by ' + m.creator : '');
  }
  if (s.kind === 'trap') { var t = lairTrap(s.ref); return 'Trap: ' + (t ? t.icon + ' ' + t.name : s.ref); }
  if (s.kind === 'event') { var e = lairEventInfo(s.ref); return 'Event: ' + (e ? e.name : s.ref); }
  var pz = lairPuzzle(s.ref); return 'Puzzle: ' + (pz ? pz.icon + ' ' + pz.name : s.ref);
}
function lairProblem(p) {
  var name = String(p.name || '').trim(), n = Array.from(name).length;
  if (!name) return 'Give your Lair a name.';
  if (n > LAIR.nameLimit) return 'The name can be up to ' + LAIR.nameLimit + ' letters.';
  if (n < 2) return 'The name is too short.';
  if (_lzBad(name)) return 'That name isn\'t allowed. Please choose another.';
  if (!lairCount(p, 'monster')) return 'Add at least one monster to guard your vault.';
  if (lairCount(p, 'monster') > LAIR.maxMonsters) return 'Up to ' + LAIR.maxMonsters + ' monsters.';
  if (lairBosses(p) > LAIR.maxBosses) return 'Only one boss can guard a Lair.';
  if (lairCount(p, 'trap') > LAIR.maxTraps) return 'Up to ' + LAIR.maxTraps + ' traps.';
  if (lairCount(p, 'event') > LAIR.maxEvents) return 'Up to ' + LAIR.maxEvents + ' events.';
  if (lairCount(p, 'puzzle') > LAIR.maxPuzzles) return 'Only one puzzle.';
  for (var i = 0; i < p.steps.length; i++) {
    var s = p.steps[i];
    if (s.kind === 'monster' && !s.monster) return 'A monster in your Lair is missing. Remove it and add it again.';
    if (s.kind === 'trap' && !lairTrap(s.ref)) return 'A trap in your Lair no longer exists. Remove it.';
    if (s.kind === 'event' && !lairEventInfo(s.ref)) return 'An event in your Lair no longer exists. Remove it.';
    if (s.kind === 'puzzle' && !lairPuzzle(s.ref)) return 'The puzzle in your Lair no longer exists. Remove it.';
  }
  return null;
}
function lairCanAdd(s, p) {
  if (s.kind === 'monster') {
    if (lairCount(p, 'monster') >= LAIR.maxMonsters) return 'Your Lair already has ' + LAIR.maxMonsters + ' monsters.';
    if (s.monster && s.monster.tier === 'bosses' && lairBosses(p) >= LAIR.maxBosses) return 'Your Lair already has a boss. Only one boss can guard a Lair.';
  }
  if (s.kind === 'trap' && lairCount(p, 'trap') >= LAIR.maxTraps) return 'Your Lair already has ' + LAIR.maxTraps + ' traps.';
  if (s.kind === 'event') {
    if (lairCount(p, 'event') >= LAIR.maxEvents) return 'Your Lair already has ' + LAIR.maxEvents + ' events.';
    if (p.steps.some(function(x) { return x.kind === 'event' && x.ref === s.ref; })) return 'That event is already in your Lair.';
  }
  if (s.kind === 'puzzle' && lairCount(p, 'puzzle') >= LAIR.maxPuzzles) return 'Your Lair already has a puzzle.';
  return null;
}
function lairRate(p) { return 10 + lairCount(p, 'monster') + lairCount(p, 'trap') + 2 * lairCount(p, 'event') + 3 * lairCount(p, 'puzzle'); }
function lairCap(p) { return Math.floor(lairRate(p) * LAIR.capHours); }
function lairVaultOf(stored, since, now, p) {
  var hours = Math.max(0, now - since) / 3600, earned = Math.floor(lairRate(p) * hours);
  return Math.min(Math.max(lairCap(p), stored), stored + earned);
}
// What's saved online: only the plan's own fields, as the apps write them.
function lairPlanJson(p) {
  return JSON.stringify({ name: p.name, theme: p.theme, steps: p.steps.map(function(s) {
    var o = { id: s.id, kind: s.kind, ref: s.ref };
    if (s.monster) {
      var m = s.monster, mo = { tier: m.tier, dungeon: m.dungeon, name: m.name, icon: m.icon, hp: m.hp, atkLo: m.atkLo, atkHi: m.atkHi };
      if (m.desc) mo.desc = m.desc; if (m.creator) mo.creator = m.creator;
      o.monster = mo;
    }
    return o;
  }) });
}
function lairPlanFrom(s) {
  try {
    var p = JSON.parse(s);
    if (!p || typeof p.name !== 'string' || !Array.isArray(p.steps)) return null;
    return { name: p.name, theme: p.theme || 'Crypt of Malachar', steps: p.steps.filter(function(x) { return x && x.kind && x.ref != null; }) };
  } catch (e) { return null; }
}

// ── Your Lair, on this device ──
function lairLoad() {
  var s = null;
  try { s = JSON.parse(DDStore.getItem(LAIR.key) || 'null'); } catch (e) {}
  if (!s || !s.id) s = { id: 'lair_' + _lzHex(12) };
  ['stored', 'since', 'shieldUntil', 'collected', 'defended', 'robbed', 'raidsWon', 'raidsLost', 'goldStolen'].forEach(function(k) { s[k] = +s[k] || 0; });
  if (!Array.isArray(s.reports)) s.reports = [];
  return s;
}
function lairSave(s) { try { DDStore.setItem(LAIR.key, JSON.stringify(s)); } catch (e) {} }
function lairVault(s, now) { return s.plan ? lairVaultOf(s.stored, s.since, now, s.plan) : 0; }
function lairShielded(s, now) { return s.shieldUntil > now; }
function lairReportLine(r) {
  return r.won ? r.raider + ' broke into your vault and stole ' + r.gold + ' gold. ' + r.note
    : r.raider + ' raided your Lair and fell. ' + r.note + ' Their ' + r.gold + ' gold entry fee is in your vault.';
}
function lairReceive(incoming, s, now) {
  var seen = s.reports.map(function(r) { return r.id; });
  var fresh = incoming.filter(function(r) { return seen.indexOf(r.id) === -1; }).sort(function(a, b) { return a.at - b.at; });
  if (!fresh.length) return [];
  var v = lairVault(s, now);
  fresh.forEach(function(r) {
    if (r.won) { v -= Math.min(v, Math.max(0, r.gold)); s.robbed++; s.shieldUntil = Math.max(s.shieldUntil, r.at + LAIR.shieldHours * 3600); }
    else { v += Math.max(0, Math.min(r.gold, LAIR.entryFee)); s.defended++; }
  });
  s.stored = v; s.since = now;
  s.reports = fresh.slice().reverse().concat(s.reports).slice(0, 30);
  return fresh.slice().reverse();
}

// ── Online ──
function lairDecode(id, v) {
  if (!v || v.kind !== 'lair') return null;
  var plan = typeof v.plan === 'string' ? lairPlanFrom(v.plan) : null; if (!plan) return null;
  return { id: id, owner: v.owner || 'Someone', level: +v.level || 1, plan: plan, stored: +v.stored || 0, since: +v.since || 0, shieldUntil: +v.shieldUntil || 0 };
}
function lairLoadAll() {
  var root = _lzRoot();
  if (!root) { LAIR_UI.failed = true; return Promise.resolve(); }
  LAIR_UI.loading = true;
  return root.orderByChild('kind').equalTo('lair').once('value').then(function(snap) {
    var list = [];
    snap.forEach(function(c) { var l = lairDecode(c.key, c.val()); if (l) list.push(l); });
    LAIR_UI.all = list; LAIR_UI.loading = false; LAIR_UI.failed = false;
  }).catch(function() { LAIR_UI.loading = false; LAIR_UI.failed = true; });
}
function lairTargets(level) {
  var now = _lzNow(), mine = lairLoad().id, blocked = [];
  try { blocked = JSON.parse(DDStore.getItem('dd_blocked_players') || '[]'); } catch (e) {}
  var open = LAIR_UI.all.filter(function(l) {
    return l.id !== mine && l.shieldUntil <= now && !lairProblem(l.plan) && blocked.indexOf(String(l.owner).trim().toLowerCase()) === -1;
  });
  var near = open.filter(function(l) { return Math.abs(l.level - level) <= LAIR.levelRange; });
  return (near.length ? near : open).sort(function(a, b) { return lairVaultOf(b.stored, b.since, now, b.plan) - lairVaultOf(a.stored, a.since, now, a.plan); });
}
function lairPublish(s, owner, level) {
  var root = _lzRoot(); if (!root) return Promise.reject();
  return root.child(s.id).update({ kind: 'lair', owner: owner, level: level, plan: lairPlanJson(s.plan), stored: s.stored, since: s.since,
    shieldUntil: s.shieldUntil, updatedAt: Date.now() }).then(function() { lairLoadAll(); });
}
function lairSync() {
  var s = lairLoad(), root = _lzRoot();
  if (!s.plan || !root) return Promise.resolve([]);
  return root.child(s.id).child('raids').once('value').then(function(snap) {
    var reports = [];
    snap.forEach(function(c) {
      var v = c.val() || {};
      reports.push({ id: c.key, raider: String(v.raider || 'Someone').slice(0, 40), won: v.won === true, gold: Math.max(0, +v.gold || 0), at: +v.at || 0, note: String(v.note || '').slice(0, 200) });
    });
    var save = lairLoad(), fresh = lairReceive(reports, save, _lzNow());
    lairSave(save);
    if (fresh.length) root.child(save.id).update({ stored: save.stored, since: save.since, shieldUntil: save.shieldUntil }).catch(function() {});
    reports.forEach(function(r) { root.child(save.id).child('raids').child(r.id).remove().catch(function() {}); });
    return fresh;
  }).catch(function() { return []; });
}
function lairVaultChanged(s) { var root = _lzRoot(); if (root && s.plan) root.child(s.id).update({ stored: s.stored, since: s.since }).catch(function() {}); }
function lairRemoveOnline(s) { var root = _lzRoot(); if (root) root.child(s.id).remove().then(lairLoadAll).catch(function() {}); }
function lairSendReport(raid, raider, won, killedBy) {
  var root = _lzRoot(); if (!root) return;
  var now = _lzNow(), id = 'r' + _lzHex(14), loot = lairLoot(raid);
  var got = _lzPlural(raid.monstersBeaten, 'monster', 'monsters') + ' beaten, ' + _lzPlural(raid.trapsDisarmed, 'trap', 'traps') + ' disarmed.';
  var note = won ? got : 'Stopped by ' + (killedBy || 'your Lair') + ' after ' + Math.max(0, raid.index - 1) + ' of ' + raid.steps.length + ' rooms.';
  var gold = won ? loot : LAIR.entryFee, path = root.child(raid.lairId);
  path.child('raids').child(id).set({ raider: raider, won: won, gold: gold, at: now, note: note }).catch(function() {});
  var up = { stored: Math.max(0, raid.vault + (won ? -gold : LAIR.entryFee)), since: now };
  if (won) up.shieldUntil = now + LAIR.shieldHours * 3600;
  path.update(up).catch(function() {});
}

// ── A raid ──
function lairLoot(raid) { return Math.floor(raid.vault * LAIR.stealShare * (raid.jammed ? LAIR.jammedShare : 1)); }
function lairFloorFor(tier) { return { t1: 2, t2: 5, t3: 8, elites: 8 }[tier] || 10; }
function lairEnemy(m, alarm) {
  var t = m.tier === 'custom' ? null : lairTemplates(m.dungeon, m.tier).filter(function(x) { return x.name === m.name; })[0];
  var e = t ? JSON.parse(JSON.stringify(t)) : { name: m.name, icon: m.icon, hp: m.hp, atk: [m.atkLo, Math.max(m.atkLo, m.atkHi)], gold: [3, 9], desc: m.desc };
  e.maxHp = e.hp;
  if (m.tier !== 'custom' && typeof scaleEventEnemy === 'function') {
    var f = DS.floor; DS.floor = lairFloorFor(m.tier);
    try { e = scaleEventEnemy(e); } finally { DS.floor = f; }
  }
  if (m.tier === 'elites') e.isElite = true;
  // A Lair's boss is as tough as one, but its fall doesn't end the "floor".
  if (m.tier === 'bosses') { e.hp = Math.round(e.hp * 1.3); e.isElite = true; }
  delete e.isBoss;
  if (alarm) e.hp = Math.round(e.hp * 1.25);
  e.maxHp = e.hp;
  if (m.creator) e._creator = m.creator;
  e._lairMonster = true;
  return e;
}
function lairDisarmChance() {
  var c = 0.55;
  if (['Rogue', 'Thief', 'Ranger', 'Assassin', 'Monk'].indexOf(DS.cls) !== -1) c += 0.20;
  return Math.min(0.9, c);
}
function lairRaiderName() {
  var u = DDStore.getItem('dd_chat_username'), ch = CHARS[_charIdx];
  return String(u || (ch && ch.name) || 'A raider').slice(0, 40);
}

function lairStartRaid(l) {
  var i = LAIR_UI.charIdx, ch = CHARS[i];
  if (!ch) { say('Pick a hero first.'); return; }
  if (ch.midRunSave) { say(ch.name + ' is in the middle of a run. Finish it or leave it first.'); return; }
  if (!spendGlobalGold(LAIR.entryFee)) { say('You need ' + LAIR.entryFee + ' gold to enter.'); return; }
  var now = _lzNow();
  var raid = { lairId: l.id, lairName: l.plan.name, owner: l.owner, theme: l.plan.theme, steps: l.plan.steps, vault: Math.max(0, lairVaultOf(l.stored, l.since, now, l.plan)),
    index: 0, jammed: false, alarm: false, question: null, monstersBeaten: 0, trapsDisarmed: 0, trapsSprung: 0 };
  _charIdx = i;
  // Put back afterwards, like a community dungeon: a raid never moves the hero's own progress.
  ch._lairOrig = { dungeon: ch.dungeon, floor: ch.floor, completed: !!ch.completed, ngPlusActive: !!ch.ngPlusActive, midRunSave: null };
  var theme = (getUnlockedDungeons().indexOf(raid.theme) !== -1 || lairPool(raid.theme)) ? raid.theme : 'Crypt of Malachar';
  ch.dungeon = theme; ch.floor = 1; ch.midRunSave = null; ch.completed = false; ch.ngPlusActive = false;
  saveChars();
  initDungeon(ch);
  DS._lairRaid = raid;
  DS.floor = 1; DS.roomsOnFloor = 0; DS.floorRoomsNeeded = 999;
  DS._graves = [];
  try { sfx('sfx-select'); } catch (e) {}
  goTo('dungeon');
  showDgPanels(true, false, false);
  setEvent('encounter', '🗡 ' + raid.lairName + ', ' + raid.owner + '\'s Lair. ' + _lzPlural(raid.steps.length, 'room stands', 'rooms stand') + ' between you and the vault. Enter when you\'re ready.');
  try { playTrack('heist-sneak'); } catch (e) {}
  setTimeout(function() { say(ch.name + ' slips into ' + raid.lairName + ', ' + raid.owner + '\'s Lair. ' + raid.steps.length + ' rooms stand between you and the vault. Enter the first room when you\'re ready.'); }, 900);
}

function lairShowChoices(title, text, choices) {
  setTimeout(function() {
    _activeEvent = { id: 'lair-room', title: title, text: text, choices: choices };
    setEvent('encounter', title + ' — ' + text);
    var html = choices.map(function(c, i) {
      return '<button class="dg-act-btn" onclick="resolveEvent(' + i + ')" aria-label="' + _lzE(c.label) + '" style="margin-top:6px;">' + _lzE(c.label) + '</button>';
    }).join('');
    document.getElementById('dg-event').innerHTML += '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' + html + '</div>';
    say(title + '. ' + text + ' ' + choices.map(function(c) { return c.label; }).join(' or ') + '.');
    var first = document.querySelector('#dg-event .dg-act-btn'); if (first) first.focus();
  }, 0);
}
function lairSay(msg, good) { setEvent(good ? 'good' : 'danger', msg); say(msg); try { addLog(msg); } catch (e) {} try { updatePlayerBar(); updateTopBar(); updateXPBar(); } catch (e) {} }
function lairCurrent() { var r = DS._lairRaid; return r ? r.steps[r.index - 1] : null; }

function lairSpring(t, prefix) {
  var raid = DS._lairRaid; raid.trapsSprung++;
  try { sfx('sfx-trap'); } catch (e) {}
  DS.hp = Math.max(0, DS.hp - t.damage);
  if (t.effect === 'poison' || t.effect === 'burn') DS.trapDoT = { turns: t.turns, dmg: 6, name: t.name };
  if (t.effect === 'sp') DS.sp = Math.max(0, (DS.sp || 0) - 8);
  if (t.effect === 'freeze') DS.frozen = true;
  if (t.effect === 'alarm') raid.alarm = true;
  DS._lairKiller = t.name;
  lairSay(prefix + ' Trap! ' + t.icon + ' ' + t.name + ': ' + t.msg + ' HP: ' + DS.hp + ' of ' + DS.maxHp + '.');
  if (DS.hp <= 0) setTimeout(handleDeath, 600);
}

function lairEnterRoom() {
  var raid = DS._lairRaid;
  if (DS.inCombat && DS.enemy && DS.enemy.hp > 0) { say('Cannot enter room during combat.'); showDgPanels(false, true, false); return; }
  var ev = document.getElementById('dg-event');
  if (ev && ev.style.display !== 'none' && ev.querySelector('button')) { say('Cannot enter room. Resolve the current event first.'); return; }
  var blocking = ['two-doors-overlay', 'security-room-overlay'];
  for (var b = 0; b < blocking.length; b++) { var o = document.getElementById(blocking[b]); if (o && getComputedStyle(o).display !== 'none') { say('Resolve the current event first.'); return; } }
  if (DS.wepingChildActive) { say('Choose how to respond to the Weeping Child first.'); return; }
  try { fxTickTrapPoison(); } catch (e) {}
  if (DS.hp <= 0) { handleDeath(); return; }
  DS.inCombat = false; DS.defending = false;
  if (DS.sp !== undefined) DS.sp = Math.min(DS.maxSp, DS.sp + 2);
  if (raid.index >= raid.steps.length) { lairReachVault(); return; }
  var step = raid.steps[raid.index];
  raid.index++;
  var room = 'Room ' + raid.index + ' of ' + raid.steps.length + '. ';
  try { saveProgress(); } catch (e) {}
  if (step.kind === 'monster') {
    var m = step.monster || { tier: 't1', dungeon: raid.theme, name: step.ref, icon: '👹', hp: 30, atkLo: 4, atkHi: 9 };
    DS.enemy = lairEnemy(m, raid.alarm);
    raid.alarm = false;
    DS._lairKiller = DS.enemy.name;
    showDgPanels(false, true, false);
    setEvent('danger', room + DS.enemy.icon + ' ' + DS.enemy.name + ' guards this room. ' + DS.enemy.hp + ' HP.');
    say(room + DS.enemy.name + ' guards this room. ' + DS.enemy.hp + ' HP.');
    startCombat(false);
    try { updateEnemyBar(); setCombatBtns(true); } catch (e) {}
    return;
  }
  showDgPanels(true, false, false);
  if (step.kind === 'trap') {
    var t = lairTrap(step.ref);
    if (!t) { lairSay(room + 'The room is empty.', true); return; }
    lairShowChoices('⚠️ Something Feels Wrong', room + 'The floor here is too clean, and the air too still. ' + raid.owner + ' set a trap in this room.', [
      { label: 'Search carefully and try to disarm it (' + Math.round(lairDisarmChance() * 100) + ' percent)', outcome: function() {
        if (Math.random() < lairDisarmChance()) { raid.trapsDisarmed++; lairSay('You search slowly and find it: ' + t.icon + ' ' + t.name + '. You disarm it.', true); }
        else lairSpring(t, 'You search, but miss it.');
      } },
      { label: 'Rush through', outcome: function() {
        if (Math.random() < 0.30) lairSay('You sprint through. Something clicks behind you, too late. You made it.', true);
        else lairSpring(t, 'You rush in.');
      } }
    ]);
    return;
  }
  if (step.kind === 'puzzle') {
    var p = lairPuzzle(step.ref) || LAIR_PUZZLES[0], q = lairQuestion(p.id);
    lairShowChoices(p.icon + ' ' + p.name, room + q.q + ' Get it wrong and the vault\'s lock jams.', q.answers.map(function(a, i) {
      return { label: a, outcome: function() {
        if (i === q.correct) { lairSay('Correct. Something heavy unlocks deep in the Lair. The way to the vault is clear.', true); return; }
        raid.jammed = true;
        var msg = 'Wrong. The answer was ' + q.answers[q.correct] + '. Deep in the Lair, the vault\'s lock jams: you\'ll only get half as much.';
        if (p.id === 'rune-lock') { raid.alarm = true; msg += ' An alarm rings: the next monster is ready for you.'; }
        if (p.id === 'lever-room') {
          DS.hp = Math.max(0, DS.hp - 12); DS._lairKiller = 'a trapdoor';
          msg += ' A trapdoor drops you onto stone: 12 damage. HP: ' + DS.hp + ' of ' + DS.maxHp + '.';
        }
        lairSay(msg);
        if (DS.hp <= 0) setTimeout(handleDeath, 600);
      } };
    }));
    return;
  }
  // An event: the web's own copy, or a chest if this browser doesn't have it.
  var id = lairEventPlayable(step.ref) ? step.ref : 'chest';
  say(room);
  if (id === 'weeping-child') { triggerWeepingChild(); return; }
  if (id === 'weeping-mother') { triggerWeepingMother(); return; }
  var e = lairWebEvent(id);
  if (!e) { lairSay(room + 'The room is quiet.', true); return; }
  _activeEvent = e;
  if (e.customTrigger) { e.customTrigger(); return; }
  setTimeout(function() {
    _activeEvent = e;
    setEvent('encounter', e.title + ' — ' + e.text);
    document.getElementById('dg-event').innerHTML += '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' + e.choices.map(function(c, i) {
      return '<button class="dg-act-btn" onclick="resolveEvent(' + i + ')" aria-label="' + _lzE(c.label) + '" style="margin-top:6px;">' + _lzE(c.label) + '</button>';
    }).join('') + '</div>';
    say(room + e.title + '. ' + e.text + ' ' + e.choices.map(function(c) { return c.label; }).join(' or ') + '.');
    var first = document.querySelector('#dg-event .dg-act-btn'); if (first) first.focus();
  }, 0);
}

function lairFinish(msg) {
  var ch = CHARS[_charIdx];
  DS._lairRaid = null; DS.inCombat = false; DS.enemy = null;
  lairRestore(ch);
  setEvent('', '');
  openHeists('lair', msg);
}
function lairReachVault() {
  var raid = DS._lairRaid, loot = lairLoot(raid);
  addGlobalGold(loot + LAIR.entryFee);
  var s = lairLoad(); s.raidsWon++; s.goldStolen += loot; lairSave(s);
  lairSendReport(raid, lairRaiderName(), true, null);
  try { playTrack('heist-vault'); } catch (e) {}
  try { sfx('sfx-victory'); } catch (e) {}
  var line = 'The vault! You crack ' + raid.owner + '\'s vault and take ' + loot + ' gold!' + (raid.jammed ? ' The lock was jammed, so you only got half.' : '') +
    ' Your ' + LAIR.entryFee + ' gold entry fee comes back too. ' + raid.owner + ' gets a shield for ' + LAIR.shieldHours + ' hours.';
  lairFinish(line);
}
function lairFallen(killedBy) {
  var raid = DS._lairRaid;
  var s = lairLoad(); s.raidsLost++; lairSave(s);
  lairSendReport(raid, lairRaiderName(), false, killedBy);
  try { sfx('sfx-death'); } catch (e) {}
  lairFinish('You fell in ' + raid.owner + '\'s Lair to ' + killedBy + '. Your ' + LAIR.entryFee + ' gold entry fee stays in their vault. ' +
    'Your character is fine: a heist never costs you a life, a level or your gold.');
}
function lairRestore(ch) {
  if (!ch || !ch._lairOrig) return;
  var o = ch._lairOrig;
  ch.dungeon = o.dungeon; ch.floor = o.floor; ch.completed = o.completed; ch.ngPlusActive = o.ngPlusActive; ch.midRunSave = o.midRunSave;
  delete ch._lairOrig;
  saveChars();
}
function lairRestoreAll() { (CHARS || []).forEach(function(c) { if (c && c._lairOrig && !(DS && DS._lairRaid && CHARS[_charIdx] === c)) lairRestore(c); }); }

(function lairHooks() {
  TRACK_FILES['heist-sneak'] = (window.Capacitor ? _AUDIO_LOCAL : 'audio/') + 'music-heist-sneak.mp3';
  TRACK_FILES['heist-fight'] = (window.Capacitor ? _AUDIO_LOCAL : 'audio/') + 'music-heist-fight.mp3';
  TRACK_FILES['heist-vault'] = (window.Capacitor ? _AUDIO_LOCAL : 'audio/') + 'music-heist-vault.mp3';
  var _enter = enterRoom;
  window.enterRoom = enterRoom = function() { if (DS && DS._lairRaid) return lairEnterRoom(); return _enter.apply(this, arguments); };
  var _explo = exploTrackForFloor;
  window.exploTrackForFloor = exploTrackForFloor = function() { if (DS && DS._lairRaid) return 'heist-sneak'; return _explo.apply(this, arguments); };
  var _battle = battleTrack;
  window.battleTrack = battleTrack = function() { if (DS && DS._lairRaid) return 'heist-fight'; return _battle.apply(this, arguments); };
  var _dead = enemyDead;
  window.enemyDead = enemyDead = function() {
    if (DS && DS._lairRaid && DS.enemy && DS.enemy._lairMonster) DS._lairRaid.monstersBeaten++;
    return _dead.apply(this, arguments);
  };
  // Falling in a Lair: the fee stays in the vault, and nothing else is lost.
  var _death = handleDeath;
  window.handleDeath = handleDeath = function() {
    if (DS && DS._lairRaid) {
      DS.hp = 0;
      var by = DS.inCombat && DS.enemy ? DS.enemy.name : (DS._lairKiller || 'the Lair');
      lairFallen(by);
      return;
    }
    return _death.apply(this, arguments);
  };
  // Leaving in the middle of one counts as a fall.
  var _return = endReturn;
  window.endReturn = endReturn = function() {
    if (DS && DS._lairRaid) { lairFallen('turning back'); return; }
    var r = _return.apply(this, arguments);
    lairRestoreAll();
    return r;
  };
  var _goTo = goTo;
  window.goTo = goTo = function(id) {
    if (id === 'heists') lairEnsureScreen();
    if ((id === 'charlist' || id === 'menu') && DS && DS._lairRaid) { lairFallen('turning back'); return; }
    if (id === 'charlist' || id === 'menu') lairRestoreAll();
    return _goTo.apply(this, arguments);
  };
  // Closed the game in the middle of one: the character is put back next time.
  setTimeout(lairRestoreAll, 1500);
})();

// ── The screen ──
function lairEnsureScreen() {
  if (document.getElementById('screen-heists')) return;
  var el = document.createElement('div');
  el.id = 'screen-heists'; el.className = 'screen';
  el.setAttribute('role', 'main'); el.setAttribute('aria-label', 'Heists');
  el.innerHTML = '<div id="lair-body" style="max-width:540px;margin:0 auto;padding:20px 16px;"></div>';
  document.body.appendChild(el);
}
function _lzBtn(label, onclick, aria, primary) {
  return '<button class="' + (primary ? 'menu-btn primary' : 'btn-ghost') + '" style="width:100%;margin-top:8px;" onclick="' + onclick + '" aria-label="' + _lzE(aria || label) + '">' + _lzE(label) + '</button>';
}
function _lzChoice(label, on, onclick, aria) {
  return '<button class="btn-ghost" aria-pressed="' + (on ? 'true' : 'false') + '" style="width:100%;margin-top:4px;text-align:left;' + (on ? 'border-color:#c9a227;color:#ffdd88;' : '') +
    '" onclick="' + onclick + '" aria-label="' + _lzE(aria || label) + '">' + (on ? '✓ ' : '') + _lzE(label) + '</button>';
}
function _lzH(s) { return '<h3 style="font-family:Cinzel,serif;font-size:0.65rem;letter-spacing:0.15em;color:var(--gold-dim);margin-top:14px;">' + _lzE(s) + '</h3>'; }
function _lzP(s, dim, color) { return '<p style="font-family:\'Crimson Text\',serif;' + (dim ? 'font-style:italic;color:#aaa;' : 'color:' + (color || '#ddd') + ';') + '">' + _lzE(s) + '</p>'; }
function _lzHours(sec) { var m = Math.max(1, Math.floor(sec / 60)); return m >= 60 ? _lzPlural(Math.floor(m / 60), 'hour', 'hours') + ' ' + (m % 60) + ' minutes' : m + ' minutes'; }
function _lzAgo(t) {
  var m = Math.floor((_lzNow() - t) / 60);
  if (m < 1) return 'Just now.'; if (m < 60) return _lzPlural(m, 'minute', 'minutes') + ' ago.';
  if (m < 1440) return _lzPlural(Math.floor(m / 60), 'hour', 'hours') + ' ago.'; return _lzPlural(Math.floor(m / 1440), 'day', 'days') + ' ago.';
}
function lairVaultLine(s) {
  if (!s.plan) return 'You don\'t have a Lair yet. Build one in the Build tab.';
  var now = _lzNow();
  return 'Your vault holds ' + lairVault(s, now) + ' gold, filling at ' + lairRate(s.plan) + ' an hour, up to ' + lairCap(s.plan) + '.' +
    (lairShielded(s, now) ? ' Your shield is up for ' + _lzHours(s.shieldUntil - now) + '.' : '');
}
function lairOwnerLevel() { return (CHARS || []).reduce(function(m, c) { return Math.max(m, c.persistLevel || c.level || 1); }, 1); }
function lairMyEnemies() {
  var list = (typeof MYE !== 'undefined' && MYE.list && MYE.list.length) ? MYE.list : [];
  return list.filter(function(e) { return e && e.name && e.approved !== false; }).map(lairCustom);
}

function lairRender() {
  var b = document.getElementById('lair-body'); if (!b) return;
  var U = LAIR_UI, s = lairLoad(), p = U.plan, h = '';
  h += '<div class="screen-header"><button class="back-btn" onclick="goTo(\'menu\')" aria-label="Back to main menu">← Menu</button></div>';
  h += '<h2 class="screen-title" style="color:#c9a227;">🗡 Heists</h2>';
  h += '<div role="group" aria-label="Heist tabs" style="display:flex;gap:6px;">' + [['lair', 'My Lair'], ['build', 'Build'], ['raid', 'Raid']].map(function(t, i) {
    var on = U.tab === t[0];
    return '<button class="btn-ghost" aria-pressed="' + on + '" style="flex:1;' + (on ? 'border-color:#c9a227;color:#ffdd88;' : '') + '" onclick="lairTab(\'' + t[0] + '\')" aria-label="' + t[1] + ', tab ' + (i + 1) + ' of 3' + (on ? ', selected' : '') + '">' + t[1] + '</button>';
  }).join('') + '</div>';
  if (U.tab === 'build') {
    h += _lzH('🔨 BUILD YOUR LAIR');
    h += _lzP('Up to ' + LAIR.maxMonsters + ' monsters (one can be a boss), ' + LAIR.maxTraps + ' traps, ' + LAIR.maxEvents + ' events and ' + LAIR.maxPuzzles + ' puzzle. Raiders meet them in the order you set, then reach your vault. Monsters fight at the raider\'s level.', true);
    h += _lzP('Your Lair: ' + lairSummary(p));
    h += '<label for="lair-name" style="font-family:Cinzel,serif;font-size:0.6rem;color:var(--gold-dim);">NAME</label><input id="lair-name" maxlength="30" value="' + _lzE(p.name) + '" aria-label="Lair name, up to 30 letters" style="width:100%;padding:10px;margin:4px 0 8px;background:#0a0800;border:1px solid #443300;color:#ddd;">' +
      '<label for="lair-owner" style="font-family:Cinzel,serif;font-size:0.6rem;color:var(--gold-dim);">YOUR NAME</label><input id="lair-owner" maxlength="20" value="' + _lzE(U.owner) + '" aria-label="Your name as the owner, seen by raiders" style="width:100%;padding:10px;margin:4px 0 8px;background:#0a0800;border:1px solid #443300;color:#ddd;">';
    h += _lzH('ADD TO YOUR LAIR');
    var secs = [['monsters', '👹 Monsters ' + lairCount(p, 'monster') + '/' + LAIR.maxMonsters], ['traps', '⚠️ Traps ' + lairCount(p, 'trap') + '/' + LAIR.maxTraps],
      ['events', '✨ Events ' + lairCount(p, 'event') + '/' + LAIR.maxEvents], ['puzzle', '🗝️ Puzzle ' + lairCount(p, 'puzzle') + '/' + LAIR.maxPuzzles],
      ['order', '↕️ Order ' + p.steps.length], ['look', '🎨 Look']];
    secs.forEach(function(x, i) { h += _lzChoice(x[1], U.section === x[0], 'lairSection(\'' + x[0] + '\')', x[1] + ', ' + (i + 1) + ' of ' + secs.length + (U.section === x[0] ? ', selected' : '')); });
    if (U.section === 'traps') {
      h += _lzH('TRAPS');
      LAIR_TRAPS.forEach(function(t, i) { h += _lzBtn(t.icon + ' ' + t.name, 'lairAddTrap(' + i + ')', 'Add trap: ' + t.name + '. ' + t.desc); });
    } else if (U.section === 'events') {
      h += _lzH('EVENTS');
      LAIR_EVENTS.forEach(function(e, i) {
        if (!lairEventPlayable(e.id)) return;
        var added = p.steps.some(function(x) { return x.kind === 'event' && x.ref === e.id; });
        h += _lzBtn(e.name + (added ? ' ✓' : ''), 'lairAddEvent(' + i + ')', 'Add event: ' + e.name + ', from ' + e.from + (added ? ', already in your Lair' : ''));
      });
    } else if (U.section === 'puzzle') {
      h += _lzH('PUZZLE');
      LAIR_PUZZLES.forEach(function(z, i) {
        var on = p.steps.some(function(x) { return x.kind === 'puzzle' && x.ref === z.id; });
        h += _lzChoice(z.icon + ' ' + z.name, on, 'lairPickPuzzle(' + i + ')', z.name + (on ? ', selected. ' : '. ') + z.desc);
      });
    } else if (U.section === 'look') {
      h += _lzH('LOOK');
      getUnlockedDungeons().forEach(function(d, i) { h += _lzChoice(d, p.theme === d, 'lairTheme(' + i + ')', d + (p.theme === d ? ', selected' : '')); });
    } else if (U.section === 'order') {
      h += _lzH('ORDER');
      if (!p.steps.length) h += _lzP('Nothing yet. Add monsters, traps, events and a puzzle first.', true);
      else {
        h += _lzP('Raiders start at room 1. Your vault is after the last room.', true);
        p.steps.forEach(function(x, i) {
          h += '<div role="group" aria-label="Room ' + (i + 1) + '" style="border:1px solid #333;padding:8px;margin-top:6px;"><h4 style="margin:0 0 6px;font-family:\'Crimson Text\',serif;color:#ddd;font-weight:normal;">Room ' + (i + 1) + '. ' + _lzE(lairStepLabel(x)) + '</h4>' +
            '<div style="display:flex;gap:6px;">' +
            '<button class="btn-ghost" style="flex:1;"' + (i === 0 ? ' disabled' : '') + ' onclick="lairMove(' + i + ',true)" aria-label="Move up, room ' + (i + 1) + '">⬆ Up</button>' +
            '<button class="btn-ghost" style="flex:1;"' + (i === p.steps.length - 1 ? ' disabled' : '') + ' onclick="lairMove(' + i + ',false)" aria-label="Move down, room ' + (i + 1) + '">⬇ Down</button>' +
            '<button class="btn-ghost" style="flex:1;color:#e05050;" onclick="lairRemoveStep(' + i + ')" aria-label="Remove room ' + (i + 1) + '">✕ Remove</button></div></div>';
        });
        h += _lzH('💰 THE VAULT') + _lzP('After room ' + p.steps.length + '.', true);
      }
    } else {
      h += _lzH('MONSTERS');
      var srcs = getUnlockedDungeons().map(function(d) { return [d, d]; }).concat([['__mine', '⭐ My Enemies']]);
      srcs.forEach(function(x, i) { h += _lzChoice(x[1], U.source === x[0], 'lairSource(' + i + ')', x[1] + ', ' + (i + 1) + ' of ' + srcs.length + (U.source === x[0] ? ', selected' : '')); });
      h += _lzP('Only dungeons you\'ve reached are here. Clear more dungeons to unlock their monsters.', true);
      var list = lairListedMonsters();
      if (U.source === '__mine' && !list.length) h += _lzP('You have no community enemies yet, or you aren\'t signed in. Make one in the Enemy Creator.', true);
      var lastTier = null;
      list.forEach(function(m, i) {
        if (U.source !== '__mine' && m.tier !== lastTier) { lastTier = m.tier; h += _lzH(lairTierLabel(m.tier).toUpperCase()); }
        h += _lzBtn(m.icon + ' ' + m.name, 'lairAddMonster(' + i + ')', 'Add ' + m.name + ', ' + lairTierLabel(m.tier) + '. ' + m.hp + ' HP, attack ' + m.atkLo + ' to ' + m.atkHi + '. ' + (m.desc || ''));
      });
    }
    h += _lzH('SAVE');
    h += _lzBtn('✅ Save and put your Lair online', 'lairSaveOnline()', 'Save and put your Lair online', true);
  } else if (U.tab === 'raid') {
    h += _lzH('🗡 RAID A LAIR');
    h += _lzP('Entry costs ' + LAIR.entryFee + ' gold. Reach the vault and you take ' + Math.round(LAIR.stealShare * 100) + ' percent of its gold, and your fee back. Fall, and your fee stays in their vault. A heist never costs your hero a life, a level or their gold.', true);
    h += _lzH('WHO GOES IN');
    if (!(CHARS || []).length) h += _lzP('Create a character first.', true);
    (CHARS || []).forEach(function(c, i) {
      var busy = !!c.midRunSave, on = i === U.charIdx, lv = c.persistLevel || c.level || 1;
      h += _lzChoice(c.name + ' — ' + c.cls + ' (Lv ' + lv + ')' + (busy ? ', on a run' : ''), on, 'lairPickHero(' + i + ')',
        c.name + ', ' + c.cls + ', level ' + lv + (busy ? ', on a run' : '') + (on ? ', selected' : ''));
    });
    h += _lzH('LAIRS TO RAID');
    var hero = CHARS[U.charIdx], targets = lairTargets(hero ? (hero.persistLevel || hero.level || 1) : lairOwnerLevel()), now = _lzNow();
    if (U.loading && !targets.length) h += _lzP('Looking for Lairs…', true);
    else if (U.failed && !targets.length) h += _lzP('Couldn\'t load the Lairs. Check your connection.', true);
    else if (!targets.length) h += _lzP('No Lairs to raid right now. Lairs with a shield up are hidden. Check back soon, and build your own in the meantime.', true);
    else {
      h += _lzP('Closest to your level and richest first.', true);
      U.targets = targets.slice(0, 25);
      U.targets.forEach(function(l, i) {
        var v = lairVaultOf(l.stored, l.since, now, l.plan);
        h += _lzBtn(l.plan.name + ', ' + l.owner + '\'s Lair, about ' + v + ' gold', 'lairRaid(' + i + ')',
          l.plan.name + ', ' + l.owner + '\'s Lair, about ' + v + ' gold. Level ' + l.level + '. ' + lairSummary(l.plan) + ' Activate to raid it.');
      });
    }
    h += _lzBtn('🔄 Refresh', 'lairRefresh()', 'Refresh the list of Lairs');
  } else {
    h += _lzH('🏰 MY LAIR');
    if (s.plan) {
      h += _lzP(s.plan.name + '. ' + lairSummary(s.plan));
      h += _lzH('THE VAULT') + _lzP(lairVaultLine(s));
      h += _lzBtn('💰 Collect ' + lairVault(s, _lzNow()) + ' gold', 'lairCollect()', 'Collect ' + lairVault(s, _lzNow()) + ' gold. Moves the gold into your wallet, where raiders can\'t reach it.', true);
      h += _lzP('Raiders can steal ' + Math.round(LAIR.stealShare * 100) + ' percent of what\'s in the vault. Collect often to keep it safe; a fuller vault tempts raiders, but also pays more.', true);
      h += _lzH('RAIDS ON YOUR LAIR');
      if (!s.reports.length) h += _lzP('No one has raided your Lair yet.', true);
      s.reports.forEach(function(r) { h += _lzP((r.won ? '💸 ' : '🛡 ') + lairReportLine(r) + ' ' + _lzAgo(r.at), false, r.won ? '#e07070' : '#ddd'); });
      h += _lzH('RECORD') + _lzP('Raiders stopped: ' + s.defended + '. Times robbed: ' + s.robbed + '. Your raids: ' + s.raidsWon + ' won, ' + s.raidsLost + ' lost, ' + s.goldStolen + ' gold stolen.');
      h += _lzBtn('🔨 Change your Lair', 'lairTab(\'build\')', 'Change your Lair');
      h += _lzBtn('🗑 Take your Lair offline', 'lairTakeOffline()', 'Take your Lair offline');
    } else {
      h += _lzP('Build a Lair in the Build tab: pick monsters from the dungeons you\'ve reached, traps, events and a puzzle, and put them in order. Once it\'s online, its vault fills with gold, and other players try to break in.', true);
      h += _lzBtn('🔨 Build your Lair', 'lairTab(\'build\')', 'Build your Lair', true);
    }
  }
  if (U.msg) h += '<p role="status" style="font-family:Cinzel,serif;font-size:0.7rem;color:#a0d4a0;text-align:center;margin-top:10px;">' + _lzE(U.msg) + '</p>';
  b.innerHTML = h;
}

function _lzKeep() {
  var n = document.getElementById('lair-name'), o = document.getElementById('lair-owner');
  if (n) LAIR_UI.plan.name = n.value; if (o) LAIR_UI.owner = o.value;
}
function _lzRefresh(focusSel) {
  var y = window.scrollY; lairRender(); window.scrollTo(0, y);
  if (focusSel) setTimeout(function() { var x = document.querySelector(focusSel); if (x) x.focus(); }, 50);
}
function lairListedMonsters() {
  var U = LAIR_UI;
  if (U.source === '__mine') return lairMyEnemies();
  return lairMonsters(U.source).reduce(function(all, g) { return all.concat(g.list); }, []);
}

function openHeists(tab, msg) {
  lairEnsureScreen();
  var s = lairLoad(); lairSave(s);
  var U = LAIR_UI;
  U.tab = tab || 'lair'; U.msg = msg || '';
  U.plan = s.plan ? JSON.parse(JSON.stringify(s.plan)) : { name: '', theme: 'Crypt of Malachar', steps: [] };
  if (!U.owner) U.owner = DDStore.getItem('dd_chat_username') || '';
  if (!U.source || getUnlockedDungeons().indexOf(U.source) === -1) U.source = getUnlockedDungeons()[0] || 'Crypt of Malachar';
  if (!CHARS[U.charIdx] || CHARS[U.charIdx].midRunSave) U.charIdx = (CHARS || []).findIndex(function(c) { return !c.midRunSave; });
  goTo('heists');
  lairRender();
  try { playTrack('heist-sneak'); } catch (e) {}
  if (msg) say(msg + ' Back in Heists.');
  else say('Heists. Build your Lair to guard your gold, and raid other players\' Lairs. ' + lairVaultLine(s));
  lairLoadAll().then(function() { if (LAIR_UI.tab === 'raid') _lzRefresh(); });
  try { if (typeof myeLoad === 'function') Promise.resolve(myeLoad()).then(function() { if (LAIR_UI.tab === 'build') _lzRefresh(); }); } catch (e) {}
  lairSync().then(function(fresh) {
    if (!fresh.length) return;
    if (LAIR_UI.tab === 'lair') _lzRefresh();
    setTimeout(function() { say('While you were away: ' + fresh.map(lairReportLine).join(' ')); }, 1500);
  });
  setTimeout(function() { var x = document.querySelector('#lair-body button'); if (x) x.focus(); }, 80);
}

function lairTab(t) {
  _lzKeep();
  LAIR_UI.tab = t; LAIR_UI.msg = '';
  try { sfx('sfx-select'); } catch (e) {}
  if (t === 'raid') lairLoadAll().then(function() { if (LAIR_UI.tab === 'raid') _lzRefresh(); });
  lairRender(); window.scrollTo(0, 0);
  var s = lairLoad();
  say(t === 'build' ? 'Build your Lair. ' + lairSummary(LAIR_UI.plan) : t === 'raid' ? 'Raid. Pick a hero, then a Lair to break into.' : 'My Lair. ' + lairVaultLine(s));
}
function lairSection(id) {
  _lzKeep();
  var p = LAIR_UI.plan; LAIR_UI.section = id;
  _lzRefresh();
  say({ traps: 'Traps. ' + lairCount(p, 'trap') + ' of ' + LAIR.maxTraps + '. You can add the same trap more than once.',
    events: 'Events from the game\'s dungeons. ' + lairCount(p, 'event') + ' of ' + LAIR.maxEvents + '.',
    puzzle: 'Puzzle. Pick one. A raider who gets it wrong only takes half the gold.',
    order: 'Order. ' + p.steps.length + ' rooms, entrance first. Move each one up or down.',
    look: 'Look. Which dungeon your Lair\'s rooms look and sound like.' }[id] ||
    'Monsters. ' + lairCount(p, 'monster') + ' of ' + LAIR.maxMonsters + '. Pick a dungeon, then add monsters.');
}
function lairAdd(step) {
  _lzKeep();
  var p = LAIR_UI.plan, no = lairCanAdd(step, p);
  if (no) { say(no); return; }
  p.steps.push(step);
  try { sfx('sfx-select'); } catch (e) {}
  _lzRefresh();
  say('Added ' + lairStepLabel(step) + '. Room ' + p.steps.length + '.');
}
function lairAddMonster(i) { var m = lairListedMonsters()[i]; if (m) lairAdd(lairStep('monster', m.name, m)); }
function lairAddTrap(i) { var t = LAIR_TRAPS[i]; if (t) lairAdd(lairStep('trap', t.id)); }
function lairAddEvent(i) { var e = LAIR_EVENTS[i]; if (e) lairAdd(lairStep('event', e.id)); }
function lairPickPuzzle(i) {
  _lzKeep();
  var z = LAIR_PUZZLES[i], p = LAIR_UI.plan;
  if (!z || p.steps.some(function(x) { return x.kind === 'puzzle' && x.ref === z.id; })) return;
  p.steps = p.steps.filter(function(x) { return x.kind !== 'puzzle'; });
  lairAdd(lairStep('puzzle', z.id));
}
function lairTheme(i) { _lzKeep(); var d = getUnlockedDungeons()[i]; if (!d) return; LAIR_UI.plan.theme = d; _lzRefresh(); say(d + ' selected.'); }
function lairSource(i) {
  _lzKeep();
  var srcs = getUnlockedDungeons().concat(['__mine']), id = srcs[i]; if (!id) return;
  LAIR_UI.source = id; _lzRefresh();
  say(id === '__mine' ? 'My Enemies: your community enemies.' : id + ' monsters.');
}
function lairMove(i, up) {
  _lzKeep();
  var p = LAIR_UI.plan, j = up ? i - 1 : i + 1;
  if (j < 0 || j >= p.steps.length) { say(up ? 'Already first.' : 'Already last.'); return; }
  var t = p.steps[i]; p.steps[i] = p.steps[j]; p.steps[j] = t;
  try { sfx('sfx-select'); } catch (e) {}
  _lzRefresh('[aria-label="' + (up ? 'Move up' : 'Move down') + ', room ' + (j + 1) + '"]');
  say(lairStepLabel(p.steps[j]) + ', now room ' + (j + 1) + '.');
}
function lairRemoveStep(i) {
  _lzKeep();
  var p = LAIR_UI.plan, x = p.steps[i]; if (!x) return;
  p.steps.splice(i, 1); _lzRefresh();
  say('Removed ' + lairStepLabel(x) + '.');
}
function lairSaveOnline() {
  _lzKeep();
  var U = LAIR_UI, p = U.plan, owner = String(U.owner || '').trim();
  var problem = lairProblem(p) || (!owner ? 'Add your name as the owner.' : (owner.length < 2 || _lzBad(owner)) ? 'Please choose another owner name.' : null);
  if (problem) { U.msg = problem; _lzRefresh(); say(problem); return; }
  if (DDStore.getItem('dd_ugc_terms_ok') !== '1') {
    if (!confirm('Your Lair\'s name and your name are seen by all players. By continuing you agree to the Dungeon Descent Terms of Service at dungen-descent.org/terms. There is no tolerance for objectionable content. Do you agree?')) {
      say('You need to agree to the Terms of Service to put your Lair online.'); return;
    }
    DDStore.setItem('dd_ugc_terms_ok', '1');
  }
  p.name = p.name.trim();
  var s = lairLoad(), now = _lzNow(), had = s.plan ? lairVault(s, now) : 0;
  s.plan = JSON.parse(JSON.stringify(p)); s.stored = had; s.since = now;
  lairSave(s);
  U.msg = 'Saving…'; _lzRefresh();
  lairPublish(s, owner, lairOwnerLevel()).then(function() {
    try { sfx('sfx-unlock'); } catch (e) {}
    U.msg = ''; U.tab = 'lair'; lairRender();
    say(p.name + ' is online. Its vault fills at ' + lairRate(p) + ' gold an hour. Raiders can find it now.');
  }).catch(function() { U.msg = 'Couldn\'t put your Lair online. Check your connection and try again.'; _lzRefresh(); say(U.msg); });
}
function lairCollect() {
  var s = lairLoad(), now = _lzNow(), g = lairVault(s, now);
  if (g > 0) { addGlobalGold(g); s.stored = 0; s.since = now; s.collected += g; lairSave(s); lairVaultChanged(s); }
  try { sfx(g > 0 ? 'sfx-loot' : 'sfx-select'); } catch (e) {}
  _lzRefresh();
  say(g > 0 ? 'Collected ' + g + ' gold. Your vault starts filling again.' : 'The vault is empty.');
}
function lairTakeOffline() {
  if (!confirm('Take your Lair offline? Its gold goes to your wallet. You can build a new one any time.')) return;
  var s = lairLoad(), g = lairVault(s, _lzNow());
  if (g > 0) addGlobalGold(g);
  lairRemoveOnline(s);
  s.plan = null; s.stored = 0; s.since = _lzNow(); lairSave(s);
  LAIR_UI.plan = { name: '', theme: 'Crypt of Malachar', steps: [] };
  _lzRefresh();
  say('Your Lair is offline. ' + g + ' gold from the vault went to your wallet.');
}
function lairPickHero(i) {
  var c = CHARS[i]; if (!c) return;
  if (c.midRunSave) { say(c.name + ' is in the middle of a run. Finish it or leave it first.'); return; }
  LAIR_UI.charIdx = i; _lzRefresh(); say(c.name + ' selected.');
}
function lairRaid(i) { var l = (LAIR_UI.targets || [])[i]; if (l) lairStartRaid(l); }
function lairRefresh() { say('Refreshing.'); lairLoadAll().then(function() { _lzRefresh(); say('Refreshed.'); }); }

// The menu button, after Community Dungeons.
(function() {
  function addButton() {
    if (document.getElementById('menu-btn-heists')) return;
    var after = document.getElementById('menu-btn-cdungeons') || document.getElementById('menu-btn-enemy-creator');
    if (!after || !after.parentNode) { setTimeout(addButton, 500); return; }
    var b = document.createElement('button');
    b.className = 'menu-btn'; b.id = 'menu-btn-heists';
    b.setAttribute('aria-label', 'Heists: build a Lair to guard your gold, and raid other players\' Lairs');
    b.style.cssText = 'color:#c9a227;border-color:#6a5a20;';
    b.innerHTML = '<span>🗡 Heists</span>';
    b.onclick = function() { openHeists(); };
    after.parentNode.insertBefore(b, after.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
