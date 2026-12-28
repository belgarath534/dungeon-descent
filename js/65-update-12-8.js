// ═══════════════════════════════════════════════════════════════════════
// 12.8 ON THE WEBSITE (the same as the iPhone app's 12.8)
//   The journal goes on from run to run; levels gained in Endless Descent
//   give their skills; Leo's holiday gift; familiars say what they do;
//   legendary weapons can't be sold; armor rarity upgrades; gun rarity
//   upgrades and selling guns back. (Friends and gifts: 64-friends.js. Boss
//   death sounds, the Forest, the Hunter and Endless potions: in place.)
// ═══════════════════════════════════════════════════════════════════════

(function() {
  // ── The journal: a new run goes on from the character's journal ──
  // (each run started empty and saved over it, so the backstory's first
  // entry and every earlier run's lines were lost). Keeps the first entry
  // and the latest 300.
  function journalOf(ch) {
    var j = ch && ch.journal;
    if (Array.isArray(j)) return j.filter(function(e) { return e && e.text; }).slice();
    if (typeof j === 'string' && j) return [{ time: '', text: j }];
    return [];
  }
  if (typeof addJournalEntry === 'function' && !addJournalEntry._u128) {
    var aje = addJournalEntry;
    addJournalEntry = function() {
      var r = aje.apply(this, arguments);
      try { if (DS.journalLog && DS.journalLog.length > 300) DS.journalLog = [DS.journalLog[0]].concat(DS.journalLog.slice(-299)); } catch (e) {}
      return r;
    };
    addJournalEntry._u128 = true;
  }

  // ── Skills missed while leveling in Endless Descent ──
  // A hero gets about one skill a level; the missing ones are chosen at the
  // start of the next run, like forgotten skills (57-character-resets.js).
  function owedSkills() {
    if (!DS || !(DS.level > 1)) return 0;
    var known = DS.unlockedSkills || [];
    var pool = (DS.skillPool || []).filter(function(e) { return known.indexOf(e) === -1; });
    var expected = Math.min(DS.level, known.length + pool.length);
    return Math.max(0, expected - known.length - (DS._skillRepicks || 0));
  }

  var origInit = window.initDungeon;
  if (typeof origInit === 'function' && !origInit._u128) {
    window.initDungeon = initDungeon = function(ch) {
      var r = origInit.apply(this, arguments);
      try {
        var saved = ch && ch.midRunSave;
        if (!saved && (!DS.journalLog || DS.journalLog.length <= 1)) {
          var past = journalOf(ch);
          if (past.length) DS.journalLog = past.concat(DS.journalLog || []).slice(-300);
        }
        var owed = saved ? 0 : owedSkills();
        if (owed > 0) {
          DS._skillRepicks = (DS._skillRepicks || 0) + owed;
          setTimeout(function() {
            addLog('✨ You leveled up ' + owed + ' time' + (owed === 1 ? '' : 's') + ' without choosing a skill. Choose ' + (owed === 1 ? 'it' : 'them') + ' now.');
            if (typeof cuOfferRepick === 'function') cuOfferRepick();
          }, 2600);
        }
      } catch (e) { console.warn('[12.8] start', e); }
      return r;
    };
    window.initDungeon._u128 = true;
  }

  // ── Leo's holiday gift: once per save, until the end of 7 January 2027 (UTC) ──
  var HOLIDAY_UNTIL = 1799366400000;
  function holidayGift() {
    try {
      if (Date.now() >= HOLIDAY_UNTIL || DDStore.getItem('swift_holiday_gift_2026')) return;
      DDStore.setItem('swift_holiday_gift_2026', '1');
      addCoinsToWallet(10);
      addGlobalGold(2500);
      addDiamonds(10);
      addToGlobalInventory({ id: 'rune-vitality', name: 'Frostlight Lantern', icon: '🏮', type: 'rune', holiday: 2026,
        desc: "Leo's holiday gift, 2026. A warm light for the dark: plus 20 max HP for the rest of a run." });
      try { updateGlobalGoldDisplay(); } catch (e) {}
      var msg = '🎄 Happy holidays from Leo! Thank you for playing Dungeon Descent this year. 10 Mystery Coins, 2,500 gold and 10 diamonds are yours, and a Frostlight Lantern is in your saved items.';
      try { sfx('sfx-unlock'); } catch (e) {}
      setTimeout(function() { try { showToast('🎄 A holiday gift from Leo!', 'gold'); } catch (e) {} say(msg); }, 1500);
      try { if (typeof syncToCloud === 'function') syncToCloud(true); } catch (e) {}
    } catch (e) { console.warn('[12.8] holiday', e); }
  }
  setTimeout(holidayGift, 6000);

  // ── Familiars say what they do after a win ──
  var HELPS = { raven: 'After each win, brings you a little SP.', wisp: 'After each win, heals a little HP.',
                imp: 'After each win, finds you a little gold.', cat: 'After each win, a little HP and SP.' };
  window.familiarHelps = function(id) { return HELPS[id] || ''; };

  // ── Legendary weapons (the Mountainbreaker) can't be sold ──
  if (typeof sellItem === 'function' && !sellItem._u128) {
    var si = sellItem;
    sellItem = function(item) {
      if (item && (item.legendary || item.id === 'mountainbreaker')) {
        say('The ' + item.name + ' is legendary. There is only one, so it can\'t be sold.');
        return;
      }
      return si.apply(this, arguments);
    };
    sellItem._u128 = true;
  }

  // ── Armor goes up a rarity too, like weapons (the same prices) ──
  function equippedArmor() {
    if (DS.equippedArmor) return DS.equippedArmor;
    try { return _jsonParseSafe(DDStore.getItem('dd_equipped_armor'), 'null'); } catch (e) { return null; }
  }
  window.upgradeArmorRarity = function(cost) {
    var a = equippedArmor();
    if (!a) return say('No armor equipped.');
    var gold = DS._fromMenu ? getGlobalGold() : DS.gold;
    if (gold < cost) return say('Not enough gold. Need ' + cost + ' gold.');
    var i = WEAPON_RARITIES.findIndex(function(r) { return r.id === (a.rarity || 'common'); });
    if (i >= WEAPON_RARITIES.length - 1) return say('Your armor is already Mythic.');
    if (DS._fromMenu) addGlobalGold(-cost); else DS.gold -= cost;
    var base = Object.assign({}, a);
    if (base._rarityBase) { base.name = base._rarityBase.name; base.desc = base._rarityBase.desc; base.defBase = base._rarityBase.defBase; }
    ['rarity', 'rarityLabel', 'rarityColor', 'raritySymbol', 'rarityEffect', 'rarityEffectName', 'rarityEffectDesc', '_rarityBase'].forEach(function(k) { delete base[k]; });
    var next = WEAPON_RARITIES[i + 1], up = applyRarityToArmor(base, next);
    up._rarityBase = { name: base.name, desc: base.desc, defBase: base.defBase };
    var wasEquipped = !!DS.equippedArmor;
    if (wasEquipped && !DS._fromMenu) { DS.defBonus = (DS.defBonus || 0) - (DS.equippedArmorDef || 0); DS.equippedArmorDef = getArmorDef(up); DS.defBonus += DS.equippedArmorDef; }
    if (wasEquipped) DS.equippedArmor = up;
    DDStore.setItem('dd_equipped_armor', JSON.stringify(up));
    try { updateBsGoldDisplay(); } catch (e) {}
    try { renderReforgePanel(); } catch (e) {}
    try { saveProgress(); } catch (e) {}
    say('Armor upgraded to ' + next.label + '! ' + next.symbol + ' Defense plus ' + getArmorDef(up) + '.');
  };
  if (typeof renderReforgePanel === 'function' && !renderReforgePanel._u128) {
    var rrp = renderReforgePanel;
    renderReforgePanel = function() {
      var r = rrp.apply(this, arguments);
      try {
        var c = document.getElementById('bs-reforge-content'), a = equippedArmor();
        if (!c) return r;
        var h = '<div role="heading" aria-level="3" style="font-family:Cinzel,serif;font-size:0.75rem;color:#e0c080;margin:18px 0 4px;">🛡 Armor</div>';
        if (!a) h += '<div style="font-family:Cinzel,serif;font-size:0.68rem;color:#555;">No armor equipped. Equip armor from the Inventory tab first.</div>';
        else {
          var i = WEAPON_RARITIES.findIndex(function(x) { return x.id === (a.rarity || 'common'); });
          var cost = [100, 200, 400, 800, 1600][i], next = WEAPON_RARITIES[i + 1];
          h += '<div style="font-family:Cinzel,serif;font-size:0.65rem;color:#888;margin-bottom:8px;">' + (a.icon || '🛡') + ' ' + a.name + ', defense plus ' + getArmorDef(a) + '. Current rarity: ' + (a.raritySymbol ? a.raritySymbol + ' ' + a.rarityLabel : '⚪ Common') + '</div>';
          h += next ? '<button type="button" onclick="upgradeArmorRarity(' + cost + ')" style="width:100%;padding:12px;background:#0a0800;border:1px solid #6644aa;color:#bb88ff;font-family:Cinzel,serif;font-size:0.7rem;cursor:pointer;" aria-label="Upgrade your armor to ' + next.label + ' for ' + cost + ' gold">⬆ Upgrade Armor to ' + next.label + ' — ' + cost + 'g</button>'
            : '<div style="font-family:Cinzel,serif;font-size:0.68rem;color:#cc2222;">Your armor is Mythic, the highest rarity.</div>';
        }
        c.insertAdjacentHTML('beforeend', h);
      } catch (e) { console.warn('[12.8] armor', e); }
      return r;
    };
    renderReforgePanel._u128 = true;
  }

  // ── Guns: rarity upgrades (diamonds, the weapon multipliers) and selling back ──
  function gunRarities() { try { return JSON.parse(DDStore.getItem('dd_gun_rarity') || '{}'); } catch (e) { return {}; } }
  function gunRarity(id) { return Math.max(0, Math.min(WEAPON_RARITIES.length - 1, gunRarities()[id] || 0)); }
  function gunUpCost(def) { var i = gunRarity(def.id); return i >= WEAPON_RARITIES.length - 1 ? null : Math.max(3, Math.floor((def.diamondCost || 6) / 2)) * (i + 1); }
  function gunSellPrice(def) { return Math.max(1, Math.floor((def.diamondCost || 2) / 2)); }
  function atRarity(def) {
    if (!def) return def;
    var i = gunRarity(def.id);
    if (!i) return def;
    var t = WEAPON_RARITIES[i], g = Object.assign({}, def);
    g.dmgMin = Math.round(def.dmgMin * t.atkMult); g.dmgMax = Math.max(g.dmgMin, Math.round(def.dmgMax * t.atkMult));
    g.name = t.label + ' ' + def.name;
    return g;
  }
  if (typeof getEquippedGun === 'function' && !getEquippedGun._u128) {
    var geg = getEquippedGun;
    getEquippedGun = function() { return atRarity(geg.apply(this, arguments)); };
    getEquippedGun._u128 = true;
  }
  window.upgradeGunRarity = function(id) {
    var def = getGunDef(id);
    if (!def || getOwnedGuns().indexOf(id) === -1) return say('You don\'t own that gun.');
    var cost = gunUpCost(def);
    if (cost == null) return say('The ' + def.name + ' is already Mythic.');
    if (getDiamonds() < cost) return say('Not enough diamonds. You need ' + cost + ' to upgrade the ' + def.name + '.');
    spendDiamonds(cost);
    var r = gunRarities(); r[id] = gunRarity(id) + 1; DDStore.setItem('dd_gun_rarity', JSON.stringify(r));
    var g = atRarity(def);
    try { sfx('sfx-unlock'); } catch (e) {}
    say('You upgraded the ' + def.name + ' to ' + WEAPON_RARITIES[r[id]].label + '! It now hits for ' + g.dmgMin + ' to ' + g.dmgMax + '.');
    try { renderBlacksmithGuns(); } catch (e) {}
  };
  window.sellGunBack = function(id) {
    var def = getGunDef(id), eq = getEquippedGun();
    if (!def || getOwnedGuns().indexOf(id) === -1) return say('You don\'t own that gun.');
    if (eq && eq.id === id) return say('Unequip the ' + def.name + ' before selling it.');
    var price = gunSellPrice(def);
    if (!confirm('Sell the ' + def.name + ' for ' + price + ' diamonds, half its price? Any rarity upgrades on it are lost.')) return;
    saveOwnedGuns(getOwnedGuns().filter(function(x) { return x !== id; }));
    var r = gunRarities(); delete r[id]; DDStore.setItem('dd_gun_rarity', JSON.stringify(r));
    addDiamonds(price);
    try { sfx('sfx-purchase'); } catch (e) {}
    say('You sold the ' + def.name + ' for ' + price + ' diamonds.');
    try { renderBlacksmithGuns(); } catch (e) {}
  };
  if (typeof renderBlacksmithGuns === 'function' && !renderBlacksmithGuns._u128) {
    var rbg = renderBlacksmithGuns;
    renderBlacksmithGuns = function() {
      var r = rbg.apply(this, arguments);
      try {
        var box = document.getElementById('bs-guns-content'), eq = getEquippedGun();
        if (!box) return r;
        var rows = box.children, owned = getOwnedGuns(), k = 0;
        for (var n = 0; n < rows.length && k < owned.length; n++) {
          var row = rows[n];
          if (!row.querySelector || !row.querySelector('button') || row.textContent.indexOf('Equip') === -1) continue;
          var def = getGunDef(owned[k++]);
          if (!def) continue;
          var bar = document.createElement('div');
          bar.style.cssText = 'display:flex;gap:6px;margin:-2px 0 8px;';
          var cost = gunUpCost(def), next = cost != null ? WEAPON_RARITIES[gunRarity(def.id) + 1] : null;
          bar.innerHTML = (next ? '<button type="button" onclick="upgradeGunRarity(\'' + def.id + '\')" style="flex:1;padding:6px;background:#0a0800;border:1px solid #6644aa;color:#bb88ff;font-family:Cinzel,serif;font-size:0.6rem;cursor:pointer;" aria-label="Upgrade ' + def.name + ' to ' + next.label + ' for ' + cost + ' diamonds. More damage.">⬆ ' + next.label + ' — 💎' + cost + '</button>'
              : '<span style="flex:1;font-family:Cinzel,serif;font-size:0.6rem;color:#cc2222;padding:6px;">🔴 Mythic</span>') +
            (eq && eq.id === def.id ? '' : '<button type="button" onclick="sellGunBack(\'' + def.id + '\')" style="padding:6px 10px;background:#0a0500;border:1px solid #664400;color:#aa6622;font-family:Cinzel,serif;font-size:0.6rem;cursor:pointer;" aria-label="Sell ' + def.name + ' for ' + gunSellPrice(def) + ' diamonds">Sell — 💎' + gunSellPrice(def) + '</button>');
          row.parentNode.insertBefore(bar, row.nextSibling);
          n++;
        }
      } catch (e) { console.warn('[12.8] guns', e); }
      return r;
    };
    renderBlacksmithGuns._u128 = true;
  }
})();
