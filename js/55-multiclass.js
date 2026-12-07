// ════════════════════════════════════════════════════════════════════════════
// 12.5 — MULTICLASS, the D&D way (Multiclass.swift in the apps).
//
// 12.4's second class (js/47) only mixed its skills into the first's. Now
// each class has its own level, and a multiclass hero chooses which class
// takes each new level:
// - The first 10 levels always go to the main class (3 for a hero whose
//   level stops at 10). After that, each level-up asks which class grows.
// - The skills offered come from the class that took the level. A class's
//   rare skills need that class at level 4, legendary at level 9. (A
//   single-class hero is never held back.)
// - The second class's trait wakes at its level 3.
// - Each class picks its path at its own level 5: a hero can have two.
// The class levels travel with the character (ch.classLevels) and start
// over when they no longer add up to the hero's level (a prestige).
// ════════════════════════════════════════════════════════════════════════════

var MC_MAIN_ONLY = 10, MC_SHORT_MAIN_ONLY = 3, MC_RARE_AT = 4, MC_LEGENDARY_AT = 9, MC_TRAIT_AT = 3, MC_PATH_AT = 5;

function mcMainOnly(cap) { return (cap || 10) > 10 ? MC_MAIN_ONLY : MC_SHORT_MAIN_ONLY; }
function mcName(cls) { return String(cls || '').replace(/([a-z])([A-Z])/g, '$1 $2'); }
function mcIsMulti() { return typeof DS !== 'undefined' && !!DS && !!DS._cuSecond && !!DS._classLevels; }
function mcClasses() { return [DS.cls].concat(DS._cuSecond ? [DS._cuSecond] : []); }
function mcLevel(cls) {
  if (!DS._classLevels) return cls === DS.cls ? (DS.level || 1) : 0;
  return DS._classLevels[cls] || 0;
}
function mcTaken() { var n = 0, l = DS._classLevels || {}; for (var k in l) n += l[k] || 0; return n; }
function mcOwed() { return DS._classLevels ? Math.max(0, (DS.level || 1) - mcTaken()) : 0; }
function mcSummary() { return mcClasses().map(function(c) { return mcName(c) + ' ' + mcLevel(c); }).join(', '); }
function mcOwner(effect) {
  var base = typeof CU_SKILLS_BASE !== 'undefined' ? CU_SKILLS_BASE : CLASS_SKILLS;
  var cs = mcClasses();
  for (var i = 0; i < cs.length; i++) {
    var s = (base[cs[i]] || []).find(function(x) { return x.effect === effect; });
    if (s) return { cls: cs[i], skill: s };
  }
  return null;
}

// A class trait is on: the hero's class, or the second class from its level 3.
// (The game's trait checks call this; with one class it's the old check.)
function mcTraitOn(cls) {
  if (typeof ACCESS === 'undefined' || !ACCESS || !ACCESS.classTraits || typeof DS === 'undefined' || !DS) return false;
  return DS.cls === cls || (DS._cuSecond === cls && mcIsMulti() && mcLevel(cls) >= MC_TRAIT_AT);
}

// ── Starting a run ──────────────────────────────────────────────────────────
// Saved class levels are used when they add up to the run's level; otherwise
// every level so far is the main class's.
function mcStart(ch) {
  var second = DS._cuSecond;
  DS._levelClass = null;
  if (!second) { DS._classLevels = null; return; }
  var lv = DS.level || 1, saved = ch && ch.classLevels;
  if (saved && typeof saved === 'object') {
    var a = Math.max(0, saved[DS.cls] | 0), b = Math.max(0, saved[second] | 0);
    if (a + b === lv && a >= Math.min(lv, mcMainOnly(DS.levelCap))) {
      DS._classLevels = {}; DS._classLevels[DS.cls] = a; DS._classLevels[second] = b;
      return;
    }
  }
  DS._classLevels = {}; DS._classLevels[DS.cls] = lv; DS._classLevels[second] = 0;
}

