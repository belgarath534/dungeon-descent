//═════════════════
// DAILY DEALS AND MORE TO BUY (12.4.2, the same as the apps)
//═════════════════
// Players bought out the Mystery Coin Shop and the Endless shop, so both
// shops get more upgrades and three Daily Deals a day: boosts for your next
// run, or something now. The deals change at midnight on your own clock and
// the day's picks are the same for everyone (DungeonCore DailyDeals.swift
// uses the same numbers, so the web and the apps offer the same deals).
// The Mystery Coin Shop gets sections: Daily Deals, Dungeon Runs, Endless,
// Mastery.

var DD_DEALS = {
  coins: [
    { id:'d-cu-potions',   name:'Potion Crate',     icon:'🧪', desc:'Your next dungeon run starts with 3 extra Health Potions.', cost:3 },
    { id:'d-cu-gold',      name:"Traveler's Purse", icon:'💰', desc:'Your next dungeon run starts with 200 extra gold.', cost:4 },
    { id:'d-cu-might',     name:'Battle Tonic',     icon:'⚔️', desc:'Plus 5 attack for your whole next dungeon run.', cost:5 },
    { id:'d-cu-vigor',     name:'Heartroot Tea',    icon:'❤️', desc:'Plus 40 max HP for your whole next dungeon run.', cost:5 },
    { id:'d-cu-focus',     name:'Clear Water',      icon:'🔮', desc:'Plus 20 max SP for your whole next dungeon run.', cost:4 },
    { id:'d-cu-rubies',    name:'Ruby Pouch',       icon:'♦️', desc:'3 Rubies, right now.', cost:8, now:true },
    { id:'d-cu-fragments', name:'Soul Jar',         icon:'👻', desc:'5 Soul Fragments, right now.', cost:4, now:true },
    { id:'d-cu-tome',      name:'Enchanted Tome',   icon:'📕', desc:'An Enchanted Tome, right now: a free enchantment at the Sanctum.', cost:10, now:true }
  ],
  endless: [
    { id:'d-afk-feast',     name:'Hearty Feast',      icon:'🍖', desc:'Plus 300 max HP in your next Endless Descent run.', cost:120 },
    { id:'d-afk-whetstone', name:'Fresh Whetstone',   icon:'🪨', desc:'Plus 25 attack in your next Endless Descent run.', cost:120 },
    { id:'d-afk-potions',   name:'Potion Crate',      icon:'🧪', desc:'4 extra potions in your next Endless Descent run.', cost:90 },
    { id:'d-afk-points',    name:'Lucky Streak',      icon:'🍀', desc:'50% more Descent Points in your next Endless Descent run.', cost:150 },
    { id:'d-afk-ward',      name:'Spare Ward',        icon:'✨', desc:'Survive one killing blow with 1 HP in your next Endless Descent run.', cost:160 },
    { id:'d-afk-xp',        name:"Scholar's Draught", icon:'📖', desc:'Double XP in your next Endless Descent run.', cost:150 }
  ]
};
var DD_PER_DAY = 3;

function ddDayKey(d) {
  d = d || new Date();
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
// djb2 and a small generator: the same picks as the apps.
function ddHash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (Math.imul(h, 33) + s.charCodeAt(i)) >>> 0; return h; }
function ddToday(shop, day) {
  var items = DD_DEALS[shop].slice(), x = ddHash((day || ddDayKey()) + '|' + shop);
  function next() { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 16) & 0x7fff; }
  for (var i = items.length - 1; i > 0; i--) { var j = next() % (i + 1); var t = items[i]; items[i] = items[j]; items[j] = t; }
  return items.slice(0, DD_PER_DAY);
}
function ddRead(k) { return _jsonParseSafe(DDStore.getItem(k), '{}') || {}; }
function ddBought(day) { var v = ddRead('dd_daily_deals'); return v.day === (day || ddDayKey()) && Array.isArray(v.ids) ? v.ids : []; }
function ddPending(shop) { var v = ddRead('dd_daily_boosts'); return Array.isArray(v[shop]) ? v[shop] : []; }
function ddCoins() { return parseInt(DDStore.getItem('dd_mystery_coins') || '0', 10) || 0; }
function ddPoints() { return getAFKSave().totalPoints || 0; }

