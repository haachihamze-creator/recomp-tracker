// 30-day stress simulation for Recomp. Test tool only (not published).
// Load in the browser preview: const s=document.createElement('script'); s.src='/tools/sim30.js?'+Date.now(); document.head.appendChild(s);
// Then: await SIM.setup(); for (let d=1; d<=30; d++) await SIM.day(d); SIM.report();
(function () {
  const RealDate = Date;
  const START = new RealDate(2027, 0, 4, 8, 0, 0).getTime(); // Monday 4 Jan 2027, 08:00 local
  let fakeNow = START;
  // Fake clock: every "new Date()" / Date.now() in the app sees simulated time.
  function FakeDate(...a) {
    if (!(this instanceof FakeDate)) return new RealDate(fakeNow).toString();
    return a.length ? new RealDate(...a) : new RealDate(fakeNow);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => fakeNow;
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;

  const issues = [];
  const seen = new Set();
  let ctx = '';
  const log = (kind, msg) => {
    const key = kind + '|' + String(msg).slice(0, 160);
    if (seen.has(key)) return;
    seen.add(key);
    issues.push({ day: SIM.dayNo, ctx, kind, msg: String(msg).slice(0, 300) });
  };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];

  function setInput(el, v) {
    if (!el) return false;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  function click(sel) { const el = typeof sel === 'string' ? $(sel) : sel; if (el) { el.click(); return true; } return false; }
  async function step(name, fn) {
    ctx = name;
    try { await fn(); } catch (e) { log('exception', (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
    check();
  }
  // What the person sees must never contain broken values.
  function check() {
    const areas = [['view', $('#view')], ['sheet', $('#sheet.open')], ['top', $('#top')]];
    for (const [name, el] of areas) {
      if (!el) continue;
      const t = el.innerText || '';
      for (const bad of ['NaN', 'undefined', '[object Object]', 'Infinity', 'null kcal', 'null g']) {
        const i = t.indexOf(bad);
        if (i >= 0) log('broken text in ' + name, bad + ' … "' + t.slice(Math.max(0, i - 50), i + 30).replace(/\s+/g, ' ') + '"');
      }
      if (el.querySelector('img[src="x"], [onerror]')) log('XSS', 'injected element rendered in ' + name);
    }
    if (window.__xss) log('XSS', 'script ran: ' + window.__xss);
    // Data sanity
    const st = R.state;
    if (!st) return;
    for (const [k, d] of Object.entries(st.days || {})) {
      const t = R.dayTotals ? R.dayTotals(d) : null;
      if (t && Object.values(t).some((v) => typeof v === 'number' && !isFinite(v))) log('bad totals', k + ' ' + JSON.stringify(t));
      if (!isFinite(d.water) || d.water < 0) log('bad water', k + ' ' + d.water);
      if (!isFinite(d.steps) || d.steps < 0 || d.steps > 100000) log('bad steps', k + ' ' + d.steps);
      (d.meals || []).forEach((m) => m.forEach((it) => {
        if (!it || !Array.isArray(it.base) || it.base.some((v) => !isFinite(v) || v < 0)) log('bad food item', k + ' ' + JSON.stringify(it).slice(0, 160));
        if (it && it.base && it.base[0] * it.mult > 20000) log('absurd food', k + ' ' + it.name + ' ' + Math.round(it.base[0] * it.mult) + ' kcal');
        if (!isFinite(it.mult) || it.mult <= 0 || it.mult > 20) log('bad portion', k + ' ' + it.name + ' mult=' + it.mult);
      }));
      (d.workouts || []).forEach((w) => { if (w.duration != null && w.duration !== '' && (w.duration < 0 || w.duration > 600)) log('bad duration', k + ' ' + w.duration); });
      (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => e.sets.forEach((s) => {
        if (s.weight !== '' && (!isFinite(+s.weight) || +s.weight < 0 || +s.weight > 2205)) log('bad set weight', k + ' ' + e.name + ' ' + s.weight);
        if (s.reps !== '' && (!isFinite(+s.reps) || +s.reps < 0 || +s.reps > 200)) log('bad set reps', k + ' ' + e.name + ' ' + s.reps);
      })));
    }
    Object.entries(st.weights || {}).forEach(([k, v]) => { if (!isFinite(v) || v <= 0) log('bad weight entry', k + ' ' + v); });
    (st.program && st.program.week || []).forEach((d) => (d.items || []).forEach((x) => {
      if (x.kg !== undefined && x.kg !== '' && (!isFinite(x.kg) || x.kg < 0 || x.kg > 1000)) log('bad plan kg', x.name + ' ' + x.kg);
      if (x.next !== undefined && x.next !== '' && x.next != null && (!isFinite(x.next) || x.next < 0 || x.next > 1002.5)) log('bad plan next', x.name + ' ' + x.next);
    }));
    if (document.body.style.position === 'fixed' && !$('#sheet.open') && !$('#drawer.open')) log('scroll lock stuck', 'page left pinned with no overlay open');
    try { JSON.stringify(st); } catch (e) { log('state not saveable', e.message); }
  }

  const SIM = { dayNo: 0, issues };
  window.SIM = SIM;

  SIM.setup = async function () {
    window.Date = FakeDate;
    window.addEventListener('error', (e) => log('uncaught error', e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
    window.addEventListener('unhandledrejection', (e) => log('unhandled promise', e.reason && (e.reason.stack || e.reason.message || e.reason)));
    const ce = console.error; console.error = (...a) => { log('console.error', a.map(String).join(' ')); ce.apply(console, a); };
    // Local test account; nothing leaves this browser.
    R.KEY = 'recomp.sim30';
    localStorage.removeItem(R.KEY);
    localStorage.removeItem('recomp.barcodes');
    R.loadFromObject({});
    R.cloud.user = { id: 'sim', email: 'sim@example.test', user_metadata: {} };
    R.cloud.queueSave = () => {}; R.cloud.flushNow = () => {};
    R.cloud.pushEnabled = async () => false;
    R.cloud.announcements = [];
    // Fake AI answers (scanner), chosen per scan.
    R.cloud.scan = async () => { await wait(30); const f = SIM.nextScan || { type: 'meal', items: [] }; return typeof f === 'string' ? { text: f } : { text: JSON.stringify(f) }; };
    R.cloud.coach = async () => ({ reply: 'ok', coach: 'Coach Rio' });
    R.ui.tab = 'today';
    R.render();
    // Onboarding through the real form
    await step('onboarding', async () => {
      R.state.profile = null; R.render();
      R.state.profile = { name: '<b>Sam</b>', goal: 'recomp', sex: 'm', age: 29, heightIn: 70, weightLb: 182, activity: 'moderate', training: { days: 4, level: 'beginner', place: 'gym' } };
      R.state.targets = R.calcTargets(R.state.profile);
      R.state.program = R.buildProgram('recomp', 4, 'beginner', 'gym');
      R.save(); R.render();
    });
    await R.foodDB.load();
  };

  const EVIL = ['<img src=x onerror="window.__xss=1">', '"><svg onload=window.__xss=2>', "Rob's 🍕 pizza — ½ slice", '   ', 'a'.repeat(400), '١٢٣ عربي'];
  const scans = () => [
    { type: 'meal', items: [{ name: 'Rice (bariis)', usda_query: 'Rice, white, long-grain, cooked', grams: 240, confidence: 0.9 }, { name: 'Goat meat', usda_query: 'Game meat, goat, cooked, roasted', grams: 120, confidence: 0.55, alternatives: ['Lamb'] }, { name: 'Cooking oil (estimated)', usda_query: 'Oil, vegetable', grams: 14, confidence: 0.7 }] },
    { type: 'meal', items: [{ name: 'Mystery', usda_query: '', grams: -50, confidence: 'high' }, { name: EVIL[0], usda_query: EVIL[1], grams: 'lots', confidence: null }] },
    { type: 'meal', items: [{ name: 'Huge steak', usda_query: 'Beef, ground, 85% lean, cooked', grams: 999999, confidence: 2 }] },
    '```json\n{"type":"meal","items":[{"name":"Banana","usda_query":"Bananas, raw","grams":118,"confidence":0.95}]}\n```',
    'not json at all',
    { type: 'not_food', items: [], tip: 'That looks like a shoe.' },
    { type: 'packaged_food', label_read: true, label: { name: 'Bar', portion: '1 bar', grams: 60, calories: '210', protein_g: -5, carbs_g: null, fat_g: 7, micros: { sodium_mg: 'abc', iron_mg: 2.7 } }, items: [] },
    { type: 'supplement', label_read: false, label: null, items: [{ name: 'Whey tub' }] },
    { type: 'meal', items: Array.from({ length: 25 }, (_, i) => ({ name: 'Food ' + i, usda_query: pick(['apple', 'egg', 'bread', 'milk', 'chicken breast']), grams: 50 + i, confidence: rnd() })) },
    [{ name: 'Array answer', usda_query: 'apple', grams: 100 }],
    { type: 'meal', barcode: '0123', items: null, questions: [{ q: 'Oil?', options: ['Yes', 'No'] }, { q: 'bad' }, null] },
  ];

  SIM.day = async function (d) {
    SIM.dayNo = d;
    // Morning
    fakeNow = START + (d - 1) * 864e5 + Math.floor(rnd() * 3) * 3600e3;
    R.ui.date = R.todayKey();
    R.setTab('today');
    await step('today render', () => R.render());

    await step('water', async () => {
      for (let i = 0; i < 6; i++) click(pick($$('[data-act=water]')) || '#none');
      if (d % 5 === 0) for (let i = 0; i < 40; i++) A().water({ dataset: { v: '-16' } }); // spam remove
    });
    await step('steps', async () => {
      click('[data-act=setSteps]');
      setInput($('#sheet input[type=number]'), pick(['8432', '-500', '', 'abc', '99999999', '1e309']));
      click('#sheet .btn.primary');
      if (R.ui.sheet) R.closeSheet();
    });
    await step('weight', async () => {
      const inp = $('#wIn');
      setInput(inp, pick(['181.4', '80,5', '0', '9999', '-3', String(182 - d * 0.2), 'abc', '']));
      A().saveWeight();
    });
    await step('sleep/mood/supps', async () => {
      click(pick($$('[data-act=sleepH]'))); click(pick($$('[data-act=sleepQ]'))); click(pick($$('[data-act=mood]'))); click(pick($$('[data-act=mood]')));
      $$('[data-act=supp]').forEach((b) => { if (rnd() > 0.5) b.click(); });
    });

    // Food
    R.setTab('food');
    await step('add built-in food', async () => {
      click('[data-act=addFood]');
      if (R.ui.sheet) { R.ui.sheet.tab = 'all'; R.renderSheet(); }
      setInput($('#foodQ'), pick(['chicken', 'rice', 'egg', 'banana', 'zzzz', '', EVIL[0]]));
      await wait(50);
      const f = $('#results [data-act=pickFood]');
      if (f) { f.click(); setInput($('#sheet input[data-change=customMult]'), pick(['2', '0', '-1', 'abc', '0.25', '1000'])); click('[data-act=confirmAdd]'); }
      R.closeSheet();
    });
    await step('add USDA food', async () => {
      click('[data-act=addFood]');
      if (R.ui.sheet) { R.ui.sheet.tab = 'all'; R.renderSheet(); }
      setInput($('#foodQ'), pick(['salmon', 'lentils boiled', 'greek yogurt', 'oats cooked', 'olive oil']));
      await wait(80);
      const u = $('[data-act=pickUsda]');
      if (u) {
        u.click();
        const g = $('#sheet input[data-change=usdaGrams]');
        setInput(g, pick(['150', '0', '-20', '5000', 'abc', '']));
        click(pick($$('[data-act=usdaPortion]')) || '#none');
        click('[data-act=usdaAdd]');
      }
      if (R.ui.sheet) R.closeSheet();
    });
    await step('quick add', async () => {
      click('[data-act=addFood]');
      if (R.ui.sheet) { R.ui.sheet.tab = 'quick'; R.renderSheet(); }
      setInput($('#qName'), pick(EVIL)); setInput($('#qCal'), pick(['500', '-200', '0', '1e6', 'abc'])); setInput($('#qP'), pick(['30', '-5', '']));
      click('[data-act=quickAdd]');
      if (R.ui.sheet) R.closeSheet();
    });
    if (d % 3 === 1) await step('custom food', async () => {
      click('[data-act=addFood]');
      if (R.ui.sheet) { R.ui.sheet.tab = 'mine'; R.renderSheet(); }
      click('[data-act=newCustomFood]');
      setInput($('#cfName'), pick(EVIL)); setInput($('#cfCal'), pick(['350', '-1', 'NaN'])); setInput($('#cfP'), '25');
      click('[data-act=saveCustomFood]');
      if ($('[data-act=confirmAdd]')) click('[data-act=confirmAdd]');
      if (R.ui.sheet) R.closeSheet();
    });
    await step('scanner', async () => {
      const list = scans();
      SIM.nextScan = list[(d - 1) % list.length];
      R.openScanner({ kind: 'meal', meal: 0 });
      const s = R.ui.sheet; await wait(60);
      s.img = 'data:image/jpeg;base64,' + 'A'.repeat(300);
      A().scanRetry(); await wait(300);
      if (s.mode === 'result') {
        $$('[data-act=scanConfirm]').forEach((b) => { if (rnd() > 0.4) b.click(); });
        const g = $('[data-change=scanGrams]'); if (g) setInput(g, pick(['0', '-10', '250', 'abc', '99999']));
        click(pick($$('[data-act=scanItemMult]')) || '#none');
        click(pick($$('[data-act=scanScale]')) || '#none');
        const o = $('[data-act=scanOpen]'); if (o) { o.click(); click($('[data-act=scanPickDb]') || '#none'); }
        click('[data-act=scanMeal][data-v="1"]');
        click('[data-act=scanAdd]');
      }
      if (R.ui.sheet) R.closeSheet();
    });
    await step('edit/move/delete item', async () => {
      const it = $('[data-act=editItem]');
      if (!it) return;
      it.click();
      setInput($('#sheet input[data-change=customMult]'), pick(['0', '-2', '3', 'abc']));
      const r = rnd();
      if (r < 0.3) click('[data-act=moveItem]'); else if (r < 0.5) click('[data-act=deleteItem]'); else click('[data-act=saveItem]');
      if (R.ui.sheet) R.closeSheet();
    });
    if (d % 4 === 0) await step('presets & copy yesterday', async () => {
      click('[data-act=copyYesterday]');
      const sp = $('[data-act=savePreset]'); if (sp) { sp.click(); setInput($('#presetName'), pick(EVIL)); click('[data-act=presetNameOk]'); if (R.ui.sheet) R.closeSheet(); }
      click('[data-act=addMeal]'); click('[data-act=addMeal]');
      const rm = $$('[data-act=removeMeal]').pop(); if (rm) { rm.click(); click('[data-act=confirmOk]'); }
    });

    // Workouts
    R.setTab('workouts');
    await step('plan workout', async () => {
      click('[data-act=progStart]');
      const s = R.ui.sheet; if (!s || s.type !== 'workout') return;
      $$('.ex-check').forEach((b) => { if (rnd() > 0.3) b.click(); });
      for (let i = 0; i < 5; i++) click(pick(['#exUndoBtn', '#exRedoBtn']));
      $$('#sheet input[data-f=reps]').forEach((el) => setInput(el, pick(['8', '8', '6', '12', '-3', '', '1000'])));
      $$('#sheet input[data-f=weight]').forEach((el) => setInput(el, pick([String(40 + d * 2.5), '', '-20', '0', 'abc', '99999'])));
      click(pick($$('[data-act=exKgStep]')) || '#none');
      for (let i = 0; i < 30; i++) click('[data-act=exKgStep][data-d="-2.5"]'); // try to go below zero
      if (d % 6 === 0) { click('[data-act=exPickAdd]'); setInput($('#expQ'), pick([EVIL[1], 'squat', ''])); click($('.exp-item') || '#none'); }
      click('[data-act=wSave]');
      if (R.ui.sheet) R.closeSheet();
    });
    await step('log free workout', async () => {
      click('[data-act=newWorkout]');
      click(pick($$('[data-act=wType]')) || '#none');
      setInput($('#sheet input[data-f=duration]'), pick(['45', '-10', '100000', 'abc', '']));
      click('[data-act=exAdd]');
      setInput($('#sheet input[data-change=exName]'), pick(EVIL));
      click('[data-act=wSave]');
      if (R.ui.sheet) R.closeSheet();
    });
    if (d % 2 === 0) await step('quick train + edit/delete workout', async () => {
      R.setTab('today'); click('[data-act=quickTrain]'); R.setTab('workouts');
      const w = $('[data-act=editWorkout]'); if (w) { w.click(); if (rnd() > 0.5) click('[data-act=wDelete]'); else click('[data-act=wSave]'); }
      if (R.ui.sheet) R.closeSheet();
    });

    // Plan editing / rebuilding
    R.setTab('program');
    if (d % 3 === 0) await step('edit plan day', async () => {
      click('[data-act=progEditDay]');
      setInput($('#sheet input[data-f=kg]'), pick(['60', '-5', 'abc', '1e9', '']));
      for (let i = 0; i < 40; i++) click('[data-act=pdKgStep][data-d="-2.5"]');
      if (d === 9) { while ($('[data-act=pdRemove]')) click('[data-act=pdRemove]'); } // empty day
      setInput($('#sheet input[data-f=name]'), pick(['', EVIL[0], 'Push day']));
      click('[data-act=pdSave]');
      if (R.ui.sheet) R.closeSheet();
    });
    if (d === 12 || d === 20) await step('rebuild plan', async () => {
      click('[data-act=progChange]');
      click(`[data-act=progPick][data-k=days][data-v="${d === 12 ? 6 : 3}"]`);
      click(`[data-act=progPick][data-k=place][data-v="${d === 12 ? 'home' : 'bw'}"]`);
      click('[data-act=progBuild]'); click('[data-act=confirmOk]');
    });

    // Settings & languages
    if (d % 7 === 0) await step('settings: units/theme/language', async () => {
      R.setTab('settings');
      R.state.settings.units = R.state.settings.units === 'metric' ? 'imperial' : 'metric';
      R.save(); R.render();
      const lang = pick(['ar', 'so', 'zh', 'es']);
      R.setLang && R.setLang(lang);
      for (const t of ['today', 'food', 'workouts', 'program', 'progress', 'insights', 'settings']) { R.setTab(t); check(); }
      R.setLang && R.setLang('en');
    });

    // Overlays: open/close quickly, drawer, nested sheets
    await step('rapid overlays', async () => {
      for (let i = 0; i < 5; i++) { R.openDrawer(); R.closeDrawer(); }
      R.openDrawer(); R.openSheet({ type: 'confirm', title: 'x', body: 'y', okLabel: 'ok', onOk() {} }); R.closeDrawer(); R.closeSheet();
      A().openDemo({ dataset: { name: pick(['Barbell bench press', 'Hollow hold', EVIL[0], 'zottman curl', '']) } }); R.closeSheet();
    });

    // Past / future days
    if (d % 5 === 2) await step('log on another day', async () => {
      R.ui.date = R.addDays(R.todayKey(), pick([-1, -3, -10, 1]));
      R.setTab('today'); click('[data-act=water]'); R.setTab('food'); R.render();
      R.ui.date = R.todayKey();
    });

    // Offline days
    if (d === 15 || d === 16) await step('offline day', async () => {
      Object.defineProperty(navigator, 'onLine', { get: () => d !== 16, configurable: true });
      window.dispatchEvent(new Event(d === 15 ? 'offline' : 'online'));
      R.render();
    });
    // Storage full
    if (d === 22) await step('storage full', async () => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
      try { R.setTab('today'); click('[data-act=water]'); } finally { Storage.prototype.setItem = orig; }
    });

    // Night: just before midnight, start a workout, finish after midnight
    await step('midnight crossing', async () => {
      fakeNow = START + (d - 1) * 864e5 + (15 * 3600 + 59 * 60) * 1000 + 50 * 1000; // 23:59:50
      R.ui.date = R.todayKey();
      R.setTab('workouts');
      click('[data-act=newWorkout]');
      fakeNow += 30 * 1000; // now 00:00:20 next day
      click('[data-act=wSave]');
      if (R.ui.sheet) R.closeSheet();
      R.render();
    });

    // Every page renders
    await step('all pages', async () => {
      for (const t of Object.keys(R.views)) { if (['login', 'onboarding', 'admin'].includes(t)) continue; R.setTab(t); check(); }
    });
  };

  SIM.final = async function () {
    SIM.dayNo = 31;
    await step('streaks & quotes', () => {
      const q = R.dailyQuote();
      if (q.day !== 31 && q.day !== 30) log('quote day', 'expected day 30/31, got ' + q.day + ' (' + R.state.journeyStart + ')');
      const s = R.streaks ? R.streaks() : null;
      if (!s) log('streaks', 'missing');
    });
    await step('export/import round trip', () => {
      const before = JSON.stringify(R.state.days);
      const blob = JSON.parse(JSON.stringify(R.state));
      R.importData(blob);
      if (JSON.stringify(R.state.days) !== before) log('import', 'days changed after export/import');
    });
    await step('reload from storage', () => {
      const raw = localStorage.getItem(R.KEY);
      if (!raw) { log('storage', 'nothing saved'); return; }
      R.loadFromObject(JSON.parse(raw));
      for (const t of ['today', 'food', 'workouts', 'program', 'progress', 'insights']) { R.setTab(t); check(); }
      SIM.sizeKB = Math.round(raw.length / 1024);
    });
  };

  SIM.report = () => ({ count: issues.length, sizeKB: SIM.sizeKB, issues });
  function A() { return R.actions; }
})();