// The second class's trait, set up as the main class's is at a run's start.
function mcWakeTrait(cls, quiet) {
  if (!ACCESS.classTraits || DS._mcTraitWoke === cls) return;
  DS._mcTraitWoke = cls;
  try {
    if (quiet) {
      var keep = { maxHp: DS.maxHp, hp: DS.hp, inv: (DS.inventory || []).slice(), potionMult: DS.potionMult, defBonus: DS.defBonus };
      applyClassTraits({ cls: cls });
      DS.maxHp = keep.maxHp; DS.hp = keep.hp; DS.inventory = keep.inv; DS.potionMult = keep.potionMult; DS.defBonus = keep.defBonus;
    } else {
      applyClassTraits({ cls: cls });
      if (cls === 'Ranger') { DS.rangerFirstHit = true; DS.fleeBonus = (DS.fleeBonus || 0) + 0.15; }
    }
    if (cls === 'Dragonborn' && !DS.dragonbornBonus) DS.dragonbornBonus = 1.15;
  } catch (e) { console.warn('[multiclass] trait', e); }
}

// ── Levelling up ────────────────────────────────────────────────────────────
// The first levels go to the main class by themselves.
function mcAutoAssign() {
  if (!mcIsMulti()) return false;
  while (mcOwed() > 0) {
    if (mcTaken() + 1 > mcMainOnly(DS.levelCap)) break;
    DS._classLevels[DS.cls] = (DS._classLevels[DS.cls] || 0) + 1;
    DS._levelClass = DS.cls;
  }
  return mcOwed() > 0;
}

// The player chose a class for the next level. Returns the spoken line.
function mcTake(cls) {
  if (!mcIsMulti() || mcOwed() <= 0 || mcClasses().indexOf(cls) === -1) return null;
  DS._classLevels[cls] = (DS._classLevels[cls] || 0) + 1;
  DS._levelClass = cls;
  var lv = DS._classLevels[cls];
  var line = mcName(cls) + ' is now level ' + lv + '.';
  if (cls === DS._cuSecond && lv === MC_TRAIT_AT && ACCESS.classTraits && typeof CLASS_TRAITS !== 'undefined' && CLASS_TRAITS[cls]) {
    line += ' Its trait wakes: ' + CLASS_TRAITS[cls].name + '. ' + CLASS_TRAITS[cls].desc;
    mcWakeTrait(cls, false);
  }
  if (lv === MC_PATH_AT && mcPathDue(cls)) line += ' Choose a ' + mcName(cls) + ' path.';
  if (lv === MC_RARE_AT) line += ' Its rare skills can now be learned.';
  if (lv === MC_LEGENDARY_AT) line += ' Its legendary skills can now be learned.';
  return line;
}

// May this skill be offered now? (Single-class heroes: always.)
function mcOfferable(effect) {
  if (!mcIsMulti()) return true;
  var base = typeof CU_SKILLS_BASE !== 'undefined' ? CU_SKILLS_BASE : CLASS_SKILLS;
  // Choosing forgotten skills again (js/57): either class's, at its own level.
  if ((DS._skillRepicks || 0) > 0) {
    return mcClasses().some(function(c) {
      var k = (base[c] || []).find(function(x) { return x.effect === effect; });
      if (!k) return false;
      var l = mcLevel(c);
      return k.tier === 'rare' ? l >= MC_RARE_AT : k.tier === 'legendary' ? l >= MC_LEGENDARY_AT : true;
    });
  }
  var cls = DS._levelClass || DS.cls;
  var sk = (base[cls] || []).find(function(x) { return x.effect === effect; });
  if (!sk) return false;
  var lv = mcLevel(cls);
  if (sk.tier === 'rare') return lv >= MC_RARE_AT;
  if (sk.tier === 'legendary') return lv >= MC_LEGENDARY_AT;
  return true;
}

