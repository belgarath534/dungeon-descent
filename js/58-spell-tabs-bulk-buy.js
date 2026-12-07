// ════════════════════════════════════════════════════════════════════════════
// 12.5 — Spell Book tabs and arranging, and buying several at once in the
// Endless shop (Spells.swift and AFK.swift in the apps).
// - Spells sorted into 7 types. The Spell Book and the cast menu have a tab
//   for each type the hero knows.
// - Spells move up and down in the Spell Book; the cast menu follows.
// - The Endless shop: a button buys as many of an upgrade (or Coin Caches)
//   as the points and the upgrade's limit allow.
// ════════════════════════════════════════════════════════════════════════════

var SPELL_TYPES = [
  { id: 'elemental', name: 'Elemental', icon: '🔥', ids: ['soulfire', 'fireball', 'agony', 'frost-lance', 'earthshake', 'the-tornado'] },
  { id: 'void', name: 'Void', icon: '💜', ids: ['void-bolt', 'void-echo', 'void-anchor', 'void-mirror', 'void-collapse', 'extraction', 'abyss-stares'] },
  { id: 'shadow', name: 'Shadow', icon: '🌑', ids: ['shadow-step', 'shadow-blast', 'nightmare-weave', 'phantom-step', 'the-forgotten', 'phantom-army'] },
  { id: 'time', name: 'Time', icon: '⏳', ids: ['time-stop', 'time-echo', 'time-fracture', 'legend-of-echoes', 'soul-echo', 'lose-reality'] },
  { id: 'bloodSoul', name: 'Blood and Soul', icon: '🩸', ids: ['blood-shield', 'blood-price', 'blood-oath', 'grave-pact', 'mirror-soul', 'soul-bound', 'redeemed-souls', 'the-hunger', 'soul-fracture', 'soul-leash', 'soul-drain', 'the-sacrifice'] },
  { id: 'curse', name: 'Curses', icon: '💀', ids: ['chain-curse', 'curse-of-ruin', 'curse-echoes', 'the-reckoning', 'the-last-word', 'last-laugh', 'final-boss'] },
  { id: 'wild', name: 'Wild', icon: '🎲', ids: ['dungeon-echo', 'dungeon-wrath', 'shattered-reality', 'the-unwritten'] }
];
function spellType(id) {
  for (var i = 0; i < SPELL_TYPES.length; i++) if (SPELL_TYPES[i].ids.indexOf(id) !== -1) return SPELL_TYPES[i].id;
  return 'wild';
}
function spellTypesPresent(ids) {
  var have = {}; ids.forEach(function(id) { have[spellType(id)] = true; });
  return SPELL_TYPES.filter(function(t) { return have[t.id]; });
}
function spellTypeInfo(id) { return SPELL_TYPES.filter(function(t) { return t.id === id; })[0] || null; }

// The tab bar: All, then the types these spells fill (only with more than one).
function spellTabBar(ids, current, onPick) {
  var types = spellTypesPresent(ids);
  if (types.length <= 1) return null;
  var bar = document.createElement('div');
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Spell types');
  bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px 0;width:100%;';
  function add(id, text, spoken) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'spell-tab-btn'; b.dataset.tab = id || 'all';
    var on = (current || null) === (id || null);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', spoken);
    b.textContent = text;
    b.style.cssText = 'padding:6px 10px;font-family:Cinzel,serif;font-size:0.6rem;cursor:pointer;background:' + (on ? 'rgba(170,102,255,0.25)' : '#0a0010') + ';border:1px solid ' + (on ? '#cc88ff' : '#553377') + ';color:' + (on ? '#eeccff' : '#aa88cc') + ';';
    b.onclick = function() { onPick(id || null); };
    bar.appendChild(b);
  }
  add(null, 'All (' + ids.length + ')', 'All spells, ' + ids.length);
  types.forEach(function(t) {
    var n = ids.filter(function(x) { return spellType(x) === t.id; }).length;
    add(t.id, t.icon + ' ' + t.name + ' (' + n + ')', t.name + ' spells, ' + n);
  });
  return bar;
}
function spellTabSpoken(ids, id) {
  var t = spellTypeInfo(id);
  return (t ? t.name : 'All') + ' spells. ' + (t ? ids.filter(function(x) { return spellType(x) === id; }).length : ids.length) + '.';
}

