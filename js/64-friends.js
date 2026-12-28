// ═══════════════════════════════════════════════════════════════════════
// FRIENDS AND GIFTS (12.8, the same as the iPhone app's AccountFriends.swift,
// FriendsView.swift and DungeonCore's FriendGifts.swift)
//   Friends by Dungeon Descent username: a request, then a friendship the
//   other player makes by accepting. Who's Online (everyone signed in and
//   playing), player pages, remove and block. Gifts to any player who has
//   opened 12.8, five a day: gold, Mystery Coins, an item from your saved
//   items, a gun or gun parts (spirits stay yours). Strong gear works near the
//   friend's level at first and grows back as they level up.
//   The same Firestore collections and gift format as the apps, so web,
//   Android and iPhone players are friends with each other.
//   firebase/firestore.rules (12.8 FRIENDS) checks every step.
// ═══════════════════════════════════════════════════════════════════════

var FRIENDS = {
  perDay: 5, levelLead: 10, maxGold: 100000, maxCoins: 10, maxParts: 10, fullKey: 'giftFullLevel',
  page: 'home', open: null, msg: '', friends: [], incoming: [], outgoing: [], waiting: [], online: [], onlineLoaded: false,
  presence: {}, unsubs: [], started: null, timer: null, activity: 'in the menus', opened: [], profile: null, giftKind: 'gold'
};
var _fEsc = function(s) { return typeof _u119Esc === 'function' ? _u119Esc(s) : String(s).replace(/[&<>"']/g, function(c) { return '&#' + c.charCodeAt(0) + ';'; }); };
function friendsDb() { return typeof guildDb === 'function' ? guildDb() : (window._fbDb || null); }
function friendsUid() { var u = typeof getFirebaseUser === 'function' ? getFirebaseUser() : null; return u ? u.uid : null; }
function friendsMyName() {
  var u = typeof getFirebaseUser === 'function' ? getFirebaseUser() : null;
  return String(typeof getDisplayName === 'function' ? getDisplayName(u) : (DDStore.getItem('dd_username') || 'Adventurer')).slice(0, 40);
}
function friendsFV() { return firebase.firestore.FieldValue; }
function friendsPair(a, b) { return [a, b].sort().join('_'); }
function friendsBlocked() { try { return JSON.parse(DDStore.getItem('dd_friends_blocked') || '[]'); } catch (e) { return []; } }

// ── Starting and stopping with the account ──
function friendsStart() {
  var uid = friendsUid(), db = friendsDb();
  if (!uid || !db) { friendsStop(); return; }
  if (FRIENDS.started === uid) return;
  friendsStop();
  FRIENDS.started = uid;
  friendsBeat();
  FRIENDS.timer = setInterval(friendsBeat, 120000);
  FRIENDS.unsubs.push(db.collection('friendships').where('members', 'array-contains', uid).onSnapshot(function(s) {
    var out = [];
    s.forEach(function(d) {
      var x = d.data(), other = (x.members || []).filter(function(m) { return m !== uid; })[0];
      if (!other) return;
      var had = FRIENDS.friends.filter(function(f) { return f.id === other; })[0];
      out.push(had || { id: other, name: String(((x.names || {})[other]) || 'Friend').slice(0, 40), lastSeen: 0, off: true, activity: '' });
    });
    out.sort(function(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
    Object.keys(FRIENDS.presence).forEach(function(id) { if (!out.some(function(f) { return f.id === id; })) { FRIENDS.presence[id](); delete FRIENDS.presence[id]; } });
    FRIENDS.friends = out;
    out.forEach(friendsWatchPresence);
    friendsRefresh();
  }, function(e) { console.warn('[friends]', e); }));
  FRIENDS.unsubs.push(db.collection('friendRequests').where('to', '==', uid).onSnapshot(function(s) {
    var blocked = friendsBlocked(), seen = FRIENDS.incoming.map(function(r) { return r.id; });
    FRIENDS.incoming = friendsRequests(s).filter(function(r) { return blocked.indexOf(r.from) === -1; });
    FRIENDS.incoming.forEach(function(r) { if (seen.indexOf(r.id) === -1 && FRIENDS.loadedRequests) { try { sfx('sfx-confirm'); } catch (e) {} say(r.fromName + ' sent you a friend request. Open Friends to answer.'); } });
    FRIENDS.loadedRequests = true;
    friendsRefresh();
  }, function() {}));
  FRIENDS.unsubs.push(db.collection('friendRequests').where('from', '==', uid).onSnapshot(function(s) {
    FRIENDS.outgoing = friendsRequests(s); friendsRefresh();
  }, function() {}));
  FRIENDS.unsubs.push(db.collection('friendGifts').where('to', '==', uid).where('claimed', '==', false).onSnapshot(function(s) {
    var before = FRIENDS.waiting.length, list = [];
    s.forEach(function(d) { try { list.push({ id: d.id, gift: JSON.parse(d.data().gift) }); } catch (e) {} });
    FRIENDS.waiting = list;
    if (list.length > before && FRIENDS.loadedGifts) { try { sfx('sfx-ach-silver'); } catch (e) {} say((list[list.length - 1].gift.from || 'A friend') + ' sent you a gift. Open Friends to open it.'); }
    FRIENDS.loadedGifts = true;
    friendsRefresh();
  }, function() {}));
}
function friendsStop() {
  var uid = FRIENDS.started, db = friendsDb();
  if (uid && db) db.collection('presence').doc(uid).set({ n: friendsMyName(), a: '', t: friendsFV().serverTimestamp(), off: true }).catch(function() {});
  FRIENDS.unsubs.forEach(function(u) { try { u(); } catch (e) {} });
  Object.keys(FRIENDS.presence).forEach(function(id) { try { FRIENDS.presence[id](); } catch (e) {} });
  FRIENDS.unsubs = []; FRIENDS.presence = {}; FRIENDS.started = null;
  FRIENDS.friends = []; FRIENDS.incoming = []; FRIENDS.outgoing = []; FRIENDS.waiting = []; FRIENDS.loadedRequests = FRIENDS.loadedGifts = false;
  if (FRIENDS.timer) { clearInterval(FRIENDS.timer); FRIENDS.timer = null; }
}
function friendsRequests(s) {
  var out = [];
  s.forEach(function(d) { var x = d.data(); out.push({ id: d.id, from: x.from, to: x.to, fromName: String(x.fromName || 'Someone').slice(0, 40), toName: String(x.toName || 'Someone').slice(0, 40) }); });
  return out;
}

// ── Who's online ──
function friendsBeat(off) {
  var uid = FRIENDS.started, db = friendsDb();
  if (!uid || !db) return;
  db.collection('presence').doc(uid).set({ n: friendsMyName(), a: off ? '' : String(FRIENDS.activity).slice(0, 60), t: friendsFV().serverTimestamp(), off: !!off }).catch(function() {});
}
function friendsDoing(what) { if (what && what !== FRIENDS.activity) { FRIENDS.activity = what; friendsBeat(); } }
function friendsWatchPresence(f) {
  if (FRIENDS.presence[f.id]) return;
  FRIENDS.presence[f.id] = friendsDb().collection('presence').doc(f.id).onSnapshot(function(d) {
    var x = d.data() || {}, me = FRIENDS.friends.filter(function(g) { return g.id === f.id; })[0];
    if (!me) return;
    me.lastSeen = x.t && x.t.toMillis ? x.t.toMillis() : 0; me.off = x.off !== false; me.activity = String(x.a || '').slice(0, 60);
    friendsRefresh();
  }, function() {});
}
function friendsIsOnline(f) { return !f.off && Date.now() - (f.lastSeen || 0) < 300000; }
function friendsSeen(f) {
  if (friendsIsOnline(f)) return f.activity ? 'online, ' + f.activity : 'online now';
  if (!f.lastSeen) return "hasn't opened 12.8 yet";
  var m = Math.floor((Date.now() - f.lastSeen) / 60000);
  if (m < 1) return 'just left';
  if (m < 60) return 'seen ' + m + ' minute' + (m === 1 ? '' : 's') + ' ago';
  if (m < 1440) return 'seen ' + Math.floor(m / 60) + ' hour' + (Math.floor(m / 60) === 1 ? '' : 's') + ' ago';
  return 'seen ' + Math.floor(m / 1440) + ' day' + (Math.floor(m / 1440) === 1 ? '' : 's') + ' ago';
}
async function friendsLoadOnline() {
  var uid = FRIENDS.started, db = friendsDb();
  if (!uid || !db) return;
  try {
    var since = firebase.firestore.Timestamp.fromDate(new Date(Date.now() - 300000));
    var s = await db.collection('presence').where('t', '>=', since).limit(100).get();
    var blocked = friendsBlocked(), out = [];
    s.forEach(function(d) {
      var x = d.data();
      if (d.id === uid || blocked.indexOf(d.id) !== -1 || x.off !== false) return;
      out.push({ id: d.id, name: String(x.n || 'Player').slice(0, 40), lastSeen: x.t && x.t.toMillis ? x.t.toMillis() : 0, off: false, activity: String(x.a || '').slice(0, 60) });
    });
    out.sort(function(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
    FRIENDS.online = out;
  } catch (e) { console.warn('[friends] online', e); }
  FRIENDS.onlineLoaded = true;
}
var friendsIsFriend = function(id) { return FRIENDS.friends.some(function(f) { return f.id === id; }); };
var friendsAsked = function(id) { return FRIENDS.outgoing.some(function(r) { return r.to === id; }); };

// ── Telling the chat server, so DD Chat notifies the other player ──
async function friendsNotify(path, body) {
  try {
    var u = typeof getFirebaseUser === 'function' ? getFirebaseUser() : null;
    if (!u) return;
    var token = await u.getIdToken();
    await fetch('https://us-central1-dungeon-descent-fbaf2.cloudfunctions.net/chatPush/' + path, {
      method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) {}
}

// ── Requests ──
async function friendsAddUsername(raw) {
  var name = String(raw || '').trim(), uid = FRIENDS.started, db = friendsDb();
  if (!uid) return friendsSay('Sign in to your Dungeon Descent account first (Account, on the main menu).');
  if (!name) return friendsSay('Type their username.');
  if (!DDStore.getItem('dd_username')) return friendsSay('Pick a username first, in Account, so your friends can find you.');
  try {
    var snap = await db.collection('usernames').doc(name.toLowerCase()).get();
    if (!snap.exists || !snap.data().uid) return friendsSay('No player is called ' + name + '. Check the spelling.');
    await friendsAdd({ id: snap.data().uid, name: snap.data().username || name });
  } catch (e) { friendsSay('Couldn\'t send the request. Check your connection.'); }
}
async function friendsAdd(p) {
  var uid = FRIENDS.started, db = friendsDb();
  if (!uid) return friendsSay('Sign in first.');
  if (p.id === uid) return friendsSay("That's you!");
  if (friendsIsFriend(p.id)) return friendsSay(p.name + ' is already your friend.');
  var theirs = FRIENDS.incoming.filter(function(r) { return r.from === p.id; })[0];
  if (theirs) return friendsAccept(theirs.id);
  try {
    await db.collection('friendRequests').doc(uid + '_' + p.id).set({ from: uid, to: p.id, fromName: friendsMyName(), toName: String(p.name).slice(0, 40), t: friendsFV().serverTimestamp() });
    try { sfx('sfx-confirm'); } catch (e) {}
    friendsSay('Friend request sent to ' + p.name + '.', true);
    friendsNotify('friend', { to: p.id });
  } catch (e) { friendsSay('Couldn\'t send the request. They may not take requests from you, or check your connection.'); }
}
async function friendsAccept(rid) {
  var r = FRIENDS.incoming.filter(function(x) { return x.id === rid; })[0], uid = FRIENDS.started, db = friendsDb();
  if (!r || !uid) return;
  var m = [uid, r.from].sort(), names = {}, b = db.batch();
  names[uid] = friendsMyName(); names[r.from] = r.fromName;
  b.set(db.collection('friendships').doc(m.join('_')), { members: m, names: names, since: friendsFV().serverTimestamp() });
  b.delete(db.collection('friendRequests').doc(r.id));
  if (friendsAsked(r.from)) b.delete(db.collection('friendRequests').doc(uid + '_' + r.from));
  try { await b.commit(); try { sfx('sfx-unlock'); } catch (e) {} friendsSay('You and ' + r.fromName + ' are friends now.', true); friendsNotify('friend', { to: r.from }); }
  catch (e) { friendsSay('Couldn\'t accept. Check your connection.'); }
}
async function friendsDecline(rid, outgoing) {
  var r = (outgoing ? FRIENDS.outgoing : FRIENDS.incoming).filter(function(x) { return x.id === rid; })[0];
  if (!r) return;
  try { await friendsDb().collection('friendRequests').doc(r.id).delete(); } catch (e) {}
  friendsSay(outgoing ? 'Request to ' + r.toName + ' cancelled.' : 'Request from ' + r.fromName + ' declined.', true);
}
async function friendsRemove(id) {
  var f = FRIENDS.friends.filter(function(x) { return x.id === id; })[0];
  if (!f || !confirm('Remove ' + f.name + ' from your friends? You can add each other again later.')) return;
  try { await friendsDb().collection('friendships').doc(friendsPair(FRIENDS.started, id)).delete(); friendsGo('home', f.name + ' was removed from your friends.'); }
  catch (e) { friendsSay('Couldn\'t remove them. Check your connection.'); }
}
async function friendsBlock(id, name) {
  if (!confirm('Block ' + name + '? They\'ll be removed from your friends and can\'t send you requests or gifts.')) return;
  var uid = FRIENDS.started, db = friendsDb(), list = friendsBlocked();
  if (list.indexOf(id) === -1) { list.push(id); DDStore.setItem('dd_friends_blocked', JSON.stringify(list)); }
  try { await db.collection('friendBlocks').doc(uid).collection('blocked').doc(id).set({ t: friendsFV().serverTimestamp() }); } catch (e) {}
  try { await db.collection('friendships').doc(friendsPair(uid, id)).delete(); } catch (e) {}
  try { await db.collection('friendRequests').doc(id + '_' + uid).delete(); } catch (e) {}
  friendsGo('home', name + ' is blocked.');
}
async function friendsLoadProfile(id) {
  FRIENDS.profile = null;
  try {
    var d = await friendsDb().collection('chat_members').doc(id).get();
    FRIENDS.profile = d.exists ? { about: String(d.data().bio || '').slice(0, 160), fav: d.data().favClass || '', chat: true } : { about: '', fav: '', chat: false };
  } catch (e) { FRIENDS.profile = { about: '', fav: '', chat: false }; }
  if (FRIENDS.page === 'player') friendsRender();
}

// ═══ Gifts (the same rules and JSON as FriendGifts.swift) ═══
function friendsDay(t) { return Math.floor((t || Date.now()) / 86400000); }
function friendsSentToday() { var p = String(DDStore.getItem('dd_friend_gifts_sent') || '').split(':'); return p.length === 2 && +p[0] === friendsDay() ? (+p[1] || 0) : 0; }
function friendsLeftToday() { return Math.max(0, FRIENDS.perDay - friendsSentToday()); }
function friendsSetSent(n) { DDStore.setItem('dd_friend_gifts_sent', friendsDay() + ':' + Math.max(0, n)); }
function friendsCoins() { return parseInt(DDStore.getItem('dd_mystery_coins') || '0'); }
function friendsCanGive(i) { return i && i.type !== 'quest' && i.type !== 'relic' && !i.bossRelic; }
function friendsFullLevel(i) { return Math.max(i.level || 1, i[FRIENDS.fullKey] || 0); }
function friendsGiftableItems() { return (getGlobalInventory() || []).filter(friendsCanGive); }
function friendsGiftableGuns() { var on = getEquippedGun(), id = on && on.id ? on.id : on; return getOwnedGuns().filter(function(g) { return g !== id; }); }
function friendsGunName(id) { var g = getGunDef(id); return g ? g.icon + ' ' + g.name : id; }
function friendsPartName(id) { var p = GUN_PARTS_DEFS.filter(function(x) { return x.id === id; })[0]; return p ? p.icon + ' ' + p.name : id; }
function friendsGiftSpoken(g) {
  if (g.gold > 0) return g.gold + ' gold';
  if (g.coins > 0) return g.coins === 1 ? 'a Mystery Coin' : g.coins + ' Mystery Coins';
  if (g.item) return (g.item.type === 'weapon' || g.item.type === 'armor') ? g.item.name + ', level ' + friendsFullLevel(g.item) : g.item.name;
  if (g.gun) { var d = getGunDef(g.gun); return 'the ' + (d ? d.name : 'gun'); }
  if (g.part) { var p = GUN_PARTS_DEFS.filter(function(x) { return x.id === g.part; })[0]; return g.parts === 1 ? 'a ' + (p ? p.name : 'part') : g.parts + ' ' + (p ? p.name : 'part') + 's'; }
  return 'a gift';
}
function friendsProblem(g) {
  if (friendsLeftToday() === 0) return 'You\'ve sent ' + FRIENDS.perDay + ' gifts today. You can send more tomorrow.';
  var kinds = [g.gold > 0, g.coins > 0, !!g.item, !!g.gun, !!g.part].filter(Boolean).length;
  if (kinds !== 1) return 'Pick one thing to send.';
  if (g.gold > 0) { if (g.gold > FRIENDS.maxGold) return 'One gift can carry up to ' + FRIENDS.maxGold + ' gold.'; if (g.gold > getGlobalGold()) return 'You don\'t have that much gold.'; }
  if (g.coins > 0) { if (g.coins > FRIENDS.maxCoins) return 'One gift can carry up to ' + FRIENDS.maxCoins + ' Mystery Coins.'; if (g.coins > friendsCoins()) return 'You don\'t have that many Mystery Coins.'; }
  if (g.item && !friendsCanGive(g.item)) return g.item.name + ' can\'t be given.';
  if (g.gun && friendsGiftableGuns().indexOf(g.gun) === -1) return 'You can\'t send that gun. Unequip it first.';
  if (g.part) { if (!(g.parts >= 1 && g.parts <= FRIENDS.maxParts)) return 'Pick 1 to ' + FRIENDS.maxParts + ' parts.'; if ((getGunParts()[g.part] || 0) < g.parts) return 'You don\'t have that many.'; }
  return null;
}
// Takes the gift out of your save (or puts it back with back = true).
function friendsTake(g, itemIndex, back) {
  var s = back ? -1 : 1;
  if (g.gold > 0) { setGlobalGold(getGlobalGold() - s * g.gold); try { updateGlobalGoldDisplay(); } catch (e) {} }
  else if (g.coins > 0) addCoinsToWallet(-s * g.coins);
  else if (g.item) { var inv = getGlobalInventory(); if (back) inv.push(g.item); else inv.splice(itemIndex, 1); saveGlobalInventory(inv); }
  else if (g.gun) { if (back) addOwnedGun(g.gun); else saveOwnedGuns(getOwnedGuns().filter(function(x) { return x !== g.gun; })); }
  else if (g.part) { var parts = getGunParts(); parts[g.part] = Math.max(0, (parts[g.part] || 0) - s * g.parts); saveGunParts(parts); }
}
async function friendsSend(toId, toName) {
  var uid = FRIENDS.started, db = friendsDb(), k = FRIENDS.giftKind;
  var n = parseInt((document.getElementById('f-amount') || {}).value || '0', 10) || 0;
  var note = String((document.getElementById('f-note') || {}).value || '').trim().slice(0, 140);
  var g = { from: friendsMyName(), gold: 0, coins: 0, parts: 0, note: note }, itemIndex = -1;
  if (k === 'gold') g.gold = n;
  else if (k === 'coins') g.coins = n;
  else if (k === 'item') { itemIndex = +FRIENDS.giftItem; var inv = getGlobalInventory(); if (inv[itemIndex]) g.item = inv[itemIndex]; }
  else if (k === 'gun') { if (FRIENDS.giftGun) g.gun = FRIENDS.giftGun; }
  else { if (FRIENDS.giftPart) { g.part = FRIENDS.giftPart; g.parts = Math.max(1, n || 1); } }
  var p = friendsProblem(g);
  if (p) return friendsSay(p);
  if (!confirm('Send ' + friendsGiftSpoken(g) + ' to ' + toName + '? It leaves your save now.')) return;
  var text = JSON.stringify(g);
  if (text.length > 6000) return friendsSay('That gift is too big to send.');
  friendsTake(g, itemIndex, false);
  try { saveGame && saveGame(); } catch (e) {}
  var day = friendsDay(), slot = friendsSentToday() + 1;
  for (; slot <= FRIENDS.perDay; slot++) {
    try {
      await db.collection('friendGifts').doc(uid + '_' + day + '_' + slot).set({ from: uid, to: toId, fromName: friendsMyName(), gift: text, day: day, n: slot, t: friendsFV().serverTimestamp(), claimed: false });
      friendsSetSent(slot);
      try { sfx('sfx-loot'); } catch (e) {}
      friendsNotify('gift', { id: uid + '_' + day + '_' + slot });
      try { if (typeof syncToCloud === 'function') syncToCloud(true); } catch (e) {}
      return friendsGo('player', 'Sent ' + friendsGiftSpoken(g) + ' to ' + toName + '. ' + friendsLeftToday() + ' gift' + (friendsLeftToday() === 1 ? '' : 's') + ' left today.');
    } catch (e) {}
  }
  friendsTake(g, itemIndex, true);
  friendsSay('Couldn\'t send the gift, so it\'s back with you. You may have used today\'s gifts on another device, or check your connection.');
}
// The highest level among your heroes, for the gear cap.
function friendsHighestLevel() {
  try { return Math.max.apply(null, [1].concat((JSON.parse(DDStore.getItem('dd_chars') || '[]')).map(function(c) { return c.persistLevel || 1; }))); } catch (e) { return 1; }
}
function friendsCapped(item, level) {
  if (!item || (item.type !== 'weapon' && item.type !== 'armor')) return item;
  var full = friendsFullLevel(item), cap = Math.max(1, level) + FRIENDS.levelLead, i = Object.assign({}, item);
  if (full > cap) { i.level = cap; i[FRIENDS.fullKey] = full; } else { i.level = full; delete i[FRIENDS.fullKey]; }
  return i;
}
// Gifted gear grows back toward its full level as the hero levels up (never lower).
function friendsReleased(item, level) {
  if (!item || !item[FRIENDS.fullKey]) return item;
  var i = Object.assign({}, item), full = item[FRIENDS.fullKey];
  i.level = Math.max(item.level || 1, Math.min(full, Math.max(1, level) + FRIENDS.levelLead));
  if (i.level >= full) delete i[FRIENDS.fullKey];
  return i;
}
function friendsReleaseRun() {
  if (typeof DS === 'undefined' || !DS) return;
  var lv = DS.level || 1;
  if (DS.inventory) DS.inventory = DS.inventory.map(function(i) { return friendsReleased(i, lv); });
  if (DS.equippedWeapon) DS.equippedWeapon = friendsReleased(DS.equippedWeapon, lv);
  if (DS.equippedArmor) DS.equippedArmor = friendsReleased(DS.equippedArmor, lv);
}
function friendsSanitized(raw) {
  var g = { from: String(raw.from || '').trim().slice(0, 40) || 'A friend', note: String(raw.note || '').slice(0, 140), gold: 0, coins: 0, parts: 0 };
  var clamp = function(v, hi) { v = +v || 0; return Math.max(0, Math.min(hi, Math.floor(v))); };
  if (raw.gold > 0) g.gold = clamp(raw.gold, FRIENDS.maxGold);
  else if (raw.coins > 0) g.coins = clamp(raw.coins, FRIENDS.maxCoins);
  else if (raw.item && friendsCanGive(raw.item)) {
    var i = Object.assign({}, raw.item);
    i.name = String(i.name || 'Item').slice(0, 60); i.desc = String(i.desc || '').slice(0, 240); i.icon = String(i.icon || '🎁').slice(0, 4);
    if (i.level) i.level = Math.max(1, clamp(i.level, 1000));
    if (i.atkBase) i.atkBase = [].concat(i.atkBase).slice(0, 2).map(function(v) { return clamp(v, 200); });
    ['defBase', 'def'].forEach(function(k) { if (i[k] != null) i[k] = clamp(i[k], 100); });
    ['atk', 'atkBonus', 'sp'].forEach(function(k) { if (i[k] != null) i[k] = clamp(i[k], 200); });
    if (i.defBonus != null) i.defBonus = clamp(i.defBonus, 60);
    if (i.heal != null) i.heal = clamp(i.heal, 1000);
    if (i.healPct != null) i.healPct = Math.max(0, Math.min(1, +i.healPct || 0));
    if (i.gold != null) i.gold = clamp(i.gold, 10000);
    if (i.cost != null) i.cost = clamp(i.cost, 1000000);
    if (i[FRIENDS.fullKey]) i[FRIENDS.fullKey] = Math.max(1, clamp(i[FRIENDS.fullKey], 1000));
    g.item = i;
  }
  else if (raw.gun && getGunDef(raw.gun)) g.gun = raw.gun;
  else if (raw.part && GUN_PARTS_DEFS.some(function(p) { return p.id === raw.part; }) && raw.parts > 0) { g.part = raw.part; g.parts = clamp(raw.parts, FRIENDS.maxParts); }
  return (g.gold || g.coins || g.item || g.gun || g.part) ? g : null;
}
async function friendsOpenGifts() {
  var list = FRIENDS.waiting.slice(), claimed;
  try { claimed = JSON.parse(DDStore.getItem('dd_friend_gifts_claimed') || '[]'); } catch (e) { claimed = []; }
  var lines = [], level = friendsHighestLevel();
  list.forEach(function(w) {
    if (claimed.indexOf(w.id) !== -1) return;
    claimed.push(w.id);
    var g = friendsSanitized(w.gift);
    if (!g) return;
    var line = '🎁 ' + g.from + ' sent you ' + friendsGiftSpoken(g) + '.';
    if (g.gold) addGlobalGold(g.gold);
    else if (g.coins) addCoinsToWallet(g.coins);
    else if (g.item) {
      var item = friendsCapped(g.item, level), before = JSON.stringify(getGlobalInventory());
      addToGlobalInventory(item);
      if (JSON.stringify(getGlobalInventory()) === before) { var gold = Math.max(50, Math.min(item.cost || 100, 100000)); addGlobalGold(gold); line += ' You already had one, so it became ' + gold + ' gold.'; }
      else { line += ' It\'s in your saved items.'; if (item[FRIENDS.fullKey]) line += ' It works at level ' + item.level + ' for now, and grows back to level ' + item[FRIENDS.fullKey] + ' as you level up.'; }
    }
    else if (g.gun) { if (getOwnedGuns().indexOf(g.gun) !== -1) { var d = getGunDef(g.gun), gg = Math.max(500, ((d && d.diamondCost) || 5) * 100); addGlobalGold(gg); line += ' You already had it, so it became ' + gg + ' gold.'; } else addOwnedGun(g.gun); }
    else if (g.part) { var parts = getGunParts(); parts[g.part] = (parts[g.part] || 0) + g.parts; saveGunParts(parts); }
    if (g.note) line += ' Their note: ' + g.note;
    lines.push(line);
  });
  DDStore.setItem('dd_friend_gifts_claimed', JSON.stringify(claimed.slice(-500)));
  try { updateGlobalGoldDisplay(); } catch (e) {}
  for (var i = 0; i < list.length; i++) { try { await friendsDb().collection('friendGifts').doc(list[i].id).update({ claimed: true }); } catch (e) {} }
  if (lines.length) { try { sfx('sfx-unlock'); } catch (e) {} try { if (typeof syncToCloud === 'function') syncToCloud(true); } catch (e) {} }
  FRIENDS.opened = lines;
  friendsGo('home', lines.join(' ') || 'No new gifts.');
}

// ═══ The screen ═══
function openFriends() {
  if (typeof goTo !== 'function') return;
  friendsEnsureScreen();
  friendsStart();
  goTo('friends');
  try { playTrack('menu'); } catch (e) {}
  friendsGo('home');
  friendsLoadOnline().then(function() { if (FRIENDS.page === 'home') friendsRender(); });
}
function friendsEnsureScreen() {
  if (document.getElementById('screen-friends')) return;
  var el = document.createElement('div');
  el.id = 'screen-friends'; el.className = 'screen'; el.setAttribute('role', 'main'); el.setAttribute('aria-label', 'Friends');
  el.innerHTML = '<div style="max-width:440px;margin:0 auto;padding:20px 16px;">' +
    '<div class="screen-header"><button class="back-btn" id="friends-back" aria-label="Back to main menu">← Menu</button>' +
    '<h2 class="screen-title" id="friends-title" tabindex="-1" style="color:#66ddcc;">👥 Friends</h2></div>' +
    '<p id="friends-msg" role="status" style="font-family:\'Crimson Text\',serif;color:#66ddcc;min-height:1em;"></p>' +
    '<div id="friends-body"></div></div>';
  var anchor = document.getElementById('screen-guilds') || document.getElementById('screen-worldboss');
  (anchor && anchor.parentNode ? anchor.parentNode : document.body).insertBefore(el, anchor || null);
  document.getElementById('friends-back').onclick = function() {
    if (FRIENDS.page === 'home') goTo('menu'); else if (FRIENDS.page === 'gift') friendsGo('player'); else friendsGo('home');
  };
  setInterval(function() { if (_currentScreen === 'friends' && FRIENDS.page === 'home') friendsLoadOnline().then(friendsRefresh); }, 30000);
}
function friendsSay(t, good) {
  FRIENDS.msg = t;
  var m = document.getElementById('friends-msg');
  if (m) m.textContent = t;
  say(t);
  if (!good) { try { sfx('sfx-select'); } catch (e) {} }
}
function friendsRefresh() { if (typeof _currentScreen !== 'undefined' && _currentScreen === 'friends' && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) friendsRender(); }
function friendsGo(page, message) {
  FRIENDS.page = page;
  FRIENDS.msg = message || '';
  if (page === 'player' && FRIENDS.open && (!FRIENDS.profile || FRIENDS.profileFor !== FRIENDS.open.id)) { FRIENDS.profileFor = FRIENDS.open.id; friendsLoadProfile(FRIENDS.open.id); }
  friendsRender();
  var t = document.getElementById('friends-title');
  if (t) t.focus();
  say(message || (page === 'home' ? 'Friends. ' + (FRIENDS.incoming.length ? FRIENDS.incoming.length + ' friend request' + (FRIENDS.incoming.length === 1 ? '' : 's') + '. ' : '') + (FRIENDS.waiting.length ? FRIENDS.waiting.length + ' gift' + (FRIENDS.waiting.length === 1 ? '' : 's') + ' waiting.' : '')
    : page === 'player' ? FRIENDS.open.name + ', ' + friendsSeen(FRIENDS.open) + '.' : 'Send ' + FRIENDS.open.name + ' a gift. Pick what to send.'));
}
var fBtn = function(label, aria, onclick, style) {
  return '<button class="menu-btn' + (style === 'primary' ? ' primary' : '') + '" style="width:100%;margin-bottom:8px;' + (style === 'red' ? 'color:#ff8866;border-color:#883322;' : '') + '"' +
    (aria ? ' aria-label="' + _fEsc(aria) + '"' : '') + ' onclick="' + onclick + '">' + label + '</button>';
};
var fP = function(t) { return '<p style="font-family:\'Crimson Text\',serif;color:#aaa;">' + t + '</p>'; };
var fH = function(t) { return '<p role="heading" aria-level="3" style="font-family:Cinzel,serif;font-size:0.7rem;letter-spacing:0.2em;color:var(--gold-dim);margin-top:14px;">' + t + '</p>'; };
var fInput = function(id, label, type) { return '<label for="' + id + '" style="display:block;font-family:Cinzel,serif;font-size:0.65rem;color:#aaa;margin-top:8px;">' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" ' + (type === 'number' ? 'min="1" inputmode="numeric"' : 'autocomplete="off" autocapitalize="off"') + ' style="width:100%;padding:10px;background:#0a0a0a;color:#fff;border:1px solid #333;margin-bottom:8px;">'; };
function friendsOpenPlayer(id, isFriend) {
  var f = (isFriend ? FRIENDS.friends : FRIENDS.online).filter(function(x) { return x.id === id; })[0] || FRIENDS.friends.filter(function(x) { return x.id === id; })[0];
  if (!f) return;
  FRIENDS.open = f; FRIENDS.profile = null;
  friendsGo('player');
}

function friendsRender() {
  var body = document.getElementById('friends-body');
  if (!body) return;
  var h = '', uid = FRIENDS.started;
  document.getElementById('friends-msg').textContent = FRIENDS.msg || '';
  var back = document.getElementById('friends-back'), title = document.getElementById('friends-title');
  back.textContent = FRIENDS.page === 'home' ? '← Menu' : FRIENDS.page === 'gift' ? '← ' + FRIENDS.open.name : '← Friends';
  back.setAttribute('aria-label', FRIENDS.page === 'home' ? 'Back to main menu' : FRIENDS.page === 'gift' ? 'Back to ' + FRIENDS.open.name : 'Back to all friends');
  title.textContent = FRIENDS.page === 'home' ? '👥 Friends' : FRIENDS.page === 'gift' ? '🎁 A Gift for ' + FRIENDS.open.name : FRIENDS.open.name;

  if (!uid) {
    body.innerHTML = fP('Sign in to a Dungeon Descent account (Account, on the main menu) to add friends by username, see who\'s online, and send and receive gifts. The same friends work on iPhone, Android and the website.');
    return;
  }
  if (FRIENDS.page === 'home') {
    if (FRIENDS.opened.length) { h += fH('YOUR GIFTS'); FRIENDS.opened.forEach(function(l) { h += '<p style="font-family:\'Crimson Text\',serif;color:var(--gold);">' + _fEsc(l) + '</p>'; }); }
    if (FRIENDS.waiting.length) {
      h += fH('GIFTS WAITING') + fP(_fEsc(FRIENDS.waiting.map(function(w) { return (w.gift.from || 'A friend') + ': ' + friendsGiftSpoken(w.gift); }).join('. ')) + '.');
      h += fBtn('🎁 Open ' + (FRIENDS.waiting.length === 1 ? 'Your Gift' : 'All ' + FRIENDS.waiting.length + ' Gifts'), '', 'friendsOpenGifts()', 'primary');
    }
    if (FRIENDS.incoming.length) {
      h += fH('FRIEND REQUESTS');
      FRIENDS.incoming.forEach(function(r) {
        h += fP(_fEsc(r.fromName) + ' wants to be friends.') +
          '<div style="display:flex;gap:8px;">' + fBtn('✓ Accept', 'Accept ' + r.fromName, 'friendsAccept(\'' + r.id + '\')', 'primary') + fBtn('Decline', 'Decline ' + r.fromName, 'friendsDecline(\'' + r.id + '\')') +
          fBtn('Block', 'Block ' + r.fromName, 'friendsBlock(\'' + r.from + '\',' + _fEsc(JSON.stringify(r.fromName)) + ')', 'red') + '</div>';
      });
    }
    h += fH('YOUR FRIENDS');
    var fr = FRIENDS.friends.slice().sort(function(a, b) { var x = friendsIsOnline(a), y = friendsIsOnline(b); return x !== y ? (x ? -1 : 1) : (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1); });
    if (!fr.length) h += fP('No friends yet. Add one by their username below, or from Who\'s Online.');
    else {
      var on = fr.filter(friendsIsOnline).length;
      h += fP(on === 0 ? 'No friends online right now.' : on === 1 ? '1 friend online.' : on + ' friends online.');
      fr.forEach(function(f) { h += fBtn((friendsIsOnline(f) ? '🟢 ' : '⚪️ ') + _fEsc(f.name) + ', ' + _fEsc(friendsSeen(f)), f.name + ', ' + friendsSeen(f), 'friendsOpenPlayer(\'' + f.id + '\',true)', friendsIsOnline(f) ? 'primary' : ''); });
    }
    h += fH('WHO\'S ONLINE');
    if (!FRIENDS.onlineLoaded) h += fP('Looking…');
    else if (!FRIENDS.online.length) h += fP('No one else is online right now (players show up here once they\'re on 12.8 and signed in).');
    else {
      h += fP(FRIENDS.online.length + ' player' + (FRIENDS.online.length === 1 ? '' : 's') + ' online. Open one for their profile, Add Friend and Send Gift.');
      FRIENDS.online.forEach(function(f) { var tag = friendsIsFriend(f.id) ? ' (friend)' : ''; h += fBtn('🟢 ' + _fEsc(f.name) + tag + ', ' + _fEsc(f.activity || 'online'), f.name + tag + ', ' + (f.activity || 'online'), 'friendsOpenPlayer(\'' + f.id + '\',false)'); });
    }
    h += fBtn('🔄 Refresh Who\'s Online', '', 'friendsLoadOnline().then(function(){friendsRender();say(FRIENDS.online.length+\' online.\');})');
    h += fH('ADD A FRIEND') + fP('Your username is ' + _fEsc(friendsMyName()) + '. Friends can add you with it.') + fInput('f-add', 'Their username') +
      fBtn('➕ Send Friend Request', '', 'friendsAddUsername(document.getElementById(\'f-add\').value)', 'primary');
    FRIENDS.outgoing.forEach(function(r) { h += '<div style="display:flex;gap:8px;align-items:center;">' + fP('Waiting for ' + _fEsc(r.toName) + ' to answer.') + fBtn('Cancel', 'Cancel your request to ' + r.toName, 'friendsDecline(\'' + r.id + '\',true)') + '</div>'; });
    if (friendsBlocked().length) h += fBtn('Unblock Everyone (' + friendsBlocked().length + ')', '', 'friendsUnblockAll()');
  } else if (FRIENDS.page === 'player') {
    var p = FRIENDS.open, isF = friendsIsFriend(p.id), pr = FRIENDS.profile, left = friendsLeftToday();
    h += fP('Status: ' + _fEsc(friendsSeen(p)) + '.') + fH('PROFILE');
    if (!pr) h += fP('Loading…');
    else {
      if (pr.fav) h += fP('Favorite class: ' + _fEsc(pr.fav) + '.');
      if (pr.about) h += fP('About: ' + _fEsc(pr.about));
      if (!pr.fav && !pr.about) h += fP(pr.chat ? 'They haven\'t written an About Me in DD Chat yet.' : 'No profile yet. Profiles come from DD Chat.');
    }
    if (!isF) { h += fH('FRIENDS'); h += friendsAsked(p.id) ? fP('Friend request sent. Waiting for ' + _fEsc(p.name) + ' to answer.') : fBtn('➕ Add Friend', 'Send ' + p.name + ' a friend request', 'friendsAdd(FRIENDS.open)', 'primary'); }
    h += fH('GIFTS') + fP(left === 0 ? 'You\'ve sent ' + FRIENDS.perDay + ' gifts today. You can send more tomorrow.' : 'You can send ' + left + ' more gift' + (left === 1 ? '' : 's') + ' today.');
    if (left > 0) h += fBtn('🎁 Send a Gift', 'Send ' + p.name + ' a gift', 'FRIENDS.giftKind=\'gold\';FRIENDS.giftItem=null;FRIENDS.giftGun=null;FRIENDS.giftPart=null;friendsGo(\'gift\')', 'primary');
    h += fH('SAFETY');
    if (isF) h += fBtn('Remove Friend', 'Remove ' + p.name + ' from your friends', 'friendsRemove(\'' + p.id + '\')');
    h += fBtn('🚫 Block', 'Block ' + p.name, 'friendsBlock(\'' + p.id + '\',' + _fEsc(JSON.stringify(p.name)) + ')', 'red');
  } else if (FRIENDS.page === 'gift') {
    var k = FRIENDS.giftKind, sel = function(id, label) { return fBtn(label, label + (k === id ? ', selected' : ''), 'FRIENDS.giftKind=\'' + id + '\';friendsRender();say(\'' + label.slice(2) + ' selected.\')', k === id ? 'primary' : ''); };
    h += fP('Anyone can receive a gift. Everything but spirits can be given. Gear that\'s much stronger than ' + _fEsc(FRIENDS.open.name) + ' works near their level at first, and grows back as they level up.');
    h += fH('WHAT TO SEND') + sel('gold', '💰 Gold') + sel('coins', '🪙 Mystery Coins') + sel('item', '🎒 An Item') + sel('gun', '🔫 A Gun') + sel('part', '🔩 Gun Parts');
    if (k === 'gold') h += fP('You have ' + getGlobalGold() + ' gold. Up to ' + FRIENDS.maxGold + ' in one gift.') + fInput('f-amount', 'How much gold', 'number');
    else if (k === 'coins') h += fP('You have ' + friendsCoins() + ' Mystery Coins. Up to ' + FRIENDS.maxCoins + ' in one gift.') + fInput('f-amount', 'How many Mystery Coins', 'number');
    else if (k === 'item') {
      var inv = getGlobalInventory(), any = false;
      inv.forEach(function(it, idx) {
        if (!friendsCanGive(it)) return; any = true;
        var lvl = (it.type === 'weapon' || it.type === 'armor') ? ', level ' + friendsFullLevel(it) : '';
        h += fBtn((it.icon || '🎒') + ' ' + _fEsc(it.name) + lvl, it.name + lvl + (String(FRIENDS.giftItem) === String(idx) ? ', selected' : ''), 'FRIENDS.giftItem=' + idx + ';friendsRender();say(' + _fEsc(JSON.stringify(it.name + ' selected.')) + ')', String(FRIENDS.giftItem) === String(idx) ? 'primary' : '');
      });
      if (!any) h += fP('Your saved items are empty. Items you keep after a run show up here (what you have equipped stays with you).');
    } else if (k === 'gun') {
      var guns = friendsGiftableGuns();
      if (!guns.length) h += fP('No guns to give. The gun you have equipped stays with you.');
      guns.forEach(function(id) { h += fBtn(_fEsc(friendsGunName(id)), friendsGunName(id) + (FRIENDS.giftGun === id ? ', selected' : ''), 'FRIENDS.giftGun=\'' + id + '\';friendsRender()', FRIENDS.giftGun === id ? 'primary' : ''); });
    } else {
      var parts = getGunParts(), have = GUN_PARTS_DEFS.filter(function(x) { return (parts[x.id] || 0) > 0; });
      if (!have.length) h += fP('You don\'t have any gun parts.');
      have.forEach(function(x) { h += fBtn(x.icon + ' ' + x.name + ', you have ' + parts[x.id], x.name + ', you have ' + parts[x.id] + (FRIENDS.giftPart === x.id ? ', selected' : ''), 'FRIENDS.giftPart=\'' + x.id + '\';friendsRender()', FRIENDS.giftPart === x.id ? 'primary' : ''); });
      if (FRIENDS.giftPart) h += fInput('f-amount', 'How many (1 to ' + FRIENDS.maxParts + ')', 'number');
    }
    h += fH('A NOTE (OPTIONAL)') + fInput('f-note', 'A short note for ' + _fEsc(FRIENDS.open.name));
    h += fBtn('🎁 Send', 'Send the gift to ' + FRIENDS.open.name, 'friendsSend(FRIENDS.open.id, FRIENDS.open.name)', 'primary');
  }
  body.innerHTML = h;
}
function friendsUnblockAll() { DDStore.removeItem('dd_friends_blocked'); friendsSay('Everyone is unblocked.', true); friendsRender(); }

// ── Hooks: who's online follows the account, the app being in front, and what you're doing ──
(function() {
  setInterval(function() { if (friendsUid() !== FRIENDS.started) friendsStart(); }, 5000);
  document.addEventListener('visibilitychange', function() { if (FRIENDS.started) friendsBeat(document.hidden); });
  var screens = { dungeon: 'in a dungeon', coop: 'in co-op', guilds: 'with their guild', worldboss: 'fighting the World Boss', afk: 'in Endless Descent', menu: 'in the menus' };
  if (typeof goTo === 'function' && !goTo._friends) {
    var orig = goTo;
    goTo = function(id) { var r = orig.apply(this, arguments); try { friendsDoing(screens[id] || 'in the menus'); } catch (e) {} return r; };
    goTo._friends = true;
  }
  // Gifted gear grows back as you level up (checkLevelUp) and at a run's start.
  if (typeof checkLevelUp === 'function' && !checkLevelUp._friends) {
    var cl = checkLevelUp;
    checkLevelUp = function() { var r = cl.apply(this, arguments); try { friendsReleaseRun(); } catch (e) {} return r; };
    checkLevelUp._friends = true;
  }
})();