// ── Paths: one per class, each at that class's level 5 ─────────────────────
function mcPathDue(cls) {
  if (typeof SUBCLASSES === 'undefined' || !(SUBCLASSES[cls] || []).length) return false;
  return cls === DS.cls ? !DS._subclass : (cls === DS._cuSecond && !DS._subclass2);
}
var _mcAfterPath = null;
function mcShowSecondPath(after) {
  var cls = DS._cuSecond, options = SUBCLASSES[cls] || [];
  var ov = document.getElementById('ov-subclass'), optEl = document.getElementById('subclass-options');
  var subtitle = document.getElementById('subclass-subtitle');
  if (!ov || !optEl || !options.length) { if (after) after(); return; }
  if (subtitle) subtitle.textContent = 'Your ' + mcName(cls) + ' training diverges at its level 5. This choice is permanent for this run.';
  optEl.innerHTML = '';
  options.forEach(function(sub) {
    var card = document.createElement('button');
    card.type = 'button';
    card.style.cssText = 'width:100%;padding:16px;background:#080808;border:1px solid #333;text-align:left;cursor:pointer;font-family:Cinzel,serif;border-radius:2px;';
    card.setAttribute('aria-label', sub.name + '. ' + sub.desc + '. Passive: ' + sub.passive + '. Press to choose this ' + mcName(cls) + ' path.');
    card.innerHTML = '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;"><span style="font-size:1.5rem;" aria-hidden="true">' + sub.icon + '</span><div>' +
      '<div style="font-family:Cinzel,serif;font-size:0.8rem;color:var(--gold);">' + sub.name + '</div>' +
      '<div style="font-size:0.6rem;color:#44aa44;margin-top:2px;">' + sub.passive + '</div></div></div>' +
      '<div style="font-size:0.65rem;color:#888;line-height:1.7;">' + sub.desc + '</div>';
    card.onclick = function() { mcChooseSecondPath(sub, after); };
    optEl.appendChild(card);
  });
  ov.style.display = 'flex';
  speakCritical(mcName(cls) + ' level 5. Choose a ' + mcName(cls) + ' path. ' + options.map(function(o, i) { return 'Option ' + (i + 1) + ': ' + o.name + '. ' + o.desc; }).join(' '));
  setTimeout(function() { var b = optEl.querySelector('button'); if (b) b.focus(); }, 100);
}
function mcChooseSecondPath(sub, after) {
  DS._subclass2 = sub.id; DS._subclass2Name = sub.name; DS._subclass2Icon = sub.icon;
  if (sub.statBonus) Object.keys(sub.statBonus).forEach(function(stat) {
    var id = stat === 'spirit' ? 'intelligence' : stat === 'vitality' ? 'stamina' : stat;
    var lp = LP_STATS.find(function(s) { return s.id === id; });
    if (lp) for (var i = 0; i < sub.statBonus[stat]; i++) lp.apply();
  });
  try { sub.apply(); } catch (e) { console.warn('[multiclass] path', e); }
  var ov = document.getElementById('ov-subclass'); if (ov) ov.style.display = 'none';
  try { showToast(sub.icon + ' ' + sub.name + ' path chosen!', 'gold'); } catch (e) {}
  addLog(sub.icon + ' ' + mcName(DS._cuSecond) + ' path chosen: ' + sub.name + '. ' + sub.passive);
  say(mcName(DS._cuSecond) + ' path chosen. ' + sub.name + '. ' + sub.desc + ' Passive: ' + sub.passive);
  try { updateTopBar(); updateXPBar(); saveProgress(); } catch (e) {}
  if (after) setTimeout(after, 400);
}
function mcRestorePathFlags(id) {
  if (!id || typeof SUBCLASSES === 'undefined') return;
  Object.keys(SUBCLASSES).forEach(function(cls) {
    (SUBCLASSES[cls] || []).forEach(function(sub) {
      if (sub.id !== id || !sub.apply) return;
      var re = /DS\.(_[A-Za-z]+)\s*=\s*true/g, m, src = sub.apply.toString();
      while ((m = re.exec(src))) DS[m[1]] = true;
    });
  });
}

// "Which class grows?" — one level at a time, then the skills.
function mcAskClass(done) {
  var opts = mcClasses().map(function(cls) {
    var next = mcLevel(cls) + 1, brings = [];
    if (cls === DS._cuSecond && next === MC_TRAIT_AT && ACCESS.classTraits && typeof CLASS_TRAITS !== 'undefined' && CLASS_TRAITS[cls]) brings.push('its trait');
    if (next === MC_PATH_AT && mcPathDue(cls)) brings.push('a path');
    if (next === MC_RARE_AT) brings.push('rare skills');
    if (next === MC_LEGENDARY_AT) brings.push('legendary skills');
    return {
      label: mcName(cls) + ' → level ' + next + (brings.length ? ' (' + brings.join(', ') + ')' : ''),
      action: function() {
        var line = mcTake(cls);
        if (line) { addLog('⚔️ ' + line); say(line); }
        try { updateXPBar(); updateTopBar(); } catch (e) {}
        var go = function() { setTimeout(function() { mcContinue(done); }, 300); };
        if (mcLevel(cls) === MC_PATH_AT && mcPathDue(cls)) {
          setTimeout(function() {
            if (cls === DS.cls) { _mcAfterPath = go; showSubclassChoice(); }
            else mcShowSecondPath(go);
          }, 900);
        } else go();
      }
    };
  });
  var owed = mcOwed();
  showChoiceModal('⚔️ Which class grows?', 'You are ' + mcSummary() + '.' + (owed > 1 ? ' ' + owed + ' levels to give.' : ''), opts);
}
function mcContinue(done) {
  if (mcOwed() > 0) mcAskClass(done);
  else if (done) done();
}

