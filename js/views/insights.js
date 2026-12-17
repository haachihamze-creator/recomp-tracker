// Insights: productivity score for every area (nutrition, protein, hydration, activity, sleep, training, consistency),
// for today, the last 7 days or the last 30 days, with grades, trends and the one thing to focus on.
(function (R) {
  const A = R.actions;
  const clamp = (v) => Math.max(0, Math.min(1, v));

  function dayScores(key) {
    const d = R.peekDay(key);
    const T = R.state.targets;
    if (!d) return { nutrition: 0, protein: 0, hydration: 0, activity: 0, sleep: 0, trained: 0, active: R.activeOn(key) ? 1 : 0 };
    const t = R.dayTotals(d);
    const calT = R.calTarget(d);
    const cal = t.items ? clamp(1 - Math.abs(t.cal - calT) / (calT * 0.3)) : 0; // 100% on target, 0% when 30% off
    return {
      nutrition: cal,
      protein: t.items ? clamp(t.protein / T.protein) : 0,
      hydration: clamp(d.water / T.water),
      activity: clamp(d.steps / T.steps),
      sleep: d.sleep && d.sleep.h ? clamp(1 - Math.abs(d.sleep.h - T.sleep) / T.sleep) : 0,
      trained: d.workouts && d.workouts.length ? 1 : 0,
      active: R.activeOn(key) ? 1 : 0,
    };
  }

  // Scores (0–100) for a period ending on `end` (inclusive) of `len` days.
  function period(end, len) {
    const days = [];
    for (let i = len - 1; i >= 0; i--) days.push(R.addDays(end, -i));
    const rows = days.map(dayScores);
    const avg = (k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
    const planned = ((R.state.profile && R.state.profile.training && R.state.profile.training.days) || 4) * (len / 7);
    const workouts = rows.reduce((a, r) => a + r.trained, 0);
    const areas = {
      nutrition: avg('nutrition'), protein: avg('protein'), hydration: avg('hydration'),
      activity: avg('activity'), sleep: avg('sleep'),
      training: clamp(workouts / Math.max(1, planned)), consistency: avg('active'),
    };
    const pct = {};
    Object.keys(areas).forEach((k) => { pct[k] = Math.round(areas[k] * 100); });
    const vals = Object.values(pct);
    pct.overall = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    return { pct, rows, days, workouts };
  }

  const AREAS = [
    ['nutrition', '🎯', 'Calorie accuracy', 'Eat close to your calorie target. Log every meal, even snacks.'],
    ['protein', '💪', 'Protein', 'Add a protein to every meal: eggs, chicken, fish, Greek yogurt or beans.'],
    ['hydration', '💧', 'Hydration', 'Keep a bottle nearby and turn on water reminders.'],
    ['activity', '👟', 'Steps', 'Take a 10-minute walk after each meal.'],
    ['sleep', '😴', 'Sleep', 'Same bedtime every night, screens off 30 minutes before.'],
    ['training', '🏋️', 'Training', 'Follow your plan. Even a short session counts.'],
    ['consistency', '🔥', 'Consistency', 'Track something every day to keep your streak.'],
  ];
  const grade = (p) => (p >= 85 ? ['Excellent', 'g-a'] : p >= 70 ? ['Good', 'g-b'] : p >= 50 ? ['Fair', 'g-c'] : ['Needs work', 'g-d']);

  R.views.insights = function () {
    const len = R.ui.insLen || 7;
    const today = R.todayKey();
    const cur = period(today, len);
    const prev = period(R.addDays(today, -len), len);
    const weakest = AREAS.slice().sort((a, b) => cur.pct[a[0]] - cur.pct[b[0]])[0];
    const [g, gc] = grade(cur.pct.overall);
    const delta = cur.pct.overall - prev.pct.overall;
    const spark = (k) => len === 1 ? '' : `<div class="spark">${cur.rows.map((r) => {
      const v = k === 'training' ? r.trained : k === 'consistency' ? r.active : r[k];
      return `<i style="height:${Math.max(4, Math.round(v * 100))}%"></i>`;
    }).join('')}</div>`;
    return `
      <div class="seg" style="margin-bottom:12px">
        ${[[1, 'Today'], [7, '7 days'], [30, '30 days']].map(([n, l]) => `<button class="${len === n ? 'on' : ''}" data-act="insLen" data-v="${n}">${l}</button>`).join('')}
      </div>
      <div class="card ins-hero">
        <div class="score-ring">${R.ring(cur.pct.overall / 100, 'var(--yellow)', 132, 12)}
          <div class="ring-center"><div class="big num">${cur.pct.overall}</div><div class="lbl">Productivity</div></div></div>
        <div>
          <div class="grade ${gc}">${g}</div>
          <div class="small ${delta >= 0 ? 'up-good' : 'down-bad'}" style="margin-top:6px">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)} vs previous ${len === 1 ? 'day' : len + ' days'}</div>
          <div class="focus"><span class="eyebrow">Focus next</span><b>${weakest[1]} ${weakest[2]}</b><span class="small muted">${weakest[3]}</span></div>
        </div>
      </div>
      <div class="ins-grid">
        ${AREAS.map(([k, icon, label]) => {
          const p = cur.pct[k];
          const d = p - prev.pct[k];
          const [gl, gcl] = grade(p);
          return `<div class="card ins-card">
            <div class="row between"><span class="ins-label">${icon} ${label}</span><span class="grade sm ${gcl}">${gl}</span></div>
            <div class="row between" style="align-items:flex-end;margin-top:6px"><b class="ins-pct num">${p}<small>%</small></b>
              <span class="tiny ${d >= 0 ? 'up-good' : 'down-bad'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}</span></div>
            ${R.bar(p / 100, p >= 70 ? 'var(--accent)' : p >= 50 ? 'var(--yellow)' : 'var(--danger)')}
            ${spark(k)}
          </div>`;
        }).join('')}
      </div>
      <p class="tiny muted" style="margin:6px 4px 0">${len === 1 ? 'Today so far.' : `Average of the last ${len} days, including days you didn't track.`} Training compares workouts with the ${(R.state.profile.training && R.state.profile.training.days) || 4} days a week in your plan.</p>`;
  };
  A.insLen = (el) => { R.ui.insLen = +el.dataset.v; R.render(); };
  R.productivity = (len) => period(R.todayKey(), len || 7).pct;
})(window.R = window.R || {});
