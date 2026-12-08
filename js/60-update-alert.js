// ════════════════════════════════════════════════════════════════════════════
// 12.5 — a one-time heads-up after What's New about what plays differently
// (UpdateAlert in the apps). Shown once per version, after the popup closes.
// ════════════════════════════════════════════════════════════════════════════

var UPDATE_ALERT = {
  version: '12.5',
  seenKey: 'dd_update_alert_seen',
  title: '⚠️ Heads up, adventurer!',
  intro: 'This update changes how some things work. Read this before you descend.',
  lines: [
    'Multiclass works like D&D now. Each class has its own level. After level 10 (level 3 for heroes whose level stops at 10), every level-up asks which class takes it, and you learn that class\'s skills.',
    'A second class unlocks its rare skills at its own level 4, its legendary skills at level 9, its trait at level 3 and its path at level 5.',
    'Already have a second class? Its level starts at 0. The skills you learned stay with you.',
    'Legacy heroes can now reset their level or their skills from the Character menu, without a prestige.',
    'Mastery ranks in the Mystery Coin Shop cost much less as they climb.'
  ]
};

function showUpdateAlert() {
  if (UPDATE_ALERT.version !== CURRENT_VERSION) return;
  if (DDStore.getItem(UPDATE_ALERT.seenKey) === UPDATE_ALERT.version) return;
  var old = document.getElementById('update-alert'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'update-alert';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'update-alert-title');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.9);z-index:10001;display:flex;align-items:center;justify-content:center;padding:24px;';
  ov.innerHTML = '<div style="max-width:480px;width:100%;max-height:85vh;overflow-y:auto;background:#0a0a0a;border:1px solid #664400;padding:22px;box-sizing:border-box;">' +
    '<h2 id="update-alert-title" tabindex="-1" style="font-family:\'Cinzel Decorative\',cursive;color:#ffaa44;font-size:1.15rem;text-align:center;margin:0 0 10px;">' + UPDATE_ALERT.title + '</h2>' +
    '<p style="font-style:italic;color:#ddd;margin:0 0 10px;">' + UPDATE_ALERT.intro + '</p>' +
    '<ul style="color:#bbb;line-height:1.5;padding-left:18px;margin:0;">' + UPDATE_ALERT.lines.map(function(l) { return '<li style="margin-bottom:6px;">' + l + '</li>'; }).join('') + '</ul>' +
    '<button type="button" class="btn-gold" aria-label="Got it. Continue to the game" style="width:100%;margin-top:16px;padding:14px;font-family:Cinzel,serif;font-size:0.8rem;background:var(--gold);cursor:pointer;">⚔ Got it, let\'s go</button>' +
    '</div>';
  ov.querySelector('button').onclick = function() {
    DDStore.setItem(UPDATE_ALERT.seenKey, UPDATE_ALERT.version);
    ov.remove();
    try { sfx('sfx-select'); } catch (e) {}
  };
  document.body.appendChild(ov);
  try { say('Heads up. This update changes how some things work.'); } catch (e) {}
  setTimeout(function() { var h = document.getElementById('update-alert-title'); if (h) h.focus(); }, 400);
}

(function() {
  var orig = window.closeWhatsNew;
  if (typeof orig !== 'function') return;
  window.closeWhatsNew = closeWhatsNew = function() {
    var r = orig.apply(this, arguments);
    setTimeout(showUpdateAlert, 900);
    return r;
  };
})();
