// Today dashboard.
(function (R) {
  const A = R.actions;

  R.views.today = function () {
    const key = R.ui.date;
    const day = R.peekDay(key) || R.emptyDay();
    const T = R.state.targets;
    const t = R.dayTotals(day);
    const calT = R.calTarget(day);
    const score = R.dayScore(day);
    const st = R.streaks();
    const remaining = Math.round(calT - t.cal);

    const mini = (label, val, target, unit, color) => {
      const p = target ? val / target : 0;
      return `<div class="mini">
        <div class="mini-ring">${R.ring(p, color, 50, 6)}<div class="pct">${Math.round(p * 100)}%</div></div>
        <div class="meta"><b class="num">${R.fmt(val)}<span class="muted" style="font-weight:500;font-size:12px"> / ${R.fmt(target)}${unit}</span></b><span>${label}</span></div>
      </div>`;
    };

    const macro = (label, v, target, color) => `<div class="macro"><b>${label}</b>${R.bar(target ? v / target : 0, color)}<span class="num muted">${R.fmt(v)} / ${R.fmt(target)} g</span></div>`;

    const lw = R.latestWeight(key);
    const avg = R.weightAvg7(key);
    const todayW = R.state.weights[key];

    const mealRows = day.meals.map((m, i) => {
      const s = R.sumItems(m);
      return `<div class="item tap" data-act="goFood">
        <div class="grow"><div class="name">Meal ${i + 1}</div><div class="sub">${m.length ? R.esc(m.map((it) => it.name).slice(0, 3).join(', ')) + (m.length > 3 ? '…' : '') : 'Nothing logged'}</div></div>
        <div class="kcal num">${m.length ? R.fmt(s[0]) : '–'}</div>
      </div>`;
    }).join('');

    const workouts = day.workouts.length
      ? day.workouts.map((w) => `<div class="item"><div class="grow"><div class="name">${R.esc(w.type)}${w.quick ? ' ✓' : ''}</div><div class="sub">${w.duration ? w.duration + ' min · ' : ''}${w.exercises && w.exercises.length ? w.exercises.length + ' exercises · ' : ''}${R.fmt(R.workoutCalories(w))} kcal</div></div></div>`).join('')
      : `<div class="empty">No workout logged.</div>`;

    const sleepH = day.sleep.h;
    const moods = ['😫', '😕', '😐', '🙂', '😄'];

    const isToday = key === R.todayKey();
    const ann = isToday && R.cloud && R.cloud.announcements ? R.cloud.announcements.filter((a) => !(R.state.dismissedAnn || []).includes(a.id)) : [];
    const prod = isToday ? R.productivity(7) : null;
    return `${ann.map((a) => `<div class="card announce" data-noi18n><div class="row between"><b>📣 ${R.esc(a.title)}</b><button class="icon-btn sm" data-act="dismissAnn" data-id="${a.id}" aria-label="Dismiss">✕</button></div><p class="small" style="margin:6px 0 0">${R.esc(a.body)}</p></div>`).join('')}
    ${isToday && !st.doneToday && st.active > 0 ? `<div class="card streak-risk"><b>🔥 Keep your ${st.active}-day streak</b><span class="small">Track anything today: a meal, a glass of water or your weight.</span></div>` : ''}
    ${isToday ? R.quoteCardHtml() : ''}
    ${isToday ? '<div id="pushNudge"></div>' : ''}
    ${isToday ? R.coachCardHtml() : ''}
    <div class="card">
      <div class="hero">
        <div class="score-ring">${R.ring(score / 100, 'var(--accent)', 132, 12)}
          <div class="ring-center"><div class="big num">${score}</div><div class="lbl">Day score</div></div>
        </div>
        <div class="rings">
          ${mini('Calories', Math.round(t.cal), calT, '', 'var(--c-cal)')}
          ${mini('Protein', Math.round(t.protein), T.protein, 'g', 'var(--c-protein)')}
          ${miniWater(day.water, T.water)}
          ${mini('Steps', day.steps, T.steps, '', 'var(--c-steps)')}
        </div>
      </div>
      <div class="divider"></div>
      <div class="row between wrap">
        <div class="row wrap" style="gap:8px">
          <span class="badge streak-badge ${st.doneToday ? 'lit' : ''}">🔥 ${st.active} day streak</span>
          <span class="badge" style="background:color-mix(in srgb, var(--c-protein) 14%, transparent);color:var(--c-protein)">💪 ${st.protein} protein days</span>
        </div>
        <div class="small muted num">${remaining >= 0 ? `<b class="accent">${R.fmt(remaining)}</b> kcal left` : `<b style="color:var(--danger)">${R.fmt(-remaining)}</b> kcal over`}${t.burned ? ` · ${R.fmt(t.burned)} burned` : ''}</div>
      </div>
    </div>

    <div class="grid2">
      <div class="card">
        <div class="card-head"><h3>Macros</h3><div class="row" style="gap:6px"><button class="btn sm" data-act="scanToday">📷 Scan</button><button class="btn sm primary" data-act="goFood">+ Log food</button></div></div>
        <div class="stack">
          ${macro('Protein', t.protein, T.protein, 'var(--c-protein)')}
          ${macro('Carbs', t.carbs, T.carbs, 'var(--c-carbs)')}
          ${macro('Fat', t.fat, T.fat, 'var(--c-fat)')}
          ${macro('Fiber', t.fiber, T.fiber, 'var(--c-cal)')}
          <div class="macro"><b>Sugar</b><span></span><span class="num muted">${R.fmt(t.sugar)} g</span></div>
        </div>
      </div>

      ${isToday ? R.checkinCardHtml() : ''}

      ${microsCard(day)}

      ${prod ? `<div class="card tap prod-card" data-act="tab" data-tab="insights">
        <div class="card-head"><h3>📊 Productivity (7 days)</h3><b class="num prod-score">${prod.overall}%</b></div>
        <div class="prod-mini">${[['🎯', prod.nutrition], ['💪', prod.protein], ['💧', prod.hydration], ['👟', prod.activity], ['😴', prod.sleep], ['🏋️', prod.training]].map(([i, p]) => `<div><span>${i}</span>${R.bar(p / 100, p >= 70 ? 'var(--accent)' : p >= 50 ? 'var(--yellow)' : 'var(--danger)')}</div>`).join('')}</div>
        <div class="small muted" style="margin-top:8px">See every area →</div></div>` : ''}

      <div class="card">
        <div class="card-head"><h3>Meals</h3><span class="small muted num">${R.fmt(t.cal)} kcal</span></div>
        <div class="list">${mealRows}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>💧 Water</h3><span class="num"><b>${R.fmtVol(day.water)}</b> <span class="muted">/ ${R.fmtVol(T.water)}</span></span></div>
        ${R.bar(day.water / T.water, 'var(--c-water)')}
        <div class="quick" style="margin-top:12px">
          ${[[250, '+250 ml'], [500, '+500 ml'], [1000, '+1 L'], [-250, '−250 ml']]
            .map(([v, l]) => `<button class="btn ${v < 0 ? 'ghost' : ''}" data-act="water" data-v="${R.U.volIn(v)}">${l}</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>👟 Steps</h3><button class="btn sm ghost num" data-act="setSteps"><b>${R.fmt(day.steps)}</b>&nbsp;<span class="muted">/ ${R.fmt(T.steps)}</span> ✎</button></div>
        ${R.bar(day.steps / T.steps, 'var(--c-steps)')}
        <div class="quick" style="margin-top:12px">
          <button class="btn" data-act="steps" data-v="1000">+1k</button>
          <button class="btn" data-act="steps" data-v="2500">+2.5k</button>
          <button class="btn" data-act="steps" data-v="5000">+5k</button>
          <button class="btn ghost" data-act="steps" data-v="-1000">−1k</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>😴 Sleep</h3><span class="small muted">target ${T.sleep} h</span></div>
        <div class="row between wrap">
          <div class="stepper">
            <button class="icon-btn" data-act="sleepH" data-v="-0.5">−</button>
            <div class="val num">${sleepH == null ? '–' : R.fmt(sleepH, 1)}<span class="muted" style="font-size:14px"> h</span></div>
            <button class="icon-btn" data-act="sleepH" data-v="0.5">+</button>
          </div>
          <div class="stars" aria-label="Sleep quality">
            ${[1, 2, 3, 4, 5].map((q) => `<button class="${day.sleep.q >= q ? 'on' : ''}" data-act="sleepQ" data-v="${q}" aria-label="Quality ${q}">★</button>`).join('')}
          </div>
        </div>
        <div class="chips" style="margin-top:12px">
          ${[6, 7, 8, 9].map((h) => `<button class="chip ${sleepH === h ? 'on' : ''}" data-act="sleepSet" data-v="${h}">${h} h</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>⚖️ Weight</h3><span class="small muted">${avg ? `7-day avg <b class="num" style="color:var(--text)">${R.fmtW(avg)}</b>` : ''}</span></div>
        <div class="row">
          <input type="number" inputmode="decimal" step="0.1" id="wIn" aria-label="Weight in ${R.U.wu()}" placeholder="${lw ? R.U.w(lw.lb) : R.U.wu()}" value="${todayW != null ? R.U.w(todayW) : ''}" data-enter="saveWeight" />
          <span class="muted" style="flex:none">${R.U.wu()}</span>
          <button class="btn primary" data-act="saveWeight">${todayW != null ? 'Update' : 'Log'}</button>
        </div>
        <div class="small muted" style="margin-top:8px">${lw ? `Last: <b class="num">${R.fmtW(lw.lb)}</b> · ${R.prettyDate(lw.date)}` : 'Log your weight each morning for the best trend.'}</div>
        ${bmiLine(lw)}
      </div>

      <div class="card">
        <div class="card-head"><h3>🏋️ Workouts</h3>
          <div class="row" style="gap:6px">
            <button class="btn sm" data-act="quickTrain">✓ Trained</button>
            <button class="btn sm primary" data-act="goWorkouts">+ Log</button>
          </div>
        </div>
        <div class="list">${workouts}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Mood & supplements</h3></div>
        <div class="moods">${moods.map((m, i) => `<button class="${day.mood === i + 1 ? 'on' : ''}" data-act="mood" data-v="${i + 1}">${m}</button>`).join('')}</div>
        <div class="chips" style="margin-top:12px">
          ${R.state.supplements.length ? R.state.supplements.map((s) => `<button class="chip ${day.supps[s] ? 'on' : ''}" data-act="supp" data-v="${R.esc(s)}">${day.supps[s] ? '✓ ' : ''}${R.esc(s)}</button>`).join('') : '<span class="small muted">Add supplements in Settings.</span>'}
        </div>
      </div>
    </div>`;
  };

  function miniWater(oz, targetOz) {
    const p = targetOz ? oz / targetOz : 0;
    return `<div class="mini">
        <div class="mini-ring">${R.ring(p, 'var(--c-water)', 50, 6)}<div class="pct">${Math.round(p * 100)}%</div></div>
        <div class="meta"><b class="num">${R.fmtVol(oz)}<span class="muted" style="font-weight:500;font-size:12px"> / ${R.fmtVol(targetOz)}</span></b><span>Water</span></div>
      </div>`;
  }

  // ---------- Suggest turning on phone notifications ----------
  const NUDGE_SNOOZE = 7 * 864e5; // "Not now" hides it for a week
  R.afterRenderToday = async () => {
    const box = document.getElementById('pushNudge');
    const c = R.cloud;
    if (!box || !c || !c.user || !c.pushEnabled) return;
    if (Date.now() - (R.state.pushNudgeAt || 0) < NUDGE_SNOOZE) return;
    if (await c.pushEnabled().catch(() => false)) return;
    let body, btn = '';
    if (c.isIOS && c.isIOS() && !c.isStandalone()) {
      body = 'On iPhone, notifications only work from the home screen app. In Safari tap <b>Share</b> → <b>Add to Home Screen</b>, then open Recomp from the new icon.';
    } else if (!c.pushSupported()) {
      return; // this browser can't do it, nothing useful to suggest
    } else if (Notification.permission === 'denied') {
      body = c.isIOS && c.isIOS()
        ? 'Notifications are blocked. Open iPhone <b>Settings → Notifications → Recomp</b> and turn on Allow Notifications.'
        : 'Notifications are blocked for Recomp. Allow them in your browser settings to get reminders.';
    } else {
      body = 'Get water and meal reminders, plus a heads-up before your streak ends, even when the app is closed.';
      btn = '<button class="btn primary sm" data-act="pushNudgeOn">🔔 Turn on</button>';
    }
    if (!document.body.contains(box)) return;
    box.innerHTML = `<div class="card push-nudge">
        <div class="row between" style="align-items:flex-start;gap:8px"><b>🔔 Never miss a reminder</b><button class="icon-btn sm" data-act="pushNudgeLater" aria-label="Dismiss">✕</button></div>
        <p class="small" style="margin:6px 0 10px">${body}</p>
        <div class="row" style="gap:8px">${btn}<button class="btn ghost sm" data-act="pushNudgeLater">Not now</button></div>
      </div>`;
    R.i18nApply && R.i18nApply(box);
  };
  A.pushNudgeOn = async (el) => {
    el.disabled = true;
    try {
      await R.cloud.enablePush();
      const rem = R.state.settings.reminders;
      if (!rem.water && !rem.meals) { rem.water = true; R.state.lastWaterAt = Date.now(); }
      R.save(); R.render();
      R.toast('Notifications on ✅ Change your reminders in Settings.', 6000);
    } catch (e) { el.disabled = false; R.toast(e.message, 8000); }
  };
  A.pushNudgeLater = () => {
    R.state.pushNudgeAt = Date.now();
    R.save();
    const box = document.getElementById('pushNudge');
    if (box) box.innerHTML = '';
  };

  A.dismissAnn = (el) => {
    R.state.dismissedAnn = (R.state.dismissedAnn || []).concat(+el.dataset.id).slice(-50);
    R.save(); R.render();
  };

  function microsCard(day) {
    const m = R.dayMicros(day);
    if (!m.count) return '';
    return `<div class="card">
      <div class="card-head"><h3>🧪 Vitamins & minerals</h3><span class="small muted">from ${m.count} scanned item${m.count === 1 ? '' : 's'}</span></div>
      ${R.microsHtml(m.t, 1, m.other)}
    </div>`;
  }

  function bmiLine(lw) {
    const p = R.state.profile;
    const b = R.bmi(lw ? lw.lb : p.weightLb, p.heightIn);
    if (!b) return '';
    const info = R.bmiInfo(b);
    return `<div class="divider"></div>
      <div class="row between" style="gap:8px"><div class="small"><b>BMI ${R.fmt(b, 1)}</b> · <span style="color:${info.color};font-weight:600">${info.label}</span></div>
      <button class="btn sm ghost" data-act="tab" data-tab="bmi">Details</button></div>`;
  }

  // Opens the scanner (camera starts automatically).
  A.scanToday = () => R.openScanner(null);

  const edit = (fn) => { fn(R.getDay(R.ui.date)); R.save(); R.render(); };

  A.water = (el) => edit((d) => {
    d.water = Math.max(0, d.water + +el.dataset.v);
    if (+el.dataset.v > 0) R.state.lastWaterAt = Date.now();
  });
  const MAX_STEPS = 100000;
  A.steps = (el) => edit((d) => { d.steps = Math.min(MAX_STEPS, Math.max(0, d.steps + +el.dataset.v)); });
  A.setSteps = () => {
    const d = R.peekDay(R.ui.date);
    R.numberSheet('Steps today', d ? d.steps : 0, 'steps', (v) => {
      const n = R.numIn(v, 0, MAX_STEPS);
      if (n == null) { R.toast('Enter steps between 0 and 100,000'); return; }
      edit((day) => { day.steps = Math.round(n); });
    }, 1);
  };
  A.sleepH = (el) => edit((d) => {
    const cur = d.sleep.h == null ? 7 : d.sleep.h;
    d.sleep.h = Math.max(0, Math.min(16, cur + +el.dataset.v));
  });
  A.sleepSet = (el) => edit((d) => { d.sleep.h = +el.dataset.v; });
  A.sleepQ = (el) => edit((d) => { d.sleep.q = d.sleep.q === +el.dataset.v ? null : +el.dataset.v; });
  A.mood = (el) => edit((d) => { d.mood = d.mood === +el.dataset.v ? null : +el.dataset.v; });
  A.supp = (el) => edit((d) => { const s = el.dataset.v; d.supps[s] = !d.supps[s]; });
  A.saveWeight = () => {
    const raw = parseFloat(document.getElementById('wIn').value);
    const v = isNaN(raw) ? NaN : R.U.wIn(raw);
    if (isNaN(v) || v < 50 || v > 700) { R.toast('Enter your weight in ' + R.U.wu()); return; }
    R.state.weights[R.ui.date] = Math.round(v * 10) / 10;
    if (R.ui.date === R.todayKey() && R.state.profile) {
      R.state.profile.weightLb = R.state.weights[R.ui.date];
      if (!R.state.customTargets) R.state.targets = R.calcTargets(R.state.profile);
    }
    R.save(); R.render(); R.toast('Weight saved');
  };
  A.quickTrain = () => edit((d) => { d.workouts.push({ id: R.uid('w'), type: 'Gym', quick: true, duration: null, cal: null, exercises: [] }); R.toast('Workout ticked ✓'); });
  A.goFood = () => R.setTab('food');
  A.goWorkouts = () => R.setTab('workouts');
})(window.R = window.R || {});
