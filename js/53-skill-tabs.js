// ════════════════════════════════════════════════════════════════════════════
// 12.5 — skill tabs (SkillTabs.swift in the apps): Attack, Healing, Defense
// and Buffs, in the Skill Book and over the fight's skill buttons. With 25
// skills a class the list was long. The fight now shows every learned skill
// (it showed the first 5), and the Skill Book's Move Up and Move Down really
// change the order (the list followed the class's order before).
// The tab rule matches the apps for all 648 skills.
// ════════════════════════════════════════════════════════════════════════════

var SKILL_TABS = [
  { id: 'attack', name: 'Attack', icon: '⚔️' },
  { id: 'healing', name: 'Healing', icon: '💚' },
  { id: 'defense', name: 'Defense', icon: '🛡️' },
  { id: 'buffs', name: 'Buffs', icon: '✨' }
];
var SKILL_TAB_SPECIAL = { 'battlecry':'buffs', 'lethal-tempo':'buffs', 'archangel':'buffs', 'lich-form':'buffs', 'blood-frenzy':'buffs', 'berserker-god':'buffs', 'epic-tale':'buffs', 'transmute':'buffs', 'philosopher-stone':'buffs', 'avatar-nature':'buffs', 'colossus':'buffs', 'rewind':'healing', 'rewrite':'buffs', 'spell-echo':'buffs', 'spell-steal':'buffs', 'life-tap':'healing', 'vein-tap':'healing' };
function skillTabOwner(effect, cls) {
  if (SKILL_SPECS[cls + '/' + effect]) return cls;
  // The class that owns it (js/47 mixes a second class's skills into the first's list).
  var base = typeof CU_SKILLS_BASE !== 'undefined' ? CU_SKILLS_BASE : CLASS_SKILLS;
  for (var c in base) if ((base[c] || []).some(function(s) { return s.effect === effect; }) && SKILL_SPECS[c + '/' + effect]) return c;
  return cls;
}
function skillTab(effect, cls) {
  var s = SKILL_SPECS[skillTabOwner(effect, cls) + '/' + effect] || {};
  if (s.special) return SKILL_TAB_SPECIAL[s.special] || 'attack';
  if (s.dmg > 0 || s.pctMax > 0 || s.pctHp > 0 || s.missing > 0 || s.flat > 0 || s.dot || s.killBelow > 0 || s.decay) return 'attack';
  if (s.heal > 0 || s.healPct > 0 || s.regen || s.sp > 0 || s.spFull) return 'healing';
  if (s.shield > 0 || s.dodge > 0 || s.reduce || s.cap || s.soften || (s.weaken && s.weaken < 1) || s.weakenBy > 0 || s.thorns || s.retaliate || s.stun || s.confuse || s.enemyMiss || s.unstoppable || s.resurrect || s.escape || s.debuffImmune || s.shrink) return 'defense';
  return 'buffs';
}
function skillTabInfo(id) { return SKILL_TABS.filter(function(t) { return t.id === id; })[0] || null; }
function skillTabsPresent(effects, cls) {
  var have = {};
  effects.forEach(function(e) { have[skillTab(e, cls)] = true; });
  return SKILL_TABS.filter(function(t) { return have[t.id]; });
}
function skillTabCount(effects, cls, id) { return effects.filter(function(e) { return skillTab(e, cls) === id; }).length; }

// The tab bar: All, then the tabs these skills fill. Only with more than 4
// skills on more than one tab. onPick(tabId or null).
function skillTabBar(effects, cls, current, onPick, label) {
  var tabs = skillTabsPresent(effects, cls);
  if (effects.length <= 4 || tabs.length <= 1) return null;
  var bar = document.createElement('div');
  bar.className = 'skill-tab-bar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', label || 'Skill tabs');
  bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px 0;width:100%;';
  function add(id, text, spoken) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dg-combat-btn skill-tab-btn';
    b.dataset.tab = id || 'all';
    b.textContent = text;
    var on = (current || null) === (id || null);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', spoken);
    b.style.cssText = 'flex:0 0 auto;padding:6px 10px;font-size:0.62rem;' + (on ? 'border-color:#c9a227;color:#ffd966;background:rgba(201,162,39,0.15);' : '');
    b.onclick = function() { onPick(id || null); };
    bar.appendChild(b);
  }
  add(null, 'All (' + effects.length + ')', 'All skills, ' + effects.length);
  tabs.forEach(function(t) {
    var n = skillTabCount(effects, cls, t.id);
    add(t.id, t.icon + ' ' + t.name + ' (' + n + ')', t.name + ' skills, ' + n);
  });
  return bar;
}
function skillTabSpoken(effects, cls, id) {
  var t = skillTabInfo(id);
  return (t ? t.name : 'All') + ' skills. ' + (t ? skillTabCount(effects, cls, id) : effects.length) + '.';
}
function skillTabFocus(sel, id) {
  setTimeout(function() {
    var b = document.querySelector(sel + ' .skill-tab-btn[data-tab="' + (id || 'all') + '"]');
    if (b) b.focus();
  }, 30);
}

