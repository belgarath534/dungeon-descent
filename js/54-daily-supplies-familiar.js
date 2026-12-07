// ════════════════════════════════════════════════════════════════════════════
// 12.5 — Daily Supplies in the Endless shop (AFK.swift), and the familiar
// helps after each win (Familiar.afterWin in the apps).
// ════════════════════════════════════════════════════════════════════════════

// ── Daily Supplies ─────────────────────────────────────────────────────────
// Five boosts for today's Endless runs. They come back at midnight (the
// player's own time zone).
var AFK_DAILY_ITEMS = [
  { id:'afk-daily-fury',    name:'Daily: Battle Fury', icon:'🔥', cost:150, desc:'Today only: +15% attack in Endless Descent. Back tomorrow.', max:1 },
  { id:'afk-daily-ward',    name:'Daily: Iron Skin',   icon:'🪨', cost:150, desc:'Today only: +15% max HP in Endless Descent. Back tomorrow.', max:1 },
  { id:'afk-daily-fortune', name:'Daily: Fortune',     icon:'💎', cost:200, desc:'Today only: +25% Descent Points. Back tomorrow.', max:1 },
  { id:'afk-daily-tonic',   name:'Daily: Tonic',       icon:'🧃', cost:100, desc:'Today only: start each run with 2 more Health Potions. Back tomorrow.', max:1 },
  { id:'afk-daily-scholar', name:'Daily: Scholar',     icon:'🎓', cost:150, desc:'Today only: +25% XP in Endless Descent. Back tomorrow.', max:1 }
];
(function() {
  if (typeof AFK_SHOP_ITEMS === 'undefined') return;
  AFK_DAILY_ITEMS.forEach(function(it) {
    if (!AFK_SHOP_ITEMS.some(function(x) { return x.id === it.id; })) AFK_SHOP_ITEMS.push(it);
  });
})();

