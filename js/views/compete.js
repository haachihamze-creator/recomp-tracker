// Daily check-in photo streak, weekly competition chart and top-10 leaderboard.
(function (R) {
  const A = R.actions;
  const KEEP_LOCAL_DAYS = 30; // on-device mode keeps the last 30 check-in photos to save space

  // ---------- Photo helpers (works for on-device data URLs and cloud paths) ----------
  R.photoCache = R.photoCache || {};
  R.photoImg = function (key, src, path, alt, cls) {
    const s = src || R.photoCache[key] || '';
    return `<img ${cls ? `class="${cls}"` : ''} data-photo-key="${R.esc(key)}" data-photo-path="${R.esc(path || '')}" src="${s}" alt="${R.esc(alt)}" loading="lazy" />`;
  };
  // Fill in cloud photos after render (signed links expire after an hour).
  R.fillPhotos = function () {
    if (!(R.cloud && R.cloud.user)) return;
    document.querySelectorAll('img[data-photo-path]').forEach(async (img) => {
      const path = img.dataset.photoPath;
      if (!path || img.getAttribute('src')) return;
      const url = await R.cloud.photoUrl(path);
      if (url) { img.src = url; R.photoCache[img.dataset.photoKey] = url; }
    });
  };

  // ---------- Today: check-in card ----------
  R.checkinCardHtml = function () {
    const key = R.todayKey();
    const c = R.state.checkins[key];
    const streak = R.photoStreak();
    return `<div class="card" id="checkinCard">
      <div class="card-head"><h3>📸 Daily check-in</h3><span class="badge">🔥 ${streak} day${streak === 1 ? '' : 's'}</span></div>
      ${c ? `<div class="row" style="gap:12px">
          ${R.photoImg('ck-' + key, c.data, c.path, 'Today’s check-in photo', 'ck-thumb')}
          <div class="small"><b>Done for today ✓</b><div class="muted">+15 weekly points. Come back tomorrow to keep your streak.</div>
          <label class="btn sm ghost" style="margin-top:8px;cursor:pointer">Retake<input type="file" accept="image/*" capture="user" data-change="checkinPick" hidden /></label></div>
        </div>`
        : `<p class="small muted" style="margin:0 0 10px">Snap a quick photo every day (mirror pic, meal or gym) to keep your streak and earn +15 weekly points.</p>
        <label class="btn primary block" style="cursor:pointer">📷 Take today's photo<input type="file" accept="image/*" capture="user" data-change="checkinPick" hidden /></label>`}
    </div>`;
  };

  A.checkinPick = (el) => {
    const file = el.files && el.files[0];
    el.value = '';
    if (!file) return;
    const key = R.todayKey();
    R.compressImage(file, 720, 0.72).then(async (data) => {
      const old = R.state.checkins[key];
      if (R.cloud && R.cloud.user) {
        R.toast('Uploading…');
        try {
          const path = await R.cloud.uploadPhoto(data, 'checkins/' + key + '.jpg');
          await R.cloud.saveCheckin(key, path);
          R.state.checkins[key] = { path };
          R.photoCache['ck-' + key] = data;
        } catch (e) { R.toast(e.message); return; }
      } else {
        R.state.checkins[key] = { data };
        // keep only the most recent photos on the device
        const days = Object.keys(R.state.checkins).sort();
        days.slice(0, Math.max(0, days.length - KEEP_LOCAL_DAYS)).forEach((d) => { if (R.state.checkins[d].data) R.state.checkins[d] = { done: true }; });
      }
      if (!R.save() && !(R.cloud && R.cloud.user)) { if (old) R.state.checkins[key] = old; else delete R.state.checkins[key]; R.render(); return; }
      R.render();
      R.toast(old ? 'Check-in photo updated' : '🔥 Check-in done! Streak: ' + R.photoStreak() + ' day' + (R.photoStreak() === 1 ? '' : 's'));
    }).catch((e) => R.toast(e.message));
  };

  // ---------- Compete page ----------
  R.views.compete = function () {
    const thisWeek = R.weekStart(R.todayKey());
    const lastWeek = R.addDays(thisWeek, -7);
    const w = R.weekSummary(thisWeek);
    const lw = R.weekSummary(lastWeek);
    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const todayIdx = R.weekdayIndex(R.todayKey());
    const max = 100;
    const bars = w.daily.map((v, i) => {
      const prev = lw.daily[i];
      return `<div class="wk-col ${i === todayIdx ? 'today' : ''}">
          <div class="wk-bars">
            <i class="prev" style="height:${(prev / max) * 100}%" title="Last week: ${prev}"></i>
            <i class="cur" style="height:${(i > todayIdx ? 0 : v / max) * 100}%" title="This week: ${v}"></i>
          </div>
          <span>${labels[i]}</span>
        </div>`;
    }).join('');
    const diff = w.points - lw.points;
    const cloudOn = !!(R.cloud && R.cloud.user);
    const prof = cloudOn ? R.cloud.profile : null;

    return `<div class="card">
        <div class="row between wrap" style="gap:10px">
          <div><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700">This week</div>
            <div class="wk-points num">${w.points}<span class="small muted"> pts</span></div>
            <div class="small ${diff >= 0 ? 'down' : 'up'}" style="font-weight:600">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)} vs last week (${lw.points})</div></div>
          <div class="stack" style="gap:4px;text-align:right">
            <span class="small">📸 ${w.checkinDays}/7 check-ins</span>
            <span class="small">🍽️ ${w.daysLogged}/7 days logged</span>
            <span class="small">🏋️ ${w.workouts} workouts</span>
          </div>
        </div>
        <div class="wk-chart" role="img" aria-label="Daily points this week compared with last week">${bars}</div>
        <div class="legend"><span><i style="background:var(--accent)"></i>This week</span><span><i style="background:var(--border)"></i>Last week</span></div>
        <p class="tiny muted" style="margin:8px 0 0">Points = your daily score (0–100, from calories, protein, water, steps and sleep) + 15 for each daily check-in photo. A new week starts every Monday.</p>
      </div>

      <div class="card">
        <div class="card-head"><h3>🏆 Top 10 this week</h3>${cloudOn ? '<button class="btn sm ghost" data-act="lbRefresh">↻ Refresh</button>' : ''}</div>
        ${cloudOn ? `
          <div class="toggle" style="padding-top:0"><div><b>Show me on the leaderboard</b><div class="small muted">Others see only your nickname and weekly points. Off by default.</div></div>
            <label class="switch"><input type="checkbox" data-change="lbOptIn" ${prof && prof.show_on_leaderboard ? 'checked' : ''}/><span></span></label></div>
          <div class="row" style="margin:4px 0 12px"><input type="text" id="lbName" maxlength="30" value="${R.esc(prof ? prof.display_name : '')}" aria-label="Leaderboard nickname" placeholder="Nickname" data-enter="lbSaveName"/><button class="btn" data-act="lbSaveName">Save name</button></div>
          <div id="lbBox"><div class="small muted">Loading leaderboard…</div></div>`
        : `<div class="empty">The leaderboard turns on when online accounts are set up, so people can compete with each other. Your own weekly score above works already.</div>`}
      </div>`;
  };

  function lbHtml(rows, myPoints, myRank) {
    if (!rows.length) return '<div class="empty">No one on the board yet this week. Switch yourself on and be the first!</div>';
    const me = R.cloud.user.id;
    const top = Math.max(1, rows[0].points);
    const list = rows.map((r, i) => {
      const mine = r.user_id === me;
      const name = r.profiles && r.profiles.display_name ? r.profiles.display_name : 'Athlete';
      const goal = r.profiles && r.profiles.goal && R.GOALS[r.profiles.goal] ? R.GOALS[r.profiles.goal].label : '';
      const hidden = mine && !(r.profiles && r.profiles.show_on_leaderboard);
      return `<div class="lb-row ${mine ? 'me' : ''}">
        <span class="lb-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
        <div class="lb-main"><div class="row between"><b>${R.esc(name)}${mine ? ' (you)' : ''}</b><span class="num" style="font-weight:700">${r.points}</span></div>
          <div class="lb-bar"><i style="width:${(r.points / top) * 100}%"></i></div>
          <div class="tiny muted">${goal ? goal + ' · ' : ''}📸 ${r.checkin_days}/7 · 🍽️ ${r.days_logged}/7${hidden ? ' · only you can see yourself (switch on above to appear)' : ''}</div></div>
      </div>`;
    }).join('');
    const inTop = rows.some((r) => r.user_id === me);
    return list + (inTop || !myRank ? '' : `<div class="lb-row me" style="margin-top:8px"><span class="lb-rank">${myRank}</span><div class="lb-main"><div class="row between"><b>You</b><span class="num" style="font-weight:700">${myPoints}</span></div><div class="tiny muted">Keep going to break into the top 10!</div></div></div>`);
  }

  async function loadLeaderboard() {
    const box = document.getElementById('lbBox');
    if (!box || !(R.cloud && R.cloud.user)) return;
    try {
      await R.cloud.pushWeekly();
      const ws = R.weekStart(R.todayKey());
      const rows = await R.cloud.leaderboard(ws);
      const mine = R.weekSummary(ws).points;
      const rank = await R.cloud.rankOf(ws, mine);
      const b = document.getElementById('lbBox');
      if (b) b.innerHTML = lbHtml(rows, mine, rank);
    } catch (e) {
      const b = document.getElementById('lbBox');
      if (b) b.innerHTML = `<div class="small" style="color:var(--danger)">${R.esc(e.message)}</div>`;
    }
  }
  R.afterRenderCompete = loadLeaderboard;
  A.lbRefresh = loadLeaderboard;
  A.lbOptIn = async (el) => {
    try { await R.cloud.updateProfile({ show_on_leaderboard: el.checked, goal: R.state.profile.goal }); R.toast(el.checked ? 'You are on the leaderboard' : 'You are hidden from the leaderboard'); }
    catch (e) { el.checked = !el.checked; R.toast(e.message); }
    loadLeaderboard();
  };
  A.lbSaveName = async () => {
    const v = document.getElementById('lbName').value.trim();
    if (!v) { R.toast('Enter a nickname'); return; }
    try { await R.cloud.updateProfile({ display_name: v.slice(0, 30) }); R.toast('Nickname saved'); loadLeaderboard(); }
    catch (e) { R.toast(e.message); }
  };
})(window.R = window.R || {});
