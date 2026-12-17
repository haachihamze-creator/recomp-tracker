// Owner-only Admin page: app stats, announcements to all users, foods for everyone, leaderboard moderation.
// The menu item only appears for the owner, and every action is checked again by the database.
(function (R) {
  const A = R.actions;
  const ok = () => !!(R.cloud && R.cloud.user && R.cloud.isAdmin);

  R.views.admin = function () {
    if (!ok()) return '<div class="card"><div class="empty">This page is only for the app owner.</div></div>';
    return `
      <div class="card"><div class="card-head"><h3>Overview</h3><button class="btn sm ghost" data-act="adminReload" aria-label="Refresh">↻</button></div>
        <div class="stat-grid" id="adStats"><div class="lb-skel"></div></div></div>

      <div class="card"><div class="card-head"><h3>📣 Announcement to all users</h3></div>
        <div class="stack">
          <div class="field"><label for="adTitle">Title</label><input type="text" id="adTitle" maxlength="80" placeholder="e.g. New: Somali foods added" /></div>
          <div class="field"><label for="adBody">Message</label><textarea id="adBody" maxlength="600" rows="3" placeholder="Shown at the top of everyone's Today page."></textarea></div>
          <button class="btn primary" data-act="adminPost">Publish announcement</button>
        </div>
        <div class="list" id="adAnn" style="margin-top:12px"></div></div>

      <div class="card"><div class="card-head"><h3>🍽️ Add a food for everyone</h3></div>
        <div class="form-grid">
          <div class="field full"><label for="afName">Name</label><input type="text" id="afName" maxlength="80" placeholder="e.g. Bariis with hilib ari" /></div>
          <div class="field"><label for="afCat">Category</label><input type="text" id="afCat" maxlength="30" placeholder="Meals" /></div>
          <div class="field"><label for="afPortion">Portion</label><input type="text" id="afPortion" maxlength="60" placeholder="1 plate" /></div>
          <div class="field"><label for="afKcal">Calories</label><input type="number" id="afKcal" inputmode="decimal" min="0" /></div>
          <div class="field"><label for="afP">Protein (g)</label><input type="number" id="afP" inputmode="decimal" min="0" /></div>
          <div class="field"><label for="afC">Carbs (g)</label><input type="number" id="afC" inputmode="decimal" min="0" /></div>
          <div class="field"><label for="afF">Fat (g)</label><input type="number" id="afF" inputmode="decimal" min="0" /></div>
          <div class="field"><label for="afFi">Fiber (g)</label><input type="number" id="afFi" inputmode="decimal" min="0" /></div>
          <div class="field"><label for="afS">Sugar (g)</label><input type="number" id="afS" inputmode="decimal" min="0" /></div>
        </div>
        <button class="btn primary block" style="margin-top:12px" data-act="adminAddFood">Add food</button>
        <div class="list" id="adFoods" style="margin-top:12px"></div></div>

      <div class="card"><div class="card-head"><h3>🏆 Leaderboard this week</h3></div>
        <p class="small muted" style="margin-top:0">Hide anyone with an offensive nickname or suspicious points. They can still use the app.</p>
        <div class="list" id="adPlayers"></div></div>`;
  };

  async function load() {
    if (!ok()) return;
    const set = (id, html) => { const el = document.getElementById(id); if (el) { el.innerHTML = html; R.i18nApply && R.i18nApply(el); } };
    const err = (e) => `<div class="small" style="color:var(--danger)">${R.esc(e.message)}</div>`;
    R.cloud.admin.stats().then((s) => set('adStats', [
      ['Users', s.users], ['New (7 days)', s.new_7d], ['Active today', s.active_1d], ['Active (7 days)', s.active_7d],
      ['On leaderboard', s.on_board], ['Notifications on', s.push_subs], ['Coach messages today', s.coach_today], ['Photo scans today', s.scans_today],
    ].map(([l, v]) => `<div class="stat"><b class="num">${R.fmt(+v || 0)}</b><span>${l}</span></div>`).join('')), (e) => set('adStats', err(e)));
    R.cloud.admin.announcements().then((list) => set('adAnn', list.length ? list.map((a) => `<div class="item">
        <div class="grow"><div class="name">${R.esc(a.title)}</div><div class="sub">${R.esc(a.body)}</div><div class="tiny muted">${new Date(a.created_at).toLocaleString()} · ${a.active ? 'Showing' : 'Hidden'}</div></div>
        <button class="btn sm" data-act="adminAnnToggle" data-id="${a.id}" data-on="${a.active ? 0 : 1}">${a.active ? 'Hide' : 'Show'}</button>
        <button class="btn sm ghost" data-act="adminAnnDelete" data-id="${a.id}" aria-label="Delete announcement">✕</button></div>`).join('') : '<div class="empty">No announcements yet.</div>'), (e) => set('adAnn', err(e)));
    R.cloud.admin.foods().then((list) => set('adFoods', list.length ? list.map((f) => `<div class="item">
        <div class="grow"><div class="name">${R.esc(f.name)}</div><div class="sub">${R.esc(f.portion)} · ${R.fmt(f.kcal)} kcal · ${R.fmt(f.protein)}g protein</div></div>
        <button class="btn sm ghost" data-act="adminFoodDelete" data-id="${R.esc(f.id)}" aria-label="Delete food">✕</button></div>`).join('') : '<div class="empty">No foods added yet.</div>'), (e) => set('adFoods', err(e)));
    R.cloud.admin.players(R.weekStart(R.todayKey())).then((list) => set('adPlayers', list.length ? list.map((p) => `<div class="item">
        <div class="grow"><div class="name">${R.esc(p.display_name)}</div><div class="sub num">${p.points} pts${p.hidden_by_admin ? ' · hidden by you' : ''}</div></div>
        <button class="btn sm ${p.hidden_by_admin ? 'primary' : ''}" data-act="adminHide" data-id="${p.user_id}" data-h="${p.hidden_by_admin ? 0 : 1}">${p.hidden_by_admin ? 'Unhide' : 'Hide'}</button></div>`).join('') : '<div class="empty">No one on the leaderboard yet.</div>'), (e) => set('adPlayers', err(e)));
  }
  R.afterRenderAdmin = load;
  A.adminReload = load;

  const run = async (fn, msg) => { try { await fn(); if (msg) R.toast(msg); load(); } catch (e) { R.toast(e.message); } };
  A.adminPost = () => {
    const title = document.getElementById('adTitle').value.trim();
    const body = document.getElementById('adBody').value.trim();
    if (!title || !body) { R.toast('Add a title and a message'); return; }
    run(async () => { await R.cloud.admin.addAnnouncement(title, body); document.getElementById('adTitle').value = ''; document.getElementById('adBody').value = ''; R.cloud.loadExtras(); }, 'Announcement published');
  };
  A.adminAnnToggle = (el) => run(async () => { await R.cloud.admin.setAnnouncement(+el.dataset.id, el.dataset.on === '1'); R.cloud.loadExtras(); });
  A.adminAnnDelete = (el) => R.confirmSheet('Delete announcement?', 'It disappears for everyone.', 'Delete', () => run(async () => { await R.cloud.admin.deleteAnnouncement(+el.dataset.id); R.cloud.loadExtras(); }, 'Deleted'));
  A.adminAddFood = () => {
    const v = (id) => document.getElementById(id).value.trim();
    const n = (id) => { const x = parseFloat(v(id)); return isFinite(x) && x >= 0 ? x : 0; };
    const name = v('afName');
    if (!name || !v('afPortion') || !(n('afKcal') > 0)) { R.toast('Name, portion and calories are required'); return; }
    const id = 'own-' + R.slug(name).slice(0, 50);
    run(async () => {
      await R.cloud.admin.addFood({ id, name, cat: v('afCat') || 'Meals', portion: v('afPortion'), kcal: n('afKcal'), protein: n('afP'), carbs: n('afC'), fat: n('afF'), fiber: n('afFi'), sugar: n('afS') });
      ['afName', 'afCat', 'afPortion', 'afKcal', 'afP', 'afC', 'afF', 'afFi', 'afS'].forEach((k) => { document.getElementById(k).value = ''; });
      R.cloud.loadExtras();
    }, 'Food added for everyone');
  };
  A.adminFoodDelete = (el) => R.confirmSheet('Delete this food?', 'People who already logged it keep their entries.', 'Delete', () => run(async () => { await R.cloud.admin.deleteFood(el.dataset.id); R.cloud.loadExtras(); }, 'Food deleted'));
  A.adminHide = (el) => run(() => R.cloud.admin.setHidden(el.dataset.id, el.dataset.h === '1'), el.dataset.h === '1' ? 'Hidden from the leaderboard' : 'Visible again');
})(window.R = window.R || {});