function afkIsDaily(id) { return String(id || '').indexOf('afk-daily-') === 0; }
function afkDayKey(now) {
  var d = now ? new Date(now) : new Date();
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
// On a new day, the Daily Supplies can be bought again. Returns true if it changed the save.
function afkRefreshDaily(save) {
  var today = afkDayKey();
  if (!save || save.dailyDay === today) return false;
  var u = save.upgrades || {};
  Object.keys(u).forEach(function(k) { if (afkIsDaily(k)) delete u[k]; });
  save.upgrades = u;
  save.dailyDay = today;
  return true;
}
function afkDailyActive(save, id) {
  return !!(save && save.dailyDay === afkDayKey() && save.upgrades && save.upgrades[id] > 0);
}

(function dailyHooks() {
  // Every read of the Endless save starts the new day.
  var origGet = window.getAFKSave;
  if (typeof origGet === 'function' && !origGet._daily) {
    var g = function() {
      var s = origGet.apply(this, arguments);
      try { if (s && afkRefreshDaily(s) && typeof saveAFKData === 'function') saveAFKData(s); } catch (e) {}
      return s;
    };
    g._daily = true;
    window.getAFKSave = getAFKSave = g;
  }

  // Buying one again the same day.
  var origBuy = window.buyAFKUpgrade;
  if (typeof origBuy === 'function' && !origBuy._daily) {
    var b = function(item) {
      if (item && afkIsDaily(item.id)) {
        var s = getAFKSave();
        if ((s.totalPoints || 0) >= item.cost && ((s.upgrades || {})[item.id] || 0) >= item.max) {
          say('Already bought today. It\'s back tomorrow.');
          return;
        }
      }
      return origBuy.apply(this, arguments);
    };
    b._daily = true;
    window.buyAFKUpgrade = buyAFKUpgrade = b;
  }

  // Today's supplies in an Endless run (after js/49's upgrades and deals).
  var origStart = window.startAFKRun;
  if (typeof origStart === 'function' && !origStart._daily) {
    var st = function() {
      var r = origStart.apply(this, arguments);
      try {
        if (!AFK.running) return r;
        var s = getAFKSave();
        var used = [];
        if (afkDailyActive(s, 'afk-daily-fury')) { AFK.atk = Math.round(AFK.atk * 1.15); used.push('Battle Fury'); }
        if (afkDailyActive(s, 'afk-daily-ward')) { AFK.maxHp = Math.round(AFK.maxHp * 1.15); AFK.hp = AFK.maxHp; used.push('Iron Skin'); }
        if (afkDailyActive(s, 'afk-daily-fortune')) { AFK._ptsMult = (AFK._ptsMult || 1) + 0.25; used.push('Fortune'); }
        if (afkDailyActive(s, 'afk-daily-tonic')) { AFK.potions = (AFK.potions || 0) + 2; used.push('Tonic'); }
        if (afkDailyActive(s, 'afk-daily-scholar')) { AFK._xpMult = (AFK._xpMult || 1) + 0.25; used.push('Scholar'); }
        if (used.length) {
          try { afkLog('🛒 Daily Supplies: ' + used.join(', ') + '.', '#ffdd44'); } catch (e) {}
          try { updateAFKUI(); } catch (e) {}
        }
      } catch (e) { console.warn('[daily supplies]', e); }
      return r;
    };
    st._daily = true;
    window.startAFKRun = startAFKRun = st;
  }

  // The shop: a bought supply reads "Today" instead of "Maxed".
  var origRender = window.renderAFKShop;
  if (typeof origRender === 'function' && !origRender._daily) {
    var rs = function() {
      var r = origRender.apply(this, arguments);
      try {
        var s = getAFKSave();
        AFK_DAILY_ITEMS.forEach(function(it) {
          if (!afkDailyActive(s, it.id)) return;
          document.querySelectorAll('#afk-shop-grid button').forEach(function(btn) {
            var l = btn.getAttribute('aria-label') || '';
            if (l.indexOf(it.name + '.') !== 0) return;
            btn.textContent = '✓ Today';
            btn.setAttribute('aria-label', it.name + '. ' + it.desc + ' Bought for today. It\'s back tomorrow.');
          });
        });
      } catch (e) {}
      return r;
    };
    rs._daily = true;
    window.renderAFKShop = renderAFKShop = rs;
  }
})();

// ── The familiar helps after each win ──────────────────────────────────────
// Raven: SP back. Will-o'-Wisp: health. Imp: gold. Spectral Cat: a bit of
// both. It grows by one every 5 bond levels. Returns the line, or null.
function familiarAfterWin() {
  if (typeof DS === 'undefined' || !DS || !(DS.hp > 0)) return null;
  var f = getFamiliar();
  var sp = _familiarSpecies(f);
  var step = Math.min(5, Math.floor(familiarBondLevel(f.bond || 0) / 5));
  var name = _familiarDisplayName(f);
  var maxSp = DS.maxSp || 0, curSp = DS.sp || 0;
  switch (f.speciesId) {
    case 'raven': {
      var n = Math.min(maxSp - curSp, 3 + step);
      if (!(n > 0)) return null;
      DS.sp = curSp + n;
      return sp.icon + ' ' + name + ' brings you a glint of focus. +' + n + ' SP.';
    }
    case 'wisp': {
      var h = Math.min(DS.maxHp - DS.hp, Math.max(2, Math.round(DS.maxHp * (0.02 + 0.01 * step))));
      if (!(h > 0)) return null;
      DS.hp += h;
      return sp.icon + ' ' + name + ' glows warm against your wounds. +' + h + ' HP.';
    }
    case 'imp': {
      var g = 3 + 2 * step + (DS.floor || 0);
      DS.gold = (DS.gold || 0) + g;
      try { addGlobalGold(g); } catch (e) {}
      return sp.icon + ' ' + name + ' picks the body\'s pockets. +' + g + ' gold.';
    }
    case 'cat': {
      var s2 = Math.min(maxSp - curSp, 2 + Math.floor(step / 2));
      var h2 = Math.min(DS.maxHp - DS.hp, Math.max(1, Math.round(DS.maxHp * 0.01 * (1 + Math.floor(step / 2)))));
      if (!(s2 > 0) && !(h2 > 0)) return null;
      s2 = Math.max(0, s2); h2 = Math.max(0, h2);
      DS.sp = curSp + s2; DS.hp += h2;
      return sp.icon + ' ' + name + ' curls against you for a moment. +' + h2 + ' HP, +' + s2 + ' SP.';
    }
  }
  return null;
}

(function familiarHook() {
  // enemyDead gives the familiar 2 bond for a win; the help follows it.
  var orig = window.gainFamiliarBond;
  if (typeof orig !== 'function' || orig._afterWin) return;
  var w = function(amount) {
    var r = orig.apply(this, arguments);
    if (amount === 2) {
      try {
        var line = familiarAfterWin();
        if (line) {
          addLog(line);
          try { updatePlayerBar(); updateXPBar(); updateTopBar(); } catch (e) {}
          setTimeout(function() { try { say(line); } catch (e) {} }, 2600);
        }
      } catch (e) { console.warn('[familiar] after win', e); }
    }
    return r;
  };
  w._afterWin = true;
  window.gainFamiliarBond = gainFamiliarBond = w;
})();