// ── The Spell Book ──────────────────────────────────────────────────────────
var _spellBookTab = null;
function renderSpellBookTabs() {
  var list = document.getElementById('spellbook-list');
  // The book lists the spells it knows (in the hero's order).
  var learned = getLearnedSpells().filter(function(id) { return ARCANE_SHOP_ITEMS.some(function(x) { return x.spellId === id; }); });
  if (!list || !learned.length) return;
  if (_spellBookTab && !spellTypesPresent(learned).some(function(t) { return t.id === _spellBookTab; })) _spellBookTab = null;
  var old = document.getElementById('spellbook-tabs'); if (old) old.remove();
  var bar = spellTabBar(learned, _spellBookTab, function(id) {
    _spellBookTab = id; renderSpellBookTabs();
    try { sfx('sfx-select'); } catch (e) {}
    say(spellTabSpoken(learned, id));
    setTimeout(function() { var b = document.querySelector('#spellbook-tabs .spell-tab-btn[data-tab="' + (id || 'all') + '"]'); if (b) b.focus(); }, 30);
  });
  if (bar) { bar.id = 'spellbook-tabs'; list.parentNode.insertBefore(bar, list); }
  // Entries: the orig list's, in the hero's order, filtered by the tab, with
  // Move Up and Move Down on the All tab.
  var entries = [].slice.call(list.children);
  var shown = learned.filter(function(id) { return !_spellBookTab || spellType(id) === _spellBookTab; });
  entries.forEach(function(entry, i) {
    var id = learned[i];
    entry.style.display = shown.indexOf(id) === -1 ? 'none' : 'flex';
    var mv = entry.querySelector('.spell-move-box'); if (mv) mv.remove();
    if (_spellBookTab) return;
    var spell = ARCANE_SHOP_ITEMS.find(function(x) { return x.spellId === id; });
    var name = spell ? spell.name : id;
    var box = document.createElement('div');
    box.className = 'spell-move-box';
    box.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
    box.innerHTML = '<button type="button" class="spell-move" ' + (i === 0 ? 'disabled' : '') + ' aria-label="Move ' + name + ' up" style="background:none;border:1px solid #553377;color:#ffaa44;cursor:pointer;padding:2px 8px;">▲</button>' +
      '<button type="button" class="spell-move" ' + (i === learned.length - 1 ? 'disabled' : '') + ' aria-label="Move ' + name + ' down" style="background:none;border:1px solid #553377;color:#ffaa44;cursor:pointer;padding:2px 8px;">▼</button>';
    box.children[0].onclick = function() { moveSpell(id, -1); };
    box.children[1].onclick = function() { moveSpell(id, 1); };
    entry.appendChild(box);
  });
}
function moveSpell(id, dir) {
  if (_charIdx === null || !CHARS[_charIdx]) return;
  var ids = CHARS[_charIdx].learnedSpells || [];
  var i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
  saveChars();
  try { sfx('sfx-select'); } catch (e) {}
  var spell = ARCANE_SHOP_ITEMS.find(function(x) { return x.spellId === id; });
  // Re-draw the book where it is (openSpellBook would announce it again).
  var origGo = window.goTo, origSay = window.say;
  window.goTo = function() {}; window.say = function() {};
  try { openSpellBook(); } finally { window.goTo = origGo; window.say = origSay; }
  say((spell ? spell.name : 'Spell') + ' moved ' + (dir < 0 ? 'up' : 'down') + '. Now position ' + (j + 1) + ' of ' + ids.length + '.');
  setTimeout(function() {
    var entries = document.querySelectorAll('#spellbook-list > *');
    var e = entries[j]; if (!e) return;
    var bs = e.querySelectorAll('.spell-move');
    var b = bs[dir < 0 ? 0 : 1];
    if (!b || b.disabled) b = bs[dir < 0 ? 1 : 0];
    if (b) b.focus();
  }, 40);
}

