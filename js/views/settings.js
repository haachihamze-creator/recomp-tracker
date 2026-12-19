// Settings, first-run setup (profile + training), and account.
(function (R) {
  const A = R.actions;

  // ---------- Profile form (shared by setup and Settings) ----------
  function profileForm(p, withTraining) {
    const d = R.ui.profDraft || p || { name: R.ui.pendingName || ((R.auth.current() || {}).name) || '', sex: 'male', age: '', heightIn: null, weightLb: null, activity: 'moderate', goal: 'recomp' };
    const tr = d.training || { days: 4, level: 'beginner', place: 'gym' };
    const chips = (key, opts, act) => Object.entries(opts).map(([k, l]) => `<button type="button" class="chip ${String(tr[key]) === String(k) ? 'on' : ''}" data-act="${act}" data-k="${key}" data-v="${k}">${l}</button>`).join('');
    return `
      <div class="form-grid" id="profForm">
        <div class="field full"><label for="pName">Name</label><input type="text" id="pName" value="${R.esc(d.name || '')}" autocomplete="name" /></div>
        <div class="field"><label for="pSex">Sex</label><select id="pSex"><option value="male" ${d.sex === 'male' ? 'selected' : ''}>Male</option><option value="female" ${d.sex === 'female' ? 'selected' : ''}>Female</option></select></div>
        <div class="field"><label for="pAge">Age</label><input type="number" id="pAge" inputmode="numeric" value="${d.age || ''}" placeholder="e.g. 25" /></div>
        <div class="field full"><label>Units</label>
          <div class="seg">
            <button type="button" class="${!R.metric() ? 'on' : ''}" data-act="formUnits" data-v="imperial">ft / in · lb</button>
            <button type="button" class="${R.metric() ? 'on' : ''}" data-act="formUnits" data-v="metric">cm · kg</button>
          </div>
        </div>
        <div class="field"><label for="pH">Height</label>${R.heightInput('pH', d.heightIn, 'profBmi')}</div>
        <div class="field"><label for="pW">Weight (${R.U.wu()})</label><input type="number" id="pW" inputmode="decimal" step="0.1" value="${d.weightLb ? R.U.w(d.weightLb) : ''}" placeholder="${R.metric() ? 'e.g. 77' : 'e.g. 170'}" data-input="profBmi" /></div>
        <div class="field full"><div class="bmi-mini" id="profBmi">${bmiMini(d.weightLb, d.heightIn)}</div></div>
        <div class="field full"><label for="pAct">Activity level</label><select id="pAct">${Object.entries(R.ACTIVITY).map(([k, v]) => `<option value="${k}" ${d.activity === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
        <div class="field full"><label>Goal</label>
          <div class="chips" id="pGoal">${Object.entries(R.GOALS).map(([k, v]) => `<button type="button" class="chip ${d.goal === k ? 'on' : ''}" data-act="pickGoal" data-v="${k}">${v.label}</button>`).join('')}</div>
          <div class="tiny muted" id="goalDesc">${R.GOALS[d.goal] ? R.GOALS[d.goal].desc : ''}</div>
        </div>
        ${withTraining ? `
        <div class="field full"><label>Training days per week</label><div class="chips">${chips('days', { 3: '3', 4: '4', 5: '5', 6: '6' }, 'pickTrain')}</div></div>
        <div class="field full"><label>Experience</label><div class="chips">${chips('level', R.LEVELS, 'pickTrain')}</div></div>
        <div class="field full"><label>Where you train</label><div class="chips">${chips('place', R.PLACES, 'pickTrain')}</div></div>` : ''}
      </div>`;
  }

  function bmiMini(lb, inch) {
    const b = R.bmi(lb, inch);
    if (!b) return '<span class="small muted">Your BMI will show here automatically.</span>';
    const i = R.bmiInfo(b);
    return `<span class="small">BMI <b class="num">${R.fmt(b, 1)}</b> · <b style="color:${i.color}">${i.label}</b></span>`;
  }

  // Reads the form without validating (used when switching units).
  function readRaw() {
    const g = document.querySelector('#pGoal .chip.on');
    const w = parseFloat(document.getElementById('pW').value);
    const prev = R.ui.profDraft || R.state.profile || {};
    // If the shown weight wasn't changed, keep the exact stored value (avoids lb↔kg rounding drift).
    const shown = prev.weightLb != null ? parseFloat(R.U.w(prev.weightLb)) : NaN;
    const same = !isNaN(w) && !isNaN(shown) && Math.abs(w - shown) < 1e-9;
    return {
      name: document.getElementById('pName').value.trim(),
      sex: document.getElementById('pSex').value,
      age: parseInt(document.getElementById('pAge').value, 10) || '',
      heightIn: R.parseHeight(document.getElementById('pH').value, R.metric()),
      weightLb: isNaN(w) ? null : same ? prev.weightLb : Math.round(R.U.wIn(w) * 10) / 10,
      activity: document.getElementById('pAct').value,
      goal: g ? g.dataset.v : 'recomp',
      training: Object.assign({ days: 4, level: 'beginner', place: 'gym' }, prev.training || {}),
    };
  }
  function readProfile() {
    const p = readRaw();
    if (!(p.age >= 13 && p.age <= 100)) return R.toast('Enter an age between 13 and 100'), null;
    if (!p.heightIn) return R.toast(R.metric() ? 'Enter your height in cm (e.g. 175)' : 'Enter your height like 5\'9"'), null;
    if (!(p.weightLb >= 50 && p.weightLb <= 700)) return R.toast('Enter your weight in ' + R.U.wu()), null;
    return p;
  }

  A.profBmi = () => {
    const box = document.getElementById('profBmi');
    if (!box) return;
    const w = parseFloat(document.getElementById('pW').value);
    box.innerHTML = bmiMini(isNaN(w) ? null : R.U.wIn(w), R.parseHeight(document.getElementById('pH').value, R.metric()));
  };
  A.formUnits = (el) => {
    if (R.state.settings.units === el.dataset.v) return;
    R.ui.profDraft = readRaw();
    R.state.settings.units = el.dataset.v;
    R.save(); R.render();
  };
  A.pickGoal = (el) => {
    document.querySelectorAll('#pGoal .chip').forEach((c) => c.classList.toggle('on', c === el));
    document.getElementById('goalDesc').textContent = R.GOALS[el.dataset.v].desc;
  };
  A.pickTrain = (el) => {
    R.ui.profDraft = readRaw();
    R.ui.profDraft.training[el.dataset.k] = el.dataset.k === 'days' ? +el.dataset.v : el.dataset.v;
    R.render();
  };

  // ---------- First run ----------
  R.views.onboarding = function () {
    return `<div class="onboard">
      <div class="card">
        <div class="logo">RE<span>COMP</span></div>
        <p class="muted" style="margin:6px 0 16px">Tell us about you. We'll set your calories, macros and a workout plan for your goal. You can change anything later.</p>
        ${profileForm(null, true)}
        <button class="btn primary block" style="margin-top:16px" data-act="finishSetup">Build my targets & plan →</button>
        <button class="btn ghost block" style="margin-top:8px" data-act="logout">Log out</button>
      </div>
    </div>`;
  };
  A.finishSetup = () => {
    const p = readProfile();
    if (!p) return;
    R.state.profile = p;
    R.state.targets = R.calcTargets(p);
    R.state.weights[R.todayKey()] = p.weightLb;
    R.state.program = R.buildProgram(p.goal, p.training.days, p.training.level, p.training.place);
    R.ui.profDraft = null;
    R.save();
    R.ui.tab = 'today';
    R.render();
    R.toast('Targets set: ' + R.fmt(R.state.targets.cal) + ' kcal · ' + R.state.targets.protein + 'g protein. Your workout plan is ready.', 4500);
  };

  // ---------- Settings view ----------
  R.views.settings = function () {
    const S = R.state;
    const T = S.targets;
    const calc = R.calcTargets(S.profile);
    const rem = S.settings.reminders;
    const me = R.auth.current();
    const cloudOn = !!(R.cloud && R.cloud.user);
    const tRow = (k, label, unit, val) => `<div class="field"><label for="t-${k}">${label}${unit ? ' (' + unit + ')' : ''}</label><input type="number" inputmode="numeric" id="t-${k}" value="${val != null ? val : T[k]}" /></div>`;

    return `
    <div class="grid2">
      <div class="card">
        <div class="card-head"><h3>👤 Account</h3></div>
        <div class="row" style="gap:12px">
          <div class="avatar">${R.esc((me ? me.name : '?').slice(0, 1).toUpperCase())}</div>
          <div style="min-width:0"><b>${R.esc(me ? me.name : '')}</b><div class="small muted" style="overflow:hidden;text-overflow:ellipsis">${cloudOn ? '' : '@'}${R.esc(me ? me.username : '')}</div>
            <div class="tiny muted">${cloudOn ? '☁️ Online account · synced & backed up daily' : '📱 Saved on this device'}</div></div>
        </div>
        <div class="row wrap" style="margin-top:14px">
          <button class="btn" data-act="changePw">Change password</button>
          <button class="btn primary" data-act="logout">Log out</button>
        </div>
        <button class="btn danger sm" style="margin-top:12px" data-act="deleteAccount">Delete account</button>
      </div>

      <div class="card">
        <div class="card-head"><h3>Profile & goal</h3></div>
        ${profileForm(S.profile, false)}
        <button class="btn primary block" style="margin-top:14px" data-act="saveProfile">Save profile</button>
      </div>

      <div class="card">
        <div class="card-head"><h3>Daily targets</h3><span class="badge">${S.customTargets ? 'Custom' : 'Auto'}</span></div>
        <p class="small muted" style="margin-top:-6px">Suggested for ${R.GOALS[S.profile.goal].label}: <b class="num">${R.fmt(calc.cal)}</b> kcal · <b class="num">${calc.protein}g</b> protein (maintenance ≈ ${R.fmt(calc.tdee)} kcal).</p>
        <div class="form-grid">
          ${tRow('cal', 'Calories', 'kcal')}
          ${tRow('protein', 'Protein', 'g')}
          ${tRow('carbs', 'Carbs', 'g')}
          ${tRow('fat', 'Fat', 'g')}
          ${tRow('fiber', 'Fiber', 'g')}
          ${tRow('water', 'Water', R.U.vu(), R.U.vol(T.water))}
          ${tRow('steps', 'Steps', '')}
          ${tRow('sleep', 'Sleep', 'h')}
        </div>
        <div class="row" style="margin-top:14px">
          <button class="btn" data-act="resetTargets">Use suggested</button>
          <span class="spacer"></span>
          <button class="btn primary" data-act="saveTargets">Save targets</button>
        </div>
        <div class="divider"></div>
        <div class="toggle"><div><b>Add workout calories back</b><div class="small muted">Raise today's calorie target by what you burned.</div></div>
          <label class="switch"><input type="checkbox" data-change="toggleAddBack" ${S.settings.addBackExercise ? 'checked' : ''}/><span></span></label></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Language, look & units</h3></div>
        <div class="label">Language</div>
        <div class="lang-grid" style="margin-top:6px">${Object.entries(R.LANGS).map(([k, v]) => `<button class="chip ${R.lang() === k ? 'on' : ''}" data-act="setLang" data-v="${k}" data-noi18n>${v.native}</button>`).join('')}</div>
        <div class="label">Theme</div>
        <div class="seg" style="margin-top:6px">
          ${[['system', 'Auto'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<button class="${S.settings.theme === k ? 'on' : ''}" data-act="setTheme" data-v="${k}">${l}</button>`).join('')}
        </div>
        <p class="tiny muted">Auto follows your phone or computer's light/dark setting.</p>
        <div class="label">Units</div>
        <div class="seg" style="margin-top:6px">
          <button class="${!R.metric() ? 'on' : ''}" data-act="setUnits" data-v="imperial">ft / in · lb</button>
          <button class="${R.metric() ? 'on' : ''}" data-act="setUnits" data-v="metric">cm · kg</button>
        </div>
        <p class="tiny muted" style="margin-bottom:0">Water is always shown in millilitres and litres.</p>
      </div>

      <div class="card">
        <div class="card-head"><h3>🔔 Notifications & reminders</h3></div>
        ${cloudOn ? `<div class="toggle"><div><b>Phone notifications</b><div class="small muted">Your water, meal and streak reminders below come to your phone, even when Recomp is closed.</div></div>
          <label class="switch"><input type="checkbox" id="pushToggle" data-change="togglePush"/><span></span></label></div>
        <div id="pushTestRow" class="row wrap" style="gap:8px;margin:2px 0 6px;display:none"><button class="btn sm" data-act="pushTest">🔔 Send a test notification</button><span class="tiny muted">It should arrive in a few seconds.</span></div>
        <div class="divider"></div>` : ''}
        <div class="toggle"><div><b>Water reminders</b><div class="small muted">Every <input type="number" min="15" step="15" value="${rem.waterEvery}" style="width:76px;padding:4px 8px;display:inline-block" data-change="waterEvery" aria-label="Minutes between water reminders"/> min, 8am–10pm</div></div>
          <label class="switch"><input type="checkbox" data-change="toggleWaterRem" ${rem.water ? 'checked' : ''}/><span></span></label></div>
        <div class="toggle"><div><b>Meal reminders</b><div class="small muted">At the times below</div></div>
          <label class="switch"><input type="checkbox" data-change="toggleMealRem" ${rem.meals ? 'checked' : ''}/><span></span></label></div>
        <div class="row wrap" style="gap:8px;margin-top:6px">
          ${rem.mealTimes.map((t, i) => `<div class="row" style="gap:4px"><input type="time" value="${t}" style="width:130px" data-change="mealTime" data-i="${i}" aria-label="Meal reminder time"/><button class="btn sm ghost" data-act="removeMealTime" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}
          <button class="btn sm" data-act="addMealTime">+ Time</button>
        </div>
        <p class="tiny muted" style="margin-bottom:0">${cloudOn ? 'With Phone notifications on, these arrive even when the app is closed. You also get an 8 pm warning if your streak is about to end.' : 'Reminders show while the app is open.'}</p>
      </div>

      <div class="card">
        <div class="card-head"><h3>📷 Food scanner (AI)</h3><span class="badge">${cloudOn || S.settings.ai.key ? 'Ready' : 'Needs key'}</span></div>
        ${cloudOn ? '<p class="small muted" style="margin:-6px 0 0">Included with your account: up to 40 photo scans a day, plus unlimited barcode scans. Photos are analyzed and then discarded; they are not saved.</p>' : `<p class="small muted" style="margin-top:-6px">Photos of meals, nutrition labels and supplements are read by Google Gemini. Barcodes work without a key.</p>
        <ol class="small muted" style="margin:0 0 12px;padding-left:18px">
          <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="accent">aistudio.google.com/apikey</a> and sign in with Google.</li>
          <li>Click <b>Create API key</b> and copy it.</li>
          <li>Paste it below and tap Save.</li>
        </ol>
        <div class="field"><label for="aiKey">Gemini API key</label>
          <div class="row"><input type="password" id="aiKey" value="${R.esc(S.settings.ai.key)}" placeholder="Paste your key here" autocomplete="off" spellcheck="false" data-enter="saveAiKey"/><button class="btn primary" data-act="saveAiKey">Save</button></div>
        </div>
        <div class="field" style="margin-top:10px"><label for="aiModel">Model</label><input type="text" id="aiModel" value="${R.esc(S.settings.ai.model)}" data-change="saveAiModel" spellcheck="false"/></div>
        <p class="tiny muted" style="margin-bottom:0">Your key is saved in your account on this device and is left out of backup files. Scanned photos are sent to Google and are not saved in the app.</p>`}
      </div>

      <div class="card">
        <div class="card-head"><h3>Supplements</h3></div>
        <div class="chips">${S.supplements.map((s, i) => `<span class="pill">${R.esc(s)}<button data-act="removeSupp" data-i="${i}" aria-label="Remove">×</button></span>`).join('') || '<span class="small muted">None yet.</span>'}</div>
        <div class="row" style="margin-top:10px"><input type="text" id="suppIn" placeholder="e.g. Fish oil, Vitamin D" data-enter="addSupp" aria-label="Supplement name"/><button class="btn" data-act="addSupp">Add</button></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>My foods & presets</h3><button class="btn sm" data-act="newCustomFood">+ Food</button></div>
        <div class="label">Presets</div>
        <div class="list">${S.presets.length ? S.presets.map((p, i) => `<div class="item"><div class="grow"><div class="name">${R.esc(p.name)}</div><div class="sub num">${R.fmt(R.sumItems(p.items)[0])} kcal · ${R.esc(p.items.map((x) => x.name).join(', '))}</div></div><button class="btn sm ghost" data-act="removePreset" data-i="${i}">Delete</button></div>`).join('') : '<div class="empty">Save any meal as a preset from the Food tab.</div>'}</div>
        <div class="label" style="margin-top:12px">Custom foods</div>
        <div class="list">${S.customFoods.length ? S.customFoods.map((f, i) => `<div class="item"><div class="grow"><div class="name">${R.esc(f.name)}</div><div class="sub num">${R.esc(f.portion)} · ${R.fmt(f.base[0])} kcal · ${R.fmt(f.base[1])}g protein</div></div><button class="btn sm ghost" data-act="removeCustomFood" data-i="${i}">Delete</button></div>`).join('') : '<div class="empty">No custom foods yet.</div>'}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>🥗 Food rules</h3></div>
        <div class="toggle"><div><b>No pork</b><div class="small muted">Coach and scanner warn about pork, bacon, ham and gelatin.</div></div>
          <label class="switch"><input type="checkbox" data-change="toggleNoPork" ${S.settings.noPork !== false ? 'checked' : ''}/><span></span></label></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>🔒 Privacy & Terms</h3></div>
        <p class="small muted" style="margin-top:-6px">How your data is collected, protected and deleted, plus the terms of use and health disclaimer.</p>
        <button class="btn" data-act="tab" data-tab="legal">Read Privacy Policy & Terms</button>
      </div>

      <div class="card span2">
        <div class="card-head"><h3>Your data</h3></div>
        <p class="small muted" style="margin-top:-6px">${cloudOn ? 'Saved securely online and synced to every device you sign in on. A backup is made automatically every day (last 30 kept).' : 'Saved in this browser under your account. Use a backup file to move your data between your phone and computer.'}</p>
        ${cloudOn ? `<div class="label">☁️ Cloud backups</div>
          <div id="backupList" class="list" style="margin:6px 0 10px"><div class="small muted">Loading backups…</div></div>
          <button class="btn" data-act="backupNow" style="margin-bottom:12px">☁️ Back up now</button>` : ''}
        <div class="row wrap">
          <button class="btn primary" data-act="exportData">⬇ Export backup file</button>
          <label class="btn" style="cursor:pointer">⬆ Import backup file<input type="file" accept="application/json,.json" data-change="importData" hidden/></label>
          <span class="spacer"></span>
          <button class="btn danger" data-act="resetData">Erase my data</button>
        </div>
      </div>
    </div>`;
  };

  A.setLang = (el) => R.setLang(el.dataset.v);
  A.openLang = () => R.openSheet({ type: 'lang' });
  R.sheets.lang = () => `${R.sheetHead('Language')}
    <div class="list">${Object.entries(R.LANGS).map(([k, v]) => `<button class="item tap lang-row ${R.lang() === k ? 'picked-row' : ''}" data-act="setLang" data-v="${k}" data-noi18n><span class="grow name">${v.native}</span>${R.lang() === k ? '<span class="accent">✓</span>' : ''}</button>`).join('')}</div>`;
  R.afterRenderSettings = async () => {
    const t = document.getElementById('pushToggle');
    if (t && R.cloud && R.cloud.pushEnabled) t.checked = await R.cloud.pushEnabled().catch(() => false);
    const row = document.getElementById('pushTestRow');
    if (row && t) row.style.display = t.checked ? '' : 'none';
  };
  A.pushTest = async (el) => {
    el.disabled = true;
    try { await R.cloud.pushTest(); R.toast('Test sent. Check your notifications 🔔'); }
    catch (e) { R.toast(e.message, 6000); }
    setTimeout(() => { el.disabled = false; }, 3000);
  };
  A.togglePush = async (el) => {
    try {
      if (el.checked) {
        await R.cloud.enablePush();
        // Nothing to remind about yet? Switch on water reminders so the phone gets something useful.
        const rem = R.state.settings.reminders;
        if (!rem.water && !rem.meals) { rem.water = true; R.state.lastWaterAt = Date.now(); R.save(); R.render(); }
        R.toast('Phone notifications on ✅ Tap "Send a test notification" to check.', 6000);
      } else { await R.cloud.disablePush(); R.toast('Phone notifications off'); }
    } catch (e) { el.checked = !el.checked; R.toast(e.message, 8000); }
    if (R.afterRenderSettings) R.afterRenderSettings();
  };
  A.toggleWaterPush = async (el) => {
    try {
      if (el.checked && !(await R.cloud.pushEnabled())) await R.cloud.enablePush();
      await R.cloud.setWaterPush(el.checked);
      R.toast(el.checked ? '💧 Water reminders on' : 'Water reminders off');
      R.render();
    } catch (e) { el.checked = !el.checked; R.toast(e.message, 6000); }
  };

  A.saveProfile = () => {
    const p = readProfile();
    if (!p) return;
    const oldGoal = R.state.profile.goal;
    p.training = R.state.profile.training || p.training;
    R.state.profile = p;
    R.ui.profDraft = null;
    if (!R.state.customTargets) R.state.targets = R.calcTargets(p);
    R.state.weights[R.todayKey()] = R.state.weights[R.todayKey()] != null ? R.state.weights[R.todayKey()] : p.weightLb;
    R.save(); R.render();
    R.toast(R.state.customTargets ? 'Profile saved (custom targets kept)' : 'Profile saved, targets updated');
    if (oldGoal !== p.goal) {
      R.confirmSheet('Update your workout plan?', `Your goal is now <b>${R.GOALS[p.goal].label}</b>. Rebuild your workout plan for it? This replaces any edits you made to your plan.`, 'Rebuild plan', () => {
        const t = p.training;
        R.state.program = R.buildProgram(p.goal, t.days, t.level, t.place);
        R.save(); R.render(); R.toast('New ' + R.GOALS[p.goal].label + ' plan ready');
      });
    }
  };
  A.saveTargets = () => {
    const keys = ['cal', 'protein', 'carbs', 'fat', 'fiber', 'water', 'steps', 'sleep'];
    const next = Object.assign({}, R.state.targets);
    for (const k of keys) {
      const v = parseFloat(document.getElementById('t-' + k).value);
      if (!(v > 0)) { R.toast('Every target needs a number above 0'); return; }
      next[k] = k === 'water' ? Math.round(R.U.volIn(v) * 10) / 10 : v;
    }
    R.state.targets = next;
    R.state.customTargets = true;
    R.save(); R.render(); R.toast('Targets saved');
  };
  A.resetTargets = () => {
    R.state.targets = R.calcTargets(R.state.profile);
    R.state.customTargets = false;
    R.save(); R.render(); R.toast('Using suggested targets');
  };
  A.toggleAddBack = (el) => { R.state.settings.addBackExercise = el.checked; R.save(); };
  // Keep what the person has typed in the profile form when the page re-draws.
  R.keepProfileDraft = () => { if (document.getElementById('profForm')) R.ui.profDraft = readRaw(); };
  A.setTheme = (el) => { R.keepProfileDraft(); R.state.settings.theme = el.dataset.v; R.save(); R.applyTheme(); R.render(); };
  A.cycleTheme = () => {
    const order = ['system', 'dark', 'light'];
    const t = order[(order.indexOf(R.state.settings.theme) + 1) % 3];
    R.keepProfileDraft();
    R.state.settings.theme = t; R.save(); R.applyTheme(); R.render();
    R.toast('Theme: ' + (t === 'system' ? 'Auto' : t[0].toUpperCase() + t.slice(1)));
  };

  function askNotify() {
    if ('Notification' in window && Notification.permission === 'default') {
      try { Notification.requestPermission(); } catch (e) {}
    }
  }
  A.toggleWaterRem = (el) => { R.state.settings.reminders.water = el.checked; if (el.checked) { askNotify(); R.state.lastWaterAt = Date.now(); } R.save(); };
  A.toggleMealRem = (el) => { R.state.settings.reminders.meals = el.checked; if (el.checked) askNotify(); R.save(); };
  A.waterEvery = (el) => { const v = parseInt(el.value, 10); if (v >= 15) { R.state.settings.reminders.waterEvery = v; R.save(); } };
  A.mealTime = (el) => { R.state.settings.reminders.mealTimes[+el.dataset.i] = el.value; R.save(); };
  A.addMealTime = () => { R.state.settings.reminders.mealTimes.push('16:00'); R.save(); R.render(); };
  A.removeMealTime = (el) => { R.state.settings.reminders.mealTimes.splice(+el.dataset.i, 1); R.save(); R.render(); };

  A.saveAiKey = () => {
    R.state.settings.ai.key = document.getElementById('aiKey').value.trim();
    R.save(); R.render();
    R.toast(R.state.settings.ai.key ? 'Gemini key saved' : 'Gemini key removed');
  };
  A.saveAiModel = (el) => { R.state.settings.ai.model = el.value.trim() || 'gemini-3.6-flash'; R.save(); R.toast('Model saved'); };

  A.addSupp = () => {
    const v = document.getElementById('suppIn').value.trim();
    if (!v || R.state.supplements.includes(v)) return;
    R.state.supplements.push(v); R.save(); R.render();
  };
  A.removeSupp = (el) => { R.state.supplements.splice(+el.dataset.i, 1); R.save(); R.render(); };
  A.removePreset = (el) => {
    const p = R.state.presets[+el.dataset.i];
    R.confirmSheet('Delete preset?', '“' + R.esc(p.name) + '” will be removed. Meals you already logged stay.', 'Delete', () => {
      R.state.presets.splice(+el.dataset.i, 1); R.save(); R.render();
    });
  };
  A.removeCustomFood = (el) => {
    const f = R.state.customFoods[+el.dataset.i];
    R.confirmSheet('Delete food?', '“' + R.esc(f.name) + '” will be removed from your list. Meals you already logged stay.', 'Delete', () => {
      R.state.customFoods.splice(+el.dataset.i, 1);
      R.state.favorites = R.state.favorites.filter((id) => id !== f.id);
      R.save(); R.render();
    });
  };

  A.exportData = () => {
    const copy = JSON.parse(JSON.stringify(R.state));
    if (copy.settings && copy.settings.ai) copy.settings.ai.key = ''; // never put the API key in a backup file
    const blob = new Blob([JSON.stringify(copy)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'recomp-backup-' + R.todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    R.toast('Backup downloaded');
  };
  A.importData = (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let obj;
      try { obj = JSON.parse(reader.result); } catch (e) { R.toast('That file is not a valid backup'); return; }
      R.confirmSheet('Replace your data?', 'Importing replaces everything in your account on this device with the backup file.', 'Import', () => {
        const key = R.state.settings.ai.key;
        try { R.importData(obj); if (!R.state.settings.ai.key) { R.state.settings.ai.key = key; R.save(); } R.applyTheme(); R.render(); R.toast('Backup imported'); } catch (e) { R.toast(e.message); }
      });
    };
    reader.readAsText(file);
    el.value = '';
  };
  A.resetData = () => R.confirmSheet('Erase your data?', 'This permanently deletes your logs, photos, plan and settings. Your account stays. Export a backup first if you want to keep them.', 'Erase my data', () => {
    R.resetAll(); R.applyTheme(); R.render(); R.toast('Your data was erased');
  });

  A.toggleNoPork = (el) => { R.state.settings.noPork = el.checked; R.save(); };

  // ---------- Cloud backups ----------
  R.loadBackups = async function () {
    const box = document.getElementById('backupList');
    if (!box || !(R.cloud && R.cloud.user)) return;
    try {
      const list = await R.cloud.listBackups();
      const b = document.getElementById('backupList');
      if (!b) return;
      b.innerHTML = list.length
        ? list.map((x) => `<div class="item"><div class="grow"><div class="name">${new Date(x.created_at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div></div><button class="btn sm" data-act="restoreBackup" data-id="${x.id}" data-when="${R.esc(new Date(x.created_at).toLocaleString())}">Restore</button></div>`).join('')
        : '<div class="empty">No backups yet. One is made automatically today.</div>';
    } catch (e) { const b = document.getElementById('backupList'); if (b) b.innerHTML = `<div class="small" style="color:var(--danger)">${R.esc(e.message)}</div>`; }
  };
  A.backupNow = async () => {
    try { await R.cloud.backupNow(); R.toast('Backup saved'); R.loadBackups(); } catch (e) { R.toast(e.message); }
  };
  A.restoreBackup = (el) => R.confirmSheet('Restore this backup?', `Your current data will be replaced with the backup from <b>${R.esc(el.dataset.when)}</b>. Tip: tap “Back up now” first if you might want today's data back.`, 'Restore', async () => {
    try { await R.cloud.restoreBackup(+el.dataset.id); R.applyTheme(); R.render(); R.toast('Backup restored'); } catch (e) { R.toast(e.message); }
  });

  // ---------- Account actions ----------
  A.logout = async () => {
    R.closeSheet();
    R.closeDrawer && R.closeDrawer();
    if (R.cloud && R.cloud.user) await R.cloud.signOut();
    else R.auth.signOut();
    R._welcomed = null;
    R.ui.authMode = 'signin';
    R.ui.profDraft = null;
    R.applyTheme();
    R.render();
    window.scrollTo({ top: 0 });
  };
  A.changePw = () => R.openSheet({ type: R.cloud && R.cloud.user ? 'changePwCloud' : 'changePw' });
  R.sheets.changePwCloud = () => `${R.sheetHead('Set a new password')}
    <p class="small muted" style="margin-top:0">If you sign in with Google, you don't need a password, but you can add one to also sign in with your email.</p>
    <div class="stack">
      <div class="field"><label for="cpNew">New password</label><input type="password" id="cpNew" autocomplete="new-password" /></div>
      <div class="field"><label for="cpNew2">Confirm new password</label><input type="password" id="cpNew2" autocomplete="new-password" data-enter="changePwCloudOk" /></div>
      <div class="small" id="cpErr" style="color:var(--danger);min-height:1em"></div>
      <button class="btn primary block" data-act="changePwCloudOk">Save password</button>
    </div>`;
  A.changePwCloudOk = async () => {
    const a = document.getElementById('cpNew').value, b = document.getElementById('cpNew2').value;
    if (a.length < 6) { document.getElementById('cpErr').textContent = 'Password must be at least 6 characters'; return; }
    if (a !== b) { document.getElementById('cpErr').textContent = 'The passwords do not match'; return; }
    try { await R.cloud.setPassword(a); R.closeSheet(); R.toast('Password saved'); } catch (e) { document.getElementById('cpErr').textContent = e.message; }
  };
  R.sheets.changePw = () => `${R.sheetHead('Change password')}
    <div class="stack">
      <div class="field"><label for="cpOld">Current password</label><input type="password" id="cpOld" autocomplete="current-password" /></div>
      <div class="field"><label for="cpNew">New password</label><input type="password" id="cpNew" autocomplete="new-password" /></div>
      <div class="field"><label for="cpNew2">Confirm new password</label><input type="password" id="cpNew2" autocomplete="new-password" data-enter="changePwOk" /></div>
      <div class="small" id="cpErr" style="color:var(--danger);min-height:1em"></div>
      <button class="btn primary block" data-act="changePwOk">Change password</button>
    </div>`;
  A.changePwOk = () => {
    try {
      R.auth.changePassword(document.getElementById('cpOld').value, document.getElementById('cpNew').value, document.getElementById('cpNew2').value);
    } catch (e) { document.getElementById('cpErr').textContent = e.message; return; }
    R.closeSheet(); R.toast('Password changed');
  };
  A.deleteAccount = () => R.openSheet({ type: R.cloud && R.cloud.user ? 'deleteAccountCloud' : 'deleteAccount' });
  R.sheets.deleteAccountCloud = () => `${R.sheetHead('Delete account')}
    <p class="small muted" style="margin-top:0">This permanently deletes your account, all your data, photos and backups from our servers. It can't be undone. You may want to export a backup file first.</p>
    <div class="field"><label for="daPw">Type DELETE to confirm</label><input type="text" id="daPw" autocomplete="off" autocapitalize="characters" data-enter="deleteAccountCloudOk" /></div>
    <div class="small" id="daErr" style="color:var(--danger);min-height:1em;margin-top:6px"></div>
    <div class="row" style="margin-top:8px"><span class="spacer"></span><button class="btn ghost" data-act="closeSheet">Cancel</button><button class="btn danger" data-act="deleteAccountCloudOk">Delete forever</button></div>`;
  A.deleteAccountCloudOk = async () => {
    if (document.getElementById('daPw').value.trim().toUpperCase() !== 'DELETE') { document.getElementById('daErr').textContent = 'Type DELETE to confirm'; return; }
    document.getElementById('daErr').textContent = 'Deleting…';
    try { await R.cloud.deleteAccount(); } catch (e) { document.getElementById('daErr').textContent = e.message; return; }
    R.closeSheet(); R._welcomed = null; R.ui.authMode = 'signup'; R.applyTheme(); R.render(); R.toast('Your account and data were deleted');
  };
  R.sheets.deleteAccount = () => `${R.sheetHead('Delete account')}
    <p class="small muted" style="margin-top:0">This permanently deletes your account and all its data from this device. It can't be undone.</p>
    <div class="field"><label for="daPw">Type your password to confirm</label><input type="password" id="daPw" autocomplete="current-password" data-enter="deleteAccountOk" /></div>
    <div class="small" id="daErr" style="color:var(--danger);min-height:1em;margin-top:6px"></div>
    <div class="row" style="margin-top:8px"><span class="spacer"></span><button class="btn ghost" data-act="closeSheet">Cancel</button><button class="btn danger" data-act="deleteAccountOk">Delete forever</button></div>`;
  A.deleteAccountOk = () => {
    try { R.auth.deleteAccount(document.getElementById('daPw').value); } catch (e) { document.getElementById('daErr').textContent = e.message; return; }
    R.closeSheet(); R.ui.authMode = R.auth.hasUsers() ? 'signin' : 'signup'; R.applyTheme(); R.render(); R.toast('Account deleted');
  };
})(window.R = window.R || {});
