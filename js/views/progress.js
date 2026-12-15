// Progress: streaks, trend charts, measurements and photos.
(function (R) {
  const A = R.actions;
  const MEAS = [['waist', 'Waist'], ['chest', 'Chest'], ['arms', 'Arms'], ['thighs', 'Thighs'], ['hips', 'Hips']];

  R.views.progress = function () {
    const T = R.state.targets;
    const n = R.ui.range;
    const today = R.todayKey();
    const keys = [];
    for (let i = n - 1; i >= 0; i--) keys.push(R.addDays(today, -i));

    // Shown in the chosen units (kg or lb).
    const weights = keys.map((k) => (R.state.weights[k] != null ? R.U.w(R.state.weights[k]) : null));
    const avg = keys.map((k) => { const a = R.weightAvg7(k); return a == null ? null : R.U.w(a); });
    const totals = keys.map((k) => R.dayTotals(R.peekDay(k)));
    const cals = totals.map((t) => Math.round(t.cal));
    const pros = totals.map((t) => Math.round(t.protein));
    const logged = totals.filter((t) => t.items > 0);
    const avgCal = logged.length ? logged.reduce((a, t) => a + t.cal, 0) / logged.length : null;
    const avgPro = logged.length ? logged.reduce((a, t) => a + t.protein, 0) / logged.length : null;
    const scores = keys.map((k) => R.peekDay(k)).filter((d) => d && R.dayTotals(d).items > 0).map(R.dayScore);
    const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

    const wVals = weights.filter((v) => v != null);
    const wChange = wVals.length >= 2 ? wVals[wVals.length - 1] - wVals[0] : null;
    const st = R.streaks();

    // Measurements
    const mKeys = Object.keys(R.state.measurements).sort();
    const first = mKeys.length ? R.state.measurements[mKeys[0]] : null;
    const last = mKeys.length ? R.state.measurements[mKeys[mKeys.length - 1]] : null;
    const todayM = R.state.measurements[today] || {};
    const mRows = MEAS.map(([k, label]) => {
      const a = first && first[k], b = last && last[k];
      const d = a != null && b != null ? b - a : null;
      const lu = ' ' + R.U.lu();
      return `<tr><td>${label}</td><td class="n">${b != null ? R.fmt(R.U.len(b), 1) + lu : '–'}</td><td class="n ${d > 0 ? (k === 'waist' || k === 'hips' ? 'up' : 'down') : d < 0 ? (k === 'waist' || k === 'hips' ? 'down' : 'up') : ''}">${d ? (d > 0 ? '+' : '') + R.fmt(R.U.len(d), 1) + lu : '–'}</td></tr>`;
    }).join('');
    const p = R.state.profile;
    const lwNow = R.latestWeight(today);
    const bmiNow = R.bmi(lwNow ? lwNow.lb : p.weightLb, p.heightIn);
    const bmiI = R.bmiInfo(bmiNow);

    const photos = R.state.photos.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const checkins = Object.entries(R.state.checkins || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 60);

    return `
    <div class="card">
      <div class="streaks">
        <div class="streak"><div class="flame">🔥</div><div><div class="v num">${st.logged}</div><div class="small muted">days logged in a row</div></div></div>
        <div class="streak"><div class="flame">💪</div><div><div class="v num">${st.protein}</div><div class="small muted">days hitting protein</div></div></div>
      </div>
      ${bmiNow ? `<div class="divider"></div><div class="row between wrap" style="gap:8px"><div><b>BMI ${R.fmt(bmiNow, 1)}</b> · <span style="color:${bmiI.color};font-weight:600">${bmiI.label}</span></div><button class="btn sm" data-act="tab" data-tab="bmi">BMI calculator</button></div>` : ''}
    </div>

    <div class="seg">${[7, 30, 90].map((r) => `<button class="${n === r ? 'on' : ''}" data-act="range" data-v="${r}">${r} days</button>`).join('')}</div>

    <div class="card">
      <div class="stat-row">
        <div class="stat"><div class="k">Avg kcal</div><div class="v num">${R.fmt(avgCal)}</div><div class="r">target ${R.fmt(T.cal)}</div></div>
        <div class="stat"><div class="k">Avg protein</div><div class="v num">${avgPro == null ? '–' : R.fmt(avgPro) + 'g'}</div><div class="r">target ${T.protein}g</div></div>
        <div class="stat"><div class="k">Weight</div><div class="v num">${wChange == null ? '–' : (wChange > 0 ? '+' : '') + R.fmt(wChange, 1)}</div><div class="r">${R.U.wu()} change</div></div>
        <div class="stat"><div class="k">Avg score</div><div class="v num">${R.fmt(avgScore)}</div><div class="r">${logged.length}/${n} days logged</div></div>
      </div>
    </div>

    <div class="grid2">
      <div class="card span2">
        <div class="card-head"><h3>⚖️ Body weight</h3><button class="btn sm" data-act="goToday">Log weight</button></div>
        ${R.lineChart(keys, [
          { values: weights, color: 'var(--muted)', width: 1.4, dots: true, connect: true },
          { values: avg, color: 'var(--accent)', width: 2.6, connect: true },
        ], { label: 'Weight trend', fmtY: (v) => R.fmt(v, 1), w: window.innerWidth >= 760 ? 640 : 340, h: 180 })}
        <div class="legend"><span><i style="background:var(--muted)"></i>Daily weigh-in</span><span><i style="background:var(--accent)"></i>7-day average</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>🔥 Calories</h3><span class="small muted">dashed = target</span></div>
        ${R.barChart(keys, cals, { target: T.cal, color: 'var(--c-cal)', color2: 'var(--c-steps)', hit: (v, t) => Math.abs(v - t) / t <= 0.1, label: 'Calories per day' })}
        <div class="legend"><span><i style="background:var(--c-cal)"></i>Within 10% of target</span><span><i style="background:var(--c-steps);opacity:.55"></i>Off target</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>🥩 Protein</h3><span class="small muted">dashed = ${T.protein}g</span></div>
        ${R.barChart(keys, pros, { target: T.protein, color: 'var(--c-protein)', hit: (v, t) => v >= t * 0.95, label: 'Protein per day', fmtY: (v) => R.fmt(v) + 'g' })}
        <div class="legend"><span><i style="background:var(--c-protein)"></i>Hit</span><span><i style="background:var(--c-protein);opacity:.55"></i>Missed</span></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>📏 Measurements</h3><span class="small muted">${R.metric() ? 'centimeters' : 'inches'}</span></div>
        <div class="form-grid three">
          ${MEAS.map(([k, label]) => `<div class="field"><label for="m-${k}">${label}</label><input type="number" step="0.1" inputmode="decimal" id="m-${k}" value="${todayM[k] != null ? R.U.len(todayM[k]) : ''}" placeholder="${last && last[k] != null ? R.U.len(last[k]) : ''}" /></div>`).join('')}
          <div class="field" style="justify-content:flex-end"><button class="btn primary" data-act="saveMeas">Save</button></div>
        </div>
        ${mKeys.length ? `<table class="t" style="margin-top:12px"><thead><tr><th></th><th class="n">Latest</th><th class="n">Change since ${R.shortDate(mKeys[0])}</th></tr></thead><tbody>${mRows}</tbody></table>` : '<div class="empty" style="margin-top:8px">Measure once a week, same time of day.</div>'}
      </div>

      <div class="card">
        <div class="card-head"><h3>📸 Progress photos</h3>
          <label class="btn sm primary" style="cursor:pointer">+ Add photo<input type="file" accept="image/*" data-change="addPhoto" hidden /></label>
        </div>
        ${photos.length ? `<div class="photos">${photos.map((p) => `<button data-act="viewPhoto" data-id="${p.id}">${R.photoImg('pp-' + p.id, p.data, p.path, 'Progress photo ' + R.shortDate(p.date))}<span class="d">${R.shortDate(p.date)}</span></button>`).join('')}</div>` : '<div class="empty">Take a photo every 2–4 weeks in the same light and pose.</div>'}
        <div class="tiny muted" style="margin-top:8px">${R.cloud && R.cloud.user ? 'Photos are stored privately in your online account. Only you can see them.' : 'Photos stay on this device only and are shrunk to save space.'}</div>
      </div>

      <div class="card span2">
        <div class="card-head"><h3>🗓️ Daily check-ins</h3><span class="badge">🔥 ${R.photoStreak()} day streak</span></div>
        ${checkins.length ? `<div class="photos">${checkins.map(([d, c]) => `<button data-act="viewCheckin" data-day="${d}">${c.data || c.path ? R.photoImg('ck-' + d, c.data, c.path, 'Check-in ' + R.shortDate(d)) : '<div class="ck-done">✓</div>'}<span class="d">${R.shortDate(d)}</span></button>`).join('')}</div>` : '<div class="empty">Your daily check-in photos will show here. Take one from the Today screen.</div>'}
      </div>
    </div>`;
  };

  A.range = (el) => { R.ui.range = +el.dataset.v; R.render(); };
  A.goToday = () => { R.ui.date = R.todayKey(); R.setTab('today'); };

  A.saveMeas = () => {
    const rec = {};
    let any = false;
    MEAS.forEach(([k]) => {
      const v = parseFloat(document.getElementById('m-' + k).value);
      if (!isNaN(v) && v > 0) { rec[k] = Math.round(R.U.lenIn(v) * 100) / 100; any = true; }
    });
    if (!any) { R.toast('Enter at least one measurement'); return; }
    R.state.measurements[R.todayKey()] = rec;
    R.save(); R.render(); R.toast('Measurements saved');
  };

  A.addPhoto = (el) => {
    const file = el.files && el.files[0];
    el.value = '';
    if (!file) return;
    R.compressImage(file, 720, 0.72).then(async (data) => {
      const p = { id: R.uid('ph'), date: R.todayKey(), data };
      if (R.cloud && R.cloud.user) {
        R.toast('Uploading…');
        try { p.path = await R.cloud.uploadPhoto(data, 'progress/' + p.id + '.jpg'); } catch (e) { R.toast(e.message); return; }
        R.photoCache['pp-' + p.id] = data;
      }
      R.state.photos.push(p);
      if (!R.save()) R.state.photos.pop();
      else R.toast('Photo saved');
      R.render();
    }).catch((e) => R.toast(e.message));
  };

  A.viewPhoto = (el) => R.openSheet({ type: 'photo', id: el.dataset.id });
  R.sheets.photo = (s) => {
    const p = R.state.photos.find((x) => x.id === s.id);
    if (!p) return '';
    return `${R.sheetHead('Progress photo', R.prettyDate(p.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}
      ${R.photoImg('pp-' + p.id, p.data, p.path, 'Progress photo', 'full-photo')}
      <div class="row" style="margin-top:14px"><button class="btn danger" data-act="deletePhoto">Delete photo</button></div>`;
  };
  A.deletePhoto = () => {
    const id = R.ui.sheet.id;
    const p = R.state.photos.find((x) => x.id === id);
    if (p && p.path && R.cloud && R.cloud.user) R.cloud.removePhoto(p.path).catch(() => {});
    R.state.photos = R.state.photos.filter((x) => x.id !== id);
    R.save(); R.closeSheet(); R.render();
  };

  A.viewCheckin = (el) => R.openSheet({ type: 'checkin', day: el.dataset.day });
  R.sheets.checkin = (s) => {
    const c = R.state.checkins[s.day];
    if (!c) return '';
    return `${R.sheetHead('Check-in', R.prettyDate(s.day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}
      ${c.data || c.path ? R.photoImg('ck-' + s.day, c.data, c.path, 'Check-in photo', 'full-photo') : '<div class="empty">Photo no longer stored on this device (only the last 30 are kept), but the check-in still counts.</div>'}`;
  };
})(window.R = window.R || {});
