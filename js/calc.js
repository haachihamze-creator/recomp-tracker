// Targets, totals, score and streak calculations.
(function (R) {
  const ACTIVITY = {
    sedentary: { f: 1.2, label: 'Sedentary (desk job, little exercise)' },
    light: { f: 1.375, label: 'Light (exercise 1–3 days/week)' },
    moderate: { f: 1.55, label: 'Moderate (exercise 3–5 days/week)' },
    active: { f: 1.725, label: 'Very active (hard training 6–7 days/week)' },
    athlete: { f: 1.9, label: 'Athlete (2x/day or physical job)' },
  };
  const GOALS = {
    recomp: { label: 'Recomp', desc: 'Burn fat and build muscle at the same time', adj: -0.1, protein: 1.0 },
    cut: { label: 'Fat loss', desc: 'Lose fat while keeping (and building) muscle', adj: -0.2, protein: 1.0 },
    bulk: { label: 'Muscle gain', desc: 'Build size and strength with heavy lifting', adj: 0.1, protein: 0.9 },
    maintain: { label: 'Maintain', desc: 'Hold your weight, stay fit', adj: 0, protein: 0.8 },
    performance: { label: 'Athlete', desc: 'Speed, power, agility and conditioning', adj: 0.05, protein: 0.9 },
  };
  R.ACTIVITY = ACTIVITY;
  R.GOALS = GOALS;

  const MET = { Gym: 5, Run: 9.8, Walk: 3.5, Cycling: 7.5, HIIT: 8, Sport: 7, Yoga: 2.5, Swim: 7, Other: 5 };
  R.WORKOUT_TYPES = Object.keys(MET);

  R.calcTargets = function (p) {
    const kg = p.weightLb * 0.4536;
    const cm = p.heightIn * 2.54;
    const bmr = 10 * kg + 6.25 * cm - 5 * p.age + (p.sex === 'female' ? -161 : 5);
    const tdee = bmr * (ACTIVITY[p.activity] || ACTIVITY.moderate).f;
    const g = GOALS[p.goal] || GOALS.recomp;
    const cal = Math.round((tdee * (1 + g.adj)) / 10) * 10;
    const protein = Math.round(p.weightLb * g.protein);
    const fat = Math.round((cal * 0.28) / 9);
    const carbs = Math.max(50, Math.round((cal - protein * 4 - fat * 9) / 4));
    return {
      cal, protein, carbs, fat,
      fiber: Math.round((cal / 1000) * 14),
      water: Math.max(64, Math.round(p.weightLb / 2 / 8) * 8),
      steps: 10000,
      sleep: 8,
      tdee: Math.round(tdee),
    };
  };

  R.workoutCalories = function (w) {
    if (w.cal != null && w.cal !== '') return Math.round(+w.cal);
    if (!w.duration) return 0;
    const lb = (R.state.profile && R.state.profile.weightLb) || 170;
    return Math.round((MET[w.type] || 5) * lb * 0.4536 * (w.duration / 60));
  };

  R.itemTotals = function (it) {
    return it.base.map((v) => v * it.mult);
  };

  R.sumItems = function (items) {
    const t = [0, 0, 0, 0, 0, 0];
    items.forEach((it) => R.itemTotals(it).forEach((v, i) => (t[i] += v)));
    return t;
  };

  R.dayTotals = function (day) {
    const t = { cal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, burned: 0, items: 0 };
    if (!day) return t;
    day.meals.forEach((m) => m.forEach((it) => {
      const v = R.itemTotals(it);
      t.cal += v[0]; t.protein += v[1]; t.carbs += v[2]; t.fat += v[3]; t.fiber += v[4]; t.sugar += v[5];
      t.items++;
    }));
    (day.workouts || []).forEach((w) => (t.burned += R.workoutCalories(w)));
    return t;
  };

  R.calTarget = function (day) {
    const base = R.state.targets.cal;
    if (!R.state.settings.addBackExercise || !day) return base;
    return base + R.dayTotals(day).burned;
  };

  const clamp01 = (x) => Math.max(0, Math.min(1, x));

  // Daily score out of 100.
  R.dayScore = function (day) {
    if (!day) return 0;
    const T = R.state.targets;
    const t = R.dayTotals(day);
    const target = R.calTarget(day);
    let calScore = 0;
    if (t.cal > 0) {
      const diff = Math.abs(t.cal - target) / target;
      calScore = diff <= 0.1 ? 1 : clamp01(1 - (diff - 0.1) / 0.3);
      if (t.cal < target) calScore = Math.min(calScore, clamp01(t.cal / target));
    }
    const pro = clamp01(t.protein / T.protein);
    const water = clamp01(day.water / T.water);
    const steps = clamp01(day.steps / T.steps);
    const sleep = day.sleep && day.sleep.h ? clamp01(day.sleep.h / T.sleep) : 0;
    return Math.round(calScore * 25 + pro * 30 + water * 15 + steps * 15 + sleep * 15);
  };

  function streakFrom(test) {
    let key = R.todayKey();
    let n = 0;
    // If today doesn't pass yet, start counting from yesterday.
    if (!test(R.peekDay(key))) key = R.addDays(key, -1);
    while (test(R.peekDay(key))) {
      n++;
      key = R.addDays(key, -1);
      if (n > 3650) break;
    }
    return n;
  }

  // A day counts toward the streak when anything was tracked: food, water, steps, sleep, weight,
  // a workout, mood, a supplement or a check-in photo. Miss a whole day and the streak starts again.
  R.activeOn = function (key) {
    const d = R.peekDay(key);
    if (R.state.weights && R.state.weights[key] != null) return true;
    if (R.state.checkins && R.state.checkins[key]) return true;
    if (!d) return false;
    return R.dayTotals(d).items > 0 || d.water > 0 || d.steps > 0 || (d.sleep && d.sleep.h) || (d.workouts && d.workouts.length) || d.mood || Object.values(d.supps || {}).some(Boolean);
  };
  function streakOf(fnKey) {
    let key = R.todayKey(), n = 0;
    if (!fnKey(key)) key = R.addDays(key, -1);
    while (fnKey(key) && n < 3650) { n++; key = R.addDays(key, -1); }
    return n;
  }
  R.streaks = function () {
    const T = R.state.targets;
    let best = R.state.bestStreak || 0;
    const active = streakOf(R.activeOn);
    if (active > best) best = active;
    return {
      active,
      best,
      doneToday: R.activeOn(R.todayKey()),
      logged: streakFrom((d) => d && R.dayTotals(d).items > 0),
      protein: streakFrom((d) => d && R.dayTotals(d).protein >= T.protein * 0.95),
    };
  };
  // Celebrate the first thing tracked each day (called after every save).
  R.checkStreak = function () {
    if (!R.state || !R.state.profile) return;
    const today = R.todayKey();
    if (R.state.streakDay === today || !R.activeOn(today)) return;
    const st = R.streaks();
    R.state.streakDay = today;
    if (st.active > (R.state.bestStreak || 0)) R.state.bestStreak = st.active;
    if (R.toast) setTimeout(() => R.toast(st.active > 1 ? `🔥 ${st.active}-day streak! Keep it going.` : '🔥 Streak started! Come back tomorrow to keep it.'), 50);
  };

  // ---------- Weekly competition ----------
  R.weekStart = function (key) { return R.addDays(key, -R.weekdayIndex(key)); }; // Monday
  // Points: each day's score (0–100) + 15 for a daily check-in photo. Max 805 a week.
  R.weekSummary = function (start) {
    const daily = [];
    let daysLogged = 0, checkinDays = 0, workouts = 0;
    for (let i = 0; i < 7; i++) {
      const k = R.addDays(start, i);
      const d = R.peekDay(k);
      daily.push(d ? R.dayScore(d) : 0);
      if (d && R.dayTotals(d).items > 0) daysLogged++;
      if (d && d.workouts.length) workouts += d.workouts.length;
      if (R.state.checkins && R.state.checkins[k]) checkinDays++;
    }
    const points = daily.reduce((a, b) => a + b, 0) + checkinDays * 15;
    return { start, daily, points, daysLogged, checkinDays, workouts: Math.min(workouts, 50) };
  };
  // Days in a row with a check-in photo (counting from today, or yesterday if today isn't done yet).
  R.photoStreak = function () {
    const has = (k) => !!(R.state.checkins && R.state.checkins[k]);
    let k = R.todayKey();
    if (!has(k)) k = R.addDays(k, -1);
    let n = 0;
    while (has(k) && n < 3650) { n++; k = R.addDays(k, -1); }
    return n;
  };

  // ---------- BMI ----------
  R.bmi = function (lb, inch) {
    if (!(lb > 0) || !(inch > 0)) return null;
    return (703 * lb) / (inch * inch);
  };
  R.bmiInfo = function (b) {
    if (b == null) return null;
    if (b < 18.5) return { label: 'Underweight', color: 'var(--c-water)' };
    if (b < 25) return { label: 'Healthy weight', color: 'var(--c-cal)' };
    if (b < 30) return { label: 'Overweight', color: 'var(--c-steps)' };
    return { label: 'Obese', color: 'var(--danger)' };
  };
  // Weight range (lb) for a healthy BMI of 18.5–24.9 at this height.
  R.healthyRange = function (inch) {
    return [(18.5 * inch * inch) / 703, (24.9 * inch * inch) / 703];
  };
  // Small BMI scale with a marker (15–40).
  R.bmiScale = function (b) {
    const pos = Math.max(0, Math.min(100, ((b - 15) / 25) * 100));
    return `<div class="bmi-scale"><i style="left:${pos}%"></i></div>
      <div class="bmi-ticks tiny muted">${[[15, 0], [18.5, 14], [25, 40], [30, 60], [40, 100]].map(([v, l]) => `<span style="left:${l}%">${v}</span>`).join('')}</div>`;
  };

  // Latest weight on or before a date.
  R.latestWeight = function (key) {
    const keys = Object.keys(R.state.weights).filter((k) => !key || k <= key).sort();
    if (!keys.length) return null;
    const k = keys[keys.length - 1];
    return { date: k, lb: R.state.weights[k] };
  };

  // Average of logged weights in the 7 days ending on `key`.
  R.weightAvg7 = function (key) {
    const vals = [];
    for (let i = 0; i < 7; i++) {
      const k = R.addDays(key, -i);
      if (R.state.weights[k] != null) vals.push(R.state.weights[k]);
    }
    if (!vals.length) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
})(window.R = window.R || {});
