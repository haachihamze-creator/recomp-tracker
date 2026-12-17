// Workouts: quick tick, type + duration, or full sets/reps/weights.
(function (R) {
  const A = R.actions;
  const SUGGEST = ['Bench press', 'Incline dumbbell press', 'Squat', 'Deadlift', 'Romanian deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Lat pulldown', 'Seated cable row', 'Dumbbell curl', 'Tricep pushdown', 'Leg press', 'Lunges', 'Leg curl', 'Leg extension', 'Lateral raise', 'Hip thrust', 'Calf raise', 'Push-up', 'Dips', 'Plank'];

  function setsSummary(ex) {
    const sets = ex.sets.filter((s) => s.reps);
    if (!sets.length) return '';
    const top = sets.reduce((a, b) => ((+b.weight || 0) > (+a.weight || 0) ? b : a));
    return sets.length + '×' + (top.reps || '?') + (top.weight ? ' @ ' + R.fmtW(+top.weight) : '');
  }

  // Most recent previous session of an exercise before the given date.
  function lastSession(name, beforeKey) {
    if (!name) return null;
    const n = name.trim().toLowerCase();
    const keys = Object.keys(R.state.days).filter((k) => k < beforeKey).sort().reverse();
    for (const k of keys) {
      for (const w of R.state.days[k].workouts || []) {
        const ex = (w.exercises || []).find((e) => e.name.trim().toLowerCase() === n);
        if (ex && setsSummary(ex)) return { date: k, text: setsSummary(ex) };
      }
    }
    return null;
  }

  function workoutCard(w, key, idx, showDate) {
    const exs = (w.exercises || []).filter((e) => e.name);
    return `<div class="item tap" data-act="editWorkout" data-date="${key}" data-idx="${idx}">
      <div class="grow">
        <div class="name">${R.esc(w.type)}${w.quick ? ' ✓' : ''}${showDate ? ` <span class="muted small" style="font-weight:500">· ${R.prettyDate(key)}</span>` : ''}</div>
        <div class="sub">${[w.duration ? w.duration + ' min' : '', exs.length ? exs.map((e) => R.esc(e.name) + (setsSummary(e) ? ' ' + setsSummary(e) : '')).join(' · ') : '', w.notes ? R.esc(w.notes) : ''].filter(Boolean).join(' · ') || 'Logged'}</div>
      </div>
      <div class="kcal num">${R.fmt(R.workoutCalories(w))}<span class="small muted"> kcal</span></div>
    </div>`;
  }

  R.views.workouts = function () {
    const key = R.ui.date;
    const day = R.peekDay(key);
    const list = day && day.workouts.length
      ? day.workouts.map((w, i) => workoutCard(w, key, i)).join('')
      : `<div class="empty">Nothing logged for ${R.esc(R.prettyDate(key).toLowerCase())} yet.</div>`;

    // Recent history (other days)
    const hist = [];
    Object.keys(R.state.days).sort().reverse().forEach((k) => {
      if (k === key) return;
      (R.state.days[k].workouts || []).forEach((w, i) => hist.push([k, w, i]));
    });

    // This week count
    let weekCount = 0;
    for (let i = 0; i < 7; i++) { const d = R.peekDay(R.addDays(R.todayKey(), -i)); if (d && d.workouts.length) weekCount++; }

    const p = R.state.program;
    const ni = R.nextProgramDay();
    const nextCard = p && ni >= 0
      ? `<div class="card next-day"><div class="row between wrap" style="gap:10px">
          <div style="min-width:0"><div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700">Next in your plan</div><h3>${R.esc(p.week[ni].name)}</h3><div class="small muted">${p.week[ni].items.length} exercises · ${R.esc(R.GOALS[p.goal].label)} plan</div></div>
          <div class="row" style="gap:6px"><button class="btn sm ghost" data-act="tab" data-tab="program">View plan</button><button class="btn sm primary" data-act="progStart" data-i="${ni}">▶ Start</button></div>
        </div></div>`
      : `<div class="card"><div class="row between wrap" style="gap:10px"><div><h3>📋 No workout plan yet</h3><div class="small muted">Get a plan built for your goal, days and equipment.</div></div><button class="btn primary" data-act="tab" data-tab="program">Build my plan</button></div></div>`;

    return nextCard + `
    <div class="card">
      <div class="row between wrap">
        <div><h2>${R.esc(R.prettyDate(key))}</h2><div class="small muted">${weekCount} training day${weekCount === 1 ? '' : 's'} in the last 7 days</div></div>
        <div class="row" style="gap:8px">
          <button class="btn" data-act="quickTrain">✓ Trained</button>
          <button class="btn primary" data-act="newWorkout">+ Log workout</button>
        </div>
      </div>
      <div class="divider"></div>
      <div class="list">${list}</div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Recent workouts</h3></div>
      <div class="list">${hist.length ? hist.slice(0, 12).map(([k, w, i]) => workoutCard(w, k, i, true)).join('') : '<div class="empty">Your workout history will show here.</div>'}</div>
    </div>`;
  };

  A.newWorkout = () => {
    R.openSheet({ type: 'workout', date: R.ui.date, idx: null, w: { type: 'Gym', duration: '', cal: '', notes: '', exercises: [] } });
  };
  A.editWorkout = (el) => {
    const w = JSON.parse(JSON.stringify(R.state.days[el.dataset.date].workouts[+el.dataset.idx]));
    // Show lifting weights in the chosen units while editing.
    // Remember the exact stored lb so an unchanged weight isn't rounded on save.
    (w.exercises || []).forEach((e) => e.sets.forEach((st) => { if (st.weight !== '' && st.weight != null) { st.lb = +st.weight; st.weight = R.U.w(+st.weight); } }));
    if (w.duration == null) w.duration = '';
    if (w.cal == null) w.cal = '';
    R.openSheet({ type: 'workout', date: el.dataset.date, idx: +el.dataset.idx, w });
  };

  R.sheets.workout = (s) => {
    const w = s.w;
    const est = R.workoutCalories(Object.assign({}, w, { cal: null }));
    const names = new Set(SUGGEST);
    Object.values(R.state.days).forEach((d) => (d.workouts || []).forEach((x) => (x.exercises || []).forEach((e) => e.name && names.add(e.name))));
    const exs = w.exercises.map((ex, ei) => {
      const last = lastSession(ex.name, s.date);
      return `<div class="ex">
        <div class="row">
          <input type="text" list="exNames" placeholder="Exercise (e.g. Bench press)" value="${R.esc(ex.name)}" data-change="exName" data-ei="${ei}" />
          ${R.hasDemo(ex.name) ? R.demoBtn(ex.name) : ''}
          <button class="btn sm ghost" data-act="exRemove" data-ei="${ei}" aria-label="Remove exercise">✕</button>
        </div>
        ${last ? `<div class="tiny muted last-hint" style="margin-top:6px">Last time (${R.shortDate(last.date)}): <b>${R.esc(last.text)}</b></div>` : ''}
        <div class="set-row tiny muted" style="margin-top:8px"><span>Set</span><span>Reps</span><span>Weight (${R.U.wu()})</span><span></span></div>
        ${ex.sets.map((st, si) => `<div class="set-row">
          <span class="muted num">${si + 1}</span>
          <input type="number" inputmode="numeric" value="${st.reps}" data-change="setVal" data-ei="${ei}" data-si="${si}" data-f="reps" />
          <input type="number" inputmode="decimal" value="${st.weight}" data-change="setVal" data-ei="${ei}" data-si="${si}" data-f="weight" />
          <button class="btn sm ghost" data-act="setRemove" data-ei="${ei}" data-si="${si}" aria-label="Remove set">−</button>
        </div>`).join('')}
        <button class="btn sm" style="margin-top:8px" data-act="setAdd" data-ei="${ei}">+ Set</button>
      </div>`;
    }).join('');

    return `${R.sheetHead(s.idx == null ? 'Log workout' : 'Edit workout', R.esc(R.prettyDate(s.date)))}
      <div class="label">Type</div>
      <div class="chips" style="margin:6px 0 14px">${R.WORKOUT_TYPES.map((t) => `<button class="chip ${w.type === t ? 'on' : ''}" data-act="wType" data-v="${t}">${t}</button>`).join('')}</div>
      <div class="form-grid">
        <div class="field"><label>Duration (min)</label><input type="number" inputmode="numeric" value="${w.duration}" data-change="wField" data-f="duration" placeholder="optional" /></div>
        <div class="field"><label>Calories burned</label><input type="number" inputmode="numeric" value="${w.cal}" id="wCal" data-change="wField" data-f="cal" placeholder="${est ? '≈ ' + est + ' (auto)' : 'auto'}" /></div>
        <div class="field full"><label>Notes</label><input type="text" value="${R.esc(w.notes || '')}" data-change="wField" data-f="notes" placeholder="optional (e.g. push day, felt strong)" /></div>
      </div>
      <div class="row between" style="margin:16px 0 8px"><div class="label">Exercises (optional)</div><button class="btn sm" data-act="exAdd">+ Exercise</button></div>
      <div class="stack">${exs || '<div class="small muted">Add exercises to track sets, reps and weights.</div>'}</div>
      <datalist id="exNames">${[...names].map((n) => `<option value="${R.esc(n)}">`).join('')}</datalist>
      <div class="row" style="margin-top:18px">
        ${s.idx != null ? '<button class="btn danger" data-act="wDelete">Delete</button>' : ''}
        <span class="spacer"></span>
        <button class="btn primary" data-act="wSave">Save workout</button>
      </div>`;
  };

  A.wType = (el) => { R.ui.sheet.w.type = el.dataset.v; R.renderSheet(); };
  A.wField = (el) => {
    const f = el.dataset.f;
    R.ui.sheet.w[f] = f === 'notes' ? el.value : el.value === '' ? '' : +el.value;
    if (f === 'duration') {
      const est = R.workoutCalories(Object.assign({}, R.ui.sheet.w, { cal: null }));
      const c = document.getElementById('wCal');
      if (c) c.placeholder = est ? '≈ ' + est + ' (auto)' : 'auto';
    }
  };
  A.exAdd = () => { R.ui.sheet.w.exercises.push({ name: '', sets: [{ reps: '', weight: '' }, { reps: '', weight: '' }, { reps: '', weight: '' }] }); R.renderSheet(); };
  A.exRemove = (el) => { R.ui.sheet.w.exercises.splice(+el.dataset.ei, 1); R.renderSheet(); };
  A.exName = (el) => {
    const ei = +el.dataset.ei;
    R.ui.sheet.w.exercises[ei].name = el.value;
    // Show "last time" hint without re-rendering (keeps clicks/focus intact).
    const box = el.closest('.ex');
    let hint = box.querySelector('.last-hint');
    const last = lastSession(el.value, R.ui.sheet.date);
    if (!hint) { hint = document.createElement('div'); hint.className = 'tiny muted last-hint'; hint.style.marginTop = '6px'; box.children[0].after(hint); }
    hint.innerHTML = last ? `Last time (${R.shortDate(last.date)}): <b>${R.esc(last.text)}</b>` : '';
  };
  A.setAdd = (el) => {
    const ex = R.ui.sheet.w.exercises[+el.dataset.ei];
    const prev = ex.sets[ex.sets.length - 1] || { reps: '', weight: '' };
    ex.sets.push({ reps: prev.reps, weight: prev.weight });
    R.renderSheet();
  };
  A.setRemove = (el) => { R.ui.sheet.w.exercises[+el.dataset.ei].sets.splice(+el.dataset.si, 1); R.renderSheet(); };
  A.setVal = (el) => { R.ui.sheet.w.exercises[+el.dataset.ei].sets[+el.dataset.si][el.dataset.f] = el.value === '' ? '' : +el.value; };

  A.wSave = () => {
    // Make sure the field being typed in is captured.
    const active = document.activeElement;
    if (active && active.dataset && active.dataset.change) A[active.dataset.change](active);
    const s = R.ui.sheet;
    const w = s.w;
    // Weights are typed in the chosen units; store them in lb.
    w.exercises = w.exercises.filter((e) => e.name.trim()).map((e) => ({
      name: e.name.trim(),
      sets: e.sets.filter((x) => x.reps !== '' || x.weight !== '').map((x) => ({
        reps: x.reps,
        weight: x.weight === '' ? ''
          : (x.lb != null && +x.weight === +R.U.w(x.lb)) ? x.lb
          : Math.round(R.U.wIn(+x.weight) * 10) / 10,
      })),
    }));
    w.quick = false;
    if (s.programDay != null && R.state.program) R.state.program.lastDone = s.programDay;
    if (w.cal === '') w.cal = null;
    if (w.duration === '') w.duration = null;
    const day = R.getDay(s.date);
    if (s.idx == null) day.workouts.push(Object.assign({ id: R.uid('w') }, w));
    else day.workouts[s.idx] = w;
    R.save(); R.closeSheet(); R.render(); R.toast('Workout saved');
  };
  A.wDelete = () => {
    const s = R.ui.sheet;
    R.getDay(s.date).workouts.splice(s.idx, 1);
    R.save(); R.closeSheet(); R.render();
  };
})(window.R = window.R || {});
