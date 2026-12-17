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
    const labels = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(2024, 0, 1 + i).toLocaleDateString(R.locale ? R.locale() : 'en-US', { weekday: 'narrow' }));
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
    const joined = !!(prof && prof.show_on_leaderboard);
    const daysLeft = 6 - todayIdx;
    const st = R.streaks();

    return `<div class="card comp-hero">
        <div class="comp-top">
          <div>
            <div class="eyebrow">Week of ${R.prettyDate(thisWeek)}</div>
            <div class="wk-points num">${w.points}<span> pts</span></div>
            <div class="small ${diff >= 0 ? 'up-good' : 'down-bad'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)} vs last week</div>
          </div>
          <div class="comp-rank" id="myRankBox"><div class="eyebrow">Your rank</div><div class="rank-num num">–</div></div>
        </div>
        <div class="comp-stats">
          <div><b class="num">🔥 ${st.active}</b><span>day streak</span></div>
          <div><b class="num">${w.daysLogged}/7</b><span>days logged</span></div>
          <div><b class="num">${w.checkinDays}/7</b><span>check-ins</span></div>
          <div><b class="num">${w.workouts}</b><span>workouts</span></div>
        </div>
        <div class="wk-chart" role="img" aria-label="Daily points this week compared with last week">${bars}</div>
        <div class="row between wrap" style="gap:8px;margin-top:6px">
          <div class="legend"><span><i style="background:var(--yellow)"></i>This week</span><span><i style="background:var(--border)"></i>Last week</span></div>
          <span class="tiny muted">${daysLeft === 0 ? 'Final day. Ends at midnight' : `Ends Sunday · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}</span>
        </div>
      </div>

      ${cloudOn && !joined ? `<div class="card join-card">
        <div class="join-icon" aria-hidden="true">🏆</div>
        <h3>Join this week's competition</h3>
        <p class="small muted">Climb the weekly top 10 by logging meals, hitting protein, drinking water, walking and checking in. Others see only your nickname and points.</p>
        <div class="row" style="gap:8px;margin-top:10px"><input type="text" id="lbName" maxlength="30" value="${R.esc(prof ? prof.display_name : '')}" aria-label="Nickname" placeholder="Your nickname" /><button class="btn primary" data-act="lbJoin">Join</button></div>
      </div>` : ''}

      <div class="card">
        <div class="card-head"><h3>Top 10 this week</h3>${cloudOn ? '<button class="btn sm ghost" data-act="lbRefresh" aria-label="Refresh leaderboard">↻</button>' : ''}</div>
        ${cloudOn ? '<div id="lbBox"><div class="lb-skel"></div><div class="lb-skel"></div><div class="lb-skel"></div></div>'
        : `<div class="empty">The leaderboard works with online accounts. Your own weekly score above works already.</div>`}
        ${cloudOn ? `<div class="row wrap" style="gap:8px;margin-top:14px">
          <button class="btn block" data-act="lbInvite">➕ Invite friends to compete</button>
          ${joined ? `<details class="lb-settings"><summary class="small muted">Nickname & privacy</summary>
            <div class="row" style="gap:8px;margin-top:8px"><input type="text" id="lbName" maxlength="30" value="${R.esc(prof.display_name || '')}" aria-label="Nickname" data-enter="lbSaveName"/><button class="btn" data-act="lbSaveName">Save</button></div>
            <button class="btn sm ghost" style="margin-top:8px" data-act="lbLeave">Hide me from the leaderboard</button></details>` : ''}
        </div>` : ''}
      </div>
      <p class="tiny muted" style="margin:4px 4px 0">How points work: your daily score (0–100, from calories, protein, water, steps and sleep) plus 15 for each daily check-in photo. A new week starts every Monday.</p>`;
  };

  const initials = (n) => String(n || 'A').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  function lbHtml(rows, myPoints, myRank) {
    const me = R.cloud.user.id;
    const nameOf = (r) => (r.profiles && r.profiles.display_name) || 'Athlete';
    if (!rows.length) return `<div class="empty">No one has joined yet this week. Join and invite a friend to get it started.</div>`;
    const top3 = rows.slice(0, 3);
    const order = [1, 0, 2].filter((i) => top3[i]);
    const podium = `<div class="podium">${order.map((i) => {
      const r = top3[i];
      const mine = r.user_id === me;
      return `<div class="pod pod-${i + 1} ${mine ? 'me' : ''}">
        <div class="avatar">${R.esc(initials(nameOf(r)))}<span class="medal">${['🥇', '🥈', '🥉'][i]}</span></div>
        <div class="pod-name">${R.esc(nameOf(r))}${mine ? ' (you)' : ''}</div>
        <div class="pod-pts num">${r.points}</div>
        <div class="pod-bar"><span>${i + 1}</span></div>
      </div>`;
    }).join('')}</div>`;
    const top = Math.max(1, rows[0].points);
    const rest = rows.slice(3).map((r, k) => {
      const mine = r.user_id === me;
      return `<div class="lb-row ${mine ? 'me' : ''}">
        <span class="lb-rank num">${k + 4}</span>
        <div class="avatar sm">${R.esc(initials(nameOf(r)))}</div>
        <div class="lb-main"><div class="row between"><b>${R.esc(nameOf(r))}${mine ? ' (you)' : ''}</b><span class="num lb-pts">${r.points}</span></div>
          <div class="lb-bar"><i style="width:${(r.points / top) * 100}%"></i></div></div>
      </div>`;
    }).join('');
    const inTop = rows.some((r) => r.user_id === me);
    const mineRow = inTop || !myRank ? '' : `<div class="lb-row me" style="margin-top:10px"><span class="lb-rank num">${myRank}</span><div class="avatar sm">${R.esc(initials(R.cloud.profile && R.cloud.profile.display_name))}</div><div class="lb-main"><div class="row between"><b>You</b><span class="num lb-pts">${myPoints}</span></div><div class="tiny muted">${rows.length >= 10 ? `${Math.max(1, rows[rows.length - 1].points - myPoints + 1)} pts to reach the top 10` : 'Keep going!'}</div></div></div>`;
    return podium + (rest ? `<div class="lb-list">${rest}</div>` : '') + mineRow;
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
      const rb = document.querySelector('#myRankBox .rank-num');
      if (rb) rb.textContent = rank ? '#' + rank : '–';
      R.i18nApply && R.i18nApply(b);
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
  // Basic nickname filter (the owner can also hide anyone from the Admin page).
  const BAD = /(fuck|shit|bitch|cunt|nigg|fag|rape|nazi|porn|dick|pussy|whore|slut|wasmo|dhillo|qumayo|كس|شرموط|زب|قحب)/i;
  R.cleanName = (v) => { const s = String(v || '').trim(); return s.length >= 2 && s.length <= 30 && !BAD.test(s.replace(/[\s._-]/g, '')) && !/https?:|www\.|@/i.test(s); };
  A.lbJoin = async () => {
    const v = (document.getElementById('lbName').value || '').trim();
    if (!v) { R.toast('Choose a nickname first'); return; }
    if (R.cleanName && !R.cleanName(v)) { R.toast('Please choose a different nickname'); return; }
    try { await R.cloud.updateProfile({ display_name: v.slice(0, 30), show_on_leaderboard: true, goal: R.state.profile.goal }); R.toast("🏆 You're in! Good luck this week."); R.render(); }
    catch (e) { R.toast(e.message); }
  };
  A.lbLeave = async () => {
    try { await R.cloud.updateProfile({ show_on_leaderboard: false }); R.toast('You are hidden from the leaderboard'); R.render(); }
    catch (e) { R.toast(e.message); }
  };
  A.lbInvite = async () => {
    const url = location.origin + location.pathname;
    const text = 'Join me on Recomp: track food, workouts and steps, and compete in the weekly top 10.';
    try {
      if (navigator.share) { await navigator.share({ title: 'Recomp', text, url }); return; }
      await navigator.clipboard.writeText(text + ' ' + url); R.toast('Invite link copied');
    } catch (e) { /* closed the share sheet */ }
  };
  A.lbSaveName = async () => {
    const v = document.getElementById('lbName').value.trim();
    if (!v) { R.toast('Enter a nickname'); return; }
    if (!R.cleanName(v)) { R.toast('Please choose a different nickname'); return; }
    try { await R.cloud.updateProfile({ display_name: v.slice(0, 30) }); R.toast('Nickname saved'); loadLeaderboard(); }
    catch (e) { R.toast(e.message); }
  };
})(window.R = window.R || {});
