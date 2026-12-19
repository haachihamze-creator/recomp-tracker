// Customizable workout plans built from the person's goal, days per week, level and equipment.
(function (R) {
  const A = R.actions;

  // Exercise library: [gym, home (dumbbells), bodyweight]
  const LIB = {
    squat: ['Barbell back squat', 'Goblet squat', 'Bodyweight squat'],
    squat2: ['Leg press', 'Dumbbell split squat', 'Bulgarian split squat'],
    hinge: ['Romanian deadlift', 'Dumbbell Romanian deadlift', 'Single-leg hip hinge'],
    deadlift: ['Deadlift', 'Dumbbell deadlift', 'Glute bridge'],
    hpush: ['Barbell bench press', 'Dumbbell floor press', 'Push-up'],
    hpush2: ['Incline dumbbell press', 'Incline dumbbell press (bench or floor)', 'Decline push-up'],
    vpush: ['Overhead press', 'Dumbbell shoulder press', 'Pike push-up'],
    hpull: ['Barbell row', 'One-arm dumbbell row', 'Inverted row (under a sturdy table)'],
    hpull2: ['Seated cable row', 'Chest-supported dumbbell row', 'Towel row (door anchor)'],
    vpull: ['Lat pulldown / pull-up', 'Pull-up or band pulldown', 'Pull-up (door bar) or negatives'],
    lunge: ['Walking lunge', 'Dumbbell walking lunge', 'Reverse lunge'],
    glute: ['Hip thrust', 'Dumbbell hip thrust', 'Single-leg glute bridge'],
    legcurl: ['Lying leg curl', 'Dumbbell hamstring curl', 'Sliding leg curl (towel)'],
    calves: ['Standing calf raise', 'Dumbbell calf raise', 'Single-leg calf raise'],
    lateral: ['Cable lateral raise', 'Dumbbell lateral raise', 'Wall handstand hold'],
    rear: ['Face pull', 'Dumbbell rear-delt fly', 'Prone Y-T-W raise'],
    biceps: ['Barbell curl', 'Dumbbell curl', 'Chin-up (slow lowering)'],
    triceps: ['Tricep rope pushdown', 'Overhead dumbbell extension', 'Bench dip'],
    core: ['Cable crunch', 'Dead bug', 'Plank'],
    core2: ['Hanging leg raise', 'Russian twist', 'Side plank'],
    carry: ["Farmer's carry", "Dumbbell farmer's carry", 'Bear crawl'],
    power: ['Kettlebell swing', 'Dumbbell swing', 'Broad jump'],
    jump: ['Box jump', 'Box jump (sturdy step)', 'Squat jump'],
    medball: ['Med ball slam', 'Med ball or dumbbell slam', 'Explosive push-up'],
  };
  const PLACE_IDX = { gym: 0, home: 1, bw: 2 };
  R.PLACES = { gym: 'Gym', home: 'Home (dumbbells)', bw: 'Bodyweight only' };
  R.LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

  // Sets, reps, rest per role and goal.
  const SCHEME = {
    bulk: { power: [3, '3–5', '2 min'], main: [4, '5–6', '2–3 min'], acc: [3, '8–12', '90 sec'], arm: [3, '10–15', '60 sec'], core: [3, '12–15', '45 sec'] },
    recomp: { power: [3, '5', '90 sec'], main: [4, '6–8', '2 min'], acc: [3, '10–12', '75 sec'], arm: [3, '12–15', '60 sec'], core: [3, '15', '45 sec'] },
    cut: { power: [3, '8', '60 sec'], main: [3, '6–8', '2 min'], acc: [3, '12–15', '45–60 sec'], arm: [2, '15', '45 sec'], core: [3, '15–20', '30 sec'] },
    maintain: { power: [3, '5', '90 sec'], main: [3, '8–10', '90 sec'], acc: [3, '10–12', '60 sec'], arm: [2, '12–15', '60 sec'], core: [3, '15', '45 sec'] },
    performance: { power: [4, '3–5', '2 min'], main: [4, '3–5', '2–3 min'], acc: [3, '8–10', '90 sec'], arm: [3, '10–12', '60 sec'], core: [3, '10–12', '45 sec'] },
  };

  // Day templates: [pattern, role] or ['@', name, sets, reps, rest]
  const T = {
    FB_A: ['Full body A', [['squat', 'main'], ['hpush', 'main'], ['hpull', 'main'], ['hinge', 'acc'], ['lateral', 'acc'], ['core', 'core']]],
    FB_B: ['Full body B', [['deadlift', 'main'], ['vpush', 'main'], ['vpull', 'main'], ['lunge', 'acc'], ['hpush2', 'acc'], ['core2', 'core']]],
    FB_C: ['Full body C', [['squat2', 'main'], ['hpush2', 'main'], ['hpull2', 'main'], ['glute', 'acc'], ['biceps', 'arm'], ['triceps', 'arm'], ['carry', 'core']]],
    UP_A: ['Upper A', [['hpush', 'main'], ['hpull', 'main'], ['vpush', 'acc'], ['vpull', 'acc'], ['lateral', 'acc'], ['biceps', 'arm'], ['triceps', 'arm']]],
    LO_A: ['Lower A', [['squat', 'main'], ['hinge', 'main'], ['lunge', 'acc'], ['legcurl', 'acc'], ['calves', 'acc'], ['core', 'core']]],
    UP_B: ['Upper B', [['vpush', 'main'], ['vpull', 'main'], ['hpush2', 'acc'], ['hpull2', 'acc'], ['rear', 'acc'], ['biceps', 'arm'], ['triceps', 'arm']]],
    LO_B: ['Lower B', [['deadlift', 'main'], ['squat2', 'main'], ['glute', 'acc'], ['legcurl', 'acc'], ['calves', 'acc'], ['core2', 'core']]],
    PUSH: ['Push', [['hpush', 'main'], ['vpush', 'main'], ['hpush2', 'acc'], ['lateral', 'acc'], ['triceps', 'arm'], ['core', 'core']]],
    PULL: ['Pull', [['deadlift', 'main'], ['vpull', 'main'], ['hpull', 'acc'], ['rear', 'acc'], ['biceps', 'arm'], ['core2', 'core']]],
    LEGS: ['Legs', [['squat', 'main'], ['hinge', 'acc'], ['lunge', 'acc'], ['legcurl', 'acc'], ['calves', 'acc'], ['core', 'core']]],
    PUSH_B: ['Push B', [['vpush', 'main'], ['hpush2', 'main'], ['hpush', 'acc'], ['lateral', 'acc'], ['triceps', 'arm'], ['core2', 'core']]],
    PULL_B: ['Pull B', [['hpull', 'main'], ['vpull', 'main'], ['hpull2', 'acc'], ['rear', 'acc'], ['biceps', 'arm'], ['carry', 'core']]],
    LEGS_B: ['Legs B', [['deadlift', 'main'], ['squat2', 'acc'], ['glute', 'acc'], ['legcurl', 'acc'], ['calves', 'acc'], ['core2', 'core']]],
    ATH_1: ['Speed & lower-body power', [['jump', 'power'], ['power', 'power'], ['squat', 'main'], ['hinge', 'acc'], ['lunge', 'acc'], ['core', 'core']]],
    ATH_2: ['Upper-body strength', [['medball', 'power'], ['hpush', 'main'], ['hpull', 'main'], ['vpush', 'acc'], ['vpull', 'acc'], ['rear', 'acc'], ['core2', 'core']]],
    ATH_3: ['Agility & conditioning', [['@', 'Agility ladder drills', 4, '30 sec', '30 sec'], ['@', '5-10-5 cone shuttle', 6, '1', '60 sec'], ['@', 'Lateral bounds', 3, '6 each side', '60 sec'], ['@', 'Burpees', 3, '10', '45 sec'], ['@', 'Mountain climbers', 3, '30 sec', '30 sec'], ['core', 'core']]],
    ATH_4: ['Lower-body strength', [['deadlift', 'main'], ['squat2', 'main'], ['glute', 'acc'], ['legcurl', 'acc'], ['calves', 'acc'], ['carry', 'core']]],
    ATH_5: ['Upper power & core', [['medball', 'power'], ['vpush', 'main'], ['vpull', 'main'], ['hpush2', 'acc'], ['hpull2', 'acc'], ['core', 'core'], ['core2', 'core']]],
    ATH_6: ['Speed endurance & mobility', [['@', 'Sprint intervals (60 m)', 8, '1', '90 sec walk back'], ['@', 'Skater jumps', 3, '10 each side', '45 sec'], ['@', 'Jump rope', 4, '60 sec', '30 sec'], ['@', 'Copenhagen plank', 3, '20 sec each side', '30 sec'], ['@', 'World’s greatest stretch', 2, '5 each side', '—']]],
  };
  const SPLITS = {
    std: { 3: ['FB_A', 'FB_B', 'FB_C'], 4: ['UP_A', 'LO_A', 'UP_B', 'LO_B'], 5: ['UP_A', 'LO_A', 'PUSH', 'PULL', 'LEGS'], 6: ['PUSH', 'PULL', 'LEGS', 'PUSH_B', 'PULL_B', 'LEGS_B'] },
    ath: { 3: ['ATH_1', 'ATH_2', 'ATH_3'], 4: ['ATH_1', 'ATH_2', 'ATH_3', 'ATH_4'], 5: ['ATH_1', 'ATH_2', 'ATH_3', 'ATH_4', 'ATH_5'], 6: ['ATH_1', 'ATH_2', 'ATH_3', 'ATH_4', 'ATH_5', 'ATH_6'] },
  };

  const WARMUP = '5 min easy cardio, then dynamic warm-up (leg swings, arm circles, hip openers). Do 2 light warm-up sets before your first lift.';
  const STRETCH = {
    bulk: 'Stretch 10 min: hip flexors, hamstrings, quads, chest (doorway) and lats. Hold each 30–45 sec.',
    recomp: 'Cool-down 8 min: stretch hips, hamstrings, chest and shoulders.',
    cut: 'Cool-down 8 min: easy walk, then stretch hips, hamstrings and chest.',
    maintain: 'Cool-down 8 min of stretching.',
    performance: 'Mobility 15 min: hips (90/90), ankles, thoracic rotations, hamstrings. Foam roll legs.',
  };
  function finisher(goal, i) {
    if (goal === 'cut') return i % 2 === 0 ? 'Finisher: 12–15 min HIIT, 40 sec hard / 20 sec easy (bike, rower or sprints)' : 'Finisher: 25–30 min incline walk (steady, can still talk)';
    if (goal === 'recomp') return i % 2 === 0 ? 'Finisher: 10 min HIIT, 30 sec hard / 30 sec easy' : 'Finisher: 15–20 min incline walk';
    if (goal === 'maintain') return 'Optional: 10–15 min easy cardio';
    if (goal === 'bulk') return '';
    return ['Sprints: 6–8 × 30 m at full speed, walk back to recover', 'Conditioning: 10 min bike or rower, 20 sec hard / 40 sec easy', 'Tempo runs: 6 × 100 m at 70% speed', 'Hill or stair sprints: 6 × 15 sec', 'Circuit: 15 min of jump rope, burpees and mountain climbers', 'Easy 10 min jog to finish'][i % 6];
  }
  const SUMMARY = {
    recomp: ['Lift heavy for 6–8 reps on main lifts to build muscle, with higher reps on accessories.', 'Short HIIT or incline walks after lifting burn extra fat without hurting recovery.', 'Aim for 8,000–10,000 steps a day and hit your protein target every day.'],
    cut: ['Keep lifting heavy on the main lifts so you keep (and build) muscle while losing fat.', 'Accessories use higher reps and short rests to burn more calories.', 'HIIT and incline walks after lifting, plus 10,000+ steps a day.'],
    bulk: ['Heavy compound lifts (5–6 reps) build strength and size.', 'Accessories in the 8–15 rep range add muscle, plus arm and core work.', 'Stretch after every session; keep cardio light (2 × 20–30 min easy walks a week).'],
    maintain: ['Balanced strength work in moderate rep ranges.', 'Some easy cardio to keep your heart fit.', 'Stay consistent and enjoy it.'],
    performance: ['Power first: jumps, throws and swings while you are fresh.', 'Heavy strength work (3–5 reps) for force, then accessories.', 'Sprints, agility and conditioning every session, plus 15 min of mobility.'],
  };
  const PROGRESSION = {
    bulk: 'When you hit the top of the rep range on every set, add weight next time (about 5 lb / 2.5 kg).',
    recomp: 'Add weight or one rep each week. If you can do more reps than the range, go heavier.',
    cut: 'Try to keep the same weights on your main lifts. Holding strength while dieting means you are keeping muscle.',
    maintain: 'Add a little weight or a rep when sets feel easy.',
    performance: 'Move fast on power work and stop before you slow down. Add weight to strength lifts every 1–2 weeks.',
  };

  R.buildProgram = function (goal, days, level, place) {
    goal = SCHEME[goal] ? goal : 'recomp';
    days = Math.max(3, Math.min(6, +days || 4));
    const idx = PLACE_IDX[place] != null ? PLACE_IDX[place] : 0;
    const split = (goal === 'performance' ? SPLITS.ath : SPLITS.std)[days];
    const sc = SCHEME[goal];
    const week = split.map((key, i) => {
      const [name, items] = T[key];
      return {
        name: 'Day ' + (i + 1) + ' · ' + name,
        warmup: WARMUP,
        items: items.map((t) => {
          if (t[0] === '@') return { name: t[1], sets: t[2], reps: t[3], rest: t[4] };
          const [pattern, role] = t;
          let [sets, reps, rest] = sc[role];
          if (level === 'beginner') sets = Math.max(2, sets - 1);
          if (level === 'advanced' && (role === 'main' || role === 'acc')) sets += 1;
          if (place === 'bw' && (role === 'main' || role === 'acc')) reps = goal === 'cut' ? '15–20' : '10–15';
          return { name: LIB[pattern][idx], sets, reps, rest };
        }),
        finisher: finisher(goal, i),
        stretch: STRETCH[goal],
      };
    });
    return { goal, days, level, place, created: Date.now(), lastDone: -1, week, summary: SUMMARY[goal], progression: PROGRESSION[goal] };
  };

  R.nextProgramDay = function () {
    const p = R.state.program;
    if (!p || !p.week.length) return -1;
    return (p.lastDone + 1) % p.week.length;
  };

  // ================= View =================
  function builderHtml(p) {
    const prof = R.state.profile;
    const tr = prof.training || { days: 4, level: 'beginner', place: 'gym' };
    const d = R.ui.progDraft || { goal: p ? p.goal : prof.goal, days: p ? p.days : tr.days, level: p ? p.level : tr.level, place: p ? p.place : tr.place };
    R.ui.progDraft = d;
    const chips = (key, opts) => Object.entries(opts).map(([k, l]) => `<button class="chip ${String(d[key]) === String(k) ? 'on' : ''}" data-act="progPick" data-k="${key}" data-v="${k}">${l}</button>`).join('');
    return `<div class="card">
      <div class="card-head"><h3>${p ? 'Change your plan' : 'Build your workout plan'}</h3></div>
      <div class="label">Goal</div><div class="chips" style="margin:6px 0 4px">${chips('goal', Object.fromEntries(Object.entries(R.GOALS).map(([k, v]) => [k, v.label])))}</div>
      <div class="tiny muted" style="margin-bottom:12px">${R.GOALS[d.goal].desc}</div>
      <div class="label">Training days per week</div><div class="chips" style="margin:6px 0 12px">${chips('days', { 3: '3 days', 4: '4 days', 5: '5 days', 6: '6 days' })}</div>
      <div class="label">Experience</div><div class="chips" style="margin:6px 0 12px">${chips('level', R.LEVELS)}</div>
      <div class="label">Where you train</div><div class="chips" style="margin:6px 0 14px">${chips('place', R.PLACES)}</div>
      <div class="row wrap">
        <button class="btn primary" data-act="progBuild">${p ? 'Rebuild plan' : 'Build my plan'}</button>
        ${p ? '<button class="btn ghost" data-act="progCancel">Cancel</button>' : ''}
      </div>
      ${p ? '<p class="tiny muted" style="margin-bottom:0">Rebuilding replaces your current plan and any edits you made to it.</p>' : ''}
    </div>`;
  }

  R.views.program = function () {
    const p = R.state.program;
    if (!p || R.ui.progEditing) return builderHtml(p);
    const next = R.nextProgramDay();
    const head = `<div class="card">
      <div class="row between wrap" style="gap:10px">
        <div><h2>${R.GOALS[p.goal].label} plan</h2><div class="small muted">${p.days} days a week · ${R.LEVELS[p.level]} · ${R.PLACES[p.place]}</div></div>
        <button class="btn" data-act="progChange">⚙ Change plan</button>
      </div>
      <ul class="small" style="margin:12px 0 0;padding-left:18px">${p.summary.map((x) => `<li>${R.esc(x)}</li>`).join('')}</ul>
      <p class="small muted" style="margin:10px 0 0"><b>Progression:</b> ${R.esc(p.progression)}</p>
      <p class="small muted" style="margin:6px 0 0"><b>Rest days:</b> walk 8–10k steps and stretch 10 min.</p>
    </div>`;
    const days = p.week.map((d, i) => `<div class="card ${i === next ? 'next-day' : ''}">
        <div class="card-head" style="align-items:flex-start">
          <div style="min-width:0"><h3>${R.esc(d.name)}</h3>${i === next ? '<span class="badge" style="margin-top:4px">Next up</span>' : ''}</div>
          <div class="row" style="gap:6px;flex:none">
            <button class="btn sm ghost" data-act="progEditDay" data-i="${i}">✎ Edit</button>
            <button class="btn sm primary" data-act="progStart" data-i="${i}">▶ Start</button>
          </div>
        </div>
        <div class="tiny muted" style="margin-bottom:8px">🔥 Warm-up: ${R.esc(d.warmup)}</div>
        <div class="list">${d.items.map((x) => `<div class="item"><div class="grow"><div class="name" style="white-space:normal">${R.esc(x.name)}</div><div class="sub">Rest ${R.esc(x.rest || '—')}${x.last ? ` · Last: ${R.esc(R.fmtKg(x.last.kg))} × ${R.esc(x.last.reps.join(', '))}` : ''}</div>${adviceHtml(x)}</div><div class="num" style="font-weight:700;white-space:nowrap;text-align:right">${R.esc(String(x.sets))} × ${R.esc(String(x.reps))}${planKg(x) ? `<div class="kg-chip">${R.esc(R.fmtKg(planKg(x)))}</div>` : ''}</div>${R.hasDemo(x.name) ? R.demoBtn(x.name) : ''}</div>`).join('')}</div>
        ${d.finisher ? `<div class="small" style="margin-top:10px">🏃 ${R.esc(d.finisher)}</div>` : ''}
        ${d.stretch ? `<div class="small muted" style="margin-top:6px">🧘 ${R.esc(d.stretch)}</div>` : ''}
      </div>`).join('');
    return head + `<div class="grid2">${days}</div>`;
  };

  A.progPick = (el) => { R.ui.progDraft[el.dataset.k] = el.dataset.k === 'days' ? +el.dataset.v : el.dataset.v; R.render(); };
  A.progChange = () => { R.ui.progEditing = true; R.ui.progDraft = null; R.render(); };
  A.progCancel = () => { R.ui.progEditing = false; R.ui.progDraft = null; R.render(); };
  A.progBuild = () => {
    const d = R.ui.progDraft;
    const go = () => {
      R.state.program = R.buildProgram(d.goal, d.days, d.level, d.place);
      R.state.profile.training = { days: d.days, level: d.level, place: d.place };
      R.ui.progEditing = false; R.ui.progDraft = null;
      R.save(); R.render(); window.scrollTo({ top: 0 });
      R.toast('Your ' + R.GOALS[d.goal].label + ' plan is ready');
    };
    if (R.state.program) R.confirmSheet('Rebuild your plan?', 'This replaces your current plan and any edits you made to it.', 'Rebuild', go);
    else go();
  };

  // What to do next time, from the last logged session of this exercise.
  function adviceHtml(x) {
    if (!x.last || !x.advice) return '';
    const top = (String(x.reps).match(/\d+/g) || []).pop();
    if (x.advice === 'up') return `<div class="kg-advice up">↑ You hit every rep. Add 2.5 kg: use ${R.esc(R.fmtKg(x.next))}</div>`;
    if (x.advice === 'down') return `<div class="kg-advice down">↓ Too heavy for ${R.esc(String(x.reps))} reps. Drop to ${R.esc(R.fmtKg(x.next))}</div>`;
    return `<div class="kg-advice stay">→ Stay at ${R.esc(R.fmtKg(x.next))}${top ? ` until you get ${R.esc(top)} reps on every set` : ''}, then add weight</div>`;
  }

  // Weight to use for a plan exercise (kg): the suggested next weight, else the last one set.
  function planKg(x) { const v = +(x.next || x.kg || 0); return v > 0 ? v : 0; }

  // Start a day: opens the workout log with the exercises filled in.
  A.progStart = (el) => {
    const i = +el.dataset.i;
    const d = R.state.program.week[i];
    const firstNum = (r) => { const m = String(r).match(/^\d+/); return m && !/sec|min/i.test(String(r)) ? +m[0] : ''; };
    R.openSheet({
      type: 'workout', date: R.ui.date, idx: null, programDay: i,
      w: {
        type: 'Gym', duration: '', cal: '', notes: d.name,
        exercises: d.items.map((x) => ({ name: x.name, sets: Array.from({ length: Math.max(1, Math.min(10, +x.sets || 3)) }, () => ({ reps: firstNum(x.reps), weight: planKg(x) || '' })) })),
      },
    });
  };

  // ---------- Edit a day ----------
  A.progEditDay = (el) => {
    const i = +el.dataset.i;
    R.openSheet({ type: 'progDay', i, d: JSON.parse(JSON.stringify(R.state.program.week[i])) });
  };
  R.sheets.progDay = (s) => {
    if (s.pick) return R.exPickerHtml(s);
    const d = s.d;
    return `${R.sheetHead('Edit day', 'Change exercises, sets, reps and rest')}
      <div class="field"><label>Day name</label><input type="text" value="${R.esc(d.name)}" data-change="pdField" data-f="name" /></div>
      <div class="stack" style="margin-top:12px;gap:10px">${d.items.map((x, j) => `<div class="ex">
          <div class="row"><input type="text" value="${R.esc(x.name)}" aria-label="Exercise name" data-change="pdItem" data-j="${j}" data-f="name" /><button class="btn sm ghost" data-act="exSwap" data-j="${j}" aria-label="Swap for another exercise">⇄ Swap</button><button class="btn sm ghost" data-act="pdRemove" data-j="${j}" aria-label="Remove exercise">✕</button></div>
          <div class="form-grid three" style="margin-top:8px">
            <div class="field"><label>Sets</label><input type="number" inputmode="numeric" min="1" max="10" value="${R.esc(String(x.sets))}" data-change="pdItem" data-j="${j}" data-f="sets" /></div>
            <div class="field"><label>Reps</label><input type="text" value="${R.esc(String(x.reps))}" data-change="pdItem" data-j="${j}" data-f="reps" /></div>
            <div class="field"><label>Weight (kg)</label><input type="number" inputmode="decimal" min="0" step="0.5" placeholder="—" value="${planKg(x) || ''}" data-change="pdItem" data-j="${j}" data-f="kg" /></div>
          </div>
          <div class="kg-adjust"><span class="tiny muted">Too heavy or too light?</span><button class="btn sm ghost" data-act="pdKgStep" data-j="${j}" data-d="-2.5" aria-label="Lower by 2.5 kg">−2.5 kg</button><button class="btn sm ghost" data-act="pdKgStep" data-j="${j}" data-d="2.5" aria-label="Raise by 2.5 kg">+2.5 kg</button></div>
          <div class="field" style="margin-top:8px"><label>Rest</label><input type="text" value="${R.esc(x.rest || '')}" data-change="pdItem" data-j="${j}" data-f="rest" /></div>
          ${x.last ? `<div class="tiny muted" style="margin-top:6px">Last time: ${R.esc(R.fmtKg(x.last.kg))} × ${R.esc(x.last.reps.join(', '))}</div>${adviceHtml(x)}` : ''}
          <div class="row" style="gap:6px;margin-top:6px">
            <button class="btn sm ghost" data-act="pdMove" data-j="${j}" data-d="-1" ${j === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
            <button class="btn sm ghost" data-act="pdMove" data-j="${j}" data-d="1" ${j === d.items.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
          </div>
        </div>`).join('')}</div>
      <button class="btn block exp-open" style="margin-top:10px" data-act="exPickAdd">🔍 Search & add exercise</button>
      <div class="field" style="margin-top:12px"><label>Cardio / finisher</label><input type="text" value="${R.esc(d.finisher || '')}" data-change="pdField" data-f="finisher" placeholder="optional" /></div>
      <div class="field" style="margin-top:10px"><label>Stretch / cool-down</label><input type="text" value="${R.esc(d.stretch || '')}" data-change="pdField" data-f="stretch" placeholder="optional" /></div>
      <div class="row" style="margin-top:16px"><span class="spacer"></span><button class="btn ghost" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="pdSave">Save day</button></div>`;
  };
  A.pdField = (el) => { R.ui.sheet.d[el.dataset.f] = el.value; };
  A.pdItem = (el) => {
    const x = R.ui.sheet.d.items[+el.dataset.j];
    const f = el.dataset.f;
    if (f === 'kg') {
      const v = parseFloat(el.value);
      x.kg = isFinite(v) && v > 0 ? Math.round(Math.min(v, 1000) * 10) / 10 : '';
      x.next = x.kg; // typed by hand: that is the target now
      x.advice = null;
      return;
    }
    x[f] = f === 'sets' ? Math.max(1, Math.min(10, parseInt(el.value, 10) || 1)) : el.value;
  };
  // Quick weight change for a plan exercise (never below 0).
  A.pdKgStep = (el) => {
    const x = R.ui.sheet.d.items[+el.dataset.j];
    const v = Math.max(0, Math.round((planKg(x) + +el.dataset.d) * 10) / 10);
    x.kg = v || '';
    x.next = x.kg;
    x.advice = null;
    R.renderSheet();
  };
  A.pdRemove = (el) => { R.ui.sheet.d.items.splice(+el.dataset.j, 1); R.renderSheet(); };
  A.pdAdd = () => { R.ui.sheet.d.items.push({ name: 'New exercise', sets: 3, reps: '10', rest: '60 sec' }); R.renderSheet(); };
  A.pdMove = (el) => {
    const items = R.ui.sheet.d.items;
    const j = +el.dataset.j, k = j + +el.dataset.d;
    if (k < 0 || k >= items.length) return;
    [items[j], items[k]] = [items[k], items[j]];
    R.renderSheet();
  };
  A.pdSave = () => {
    const active = document.activeElement;
    if (active && active.dataset && active.dataset.change && A[active.dataset.change]) A[active.dataset.change](active);
    const s = R.ui.sheet;
    s.d.items = s.d.items.filter((x) => String(x.name).trim());
    R.state.program.week[s.i] = s.d;
    R.save(); R.closeSheet(); R.render(); R.toast('Day saved');
  };
})(window.R = window.R || {});