// Learned skills in the player's own order (DS.unlockedSkills), which the
// Skill Book arranges and the fight's buttons follow.
(function() {
  var prev = window.getUnlockedSkills; // js/47's: mixes in the second class first
  window.getUnlockedSkills = getUnlockedSkills = function() {
    var list = prev.apply(this, arguments) || [];
    var order = DS.unlockedSkills || [];
    return list.slice().sort(function(a, b) { return order.indexOf(a.effect) - order.indexOf(b.effect); });
  };
})();

// ── The fight ───────────────────────────────────────────────────────────────
window.updateSkillButtons = updateSkillButtons = function() {
  var container = document.querySelector('.dg-combat-actions');
  var unlocked = getUnlockedSkills();
  var effects = unlocked.map(function(s) { return s.effect; });
  var cls = DS.cls;
  if (DS._skillTab && !skillTabsPresent(effects, cls).some(function(t) { return t.id === DS._skillTab; })) DS._skillTab = null;
  // The tab bar, just before the first skill button.
  var old = document.getElementById('dg-skill-tabs');
  if (old) old.remove();
  var first = document.getElementById('cbtn-skill1');
  var bar = skillTabBar(effects, cls, DS._skillTab, function(id) {
    DS._skillTab = id;
    updateSkillButtons();
    try { playSound && playSound('sfx-select'); } catch (x) {}
    say(skillTabSpoken(effects, cls, id));
    skillTabFocus('#dg-skill-tabs', id);
  }, 'Skill tabs');
  if (bar && container && first) { bar.id = 'dg-skill-tabs'; container.insertBefore(bar, first); }
  var shown = [];
  unlocked.forEach(function(s, i) { if (!DS._skillTab || skillTab(s.effect, cls) === DS._skillTab) shown.push(i); });
  var n = Math.max(3, shown.length);
  for (var k = 0; k < n; k++) {
    var id = 'cbtn-skill' + (k + 1);
    var btn = document.getElementById(id);
    if (!btn && container) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = id; btn.className = 'dg-skill-btn';
      btn.style.display = 'none';
      var prev = document.getElementById('cbtn-skill' + k);
      if (prev && prev.nextSibling) container.insertBefore(btn, prev.nextSibling); else container.appendChild(btn);
    }
    if (!btn) continue;
    if (k < shown.length) {
      var idx = shown[k], sk = unlocked[idx];
      var canAfford = DS.sp >= sk.spCost;
      btn.style.display = '';
      btn.setAttribute('onclick', 'useSkill(' + idx + ')');
      btn.textContent = sk.icon + ' ' + sk.name + ' (' + sk.spCost + 'SP)';
      btn.setAttribute('aria-label', sk.name + '. ' + sk.tier + ' skill. ' + sk.desc + ' Costs ' + sk.spCost + ' SP. You have ' + DS.sp + ' SP. ' + (canAfford ? 'Press to use.' : 'Not enough SP — need ' + (sk.spCost - DS.sp) + ' more.'));
      btn.disabled = !canAfford || !DS.inCombat;
    } else {
      btn.style.display = 'none';
    }
  }
  // Buttons past the list (from a longer tab earlier) stay hidden.
  for (var j = n + 1; document.getElementById('cbtn-skill' + j); j++) document.getElementById('cbtn-skill' + j).style.display = 'none';
};

// When the fight's buttons switch off, every skill button does (not only 3).
(function() {
  var orig = window.setCombatBtns;
  if (typeof orig !== 'function' || orig._tabs) return;
  var w = function(on) {
    var r = orig.apply(this, arguments);
    if (!on) document.querySelectorAll('.dg-combat-actions .dg-skill-btn').forEach(function(b) { b.disabled = true; });
    return r;
  };
  w._tabs = true;
  for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k) && !(k in w)) w[k] = orig[k];
  window.setCombatBtns = setCombatBtns = w;
})();