(function() {
  var origBook = window.openSpellBook;
  window.openSpellBook = openSpellBook = function() {
    var r = origBook.apply(this, arguments);
    try { renderSpellBookTabs(); } catch (e) { console.warn('[spell tabs] book', e); }
    return r;
  };
  // The cast menu: the same tabs over its buttons.
  var castTab = null;
  var origCast = window.openCombatSpells;
  window.openCombatSpells = openCombatSpells = function() {
    var r = origCast.apply(this, arguments);
    try {
      var panel = document.getElementById('combat-spell-panel');
      var learned = getLearnedSpells();
      if (!panel || !learned.length) return r;
      if (castTab && !spellTypesPresent(learned).some(function(t) { return t.id === castTab; })) castTab = null;
      var box = panel.firstElementChild;
      var buttons = [].slice.call(panel.querySelectorAll('button')).filter(function(b) { return /castSpell\('/.test(b.getAttribute('onclick') || ''); });
      function apply() {
        buttons.forEach(function(b) {
          var id = (b.getAttribute('onclick').match(/castSpell\('([^']+)'/) || [])[1];
          b.style.display = (!castTab || spellType(id) === castTab) ? 'flex' : 'none';
        });
        var old = panel.querySelector('.spell-cast-tabs'); if (old) old.remove();
        var bar = spellTabBar(learned, castTab, function(id) {
          castTab = id; apply();
          say(spellTabSpoken(learned, id));
          setTimeout(function() { var b = panel.querySelector('.spell-tab-btn[data-tab="' + (id || 'all') + '"]'); if (b) b.focus(); }, 30);
        });
        if (bar && box) { bar.className = 'spell-cast-tabs'; box.insertBefore(bar, box.children[1] || null); }
      }
      apply();
    } catch (e) { console.warn('[spell tabs] cast', e); }
    return r;
  };
})();

// ── The Endless shop: buy several at once ──────────────────────────────────
function afkAffordable(item) {
  if (!item || !(item.cost > 0)) return 0;
  var s = getAFKSave(), up = s.upgrades || {};
  var room = item.id === 'afk-mystery-coins' ? item.max : item.max - (up[item.id] || 0);
  return Math.max(0, Math.min(room, Math.floor((s.totalPoints || 0) / item.cost)));
}
function buyAFKMany(id) {
  var item = AFK_SHOP_ITEMS.find(function(i) { return i.id === id; });
  var n = afkAffordable(item);
  if (n <= 1) { buyAFKUpgrade(item); return; }
  var origSay = window.say, origRender = window.renderAFKShop;
  window.say = function() {}; window.renderAFKShop = function() {};
  var bought = 0;
  try { for (var k = 0; k < n; k++) { var before = getAFKSave().totalPoints || 0; buyAFKUpgrade(item); if ((getAFKSave().totalPoints || 0) < before) bought++; } }
  finally { window.say = origSay; window.renderAFKShop = origRender; }
  var s = getAFKSave();
  renderAFKShop();
  if (item.id === 'afk-mystery-coins') say('Purchased ' + bought + ' Coin Caches. ' + (bought * 2) + ' Mystery Coins added. ' + (s.totalPoints || 0) + ' descent points remaining.');
  else say('Purchased ' + bought + ' ' + item.name + '. Now ' + ((s.upgrades || {})[item.id] || 0) + ' of ' + item.max + '. ' + (s.totalPoints || 0) + ' descent points remaining.');
  setTimeout(function() { var t = document.querySelector('#afk-shop-grid button'); if (t) t.focus(); }, 60);
}
(function() {
  var orig = window.renderAFKShop;
  window.renderAFKShop = renderAFKShop = function() {
    var r = orig.apply(this, arguments);
    try {
      AFK_SHOP_ITEMS.forEach(function(item) {
        var n = afkAffordable(item);
        if (n <= 1) return;
        document.querySelectorAll('#afk-shop-grid button').forEach(function(btn) {
          var l = btn.getAttribute('aria-label') || '';
          if (l.indexOf(item.name + '.') !== 0 || btn.classList.contains('afk-buy-many')) return;
          var many = document.createElement('button');
          many.type = 'button'; many.className = 'afk-buy-many';
          many.textContent = '×' + n;
          many.setAttribute('aria-label', 'Buy ' + n + ' ' + item.name + ' for ' + (n * item.cost) + ' points.');
          many.style.cssText = 'padding:8px 10px;font-family:Cinzel,serif;font-size:0.65rem;cursor:pointer;white-space:nowrap;border-radius:3px;background:#1a1400;border:1px solid #ffdd44;color:#ffdd44;margin-left:6px;';
          many.onclick = function() { buyAFKMany(item.id); };
          btn.parentNode.insertBefore(many, btn.nextSibling);
        });
      });
    } catch (e) { console.warn('[endless shop] many', e); }
    return r;
  };
})();
