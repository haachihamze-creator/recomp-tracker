// Workouts: quick tick, type + duration, or full sets/reps/weights.
(function (R) {
  const A = R.actions;
  const SUGGEST = ['Bench press', 'Incline dumbbell press', 'Squat', 'Deadlift', 'Romanian deadlift', 'Overhead press', 'Barbell row', 'Pull-up', 'Lat pulldown', 'Seated cable row', 'Dumbbell curl', 'Tricep pushdown', 'Leg press', 'Lunges', 'Leg curl', 'Leg extension', 'Lateral raise', 'Hip thrust', 'Calf raise', 'Push-up', 'Dips', 'Plank'];

  // Lifting weights are stored in lb (like the rest of the app) and always shown in kg.
  const LB_PER_KG = 2.2046226;
  R.lbToKg = (lb) => Math.round((+lb / LB_PER_KG) * 10) / 10;
  R.kgToLb = (kg) => Math.round(+kg * LB_PER_KG * 10) / 10;
  R.fmtKg = (kg) => (Math.round(+kg * 10) / 10) + ' kg';
  function setsSummary(ex) {
    const sets = ex.sets.filter((s) => s.reps);
    if (!sets.length) return '';
    const top = sets.reduce((a, b) => ((+b.weight || 0) > (+a.weight || 0) ? b : a));
    return sets.length + '×' + (top.reps || '?') + (top.weight ? ' @ ' + R.fmtKg(R.lbToKg(top.weight)) : '');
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
    // Show lifting weights in kg while editing.
    // Remember the exact stored lb so an unchanged weight isn't rounded on save.
    (w.exercises || []).forEach((e) => e.sets.forEach((st) => { if (st.weight !== '' && st.weight != null) { st.lb = +st.weight; st.weight = R.lbToKg(st.weight); } }));
    if (w.duration == null) w.duration = '';
    if (w.cal == null) w.cal = '';
    R.openSheet({ type: 'workout', date: el.dataset.date, idx: +el.dataset.idx, w });
  };

  R.sheets.workout = (s) => {
    if (s.pick) return R.exPickerHtml(s);
    const w = s.w;
    const est = R.workoutCalories(Object.assign({}, w, { cal: null }));
    const names = new Set(SUGGEST);
    Object.values(R.state.days).forEach((d) => (d.workouts || []).forEach((x) => (x.exercises || []).forEach((e) => e.name && names.add(e.name))));
    const exs = w.exercises.map((ex, ei) => {
      const last = lastSession(ex.name, s.date);
      return `<div class="ex${ex.done ? ' done' : ''}" data-exi="${ei}">
        <div class="row">
          <button class="ex-check" data-act="exDone" data-ei="${ei}" aria-pressed="${ex.done ? 'true' : 'false'}" aria-label="Mark ${R.esc(ex.name || 'exercise')} as done"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
          <input type="text" list="exNames" placeholder="Exercise (e.g. Bench press)" value="${R.esc(ex.name)}" data-change="exName" data-ei="${ei}" />
          ${R.hasDemo(ex.name) ? R.demoBtn(ex.name) : ''}
          <button class="btn sm ghost" data-act="exSwap" data-j="${ei}" aria-label="Swap for another exercise">⇄</button>
          <button class="btn sm ghost" data-act="exRemove" data-ei="${ei}" aria-label="Remove exercise">✕</button>
        </div>
        ${last ? `<div class="tiny muted last-hint" style="margin-top:6px">Last time (${R.shortDate(last.date)}): <b>${R.esc(last.text)}</b></div>` : ''}
        <div class="set-row tiny muted" style="margin-top:8px"><span>Set</span><span>Reps</span><span>Weight (kg)</span><span></span></div>
        ${ex.sets.map((st, si) => `<div class="set-row">
          <span class="muted num">${si + 1}</span>
          <input type="number" inputmode="numeric" value="${st.reps}" data-change="setVal" data-ei="${ei}" data-si="${si}" data-f="reps" />
          <input type="number" inputmode="decimal" value="${st.weight}" data-change="setVal" data-ei="${ei}" data-si="${si}" data-f="weight" />
          <button class="btn sm ghost" data-act="setRemove" data-ei="${ei}" data-si="${si}" aria-label="Remove set">−</button>
        </div>`).join('')}
        <div class="row wrap" style="gap:6px;margin-top:8px">
          <button class="btn sm" data-act="setAdd" data-ei="${ei}">+ Set</button>
          <span class="spacer"></span>
          <button class="btn sm ghost" data-act="exKgStep" data-ei="${ei}" data-d="-2.5" aria-label="Lower every set by 2.5 kg">−2.5 kg</button>
          <button class="btn sm ghost" data-act="exKgStep" data-ei="${ei}" data-d="2.5" aria-label="Raise every set by 2.5 kg">+2.5 kg</button>
        </div>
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
      <div class="row between" style="margin:16px 0 8px"><div class="label">Exercises (optional)</div><button class="btn sm" data-act="exAdd">+ Blank</button></div>
      <button class="btn block exp-open" style="margin-bottom:10px" data-act="exPickAdd">🔍 Search & add exercise</button>
      ${w.exercises.length ? doneBarHtml(s) : ''}
      <div class="stack">${exs || '<div class="small muted">Add exercises to track sets, reps and weights.</div>'}</div>
      <datalist id="exNames">${[...names].map((n) => `<option value="${R.esc(n)}">`).join('')}</datalist>
      <div class="row" style="margin-top:18px">
        ${s.idx != null ? '<button class="btn danger" data-act="wDelete">Delete</button>' : ''}
        <span class="spacer"></span>
        <button class="btn primary" data-act="wSave">Save workout</button>
      </div>`;
  };

  // ---------- Tick exercises off, with undo / redo ----------
  // History stores the exercise objects themselves, so adding, removing or reordering never breaks undo.
  function doneBarHtml(s) {
    const exs = s.w.exercises;
    const n = exs.filter((e) => e.done).length;
    const h = s.hist || [], f = s.redo || [];
    return `<div class="done-bar" id="doneBar">
        <div class="grow"><div class="small"><b class="num" id="doneCount">${n}</b> of <span class="num">${exs.length}</span> done</div>
          <div class="done-track"><div class="done-fill" id="doneFill" style="width:${exs.length ? Math.round((n / exs.length) * 100) : 0}%"></div></div></div>
        <button class="btn sm ghost" data-act="exUndo" id="exUndoBtn" ${h.length ? '' : 'disabled'} aria-label="Undo">↶ Undo</button>
        <button class="btn sm ghost" data-act="exRedo" id="exRedoBtn" ${f.length ? '' : 'disabled'} aria-label="Redo">↷ Redo</button>
      </div>`;
  }
  // Update only the affected bits of the screen: no re-render, so typing, focus and scroll stay put.
  function refreshDone(s) {
    s.w.exercises.forEach((ex, i) => {
      const box = document.querySelector('.ex[data-exi="' + i + '"]');
      if (!box) return;
      box.classList.toggle('done', !!ex.done);
      const b = box.querySelector('.ex-check');
      if (b) b.setAttribute('aria-pressed', ex.done ? 'true' : 'false');
    });
    const n = s.w.exercises.filter((e) => e.done).length;
    const c = document.getElementById('doneCount'); if (c) c.textContent = n;
    const f = document.getElementById('doneFill'); if (f) f.style.width = (s.w.exercises.length ? Math.round((n / s.w.exercises.length) * 100) : 0) + '%';
    const u = document.getElementById('exUndoBtn'); if (u) u.disabled = !(s.hist && s.hist.length);
    const r = document.getElementById('exRedoBtn'); if (r) r.disabled = !(s.redo && s.redo.length);
    if (n && n === s.w.exercises.length && !s._allDoneToast) { s._allDoneToast = true; R.toast('💪 Every exercise done. Save your workout!'); }
    if (n < s.w.exercises.length) s._allDoneToast = false;
  }
  const buzz = () => { try { navigator.vibrate && navigator.vibrate(10); } catch (e) {} };
  A.exDone = (el) => {
    const s = R.ui.sheet;
    const ex = s.w.exercises[+el.dataset.ei];
    if (!ex) return;
    ex.done = !ex.done;
    (s.hist = s.hist || []).push({ ex, to: ex.done });
    if (s.hist.length > 100) s.hist.shift();
    s.redo = [];
    buzz(); refreshDone(s);
  };
  A.exUndo = () => {
    const s = R.ui.sheet;
    let step;
    while ((step = (s.hist || []).pop()) && !s.w.exercises.includes(step.ex));
    if (!step) return refreshDone(s);
    step.ex.done = !step.to;
    (s.redo = s.redo || []).push(step);
    buzz(); refreshDone(s);
  };
  A.exRedo = () => {
    const s = R.ui.sheet;
    let step;
    while ((step = (s.redo || []).pop()) && !s.w.exercises.includes(step.ex));
    if (!step) return refreshDone(s);
    step.ex.done = step.to;
    (s.hist = s.hist || []).push(step);
    buzz(); refreshDone(s);
  };

  A.wType = (el) => { R.ui.sheet.w.type = el.dataset.v; R.renderSheet(); };
  A.wField = (el) => {
    const f = el.dataset.f;
    if (f === 'notes') { R.ui.sheet.w[f] = el.value.slice(0, 300); return; }
    if (el.value === '') R.ui.sheet.w[f] = '';
    else {
      const v = R.numIn(el.value, 0, f === 'duration' ? 600 : 5000);
      if (v == null) { R.toast(f === 'duration' ? 'Duration must be 0 to 600 minutes' : 'Calories must be 0 to 5,000'); el.value = R.ui.sheet.w[f] == null ? '' : R.ui.sheet.w[f]; return; }
      R.ui.sheet.w[f] = Math.round(v);
    }
    if (f === 'duration') {
      const est = R.workoutCalories(Object.assign({}, R.ui.sheet.w, { cal: null }));
      const c = document.getElementById('wCal');
      if (c) c.placeholder = est ? '≈ ' + est + ' (auto)' : 'auto';
    }
  };
  A.exAdd = () => { R.ui.sheet.w.exercises.push({ name: '', sets: [{ reps: '', weight: '' }, { reps: '', weight: '' }, { reps: '', weight: '' }] }); R.renderSheet(); };
  // Exercise search (js/exercises.js), shared with the plan-day editor.
  A.exPickAdd = () => R.openExPicker('add');
  A.exSwap = (el) => R.openExPicker('swap', +el.dataset.j);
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
  // Change the weight of every set of one exercise at once (e.g. it felt too heavy).
  A.exKgStep = (el) => {
    const ex = R.ui.sheet.w.exercises[+el.dataset.ei];
    const d = +el.dataset.d;
    const base = ex.sets.find((st) => st.weight !== '' && +st.weight > 0);
    ex.sets.forEach((st) => {
      const cur = st.weight !== '' && +st.weight > 0 ? +st.weight : (base ? +base.weight : 0);
      const v = Math.max(0, Math.round((cur + d) * 10) / 10);
      st.weight = v || '';
      delete st.lb;
    });
    R.renderSheet();
  };
  A.setRemove = (el) => { R.ui.sheet.w.exercises[+el.dataset.ei].sets.splice(+el.dataset.si, 1); R.renderSheet(); };
  A.setVal = (el) => {
    const f = el.dataset.f;
    const set = R.ui.sheet.w.exercises[+el.dataset.ei].sets[+el.dataset.si];
    if (el.value === '') { set[f] = ''; return; }
    const v = f === 'reps' ? R.numIn(el.value, 0, 200) : R.numIn(el.value, 0, 1000);
    if (v == null) {
      R.toast(f === 'reps' ? 'Reps must be 0 to 200' : 'Weight must be 0 to 1,000 kg');
      el.value = set[f] === '' || set[f] == null ? '' : set[f];
      return;
    }
    set[f] = f === 'reps' ? Math.round(v) : Math.round(v * 10) / 10;
    if (f === 'weight') delete set.lb;
  };

  A.wSave = () => {
    // Make sure the field being typed in is captured.
    const active = document.activeElement;
    if (active && active.dataset && active.dataset.change) A[active.dataset.change](active);
    const s = R.ui.sheet;
    const w = s.w;
    // Weights are typed in kg; store them in lb.
    w.exercises = w.exercises.filter((e) => e.name.trim()).map((e) => ({
      name: e.name.trim(),
      done: !!e.done,
      sets: e.sets.map((x) => ({ // never store anything out of range, whatever got typed
        reps: x.reps === '' || R.numIn(x.reps, 0, 200) == null ? '' : Math.round(+x.reps),
        weight: x.weight === '' || R.numIn(x.weight, 0, 1000) == null ? '' : +x.weight,
        lb: x.lb,
      })).filter((x) => x.reps !== '' || x.weight !== '').map((x) => ({
        reps: x.reps,
        weight: x.weight === '' ? ''
          : (x.lb != null && +x.weight === R.lbToKg(x.lb)) ? x.lb
          : R.kgToLb(x.weight),
      })),
    }));
    w.quick = false;
    if (s.programDay != null && R.state.program) {
      R.state.program.lastDone = s.programDay;
      const up = updatePlanWeights(R.state.program.week[s.programDay], w.exercises, s.date);
      if (up) setTimeout(() => R.toast('💪 ' + up + ' ready for next time: +2.5 kg'), 1600);
      if (R.typoWarn) { const t = R.typoWarn.join(', '); R.typoWarn = null; setTimeout(() => R.toast('Plan weight not changed for ' + t + ': that jump looks like a typo. Change it in Edit day if it was real.', 7000), 3200); }
    }
    if (w.cal === '') w.cal = null;
    if (w.duration === '') w.duration = null;
    const day = R.getDay(s.date);
    if (s.idx == null) day.workouts.push(Object.assign({ id: R.uid('w') }, w));
    else day.workouts[s.idx] = w;
    R.save(); R.closeSheet(); R.render(); R.toast('Workout saved');
  };
  // Progressive overload: after each plan workout, look at what was lifted and decide per exercise:
  //  up   = every set reached the top of the rep range  -> add 2.5 kg next time
  //  down = reps fell below the bottom of the range       -> too heavy, drop 2.5 kg
  //  stay = in the range                                  -> same weight, aim for the top reps
  const topReps = (r) => { const nums = String(r || '').match(/\d+/g); return nums && !/sec|min/i.test(String(r)) ? +nums[nums.length - 1] : 0; };
  const bottomReps = (r) => { const nums = String(r || '').match(/\d+/g); return nums && !/sec|min/i.test(String(r)) ? +nums[0] : 0; };
  function updatePlanWeights(day, exercises, date) {
    if (!day || !day.items) return '';
    const up = [];
    exercises.forEach((ex) => {
      const item = day.items.find((x) => String(x.name).trim().toLowerCase() === ex.name.trim().toLowerCase());
      const done = ex.sets.filter((x) => x.weight !== '' && +x.weight > 0);
      if (!item || !done.length) return;
      const heavyLb = Math.max(...done.map((x) => +x.weight));
      const kg = Math.round(R.lbToKg(heavyLb) * 2) / 2; // nearest 0.5 kg
      // Typo guard: a jump of more than 50% over the plan's weight (e.g. 900 instead of 90) doesn't change the plan.
      const prevKg = +(item.next || item.kg || 0);
      if (prevKg > 0 && kg > prevKg * 1.5 + 10) { R.typoWarn = (R.typoWarn || []).concat(item.name + ' (' + kg + ' kg)'); return; }
      const atTop = done.filter((x) => +x.weight === heavyLb);
      const goal = topReps(item.reps);
      const hitAll = goal > 0 && atTop.length >= Math.min(+item.sets || 1, done.length) && atTop.every((x) => +x.reps >= goal);
      const low = bottomReps(item.reps);
      const avg = atTop.reduce((a, x) => a + (+x.reps || 0), 0) / atTop.length;
      const tooHeavy = !hitAll && low > 0 && avg < low && kg > 2.5;
      item.kg = kg;
      item.last = { kg, reps: atTop.map((x) => +x.reps || 0), date };
      item.advice = hitAll ? 'up' : tooHeavy ? 'down' : 'stay';
      item.next = hitAll ? Math.round((kg + 2.5) * 10) / 10 : tooHeavy ? Math.round((kg - 2.5) * 10) / 10 : kg;
      if (hitAll) up.push(item.name);
    });
    return up.slice(0, 2).join(', ') + (up.length > 2 ? ' +' + (up.length - 2) + ' more' : '');
  }

  A.wDelete = () => {
    const s = R.ui.sheet;
    R.getDay(s.date).workouts.splice(s.idx, 1);
    R.save(); R.closeSheet(); R.render();
  };
})(window.R = window.R || {});