// ── The Skill Book ──────────────────────────────────────────────────────────
var _sbTab = null;
window.openSkillBook = openSkillBook = function() {
  _sbTab = null;
  renderSkillBook();
  document.getElementById('skillbook-overlay').classList.add('open');
  var skills = getUnlockedSkills();
  var tabs = skillTabsPresent(skills.map(function(s) { return s.effect; }), DS.cls);
  say(skills.length === 0 ? 'Skill Book. Level up to unlock skills.'
    : skills.length > 4 && tabs.length > 1
      ? 'Skill Book. ' + skills.length + ' skills unlocked, in tabs: ' + tabs.map(function(t) { return t.name; }).join(', ') + '. Use Move Up and Move Down on the All tab to reorder.'
      : 'Skill Book. ' + skills.length + ' skills unlocked. ' + skills.map(function(s) { return s.name; }).join(', ') + '. Use Move Up and Move Down buttons to reorder.');
  setTimeout(function() {
    var first = document.querySelector('#skillbook-list .skill-tab-btn, #skillbook-list .skillbook-move, #skillbook-overlay .btn-close');
    if (first) first.focus();
  }, 80);
};

window.renderSkillBook = renderSkillBook = function() {
  var list = document.getElementById('skillbook-list');
  if (!list) return;
  var all = getUnlockedSkills();
  var cls = DS.cls;
  if (all.length === 0) {
    list.innerHTML = '<div class="skillbook-empty">No skills unlocked yet. Level up to choose your first skill.</div>';
    return;
  }
  var effects = all.map(function(s) { return s.effect; });
  if (_sbTab && !skillTabsPresent(effects, cls).some(function(t) { return t.id === _sbTab; })) _sbTab = null;
  list.innerHTML = '';
  var bar = skillTabBar(effects, cls, _sbTab, function(id) {
    _sbTab = id;
    renderSkillBook();
    say(skillTabSpoken(effects, cls, id));
    skillTabFocus('#skillbook-list', id);
  }, 'Skill tabs');
  if (bar) list.appendChild(bar);
  var skills = all.map(function(s, i) { return { s: s, i: i }; }).filter(function(x) { return !_sbTab || skillTab(x.s.effect, cls) === _sbTab; });
  skills.forEach(function(x, idx) {
    var sk = x.s;
    var entry = document.createElement('div');
    entry.className = 'skillbook-entry ' + sk.tier;
    entry.setAttribute('aria-label', (idx + 1) + ' of ' + skills.length + '. ' + sk.name + '. ' + sk.tier + '. ' + sk.desc + ' Costs ' + sk.spCost + ' SP.');
    var html =
      '<span class="skillbook-icon" aria-hidden="true">' + sk.icon + '</span>' +
      '<div class="skillbook-info">' +
        '<div class="skillbook-name">' + sk.name +
          ' <span style="font-size:0.58rem;color:var(--text-dim);font-family:Cinzel,serif;">' + sk.tier + '</span>' +
        '</div>' +
        '<div class="skillbook-desc">' + sk.desc + '</div>' +
        '<div class="skillbook-cost">' + sk.spCost + ' SP</div>' +
      '</div>';
    // Reordering works on the whole list (the All tab).
    if (!_sbTab) {
      html += '<div class="skillbook-reorder">' +
        '<button class="skillbook-move" ' + (x.i === 0 ? 'disabled' : '') +
          ' onclick="moveSkill(' + x.i + ', -1)" aria-label="Move ' + sk.name + ' up">▲</button>' +
        '<button class="skillbook-move" ' + (x.i === all.length - 1 ? 'disabled' : '') +
          ' onclick="moveSkill(' + x.i + ', 1)" aria-label="Move ' + sk.name + ' down">▼</button>' +
      '</div>';
    }
    entry.innerHTML = html;
    list.appendChild(entry);
  });
};

// Move a skill by its place in the learned list; swaps the two effects in
// DS.unlockedSkills (which may also hold another class's skills).
window.moveSkill = moveSkill = function(idx, dir) {
  var all = getUnlockedSkills();
  var a = all[idx], b = all[idx + dir];
  if (!a || !b || !DS.unlockedSkills) return;
  var ia = DS.unlockedSkills.indexOf(a.effect), ib = DS.unlockedSkills.indexOf(b.effect);
  if (ia < 0 || ib < 0) return;
  DS.unlockedSkills[ia] = b.effect; DS.unlockedSkills[ib] = a.effect;
  renderSkillBook();
  updateSkillButtons();
  var newIdx = idx + dir;
  say(a.name + ' moved ' + (dir < 0 ? 'up' : 'down') + '. Now position ' + (newIdx + 1) + ' of ' + all.length + '.');
  setTimeout(function() {
    var entries = document.querySelectorAll('#skillbook-list .skillbook-entry');
    if (entries[newIdx]) {
      var btn = entries[newIdx].querySelector(dir < 0 ? '.skillbook-move:first-child' : '.skillbook-move:last-child');
      if (!btn || btn.disabled) btn = entries[newIdx].querySelector('.skillbook-move:not([disabled])');
      if (btn) btn.focus();
    }
  }, 40);
};
