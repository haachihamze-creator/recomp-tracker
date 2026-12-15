// App shell: login gate, header, ☰ menu, bottom tabs, event wiring, reminders and startup.
(function (R) {
  const A = R.actions;
  const TITLES = {
    today: 'Today', food: 'Food log', menu: 'Food menu', plan: 'Meal plan', workouts: 'Workouts',
    program: 'Workout plan', progress: 'Progress', bmi: 'BMI', settings: 'Settings',
    coach: 'My coach', compete: 'Weekly challenge', legal: 'Privacy & Terms',
  };
  const SUBS = {
    menu: 'Ready-made meals, no pork', plan: 'Weekly plan & grocery list', program: 'Built for your goal, fully editable',
    progress: 'Trends, streaks & body', bmi: 'Body Mass Index calculator', settings: 'Account, targets & data',
    coach: 'Your goal specialist', compete: 'Points, streaks & top 10', legal: 'How we protect your data',
  };
  const DATED = { today: true, food: true, workouts: true };
  const TAB_OF = { menu: 'food', plan: 'food', program: 'workouts', bmi: 'progress', coach: 'today', compete: 'progress' };

  const MENU_ITEMS = [
    ['today', '🏠', 'Today'],
    ['coach', '🧑‍🏫', 'My coach'],
    ['scan', '📷', 'Scan food or supplement'],
    ['food', '🍽️', 'Food log'],
    ['menu', '📖', 'Food menu'],
    ['plan', '🗓️', 'Meal plan & grocery'],
    ['workouts', '🏋️', 'Workouts'],
    ['program', '📋', 'Workout plan'],
    ['compete', '🏆', 'Weekly challenge & top 10'],
    ['progress', '📈', 'Progress'],
    ['bmi', '⚖️', 'BMI calculator'],
    ['settings', '⚙️', 'Settings'],
    ['legal', '🔒', 'Privacy & Terms'],
  ];

  function syncText() {
    const c = R.cloud;
    if (!(c && c.user)) return 'Saved on this device';
    return { saving: '☁️ Saving…', saved: '☁️ Synced & backed up', offline: '⚠️ Offline: will sync when back online', error: '⚠️ Sync problem: will retry', idle: '☁️ Online account' }[c.status] || '☁️ Online account';
  }
  R.onSyncStatus = () => { const el = document.getElementById('syncStatus'); if (el) el.textContent = syncText(); };

  function header() {
    const tab = R.ui.tab;
    const p = R.state.profile;
    const themeIcon = { system: R.icon.auto, dark: R.icon.moon, light: R.icon.sun }[R.state.settings.theme] || R.icon.auto;
    let title = TITLES[tab];
    let sub = SUBS[tab] || '';
    if (DATED[tab]) {
      const k = R.ui.date;
      if (tab === 'today') title = R.prettyDate(k) === 'Today' ? (p && p.name ? 'Hey, ' + R.esc(p.name.split(' ')[0]) : 'Today') : R.prettyDate(k);
      sub = R.parseKey(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + R.GOALS[p.goal].label;
    }
    const nav = DATED[tab] ? `<div class="datenav">
        <button class="icon-btn" data-act="prevDay" aria-label="Previous day">${R.icon.left}</button>
        ${R.ui.date !== R.todayKey() ? `<button class="btn sm" data-act="todayDay">Today</button>` : ''}
        <button class="icon-btn" data-act="nextDay" aria-label="Next day" ${R.ui.date >= R.todayKey() ? 'disabled' : ''}>${R.icon.right}</button>
      </div>` : '';
    return `<button class="icon-btn" data-act="openDrawer" aria-label="Open menu" aria-expanded="false">${R.icon.menu}</button>
      <div class="title"><h1>${title}</h1><div class="sub">${sub}</div></div>${nav}
      <button class="icon-btn" data-act="cycleTheme" aria-label="Change theme" title="Theme">${themeIcon}</button>`;
  }

  // ---------- ☰ Menu (drawer) ----------
  function drawerHtml() {
    const me = R.auth.current();
    const active = R.ui.tab;
    return `<div class="drawer-head">
        <div class="avatar">${R.esc((me ? me.name : '?').slice(0, 1).toUpperCase())}</div>
        <div style="min-width:0"><b>${R.esc(me ? me.name : '')}</b><div class="small muted" style="overflow:hidden;text-overflow:ellipsis">${R.cloud && R.cloud.user ? '' : '@'}${R.esc(me ? me.username : '')}</div>
          <div class="tiny muted" id="syncStatus">${syncText()}</div></div>
        <button class="icon-btn" data-act="closeDrawer" aria-label="Close menu" style="margin-left:auto"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <nav class="drawer-nav" aria-label="Main menu">
        ${MENU_ITEMS.map(([k, ic, l]) => `<button class="drawer-item ${active === k ? 'on' : ''}" data-act="drawerGo" data-v="${k}"><span class="di-ic">${ic}</span>${l}</button>`).join('')}
      </nav>
      <div class="drawer-foot">
        <button class="drawer-item" data-act="logout"><span class="di-ic">🚪</span>Log out</button>
      </div>`;
  }
  R.openDrawer = function () {
    const d = document.getElementById('drawer');
    d.innerHTML = drawerHtml();
    d.classList.add('open');
    d.setAttribute('aria-hidden', 'false');
    document.getElementById('drawerBackdrop').classList.add('open');
  };
  R.closeDrawer = function () {
    const d = document.getElementById('drawer');
    d.classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
    document.getElementById('drawerBackdrop').classList.remove('open');
  };
  A.openDrawer = () => R.openDrawer();
  A.closeDrawer = () => R.closeDrawer();
  A.drawerGo = (el) => {
    R.closeDrawer();
    if (el.dataset.v === 'scan') { R.openScanner(null); return; }
    R.setTab(el.dataset.v);
  };

  // ---------- Render ----------
  R.render = function () {
    const top = document.getElementById('top');
    const view = document.getElementById('view');
    if (!R.state) {
      document.body.classList.add('onboarding');
      top.innerHTML = '';
      view.innerHTML = R.views.login();
      return;
    }
    if (!R.state.profile || !R.state.targets) {
      document.body.classList.add('onboarding');
      top.innerHTML = '';
      view.innerHTML = R.views.onboarding();
      return;
    }
    document.body.classList.remove('onboarding');
    if (!R.views[R.ui.tab]) R.ui.tab = 'today';
    top.innerHTML = header();
    view.innerHTML = R.views[R.ui.tab]();
    const t = TAB_OF[R.ui.tab] || R.ui.tab;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    R.fillPhotos && R.fillPhotos();
    if (R.ui.tab === 'compete' && R.afterRenderCompete) R.afterRenderCompete();
    if (R.ui.tab === 'settings' && R.loadBackups) R.loadBackups();
  };

  R.setTab = function (tab) {
    R.ui.tab = tab;
    R.ui.profDraft = null;
    R.ui.progEditing = false;
    R.ui.progDraft = null;
    try { sessionStorage.setItem('recomp.tab', tab); } catch (e) {}
    R.render();
    window.scrollTo({ top: 0 });
  };

  A.tab = (el) => R.setTab(el.dataset.tab);
  A.closeSheet = () => R.closeSheet();
  A.prevDay = () => { R.ui.date = R.addDays(R.ui.date, -1); R.render(); };
  A.nextDay = () => { if (R.ui.date < R.todayKey()) { R.ui.date = R.addDays(R.ui.date, 1); R.render(); } };
  A.todayDay = () => { R.ui.date = R.todayKey(); R.render(); };

  // ---------- Event delegation ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = A[el.dataset.act];
    if (fn) fn(el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const fn = A[el.dataset.change];
    if (fn) fn(el, e);
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (!el) return;
    const fn = A[el.dataset.input];
    if (fn) fn(el, e);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.getElementById('drawer').classList.contains('open')) { R.closeDrawer(); return; }
      if (R.ui.sheet) { R.closeSheet(); return; }
    }
    if (e.key !== 'Enter') return;
    const el = e.target.closest('[data-enter]');
    if (el) { e.preventDefault(); const fn = A[el.dataset.enter]; if (fn) fn(el, e); return; }
    if (e.target.id === 'foodQ') {
      const first = document.querySelector('#results [data-act="pickFood"]');
      if (first) { e.preventDefault(); A.pickFood(first, { target: first }); }
    }
  });

  // ---------- Reminders ----------
  const fired = {};
  function notify(msg) {
    R.toast(msg, 6000);
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      try { new Notification('Recomp', { body: msg }); } catch (e) {}
    }
  }
  function tick() {
    if (!R.state || !R.state.profile) return;
    const rem = R.state.settings.reminders;
    const now = new Date();
    const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const today = R.todayKey();
    if (rem.water && now.getHours() >= 8 && now.getHours() < 22) {
      const d = R.peekDay(today);
      const enough = d && d.water >= R.state.targets.water;
      if (!enough && Date.now() - (R.state.lastWaterAt || 0) > rem.waterEvery * 60000) {
        R.state.lastWaterAt = Date.now(); R.save();
        notify('💧 Time for some water');
      }
    }
    if (rem.meals) {
      rem.mealTimes.forEach((t, i) => {
        const id = (R.KEY || '') + today + t;
        if (t === hhmm && !fired[id]) {
          fired[id] = true;
          notify('🍽️ Time to log Meal ' + (i + 1));
        }
      });
    }
  }

  // ---------- Start ----------
  R.ui.date = R.todayKey();
  try { const t = sessionStorage.getItem('recomp.tab'); if (t && TITLES[t]) R.ui.tab = t; } catch (e) {}
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => R.applyTheme());
  (async function start() {
    if (R.cloud && R.cloud.enabled) {
      document.getElementById('view').innerHTML = '<div class="onboard"><div class="card" style="text-align:center"><div class="logo">RE<span>COMP</span></div><div class="spinner" style="margin-top:16px"></div><p class="small muted">Loading your account…</p></div></div>';
      document.body.classList.add('onboarding');
      await R.cloud.init();
      if (R.cloud.user) R._welcomed = R.KEY; // returning visit: no welcome toast
    } else {
      const me = R.auth.current();
      if (me) R.loadUserData(me.id);
    }
    R.applyTheme();
    R.render();
  })();
  setInterval(tick, 20000);

  // Roll over to the new day if the app is left open past midnight.
  let lastToday = R.todayKey();
  setInterval(() => {
    const t = R.todayKey();
    if (t !== lastToday) {
      if (R.ui.date === lastToday) R.ui.date = t;
      lastToday = t;
      if (!R.ui.sheet && R.state) R.render();
    }
  }, 60000);
})(window.R = window.R || {});
