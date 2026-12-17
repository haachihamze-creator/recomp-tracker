// Data storage: each signed-in account has its own saved data in this browser.
(function (R) {
  R.KEY = null;
  R.state = null;

  function item(foodId, mult) {
    const f = R.FOODS.find((x) => x.id === foodId);
    return { fid: f.id, name: f.name, portion: f.portion, mult: mult || 1, base: f.base.slice() };
  }

  function defaults() {
    return {
      version: 2,
      profile: null,
      targets: null,
      customTargets: false,
      settings: {
        theme: 'system',
        units: 'imperial',
        noPork: true,
        addBackExercise: false,
        reminders: { water: false, waterEvery: 90, meals: false, mealTimes: ['08:00', '13:00', '19:00'] },
        ai: { key: '', model: 'gemini-3.6-flash' },
      },
      supplements: ['Creatine', 'Multivitamin'],
      days: {},
      weights: {},
      measurements: {},
      photos: [],
      customFoods: [],
      presets: [
        { id: 'p-breakfast', name: 'My usual breakfast', items: [item('egg-large', 2), item('white-toast', 2)] },
        { id: 'p-lunch', name: 'Rice & chicken lunch', items: [item('white-rice-cooked', 1), item('chicken-breast-cooked', 1.5)] },
      ],
      favorites: ['egg-large', 'white-toast', 'white-rice-cooked', 'chicken-breast-cooked', 'butter', 'banana'],
      plan: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, // 0 = Monday
      grocery: { checked: {}, extra: [] },
      program: null,
      checkins: {},     // daily streak photos: { 'YYYY-MM-DD': { data } or { path } }
      coachChat: [],
      lastWaterAt: 0,
    };
  }

  function merge(s) {
    const d = defaults();
    if (!s || typeof s !== 'object') return d;
    const out = Object.assign(d, s);
    const ds = defaults().settings;
    out.settings = Object.assign(ds, s.settings || {});
    out.settings.reminders = Object.assign(defaults().settings.reminders, (s.settings || {}).reminders || {});
    out.settings.ai = Object.assign(defaults().settings.ai, (s.settings || {}).ai || {});
    // Older versions defaulted to models that turned out too slow or retired: move to the fast default.
    if (['gemini-3.8-flash', 'gemini-2.5-flash', ''].includes(out.settings.ai.model)) out.settings.ai.model = 'gemini-3.6-flash';
    out.plan = Object.assign(defaults().plan, s.plan || {});
    out.grocery = Object.assign({ checked: {}, extra: [] }, s.grocery || {});
    if (!out.checkins || typeof out.checkins !== 'object') out.checkins = {};
    if (!Array.isArray(out.coachChat)) out.coachChat = [];
    // v1 stored height as feet + inches; v2 stores total inches.
    const p = out.profile;
    if (p && p.heightFt != null) {
      p.heightIn = (+p.heightFt || 0) * 12 + (+p.heightIn || 0);
      delete p.heightFt;
    }
    if (p && !p.training) p.training = { days: 4, level: 'beginner', place: 'gym' };
    // Imported or restored days may miss fields; fill them so screens never crash.
    if (!out.days || typeof out.days !== 'object') out.days = {};
    Object.keys(out.days).forEach((k) => {
      const d = out.days[k];
      if (!d || typeof d !== 'object') { delete out.days[k]; return; }
      if (!Array.isArray(d.meals)) d.meals = [[], [], []];
      if (!d.sleep || typeof d.sleep !== 'object') d.sleep = { h: null, q: null };
      if (!d.supps || typeof d.supps !== 'object') d.supps = {};
      if (!Array.isArray(d.workouts)) d.workouts = [];
      if (typeof d.water !== 'number') d.water = +d.water || 0;
      if (typeof d.steps !== 'number') d.steps = +d.steps || 0;
    });
    ['weights', 'measurements'].forEach((k) => { if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {}; });
    ['photos', 'customFoods', 'presets', 'favorites', 'supplements'].forEach((k) => { if (!Array.isArray(out[k])) out[k] = defaults()[k]; });
    return out;
  }

  R.loadUserData = function (userId) {
    R.KEY = 'recomp.u.' + userId;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(R.KEY) || 'null'); } catch (e) { s = null; }
    R.state = merge(s);
  };

  R.loadFromObject = function (obj) {
    R.state = merge(obj);
  };

  // Online accounts keep photos in cloud storage, so the device copy leaves out uploaded photo data.
  function forDevice(state) {
    if (!(R.cloud && R.cloud.user)) return state;
    const copy = Object.assign({}, state);
    copy.photos = (state.photos || []).map((p) => (p.path ? { id: p.id, date: p.date, path: p.path } : p));
    const ck = {};
    Object.entries(state.checkins || {}).forEach(([d, c]) => { ck[d] = c.path ? { path: c.path } : c; });
    copy.checkins = ck;
    return copy;
  }

  // Write this device's copy only (no cloud upload, no timestamp change).
  R.saveLocal = function () {
    if (!R.KEY || !R.state) return false;
    try { localStorage.setItem(R.KEY, JSON.stringify(forDevice(R.state))); return true; } catch (e) { return false; }
  };

  R.save = function () {
    if (!R.KEY || !R.state) return false;
    R.checkStreak && R.checkStreak();
    R.state.savedAt = Date.now();
    const ok = R.saveLocal();
    if (!ok && !(R.cloud && R.cloud.user)) R.toast && R.toast('Storage is full. Delete some photos or export a backup.');
    if (R.cloud && R.cloud.user) { R.cloud.queueSave(); return true; }
    return ok;
  };

  // Erase this account's data (the account itself stays).
  R.resetAll = function () {
    R.state = defaults();
    R.save();
  };

  R.importData = function (obj) {
    if (!obj || typeof obj !== 'object' || !('days' in obj)) throw new Error('Not a Recomp backup file');
    const next = merge(obj);
    const prev = R.state;
    R.state = next;
    if (!R.save()) { R.state = prev; throw new Error('Backup is too large for this browser'); }
  };

  R.emptyDay = function () {
    return { meals: [[], [], []], water: 0, steps: 0, sleep: { h: null, q: null }, mood: null, supps: {}, workouts: [] };
  };
  R.peekDay = function (key) {
    return R.state.days[key] || null;
  };
  R.getDay = function (key) {
    if (!R.state.days[key]) R.state.days[key] = R.emptyDay();
    const d = R.state.days[key];
    if (!d.meals) d.meals = [[], [], []];
    if (!d.sleep) d.sleep = { h: null, q: null };
    if (!d.supps) d.supps = {};
    if (!d.workouts) d.workouts = [];
    return d;
  };
  R.firstEmptyMeal = function (key) {
    const d = R.peekDay(key);
    if (!d) return 0;
    const i = d.meals.findIndex((m) => !m.length);
    return i < 0 ? d.meals.length : i;
  };

  R.allFoods = function () {
    return R.FOODS.concat(R.state.customFoods);
  };
  R.findFood = function (id) {
    return R.allFoods().find((f) => f.id === id) || (R.ui && R.ui.onlineFoods && R.ui.onlineFoods[id]) || null;
  };
  R.makeItem = function (food, mult) {
    return { fid: food.id, name: food.name, portion: food.portion, mult: mult || 1, base: food.base.slice() };
  };
  R.uid = function (p) {
    return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };
})(window.R = window.R || {});