(function multiclassHooks() {
  // Class levels at the start of a run (after js/47 sets the second class).
  var origInit = window.initDungeon;
  window.initDungeon = initDungeon = function(ch) {
    var r = origInit.apply(this, arguments);
    try {
      mcStart(ch);
      if (mcIsMulti() && mcLevel(DS._cuSecond) >= MC_TRAIT_AT) mcWakeTrait(DS._cuSecond, false);
    } catch (e) { console.warn('[multiclass] start', e); }
    return r;
  };

  // A resumed run: its class levels, second path and woken trait.
  var origRestore = window.restoreMidRun;
  if (typeof origRestore === 'function') {
    window.restoreMidRun = restoreMidRun = function(ch) {
      var s = ch && ch.midRunSave ? ch.midRunSave : null;
      var r = origRestore.apply(this, arguments);
      try {
        if (r !== false && s && DS._cuSecond) {
          if (s._classLevels) DS._classLevels = s._classLevels;
          else mcStart(ch);
          DS._levelClass = s._levelClass || null;
          DS._subclass2 = s._subclass2 || null; DS._subclass2Name = s._subclass2Name || null; DS._subclass2Icon = s._subclass2Icon || null;
          mcRestorePathFlags(DS._subclass2);
          DS._mcTraitWoke = null;
          if (mcLevel(DS._cuSecond) >= MC_TRAIT_AT) mcWakeTrait(DS._cuSecond, true);
          updateXPBar();
        }
      } catch (e) { console.warn('[multiclass] restore', e); }
      return r;
    };
  }
  var origSave = window.saveProgress;
  window.saveProgress = saveProgress = function() {
    var r = origSave.apply(this, arguments);
    try {
      var ch = CHARS[_charIdx];
      if (ch && ch.midRunSave && DS._classLevels) {
        ch.midRunSave._classLevels = DS._classLevels; ch.midRunSave._levelClass = DS._levelClass || null;
        ch.midRunSave._subclass2 = DS._subclass2 || null; ch.midRunSave._subclass2Name = DS._subclass2Name || null; ch.midRunSave._subclass2Icon = DS._subclass2Icon || null;
        saveChars();
      }
    } catch (e) {}
    return r;
  };

  // The class levels travel with the character's level.
  var origPersist = window.saveCharPersistentLevel;
  window.saveCharPersistentLevel = saveCharPersistentLevel = function(level, xp, skills, maxHp, atkBonus, charIdx) {
    var idx = charIdx !== undefined ? charIdx : _charIdx;
    var r = origPersist.apply(this, arguments);
    try {
      var ch = CHARS[idx];
      if (ch && ch.persistLevel === level) {
        if (DS && DS._classLevels && DS.level === level) ch.classLevels = JSON.parse(JSON.stringify(DS._classLevels));
        else if (!DS || !DS._cuSecond) delete ch.classLevels;
        saveChars();
      }
    } catch (e) {}
    return r;
  };

  // Levels the main class takes by itself, as soon as they're earned.
  var origCheck = window.checkLevelUp;
  window.checkLevelUp = checkLevelUp = function() {
    var r = origCheck.apply(this, arguments);
    try { mcAutoAssign(); updateXPBar(); } catch (e) {}
    return r;
  };

  // The main path waits for the main class's own level 5 (a hero whose level
  // stops at 10 gives only 3 levels to it by itself).
  var origShowPath = window.showSubclassChoice;
  window.showSubclassChoice = showSubclassChoice = function() {
    if (mcIsMulti() && mcLevel(DS.cls) < MC_PATH_AT) return;
    return origShowPath.apply(this, arguments);
  };
  var origChoosePath = window.chooseSubclass;
  window.chooseSubclass = chooseSubclass = function() {
    var r = origChoosePath.apply(this, arguments);
    if (_mcAfterPath) { var f = _mcAfterPath; _mcAfterPath = null; setTimeout(f, 400); }
    return r;
  };
  var origRestoreFlags = window.restoreSubclassFlags;
  if (typeof origRestoreFlags === 'function') {
    window.restoreSubclassFlags = restoreSubclassFlags = function() {
      var r = origRestoreFlags.apply(this, arguments);
      try { mcRestorePathFlags(DS._subclass2); } catch (e) {}
      return r;
    };
  }

  // After the level-up screen: which class grows, then that class's skills.
  var origClose = window.closeLevelUp;
  window.closeLevelUp = closeLevelUp = function() {
    if (!mcIsMulti()) return origClose.apply(this, arguments);
    var ov = document.getElementById('ov-levelup'); if (ov) ov.classList.remove('open');
    mcAutoAssign();
    var self = this, args = arguments;
    mcContinue(function() { origClose.apply(self, args); });
  };

  // The skills offered come from the class that took the level, at its level.
  var origOffer = window.offerSkillChoices;
  window.offerSkillChoices = offerSkillChoices = function() {
    if (!mcIsMulti() || !DS.skillPool) return origOffer.apply(this, arguments);
    try { if (typeof cuApplyCombo === 'function') cuApplyCombo(DS.cls, DS._cuSecond); } catch (e) {}
    // Top up a pre-12.5 run's pool with both classes' new skills (as js/50 does).
    var have = (DS.unlockedSkills || []).concat(DS.skillPool);
    (CLASS_SKILLS[DS.cls] || []).forEach(function(s) { if (have.indexOf(s.effect) === -1) DS.skillPool.push(s.effect); });
    // Then pick as the game does (one of each tier where it can, then any),
    // from what this class may learn now.
    var pool = DS.skillPool.filter(mcOfferable), out = [];
    ['common', 'rare', 'legendary'].forEach(function(tier) {
      if (out.length >= 3) return;
      var t = pool.filter(function(e) { var o = mcOwner(e); return o && o.skill.tier === tier; });
      if (t.length) { var pick = t[Math.floor(Math.random() * t.length)]; out.push(pick); pool.splice(pool.indexOf(pick), 1); }
    });
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  };

  // A second class's skills run on their own recipes (they're kept under
  // their class in SKILL_SPECS).
  function aliasSpecs() {
    if (!DS || !DS.cls || !DS._cuSecond || typeof SKILL_SPECS === 'undefined') return;
    (CU_SKILLS_BASE[DS._cuSecond] || []).forEach(function(s) {
      var mine = DS.cls + '/' + s.effect, theirs = DS._cuSecond + '/' + s.effect;
      if (!SKILL_SPECS[mine] && SKILL_SPECS[theirs]) SKILL_SPECS[mine] = SKILL_SPECS[theirs];
    });
  }
  ['useSkill', 'runSkillSpec'].forEach(function(n) {
    var o = window[n]; if (typeof o !== 'function') return;
    var w = function() { try { aliasSpecs(); } catch (e) {} return o.apply(this, arguments); };
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) w[k] = o[k];
    window[n] = w;
    if (n === 'useSkill') useSkill = w; else runSkillSpec = w;
  });

  // The level badge reads "Lv 12 · Warrior 10, Assassin 2".
  function badge() {
    try {
      var b = document.getElementById('dg-level-badge');
      if (!b) return;
      if (mcIsMulti()) { b.textContent = 'Lv ' + DS.level + ' · ' + mcSummary(); b.setAttribute('aria-label', 'Level ' + DS.level + '. ' + mcSummary() + '.'); }
      else b.removeAttribute('aria-label');
    } catch (e) {}
  }
  ['updateXPBar', 'updateTopBar'].forEach(function(n) {
    var o = window[n]; if (typeof o !== 'function') return;
    var w = function() { var r = o.apply(this, arguments); badge(); return r; };
    window[n] = w;
    if (n === 'updateXPBar') updateXPBar = w; else updateTopBar = w;
  });
})();

// The Character menu's second class: the new rules, and a fresh start at level 0.
(function() {
  var orig = window.cuSetSecondClass;
  if (typeof orig !== 'function') return;
  window.cuSetSecondClass = cuSetSecondClass = function(ch, cls) {
    var out = orig.apply(this, arguments);
    if (out && out.ok) {
      delete ch.classLevels;
      if (cls) {
        var main = mcName(ch.cls), other = mcName(cls);
        out.msg = ch.name + ' is now a ' + main + ' and ' + other + '. From the next run, each level-up after level ' + mcMainOnly(ch.runMode === 'legacy' ? 50 : 10) +
          ' asks which class takes it. ' + other + ' rare skills come at ' + other + ' level ' + MC_RARE_AT + ', legendary at ' + MC_LEGENDARY_AT +
          ', its trait at level ' + MC_TRAIT_AT + ' and its path at level ' + MC_PATH_AT + '.';
      }
    }
    return out;
  };
})();