function ddBuy(shop, id) {
  var deal = ddToday(shop).filter(function(d) { return d.id === id; })[0];
  if (!deal) return { ok:false, msg:"That deal isn't on offer today." };
  var have = ddBought();
  if (have.indexOf(id) !== -1) return { ok:false, msg:'You already bought ' + deal.name + ' today. New deals at midnight.' };
  if (shop === 'coins') {
    var c = ddCoins();
    if (c < deal.cost) return { ok:false, msg:deal.name + ' costs ' + deal.cost + ' Mystery Coins. You have ' + c + '.' };
    DDStore.setItem('dd_mystery_coins', String(c - deal.cost));
    try { var rs = getRaidSave(); rs.mysteryCoins = c - deal.cost; setRaidSave(rs); } catch (e) {}
  } else {
    var s = getAFKSave();
    if ((s.totalPoints || 0) < deal.cost) return { ok:false, msg:deal.name + ' costs ' + deal.cost + ' Descent Points. You have ' + (s.totalPoints || 0) + '.' };
    s.totalPoints -= deal.cost; saveAFKData(s);
  }
  DDStore.setItem('dd_daily_deals', JSON.stringify({ day: ddDayKey(), ids: have.concat([id]) }));
  if (deal.now) {
    if (id === 'd-cu-rubies') { try { addRubies(3); } catch (e) {} }
    if (id === 'd-cu-fragments') DDStore.setItem('dd_soul_fragments', String((parseInt(DDStore.getItem('dd_soul_fragments') || '0', 10) || 0) + 5));
    if (id === 'd-cu-tome') { try { addToGlobalInventory({ name:'Enchanted Tome', icon:'📕', type:'enchanted-tome', desc:"A free enchantment of a random kind. Take it to the Enchanter's Sanctum." }); } catch (e) {} }
    return { ok:true, msg:deal.icon + ' ' + deal.name + ' bought. ' + deal.desc };
  }
  var p = ddRead('dd_daily_boosts'); p[shop] = ddPending(shop).concat([id]); DDStore.setItem('dd_daily_boosts', JSON.stringify(p));
  return { ok:true, msg:deal.icon + ' ' + deal.name + ' bought. It\'s waiting for your next ' + (shop === 'coins' ? 'dungeon' : 'Endless Descent') + ' run.' };
}
function ddConsume(shop) {
  var ids = ddPending(shop); if (!ids.length) return [];
  var p = ddRead('dd_daily_boosts'); delete p[shop]; DDStore.setItem('dd_daily_boosts', JSON.stringify(p));
  return ids;
}

