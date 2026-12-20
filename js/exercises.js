// Exercise library + search picker, used when editing a plan day and when logging a workout.
// Each entry: [name, muscle group, where] where: g = gym, h = home with dumbbells/bands, b = no equipment.
(function (R) {
  const A = R.actions;

  const LIST = [
    // ---- Chest ----
    ['Barbell bench press', 'Chest', 'g'], ['Incline barbell bench press', 'Chest', 'g'], ['Decline bench press', 'Chest', 'g'],
    ['Dumbbell bench press', 'Chest', 'gh'], ['Incline dumbbell press', 'Chest', 'gh'], ['Dumbbell floor press', 'Chest', 'h'],
    ['Dumbbell fly', 'Chest', 'gh'], ['Cable fly', 'Chest', 'g'], ['Low-to-high cable fly', 'Chest', 'g'], ['Pec deck', 'Chest', 'g'],
    ['Machine chest press', 'Chest', 'g'], ['Smith machine bench press', 'Chest', 'g'], ['Chest dip', 'Chest', 'g'],
    ['Push-up', 'Chest', 'bh'], ['Incline push-up', 'Chest', 'bh'], ['Decline push-up', 'Chest', 'bh'], ['Wide push-up', 'Chest', 'bh'],
    ['Diamond push-up', 'Chest', 'bh'], ['Explosive push-up', 'Chest', 'bh'], ['Band chest press', 'Chest', 'h'],
    // ---- Back ----
    ['Deadlift', 'Back', 'g'], ['Barbell row', 'Back', 'g'], ['Pendlay row', 'Back', 'g'], ['T-bar row', 'Back', 'g'],
    ['Seated cable row', 'Back', 'g'], ['Lat pulldown', 'Back', 'g'], ['Close-grip lat pulldown', 'Back', 'g'], ['Straight-arm pulldown', 'Back', 'g'],
    ['Machine row', 'Back', 'g'], ['Assisted pull-up', 'Back', 'g'], ['Pull-up', 'Back', 'gbh'], ['Chin-up', 'Back', 'gbh'],
    ['One-arm dumbbell row', 'Back', 'gh'], ['Chest-supported dumbbell row', 'Back', 'gh'], ['Dumbbell pullover', 'Back', 'gh'],
    ['Renegade row', 'Back', 'h'], ['Band row', 'Back', 'h'], ['Band pulldown', 'Back', 'h'], ['Inverted row', 'Back', 'gb'],
    ['Towel row (door anchor)', 'Back', 'b'], ['Superman hold', 'Back', 'b'], ['Back extension', 'Back', 'g'], ['Good morning', 'Back', 'g'],
    // ---- Shoulders ----
    ['Overhead press', 'Shoulders', 'g'], ['Seated dumbbell shoulder press', 'Shoulders', 'gh'], ['Dumbbell shoulder press', 'Shoulders', 'gh'],
    ['Arnold press', 'Shoulders', 'gh'], ['Machine shoulder press', 'Shoulders', 'g'], ['Landmine press', 'Shoulders', 'g'],
    ['Dumbbell lateral raise', 'Shoulders', 'gh'], ['Cable lateral raise', 'Shoulders', 'g'], ['Machine lateral raise', 'Shoulders', 'g'],
    ['Dumbbell front raise', 'Shoulders', 'gh'], ['Dumbbell rear-delt fly', 'Shoulders', 'gh'], ['Reverse pec deck', 'Shoulders', 'g'],
    ['Face pull', 'Shoulders', 'g'], ['Band face pull', 'Shoulders', 'h'], ['Upright row', 'Shoulders', 'gh'], ['Barbell shrug', 'Shoulders', 'g'],
    ['Dumbbell shrug', 'Shoulders', 'gh'], ['Pike push-up', 'Shoulders', 'b'], ['Wall handstand hold', 'Shoulders', 'b'], ['Prone Y-T-W raise', 'Shoulders', 'bh'],
    // ---- Arms ----
    ['Barbell curl', 'Arms', 'g'], ['EZ-bar curl', 'Arms', 'g'], ['Dumbbell curl', 'Arms', 'gh'], ['Hammer curl', 'Arms', 'gh'],
    ['Incline dumbbell curl', 'Arms', 'gh'], ['Concentration curl', 'Arms', 'gh'], ['Preacher curl', 'Arms', 'g'], ['Cable curl', 'Arms', 'g'],
    ['Band curl', 'Arms', 'h'], ['Tricep rope pushdown', 'Arms', 'g'], ['Tricep bar pushdown', 'Arms', 'g'], ['Overhead cable extension', 'Arms', 'g'],
    ['Overhead dumbbell extension', 'Arms', 'gh'], ['Skull crusher', 'Arms', 'gh'], ['Close-grip bench press', 'Arms', 'g'],
    ['Dumbbell kickback', 'Arms', 'gh'], ['Dips', 'Arms', 'g'], ['Bench dip', 'Arms', 'bh'], ['Wrist curl', 'Arms', 'gh'],
    // ---- Legs ----
    ['Barbell back squat', 'Legs', 'g'], ['Front squat', 'Legs', 'g'], ['Hack squat', 'Legs', 'g'], ['Smith machine squat', 'Legs', 'g'],
    ['Leg press', 'Legs', 'g'], ['Leg extension', 'Legs', 'g'], ['Lying leg curl', 'Legs', 'g'], ['Seated leg curl', 'Legs', 'g'],
    ['Romanian deadlift', 'Legs', 'g'], ['Dumbbell Romanian deadlift', 'Legs', 'gh'], ['Dumbbell deadlift', 'Legs', 'h'],
    ['Goblet squat', 'Legs', 'gh'], ['Dumbbell split squat', 'Legs', 'gh'], ['Bulgarian split squat', 'Legs', 'gbh'], ['Step-up', 'Legs', 'gh'],
    ['Walking lunge', 'Legs', 'gb'], ['Dumbbell walking lunge', 'Legs', 'gh'], ['Reverse lunge', 'Legs', 'bh'], ['Lateral lunge', 'Legs', 'bh'],
    ['Bodyweight squat', 'Legs', 'b'], ['Wall sit', 'Legs', 'b'], ['Single-leg hip hinge', 'Legs', 'bh'], ['Dumbbell hamstring curl', 'Legs', 'h'],
    ['Sliding leg curl (towel)', 'Legs', 'b'], ['Nordic curl', 'Legs', 'gb'], ['Standing calf raise', 'Legs', 'g'], ['Seated calf raise', 'Legs', 'g'],
    ['Dumbbell calf raise', 'Legs', 'h'], ['Single-leg calf raise', 'Legs', 'b'], ['Pistol squat', 'Legs', 'b'],
    // ---- Glutes ----
    ['Hip thrust', 'Glutes', 'g'], ['Dumbbell hip thrust', 'Glutes', 'h'], ['Glute bridge', 'Glutes', 'bh'], ['Single-leg glute bridge', 'Glutes', 'b'],
    ['Cable kickback', 'Glutes', 'g'], ['Hip abduction machine', 'Glutes', 'g'], ['Band side walk', 'Glutes', 'h'], ['Donkey kick', 'Glutes', 'b'],
    ['Fire hydrant', 'Glutes', 'b'], ['Sumo deadlift', 'Glutes', 'g'], ['Sumo goblet squat', 'Glutes', 'h'],
    // ---- Core ----
    ['Plank', 'Core', 'b'], ['Side plank', 'Core', 'b'], ['Dead bug', 'Core', 'b'], ['Crunch', 'Core', 'b'], ['Bicycle crunch', 'Core', 'b'],
    ['Leg raise', 'Core', 'b'], ['Hanging leg raise', 'Core', 'g'], ['Hanging knee raise', 'Core', 'g'], ['Cable crunch', 'Core', 'g'],
    ['Ab wheel rollout', 'Core', 'gh'], ['Russian twist', 'Core', 'bh'], ['Mountain climbers', 'Core', 'b'], ['Hollow hold', 'Core', 'b'],
    ['Pallof press', 'Core', 'g'], ['Woodchopper', 'Core', 'g'], ['Copenhagen plank', 'Core', 'b'], ['V-up', 'Core', 'b'], ['Flutter kicks', 'Core', 'b'],
    // ---- Full body, power & cardio ----
    ["Farmer's carry", 'Full body & cardio', 'g'], ["Dumbbell farmer's carry", 'Full body & cardio', 'h'], ['Kettlebell swing', 'Full body & cardio', 'g'],
    ['Dumbbell swing', 'Full body & cardio', 'h'], ['Dumbbell thruster', 'Full body & cardio', 'gh'], ['Clean and press', 'Full body & cardio', 'g'],
    ['Power clean', 'Full body & cardio', 'g'], ['Med ball slam', 'Full body & cardio', 'g'], ['Box jump', 'Full body & cardio', 'g'],
    ['Squat jump', 'Full body & cardio', 'b'], ['Broad jump', 'Full body & cardio', 'b'], ['Burpees', 'Full body & cardio', 'b'],
    ['Jumping jacks', 'Full body & cardio', 'b'], ['High knees', 'Full body & cardio', 'b'], ['Bear crawl', 'Full body & cardio', 'b'],
    ['Lateral bounds', 'Full body & cardio', 'b'], ['Skater jumps', 'Full body & cardio', 'b'], ['Jump rope', 'Full body & cardio', 'h'],
    ['Agility ladder drills', 'Full body & cardio', 'h'], ['5-10-5 cone shuttle', 'Full body & cardio', 'b'], ['Sprint intervals (60 m)', 'Full body & cardio', 'b'],
    ['Treadmill run', 'Full body & cardio', 'g'], ['Incline treadmill walk', 'Full body & cardio', 'g'], ['Stationary bike', 'Full body & cardio', 'g'],
    ['Rowing machine', 'Full body & cardio', 'g'], ['Stair climber', 'Full body & cardio', 'g'], ['Elliptical', 'Full body & cardio', 'g'],
    ['Battle ropes', 'Full body & cardio', 'g'], ['Sled push', 'Full body & cardio', 'g'], ['Brisk walk', 'Full body & cardio', 'b'], ['Running', 'Full body & cardio', 'b'],
    // ---- Mobility ----
    ["World's greatest stretch", 'Mobility', 'b'], ['Hip flexor stretch', 'Mobility', 'b'], ['Hamstring stretch', 'Mobility', 'b'],
    ['Doorway chest stretch', 'Mobility', 'b'], ['Cat-cow', 'Mobility', 'b'], ["Child's pose", 'Mobility', 'b'], ['90/90 hip switch', 'Mobility', 'b'],
    ['Thoracic rotation', 'Mobility', 'b'], ['Foam rolling', 'Mobility', 'h'],
  ];
  const WHERE = { g: 'Gym', h: 'Home', b: 'No equipment' };
  R.EXERCISES = LIST.map(([name, muscle, where]) => ({ name, muscle, where }));
  const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes', 'Core', 'Full body & cardio', 'Mobility'];
  const PLACES = { all: 'All', g: '🏋️ Gym', h: '🏠 Home', b: '🤸 No equipment' };

  // Library + anything this person has typed before (marked "Yours").
  function pool() {
    const seen = new Set(R.EXERCISES.map((e) => e.name.toLowerCase()));
    const mine = [];
    const add = (n) => { const t = String(n || '').trim(); if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); mine.push({ name: t, muscle: 'Yours', where: 'ghb', mine: true }); } };
    Object.values((R.state && R.state.days) || {}).forEach((d) => (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => add(e.name))));
    ((R.state && R.state.program && R.state.program.week) || []).forEach((d) => (d.items || []).forEach((x) => add(x.name)));
    return mine.concat(R.EXERCISES);
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ');
  function search(p) {
    const words = norm(p.q).split(/\s+/).filter(Boolean);
    const list = pool().filter((e) =>
      (p.place === 'all' || e.where.includes(p.place) || (p.place === 'h' && e.where.includes('b'))) &&
      (p.muscle === 'all' || e.muscle === p.muscle || e.mine) &&
      words.every((w) => norm(e.name + ' ' + e.muscle).includes(w)));
    if (words.length) {
      const q = norm(p.q).trim();
      list.sort((a, b) => (norm(b.name).startsWith(q) - norm(a.name).startsWith(q)) || a.name.length - b.name.length);
    }
    return list;
  }

  function resultsHtml(p) {
    const list = search(p);
    const q = String(p.q || '').trim();
    const exact = q && list.some((e) => e.name.toLowerCase() === q.toLowerCase());
    const custom = q && !exact ? `<button class="exp-item custom" data-act="expChoose" data-name="${R.esc(q.slice(0, 60))}"><b>+ Add “${R.esc(q.slice(0, 60))}”</b><span class="tiny muted">as your own exercise</span></button>` : '';
    const rows = list.slice(0, 80).map((e) => `<button class="exp-item" data-act="expChoose" data-name="${R.esc(e.name)}">
        <span class="grow"><b>${R.esc(e.name)}</b><span class="tiny muted">${e.mine ? 'Used before' : R.esc(e.muscle) + ' · ' + e.where.split('').map((c) => WHERE[c]).join(', ')}</span></span>
        ${R.hasPictureDemo && R.hasPictureDemo(e.name) ? '<span class="exp-demo" title="Has a demo">▶</span>' : ''}
      </button>`).join('');
    const more = list.length > 80 ? `<div class="tiny muted" style="padding:8px 4px">Showing 80 of ${list.length}. Type to narrow it down.</div>` : '';
    return custom + (rows || (custom ? '' : '<div class="small muted" style="padding:12px 4px">No exercises match. Try another word.</div>')) + more;
  }

  // Full-sheet picker. pick = { mode: 'add' | 'swap', j, q, place, muscle }
  R.exPickerHtml = function (s) {
    const p = s.pick;
    const title = p.mode === 'swap' ? 'Swap exercise' : 'Add exercise';
    const chip = (act, key, v, label) => `<button class="chip ${p[key] === v ? 'on' : ''}" data-act="${act}" data-v="${R.esc(v)}">${label}</button>`;
    return `${R.sheetHead(title, `Search ${R.EXERCISES.length}+ exercises for the gym, home or no equipment`)}
      <div class="exp">
        <input type="search" id="expQ" class="exp-q" placeholder="🔍 Search, e.g. squat, chest, dumbbell" value="${R.esc(p.q || '')}" data-input="expSearch" autocomplete="off" enterkeyhint="search" />
        <div class="chips mini" style="margin-top:10px">${Object.entries(PLACES).map(([k, l]) => chip('expPlace', 'place', k, l)).join('')}</div>
        <div class="chips mini" style="margin-top:6px">${chip('expMuscle', 'muscle', 'all', 'All muscles')}${MUSCLES.map((m) => chip('expMuscle', 'muscle', m, m)).join('')}</div>
        <div id="expResults" class="exp-results">${resultsHtml(p)}</div>
        <button class="btn ghost block" style="margin-top:10px" data-act="expCancel">← Back</button>
      </div>`;
  };

  // Open the picker from either editor (shows everything: gym, home and no-equipment moves).
  R.openExPicker = function (mode, j) {
    const s = R.ui.sheet;
    if (!s) return;
    s.pick = { mode, j, q: '', place: 'all', muscle: 'all' };
    R.renderSheet();
    setTimeout(() => { const q = document.getElementById('expQ'); if (q) q.focus(); }, 50);
  };
  A.expSearch = (el) => {
    const s = R.ui.sheet;
    if (!s || !s.pick) return;
    s.pick.q = el.value;
    const box = document.getElementById('expResults');
    if (box) box.innerHTML = resultsHtml(s.pick);
  };
  A.expPlace = (el) => { const s = R.ui.sheet; s.pick.place = el.dataset.v; R.renderSheet(); };
  A.expMuscle = (el) => { const s = R.ui.sheet; s.pick.muscle = el.dataset.v; R.renderSheet(); };
  A.expCancel = () => { R.ui.sheet.pick = null; R.renderSheet(); };
  A.expChoose = (el) => {
    const s = R.ui.sheet;
    const name = String(el.dataset.name || '').trim();
    if (!s || !s.pick || !name) return;
    const { mode, j } = s.pick;
    const lib = R.EXERCISES.find((e) => e.name === name);
    const timed = lib && (lib.muscle === 'Mobility' || /plank|hold|wall sit|carry|walk|run|bike|row(ing)? machine|climber|elliptical|ropes|jump rope|intervals|ladder/i.test(name));
    if (s.type === 'progDay') {
      if (mode === 'swap' && s.d.items[j]) s.d.items[j].name = name;
      else s.d.items.push({ name, sets: 3, reps: timed ? '30 sec' : lib && lib.muscle === 'Core' ? '15' : '8–12', rest: timed ? '30 sec' : '60–90 sec' });
    } else if (s.type === 'workout') {
      if (mode === 'swap' && s.w.exercises[j]) s.w.exercises[j].name = name;
      else s.w.exercises.push({ name, sets: [{ reps: '', weight: '' }, { reps: '', weight: '' }, { reps: '', weight: '' }] });
    }
    s.pick = null;
    R.renderSheet();
    R.toast((mode === 'swap' ? 'Swapped to ' : 'Added ') + name);
  };
})(window.R = window.R || {});