// A list of the day's deals, for either shop.
function ddDealsHtml(shop) {
  var have = ddBought(), bal = shop === 'coins' ? ddCoins() : ddPoints(), unit = shop === 'coins' ? 'Mystery Coins' : 'Descent Points';
  var h = '<h3 style="font-family:Cinzel,serif;font-size:0.65rem;letter-spacing:0.2em;color:var(--gold-dim);margin:4px 0 6px;">🌅 TODAY\'S DEALS — NEW ONES AT MIDNIGHT</h3>';
  ddToday(shop).forEach(function(d) {
    var got = have.indexOf(d.id) !== -1, can = bal >= d.cost;
    h += '<div class="coinshop-item ' + (got ? 'owned' : can ? 'affordable' : 'cant-afford') + '" role="button" tabindex="0" ' +
      (got || !can ? '' : 'onclick="ddBuyClick(\'' + shop + '\',\'' + d.id + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();ddBuyClick(\'' + shop + '\',\'' + d.id + '\')}" ') +
      'aria-label="' + (d.name + '. ' + d.desc + ' ' + (got ? 'Bought today.' : 'Costs ' + d.cost + ' ' + unit + '.' + (can ? '' : ' Not enough.'))).replace(/"/g, '&quot;') + '">' +
      '<span class="coinshop-item-icon" aria-hidden="true">' + d.icon + '</span>' +
      '<div class="coinshop-item-info"><div class="coinshop-item-name">' + d.name + '</div><div class="coinshop-item-desc">' + d.desc + '</div></div>' +
      (got ? '<span class="coinshop-item-owned">✦ Bought</span>' : '<span class="coinshop-item-cost">' + d.cost + (shop === 'coins' ? ' 🪙' : ' pts') + '</span>') + '</div>';
  });
  var w = ddPending(shop).map(function(id) { var d = DD_DEALS[shop].filter(function(x) { return x.id === id; })[0]; return d ? d.name : ''; }).filter(Boolean);
  if (w.length) h += '<p style="font-style:italic;color:#a0d4a0;margin:6px 0;">Waiting for your next run: ' + w.join(', ') + '.</p>';
  return h;
}
function ddBuyClick(shop, id) {
  var r = ddBuy(shop, id);
  try { sfx(r.ok ? 'sfx-unlock' : 'sfx-select'); } catch (e) {}
  if (shop === 'coins') { renderCoinShop(); var m = document.getElementById('coinshop-msg'); if (m) m.textContent = r.msg; }
  else { renderAFKShop(); }
  say(r.msg);
}

//── More to buy ───────────────────────────────────────────────────────────
COIN_UPGRADES.push(
  { id:'cu-deep-pockets', name:'Deep Pockets', icon:'🪙', desc:'+10% gold from enemies on every run.', cost:40 },
  { id:'cu-war-banner',   name:'War Banner',   icon:'🚩', desc:'+2 attack on every run.', cost:30 },
  { id:'cu-stoneheart',   name:'Stoneheart',   icon:'🪨', desc:'+25 max HP on every run.', cost:35 },
  { id:'cu-mana-well',    name:'Mana Well',    icon:'💧', desc:'+15 max SP on every run.', cost:30 },
  { id:'cu-field-medic',  name:'Field Medic',  icon:'🩹', desc:'Potions heal 15% more on every run.', cost:35 },
  { id:'cu-swift-feet',   name:'Swift Feet',   icon:'👟', desc:'+10% chance to flee on every run.', cost:20 },
  { id:'cu-ruby-hunter',  name:'Ruby Hunter',  icon:'♦️', desc:'Ordinary enemies drop a Ruby 5% of the time (instead of 3%).', cost:45 },
  { id:'cu-tome-finder',  name:'Tome Finder',  icon:'📕', desc:'Elites and bosses drop Enchanted Tomes twice as often.', cost:45 },
  { id:'cu-endless-vigor',   name:'Endless Vigor',   icon:'❤️‍🔥', desc:'+150 max HP in Endless Descent runs.', cost:25 },
  { id:'cu-endless-edge',    name:'Endless Edge',    icon:'🗡️', desc:'+10 attack in Endless Descent runs.', cost:25 },
  { id:'cu-endless-scholar', name:'Descent Scholar', icon:'💠', desc:'+15% Descent Points in Endless Descent runs.', cost:35 }
);
AFK_SHOP_ITEMS.splice(AFK_SHOP_ITEMS.findIndex(function(i) { return i.id === 'afk-title-void'; }), 0,
  { id:'afk-plating',      name:'Plated Armor', icon:'🛡️', cost:100, desc:'+3 defense in Endless Descent runs.', max:5 },
  { id:'afk-heavy-hands',  name:'Heavy Hands',  icon:'🔨', cost:160, desc:'+8 attack in Endless Descent runs.', max:5 },
  { id:'afk-point-sense',  name:'Point Sense',  icon:'💠', cost:150, desc:'+10% Descent Points in Endless Descent runs.', max:5 },
  { id:'afk-fast-learner', name:'Fast Learner', icon:'📖', cost:120, desc:'+10% XP in Endless Descent runs.', max:3 }
);

(function() {
  // A dungeon run: the new upgrades and the deals bought for it.
  var _init = initDungeon;
  window.initDungeon = initDungeon = function() {
    var r = _init.apply(this, arguments);
    try {
      if (hasUpgrade('cu-deep-pockets')) DS.luckBonus = (DS.luckBonus || 0) + 0.10;
      if (hasUpgrade('cu-war-banner'))   DS.atkBonus = (DS.atkBonus || 0) + 2;
      if (hasUpgrade('cu-stoneheart'))   { DS.maxHp += 25; DS.hp = Math.min(DS.maxHp, DS.hp + 25); }
      if (hasUpgrade('cu-mana-well'))    { DS.maxSp = (DS.maxSp || 20) + 15; DS.sp = Math.min(DS.maxSp, (DS.sp || 0) + 15); }
      if (hasUpgrade('cu-field-medic'))  DS.potionMult = (DS.potionMult || 1) * 1.15;
      if (hasUpgrade('cu-swift-feet'))   DS.fleeBonus = (DS.fleeBonus || 0) + 0.10;
      ddConsume('coins').forEach(function(id) {
        var d = DD_DEALS.coins.filter(function(x) { return x.id === id; })[0]; if (!d) return;
        if (id === 'd-cu-potions') for (var i = 0; i < 3; i++) DS.inventory.push({ name:'Health Potion', icon:'🧪', type:'potion', heal:40, desc:'Restores 40 HP.' });
        if (id === 'd-cu-gold') { DS.gold = (DS.gold || 0) + 200; addGlobalGold(200); }
        if (id === 'd-cu-might') DS.atkBonus = (DS.atkBonus || 0) + 5;
        if (id === 'd-cu-vigor') { DS.maxHp += 40; DS.hp = Math.min(DS.maxHp, DS.hp + 40); }
        if (id === 'd-cu-focus') { DS.maxSp = (DS.maxSp || 20) + 20; DS.sp = Math.min(DS.maxSp, (DS.sp || 0) + 20); }
        try { addRunLog(d.icon + ' Daily Deal: ' + d.name + '. ' + d.desc, 'good'); } catch (e) {}
      });
    } catch (e) { console.warn('[daily deals] run', e); }
    return r;
  };

  // An Endless run: the shop's and the Coin Shop's Endless upgrades, and its deals.
  var _afk = startAFKRun;
  window.startAFKRun = startAFKRun = function() {
    var r = _afk.apply(this, arguments);
    try {
      if (!AFK.running) return r;
      var up = getAFKSave().upgrades || {};
      AFK.atk += (up['afk-heavy-hands'] || 0) * 8;
      AFK.def = (AFK.def || 0) + (up['afk-plating'] || 0) * 3;
      AFK._ptsMult = 1 + 0.10 * (up['afk-point-sense'] || 0);
      AFK._xpMult = 1 + 0.10 * (up['afk-fast-learner'] || 0);
      if (hasUpgrade('cu-endless-vigor')) { AFK.maxHp += 150; AFK.hp = AFK.maxHp; }
      if (hasUpgrade('cu-endless-edge')) AFK.atk += 10;
      if (hasUpgrade('cu-endless-scholar')) AFK._ptsMult *= 1.15;
      ddConsume('endless').forEach(function(id) {
        var d = DD_DEALS.endless.filter(function(x) { return x.id === id; })[0]; if (!d) return;
        if (id === 'd-afk-feast') { AFK.maxHp += 300; AFK.hp = AFK.maxHp; }
        if (id === 'd-afk-whetstone') AFK.atk += 25;
        if (id === 'd-afk-potions') AFK.potions = (AFK.potions || 0) + 4;
        if (id === 'd-afk-points') AFK._ptsMult *= 1.5;
        if (id === 'd-afk-ward') AFK.deathWard = true;
        if (id === 'd-afk-xp') AFK._xpMult *= 2;
        try { afkLog(d.icon + ' Daily Deal: ' + d.name + '. ' + d.desc, '#ffdd44'); } catch (e) {}
      });
      // XP: every gain is scaled as it's added.
      if (!AFK._xpWatched) {
        AFK._xpWatched = true;
        var _xp = AFK.xp || 0;
        Object.defineProperty(AFK, 'xp', { configurable:true, enumerable:true,
          get: function() { return _xp; },
          set: function(v) { var m = AFK._xpMult || 1; _xp = (v > _xp && m !== 1) ? _xp + Math.round((v - _xp) * m) : v; } });
      }
      try { updateAFKUI(); } catch (e) {}
    } catch (e) { console.warn('[daily deals] endless', e); }
    return r;
  };
  // Descent Points: the run's multiplier when it ends.
  var _end = afkEndRun;
  window.afkEndRun = afkEndRun = function() {
    try { if ((AFK._ptsMult || 1) !== 1) { AFK.points = Math.round(AFK.points * AFK._ptsMult); AFK._ptsMult = 1; } } catch (e) {}
    return _end.apply(this, arguments);
  };

  // The Endless shop: the day's deals above the upgrades.
  var _ras = renderAFKShop;
  window.renderAFKShop = renderAFKShop = function() {
    var r = _ras.apply(this, arguments);
    try {
      var grid = document.getElementById('afk-shop-grid'); if (!grid) return r;
      var box = document.createElement('div'); box.innerHTML = ddDealsHtml('endless') +
        '<h3 style="font-family:Cinzel,serif;font-size:0.65rem;letter-spacing:0.2em;color:var(--gold-dim);margin:12px 0 6px;">⬇ UPGRADES</h3>';
      grid.insertBefore(box, grid.firstChild);
    } catch (e) {}
    return r;
  };

  // The Mystery Coin Shop in sections.
  var DD_SECTIONS = [['deals', 'Daily Deals'], ['dungeon', 'Dungeon Runs'], ['endless', 'Endless'], ['mastery', 'Mastery']];
  window._ddSection = window._ddSection || 'deals';
  var _rcs = renderCoinShop;
  window.renderCoinShop = renderCoinShop = function() {
    var r = _rcs.apply(this, arguments);
    try {
      var grid = document.getElementById('coinshop-grid'); if (!grid) return r;
      var sec = window._ddSection;
      var items = Array.prototype.slice.call(grid.querySelectorAll('.coinshop-item'));
      items.forEach(function(el) {
        var name = (el.querySelector('.coinshop-item-name') || {}).textContent || '';
        var isMastery = /^Mastery of/.test(name);
        var u = COIN_UPGRADES.filter(function(x) { return x.name === name; })[0];
        var isEndless = u && /^cu-endless-/.test(u.id);
        var show = sec === 'mastery' ? isMastery : sec === 'endless' ? !!isEndless : sec === 'dungeon' ? (!!u && !isEndless) : false;
        el.style.display = show ? '' : 'none';
      });
      grid.querySelectorAll('h3, p').forEach(function(h) {
        var t = h.textContent || '';
        if (/^MASTERY|Each rank costs/.test(t)) h.style.display = sec === 'mastery' ? '' : 'none';
        if (/^UPGRADES$/.test(t)) h.style.display = 'none';
      });
      var bar = document.createElement('div');
      bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Shop sections');
      bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px;';
      DD_SECTIONS.forEach(function(s) {
        var b = document.createElement('button');
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', s[0] === sec ? 'true' : 'false');
        b.className = 'btn-ghost'; b.style.cssText = 'padding:6px 10px;font-size:0.65rem;' + (s[0] === sec ? 'border-color:var(--gold);color:var(--gold);' : '');
        b.textContent = s[1];
        b.onclick = function() { window._ddSection = s[0]; renderCoinShop(); say(s[1] + '.'); setTimeout(function() { var t = document.querySelector('#coinshop-grid [aria-selected="true"]'); if (t) t.focus(); }, 30); };
        bar.appendChild(b);
      });
      grid.insertBefore(bar, grid.firstChild);
      if (sec === 'deals') { var box = document.createElement('div'); box.innerHTML = ddDealsHtml('coins'); bar.parentNode.insertBefore(box, bar.nextSibling); }
    } catch (e) { console.warn('[daily deals] shop', e); }
    return r;
  };
})();
