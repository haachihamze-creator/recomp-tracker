// Food logging, meal presets, meal planner and grocery list.
(function (R) {
  const A = R.actions;
  const MULTS = [0.5, 1, 1.5, 2, 3];

  // ================= FOOD VIEW =================
  R.views.food = () => R.foodSeg('food') + logView();
  R.views.plan = () => R.foodSeg('plan') + planView();

  function logView() {
    const key = R.ui.date;
    const day = R.peekDay(key) || R.emptyDay();
    const T = R.state.targets;
    const t = R.dayTotals(day);
    const calT = R.calTarget(day);
    const stat = (k, v, target, unit) => `<div class="stat"><div class="k">${k}</div><div class="v num">${R.fmt(v)}</div><div class="r num">${target - v >= 0 ? R.fmt(target - v) + unit + ' left' : R.fmt(v - target) + unit + ' over'}</div></div>`;

    const meals = day.meals.map((m, mi) => {
      const s = R.sumItems(m);
      const items = m.length
        ? m.map((it, ii) => {
          const v = R.itemTotals(it);
          return `<div class="item tap" data-act="editItem" data-meal="${mi}" data-idx="${ii}">
            <div class="grow"><div class="name">${R.esc(it.name)}</div><div class="sub">${R.esc(it.portion)}${R.multLabel(it.mult)} · ${R.fmt(v[1])}P ${R.fmt(v[2])}C ${R.fmt(v[3])}F</div></div>
            <div class="kcal num">${R.fmt(v[0])}</div>
          </div>`;
        }).join('')
        : `<div class="empty">Tap + Add to log food.</div>`;
      return `<div class="card">
        <div class="card-head">
          <div style="min-width:0"><h3>Meal ${mi + 1}</h3><div class="small muted num">${m.length ? R.fmt(s[0]) + ' kcal · ' + R.fmt(s[1]) + 'g protein' : 'Empty'}</div></div>
          <div class="row" style="gap:6px">
            ${m.length ? `<button class="btn sm ghost" data-act="savePreset" data-meal="${mi}" title="Save as preset" aria-label="Save as preset">☆</button>` : ''}
            <button class="btn sm ghost" data-act="removeMeal" data-meal="${mi}" aria-label="Remove meal">✕</button>
            <button class="btn sm" data-act="scanFood" data-meal="${mi}" aria-label="Scan a photo">📷</button>
            <button class="btn sm primary" data-act="addFood" data-meal="${mi}">+ Add</button>
          </div>
        </div>
        <div class="list">${items}</div>
      </div>`;
    }).join('');

    return `
      <div class="card">
        <div class="stat-row">
          ${stat('Calories', Math.round(t.cal), calT, '')}
          ${stat('Protein', t.protein, T.protein, 'g')}
          ${stat('Carbs', t.carbs, T.carbs, 'g')}
          ${stat('Fat', t.fat, T.fat, 'g')}
        </div>
      </div>
      <div class="grid2">${meals}</div>
      <div class="row wrap">
        <button class="btn primary" data-act="addMeal">+ Add meal</button>
        <button class="btn" data-act="copyYesterday">↺ Copy previous day</button>
      </div>`;
  }


  A.addMeal = () => { R.getDay(R.ui.date).meals.push([]); R.save(); R.render(); };
  A.removeMeal = (el) => {
    const mi = +el.dataset.meal;
    const day = R.getDay(R.ui.date);
    const go = () => { day.meals.splice(mi, 1); if (!day.meals.length) day.meals.push([]); R.save(); R.render(); };
    if (day.meals[mi].length) R.confirmSheet('Remove Meal ' + (mi + 1) + '?', 'This removes the meal and its ' + day.meals[mi].length + ' item(s).', 'Remove', go);
    else go();
  };
  A.copyYesterday = () => {
    const prev = R.peekDay(R.addDays(R.ui.date, -1));
    const src = prev ? prev.meals.filter((m) => m.length) : [];
    if (!src.length) { R.toast('Nothing logged the previous day'); return; }
    const day = R.getDay(R.ui.date);
    const copy = JSON.parse(JSON.stringify(src));
    const hasAny = day.meals.some((m) => m.length);
    day.meals = hasAny ? day.meals.concat(copy) : copy;
    R.save(); R.render(); R.toast('Copied ' + copy.length + ' meal(s)');
  };
  A.savePreset = (el) => {
    const mi = +el.dataset.meal;
    R.openSheet({ type: 'presetName', meal: mi });
  };
  R.sheets.presetName = (s) => `${R.sheetHead('Save as preset', 'Add this meal again later with one tap.')}
    <div class="field"><label>Preset name</label><input type="text" id="presetName" placeholder="e.g. My usual breakfast" autofocus /></div>
    <button class="btn primary block" style="margin-top:14px" data-act="presetNameOk">Save preset</button>`;
  A.presetNameOk = () => {
    const name = document.getElementById('presetName').value.trim();
    if (!name) { R.toast('Give it a name'); return; }
    const day = R.getDay(R.ui.date);
    R.state.presets.push({ id: R.uid('p'), name, items: JSON.parse(JSON.stringify(day.meals[R.ui.sheet.meal])) });
    R.save(); R.closeSheet(); R.toast('Preset saved');
  };

  // ================= ADD FOOD SHEET =================
  A.addFood = (el) => {
    R.openSheet({ type: 'addFood', target: { kind: 'meal', meal: +el.dataset.meal }, tab: 'fav', q: '', pick: null, mult: 1 });
  };

  A.scanFood = (el) => R.openScanner({ kind: 'meal', meal: +el.dataset.meal });

  function targetLabel(t) {
    return t.kind === 'meal' ? 'Meal ' + (t.meal + 1) : R.DAYS[t.day] + ' plan';
  }

  function foodList(s) {
    const q = s.q.trim().toLowerCase();
    let list;
    if (s.tab === 'fav') list = R.state.favorites.map(R.findFood).filter(Boolean);
    else if (s.tab === 'mine') list = R.state.customFoods.slice();
    else list = R.allFoods();
    if (q) {
      const words = q.split(/\s+/);
      list = list.filter((f) => words.every((w) => (f.name + ' ' + f.cat).toLowerCase().includes(w)));
      // Names starting with the query first.
      list.sort((a, b) => (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)));
    }
    return list;
  }

  function resultsHtml(s) {
    if (s.tab === 'menu') {
      return R.MENU.map((m) => {
        const t = R.menuTotals(m);
        return `<div class="item tap" data-act="addMenuPick" data-id="${m.id}">
          <div class="menu-emoji sm">${m.emoji}</div>
          <div class="grow"><div class="name">${R.esc(m.name)}</div><div class="sub num">${m.cat} · ${R.fmt(t[1])}g protein</div></div>
          <div class="kcal num">${R.fmt(t[0])}</div><span class="btn sm">+ Add</span>
        </div>`;
      }).join('');
    }
    if (s.tab === 'presets') {
      if (!R.state.presets.length) return `<div class="empty">No presets yet. Save a meal with ☆ Save.</div>`;
      return R.state.presets.map((p) => {
        const t = R.sumItems(p.items);
        return `<div class="item tap" data-act="addPresetPick" data-id="${p.id}">
          <div class="grow"><div class="name">${R.esc(p.name)}</div><div class="sub">${R.esc(p.items.map((i) => i.name + R.multLabel(i.mult)).join(', '))}</div></div>
          <div class="kcal num">${R.fmt(t[0])}</div><span class="btn sm">+ Add</span>
        </div>`;
      }).join('');
    }
    const list = foodList(s);
    const q = s.q.trim();
    const onlineBtn = q.length >= 2 && s.tab !== 'mine'
      ? `<button class="btn block online-btn" data-act="foodOnline">🌍 Search packaged & brand foods for “${R.esc(q)}”</button>` : '';
    const online = s.online && s.online.q === q ? onlineHtml(s) : '';
    const usda = s.tab === 'all' || s.tab === 'fav' ? usdaHtml(s) : '';
    if (!list.length) {
      return (s.tab === 'fav' && !s.q
        ? `<div class="empty">No favorites yet. Tap ★ on any food to pin it here.</div>`
        : s.tab === 'mine' && !s.q
          ? `<div class="empty">You haven't created any foods yet.</div>`
          : `<div class="empty">No match for “${R.esc(s.q)}” in the built-in list.</div>`) + usda + (online || onlineBtn);
    }
    return list.slice(0, 80).map((f) => {
      const fav = R.state.favorites.includes(f.id);
      return `<div class="item tap ${s.pick === f.id ? 'picked-row' : ''}" data-act="pickFood" data-id="${f.id}">
        <button class="star ${fav ? 'on' : ''}" data-act="toggleFav" data-id="${f.id}" aria-label="Favorite">${fav ? '★' : '☆'}</button>
        <div class="grow"><div class="name">${R.esc(f.name)}</div><div class="sub">${R.esc(f.portion)} · ${R.fmt(f.base[1])}g protein</div></div>
        <div class="kcal num">${R.fmt(f.base[0])}</div>
      </div>`;
    }).join('') + usda + (online || onlineBtn);
  }

  // ---------- USDA database (lab-measured, works offline once loaded) ----------
  function usdaHtml(s) {
    const q = s.q.trim();
    if (q.length < 2) return '';
    if (!R.foodDB.ready()) {
      if (!s.usdaLoading && !s.usdaFailed) {
        s.usdaLoading = true;
        R.foodDB.load().then(() => { s.usdaLoading = false; }, () => { s.usdaLoading = false; s.usdaFailed = true; })
          .then(() => { if (R.ui.sheet === s) { const box = document.getElementById('results'); if (box) box.innerHTML = resultsHtml(s); } });
      }
      return s.usdaFailed
        ? `<div class="empty">The USDA database couldn't load. <button class="btn sm" data-act="usdaRetry">↻ Retry</button></div>`
        : '<div class="empty"><div class="spinner"></div> Loading the USDA food database (first time only)…</div>';
    }
    const res = R.foodDB.search(q, 12).filter((r) => r.score >= 0.4);
    if (!res.length) return '';
    return `<div class="label" style="margin:12px 0 4px">✓ USDA verified foods <span class="tiny muted" style="text-transform:none;letter-spacing:0">lab-measured, with vitamins & minerals</span></div>` + res.map((r) => {
      const rec = R.foodDB.get(r.id);
      return `<div class="item tap" data-act="pickUsda" data-id="${r.id}">
        <div class="grow"><div class="name" style="white-space:normal">${R.esc(r.name)}</div><div class="sub">per 100 g · ${R.fmt(rec.per100.protein_g || 0, 1)}g protein</div></div>
        <div class="kcal num">${R.fmt(rec.per100.kcal || 0)}</div></div>`;
    }).join('');
  }
  A.pickUsda = (el) => { const s = R.ui.sheet; R.openUsdaFood(+el.dataset.id, s.target, Object.assign({}, s, { pick: null })); };
  A.usdaRetry = () => { const s = R.ui.sheet; s.usdaFailed = false; const box = document.getElementById('results'); if (box) box.innerHTML = resultsHtml(s); };

  // ---------- Online search (Open Food Facts: millions of real packaged foods) ----------
  R.ui.onlineFoods = R.ui.onlineFoods || {};
  const PORK = /\b(pork|bacon|ham|lard|gelatin|gelatine|pepperoni|salami|prosciutto|chorizo|pancetta)\b/i;
  function onlineHtml(s) {
    const o = s.online;
    if (o.loading) return '<div class="empty"><div class="spinner"></div> Searching packaged foods…</div>';
    if (o.error) return `<div class="empty">${R.esc(o.error)}</div>`;
    if (!o.items.length) return `<div class="empty">No packaged foods found. Try another word, scan the barcode, or use Quick add.</div>`;
    return `<div class="label" style="margin:12px 0 4px">Packaged & brand foods</div>` + o.items.map((f) => `<div class="item tap ${s.pick === f.id ? 'picked-row' : ''}" data-act="pickFood" data-id="${R.esc(f.id)}">
        <div class="grow"><div class="name">${R.esc(f.name)}</div><div class="sub">${R.esc(f.portion)} · ${R.fmt(f.base[1])}g protein</div></div>
        <div class="kcal num">${R.fmt(f.base[0])}</div></div>`).join('');
  }
  A.foodOnline = async () => {
    const s = R.ui.sheet;
    const q = s.q.trim();
    if (q.length < 2) return;
    s.online = { q, loading: true, items: [] };
    document.getElementById('results').innerHTML = resultsHtml(s);
    try {
      const url = 'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=30&search_terms=' + encodeURIComponent(q)
        + '&fields=code,product_name,brands,nutriments,serving_size,serving_quantity';
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(url, { signal: ctrl.signal }); clearTimeout(t);
      if (!res.ok) throw new Error(res.status === 429 ? 'Too many searches. Wait a minute and try again.' : 'Search failed');
      const data = await res.json();
      const n = (v) => { const x = parseFloat(v); return isFinite(x) && x >= 0 ? x : 0; };
      const items = (data.products || []).map((p) => {
        const nm = p.nutriments || {};
        const name = [p.product_name, p.brands ? '(' + String(p.brands).split(',')[0].trim() + ')' : ''].filter(Boolean).join(' ').slice(0, 70);
        if (!p.product_name || !p.code) return null;
        const per = nm['energy-kcal_serving'] != null && p.serving_size ? 'serving' : '100g';
        const g = (k) => n(nm[k + '_' + per]);
        const kcal = g('energy-kcal') || (per === '100g' && nm['energy_100g'] ? n(nm['energy_100g']) / 4.184 : 0);
        if (!kcal && !g('proteins')) return null;
        return { id: 'off-' + String(p.code).replace(/\D/g, ''), name, cat: 'Packaged', portion: per === 'serving' ? String(p.serving_size).slice(0, 40) : '100 g',
          base: [Math.round(kcal), +g('proteins').toFixed(1), +g('carbohydrates').toFixed(1), +g('fat').toFixed(1), +g('fiber').toFixed(1), +g('sugars').toFixed(1)] };
      }).filter(Boolean).filter((f) => !(R.state.settings.noPork && PORK.test(f.name))).slice(0, 25);
      items.forEach((f) => { R.ui.onlineFoods[f.id] = f; });
      s.online = { q, items };
    } catch (e) {
      s.online = { q, items: [], error: e.name === 'AbortError' ? 'Search took too long. Check your connection and try again.' : (e.message || 'Search failed') };
    }
    if (R.ui.sheet === s) { const box = document.getElementById('results'); if (box) box.innerHTML = resultsHtml(s); R.i18nApply && R.i18nApply(box); }
  };

  function pickedHtml(s) {
    const f = R.findFood(s.pick);
    if (!f) return '';
    const v = f.base.map((x) => x * s.mult);
    const custom = !MULTS.includes(s.mult);
    return `<div class="picked">
      <div class="row between"><div><b>${R.esc(f.name)}</b><div class="small muted">${R.esc(f.portion)} per portion</div></div>
        <div class="kcal num" style="font-size:22px">${R.fmt(v[0])}<span class="small muted"> kcal</span></div></div>
      <div class="label" style="margin-top:10px">How many portions?</div>
      <div class="chips" style="margin-top:6px">
        ${MULTS.map((m) => `<button class="chip ${s.mult === m ? 'on' : ''}" data-act="setMult" data-v="${m}">×${m}</button>`).join('')}
        <input type="number" step="0.25" min="0.25" inputmode="decimal" placeholder="other" style="width:80px;padding:6px 10px;border-radius:999px" data-change="customMult" value="${custom ? s.mult : ''}"/>
      </div>
      <div class="small muted num" style="margin-top:10px">${R.fmt(v[1], 1)}g protein · ${R.fmt(v[2], 1)}g carbs · ${R.fmt(v[3], 1)}g fat · ${R.fmt(v[4], 1)}g fiber</div>
      <button class="btn primary block" style="margin-top:12px" data-act="confirmAdd">Add to ${targetLabel(s.target)}</button>
    </div>`;
  }

  R.sheets.addFood = (s) => {
    const tabs = [['photo', '📷 Scan'], ['fav', '★ Favorites'], ['all', 'Search all'], ['menu', '📖 Menu'], ['mine', 'My foods'], ['presets', 'Presets'], ['quick', 'Quick add']];
    const head = R.sheetHead('Add food', 'to ' + targetLabel(s.target));
    const tabBar = `<div class="chips" style="margin-bottom:10px">${tabs.map(([k, l]) => `<button class="chip ${s.tab === k ? 'on' : ''}" data-act="foodTab" data-v="${k}">${l}</button>`).join('')}</div>`;
    if (s.tab === 'quick') {
      return head + tabBar + `
        <p class="small muted" style="margin-top:0">For restaurant meals or anything not on the list: type a rough estimate.</p>
        <div class="form-grid">
          <div class="field full"><label>Name</label><input type="text" id="qName" placeholder="e.g. Restaurant dinner" /></div>
          <div class="field"><label>Calories</label><input type="number" id="qCal" inputmode="numeric" /></div>
          <div class="field"><label>Protein (g)</label><input type="number" id="qP" inputmode="decimal" /></div>
          <div class="field"><label>Carbs (g)</label><input type="number" id="qC" inputmode="decimal" /></div>
          <div class="field"><label>Fat (g)</label><input type="number" id="qF" inputmode="decimal" /></div>
        </div>
        <button class="btn primary block" style="margin-top:14px" data-act="quickAdd">Add to ${targetLabel(s.target)}</button>`;
    }
    const search = s.tab === 'presets' || s.tab === 'menu' ? '' : `<input type="search" id="foodQ" placeholder="Search foods… (e.g. chicken, rice, banana)" value="${R.esc(s.q)}" data-input="foodSearch" autocomplete="off" ${s.pick ? '' : 'autofocus'}/>`;
    const create = s.tab === 'mine' ? `<button class="btn block" style="margin-top:8px" data-act="newCustomFood">+ Create a food</button>` : '';
    return head + tabBar + search + create + (s.pick ? pickedHtml(s) : '') + `<div class="results list" id="results">${resultsHtml(s)}</div>`;
  };

  A.foodTab = (el) => {
    const s = R.ui.sheet;
    if (el.dataset.v === 'photo') { R.openScanner(s.target); return; }
    s.tab = el.dataset.v; s.pick = null; R.renderSheet();
  };
  A.addMenuPick = (el) => {
    const s = R.ui.sheet;
    const m = R.MENU.find((x) => x.id === el.dataset.id);
    if (!m) return;
    if (s.target.kind === 'meal') addItemsToTarget(s.target, R.menuItems(m));
    else { R.state.plan[s.target.day].push({ kind: 'menu', id: m.id }); R.save(); }
    R.closeSheet(); R.render(); R.toast(m.name + ' added');
  };
  A.foodSearch = (el) => {
    const s = R.ui.sheet;
    s.q = el.value;
    document.getElementById('results').innerHTML = resultsHtml(s);
  };
  A.pickFood = (el, e) => {
    if (e.target.closest('[data-act="toggleFav"]')) return;
    const s = R.ui.sheet; s.pick = el.dataset.id; s.mult = 1; R.renderSheet();
    const sh = document.getElementById('sheet'); const p = sh.querySelector('.picked'); if (p) p.scrollIntoView({ block: 'nearest' });
  };
  A.toggleFav = (el, e) => {
    e.stopPropagation();
    const id = el.dataset.id;
    const i = R.state.favorites.indexOf(id);
    if (i >= 0) R.state.favorites.splice(i, 1); else R.state.favorites.push(id);
    R.save();
    if (R.ui.sheet && R.ui.sheet.type === 'addFood') document.getElementById('results').innerHTML = resultsHtml(R.ui.sheet);
  };
  A.setMult = (el) => { R.ui.sheet.mult = +el.dataset.v; R.renderSheet(); };
  A.customMult = (el) => {
    const v = R.numIn(el.value, 0.05, 20);
    if (v == null) { if (el.value !== '') R.toast('Portions must be between 0.05 and 20'); el.value = ''; return; }
    R.ui.sheet.mult = Math.round(v * 100) / 100; R.renderSheet();
  };

  function addItemsToTarget(target, items, presetId) {
    if (target.kind === 'meal') {
      const day = R.getDay(R.ui.date);
      while (day.meals.length <= target.meal) day.meals.push([]);
      items.forEach((it) => day.meals[target.meal].push(JSON.parse(JSON.stringify(it))));
    } else {
      const arr = R.state.plan[target.day];
      if (presetId) arr.push({ kind: 'preset', id: presetId });
      else items.forEach((it) => arr.push({ kind: 'item', item: JSON.parse(JSON.stringify(it)) }));
    }
    R.save();
  }

  A.confirmAdd = () => {
    const s = R.ui.sheet;
    const f = R.findFood(s.pick);
    addItemsToTarget(s.target, [R.makeItem(f, s.mult)]);
    R.toast(f.name + ' added');
    s.pick = null; s.mult = 1;
    R.renderSheet(); R.render();
  };
  A.addPresetPick = (el) => {
    const s = R.ui.sheet;
    const p = R.state.presets.find((x) => x.id === el.dataset.id);
    if (!p) return;
    addItemsToTarget(s.target, p.items, p.id);
    R.closeSheet(); R.render(); R.toast(p.name + ' added');
  };
  A.quickAdd = () => {
    const raw = (id) => document.getElementById(id).value;
    const g = (id) => R.numIn(raw(id), 0, 1000) || 0;
    const cal = R.numIn(raw('qCal'), 1, 10000);
    if (cal == null) { R.toast('Enter calories between 1 and 10,000'); return; }
    if (['qP', 'qC', 'qF'].some((id) => raw(id) !== '' && R.numIn(raw(id), 0, 1000) == null)) { R.toast('Protein, carbs and fat must be 0 to 1,000 g'); return; }
    const name = document.getElementById('qName').value.trim() || 'Quick add';
    addItemsToTarget(R.ui.sheet.target, [{ fid: null, name, portion: 'estimate', mult: 1, base: [cal, g('qP'), g('qC'), g('qF'), 0, 0] }]);
    R.closeSheet(); R.render(); R.toast(name + ' added');
  };

  // ================= CUSTOM FOOD =================
  A.newCustomFood = () => {
    const back = R.ui.sheet && R.ui.sheet.type === 'addFood' ? Object.assign({}, R.ui.sheet, { tab: 'mine', pick: null }) : null;
    R.openSheet({ type: 'customFood', back });
  };
  R.sheets.customFood = () => `${R.sheetHead('Create a food', 'Use the numbers for one portion.')}
    <div class="form-grid">
      <div class="field full"><label>Name</label><input type="text" id="cfName" placeholder="e.g. Mom's chicken curry" autofocus /></div>
      <div class="field full"><label>Portion</label><input type="text" id="cfPortion" placeholder="e.g. 1 bowl, 1 cup, 1 piece" /></div>
      <div class="field"><label>Calories</label><input type="number" id="cfCal" inputmode="numeric" /></div>
      <div class="field"><label>Protein (g)</label><input type="number" id="cfP" inputmode="decimal" /></div>
      <div class="field"><label>Carbs (g)</label><input type="number" id="cfC" inputmode="decimal" /></div>
      <div class="field"><label>Fat (g)</label><input type="number" id="cfF" inputmode="decimal" /></div>
      <div class="field"><label>Fiber (g)</label><input type="number" id="cfFib" inputmode="decimal" /></div>
      <div class="field"><label>Sugar (g)</label><input type="number" id="cfSug" inputmode="decimal" /></div>
    </div>
    <button class="btn primary block" style="margin-top:14px" data-act="saveCustomFood">Save food</button>`;
  A.saveCustomFood = () => {
    const v = (id) => document.getElementById(id).value;
    const n = (id) => R.numIn(v(id), 0, id === 'cfCal' ? 10000 : 1000) || 0;
    const name = v('cfName').trim().slice(0, 80);
    if (!name) { R.toast('Give the food a name'); return; }
    if (['cfCal', 'cfP', 'cfC', 'cfF', 'cfFib', 'cfSug'].some((id) => v(id) !== '' && R.numIn(v(id), 0, id === 'cfCal' ? 10000 : 1000) == null)) { R.toast('Numbers must be 0 or more (calories up to 10,000)'); return; }
    const food = { id: R.uid('c'), name, cat: 'My foods', portion: v('cfPortion').trim() || '1 portion', base: [n('cfCal'), n('cfP'), n('cfC'), n('cfF'), n('cfFib'), n('cfSug')], custom: true };
    R.state.customFoods.push(food);
    R.state.favorites.push(food.id);
    R.save();
    const back = R.ui.sheet.back;
    R.toast(name + ' saved');
    if (back) R.openSheet(Object.assign(back, { pick: food.id, mult: 1 }));
    else { R.closeSheet(); R.render(); }
  };

  // ================= EDIT ITEM =================
  A.editItem = (el) => {
    const mi = +el.dataset.meal, ii = +el.dataset.idx;
    const it = R.getDay(R.ui.date).meals[mi][ii];
    R.openSheet({ type: 'editItem', meal: mi, idx: ii, mult: it.mult });
  };
  R.sheets.editItem = (s) => {
    const day = R.getDay(R.ui.date);
    const it = day.meals[s.meal][s.idx];
    if (!it) return '';
    const v = it.base.map((x) => x * s.mult);
    const custom = !MULTS.includes(s.mult);
    const otherMeals = day.meals.map((_, i) => i).filter((i) => i !== s.meal);
    return `${R.sheetHead(it.name, R.esc(it.portion) + ' per portion')}
      <div class="kcal num" style="font-size:30px">${R.fmt(v[0])} <span class="small muted">kcal</span></div>
      <div class="small muted num">${R.fmt(v[1], 1)}g protein · ${R.fmt(v[2], 1)}g carbs · ${R.fmt(v[3], 1)}g fat</div>
      <div class="label" style="margin-top:14px">Portions</div>
      <div class="chips" style="margin-top:6px">
        ${MULTS.map((m) => `<button class="chip ${s.mult === m ? 'on' : ''}" data-act="setMult" data-v="${m}">×${m}</button>`).join('')}
        <input type="number" step="0.25" min="0.25" inputmode="decimal" placeholder="other" style="width:80px;padding:6px 10px;border-radius:999px" data-change="customMult" value="${custom ? s.mult : ''}"/>
      </div>
      ${it.micros ? `<div class="label" style="margin-top:14px">Vitamins, minerals & more</div><div style="margin-top:8px">${R.microsHtml(it.micros, s.mult, it.other)}</div>` : ''}
      ${otherMeals.length ? `<div class="label" style="margin-top:14px">Move to</div><div class="chips" style="margin-top:6px">${otherMeals.map((i) => `<button class="chip" data-act="moveItem" data-v="${i}">Meal ${i + 1}</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:18px">
        <button class="btn danger" data-act="deleteItem">Delete</button>
        <span class="spacer"></span>
        <button class="btn primary" data-act="saveItem">Save</button>
      </div>`;
  };
  A.saveItem = () => {
    const s = R.ui.sheet;
    R.getDay(R.ui.date).meals[s.meal][s.idx].mult = s.mult;
    R.save(); R.closeSheet(); R.render();
  };
  A.deleteItem = () => {
    const s = R.ui.sheet;
    R.getDay(R.ui.date).meals[s.meal].splice(s.idx, 1);
    R.save(); R.closeSheet(); R.render();
  };
  A.moveItem = (el) => {
    const s = R.ui.sheet;
    const day = R.getDay(R.ui.date);
    const [it] = day.meals[s.meal].splice(s.idx, 1);
    it.mult = s.mult;
    day.meals[+el.dataset.v].push(it);
    R.save(); R.closeSheet(); R.render();
  };

  // ================= PLANNER & GROCERY =================
  function entryItems(e) {
    if (e.kind === 'preset') {
      const p = R.state.presets.find((x) => x.id === e.id);
      return p ? p.items : [];
    }
    if (e.kind === 'menu') {
      const m = R.MENU.find((x) => x.id === e.id);
      return m ? R.menuItems(m) : [];
    }
    return [e.item];
  }
  function entryLabel(e) {
    if (e.kind === 'preset') {
      const p = R.state.presets.find((x) => x.id === e.id);
      return p ? '☆ ' + p.name : '(deleted preset)';
    }
    if (e.kind === 'menu') {
      const m = R.MENU.find((x) => x.id === e.id);
      return m ? m.emoji + ' ' + m.name : '(removed meal)';
    }
    return e.item.name + R.multLabel(e.item.mult);
  }

  function groceryList() {
    const map = {};
    for (let d = 0; d < 7; d++) {
      R.state.plan[d].forEach((e) => entryItems(e).forEach((it) => {
        const k = it.fid || it.name;
        if (!map[k]) map[k] = { key: k, name: it.name, portion: it.portion, qty: 0 };
        map[k].qty += it.mult;
      }));
    }
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }

  function planView() {
    const todayIdx = R.weekdayIndex(R.ui.date);
    const days = R.DAYS.map((name, d) => {
      const entries = R.state.plan[d];
      const kcal = entries.reduce((a, e) => a + R.sumItems(entryItems(e))[0], 0);
      const pro = entries.reduce((a, e) => a + R.sumItems(entryItems(e))[1], 0);
      return `<div class="planday">
        <div class="row between">
          <div><b>${name}</b>${d === todayIdx ? ' <span class="badge" style="padding:2px 8px">selected day</span>' : ''}<div class="small muted num">${entries.length ? R.fmt(kcal) + ' kcal · ' + R.fmt(pro) + 'g protein' : 'Nothing planned'}</div></div>
          <div class="row" style="gap:6px">
            ${entries.length ? `<button class="btn sm ghost" data-act="logPlan" data-day="${d}" title="Log to ${R.esc(R.prettyDate(R.ui.date))}">Log it</button>` : ''}
            <button class="btn sm" data-act="planAdd" data-day="${d}">+ Add</button>
          </div>
        </div>
        ${entries.length ? `<div class="entries">${entries.map((e, i) => `<span class="pill">${R.esc(entryLabel(e))}<button data-act="planRemove" data-day="${d}" data-i="${i}" aria-label="Remove">×</button></span>`).join('')}</div>` : ''}
      </div>`;
    }).join('');

    const g = groceryList();
    const checked = R.state.grocery.checked;
    const gItems = g.map((x) => `<label class="check ${checked[x.key] ? 'done' : ''}">
        <input type="checkbox" data-change="groceryCheck" data-k="${R.esc(x.key)}" ${checked[x.key] ? 'checked' : ''}/>
        <div class="grow"><b>${R.esc(x.name)}</b> <span class="small muted num">× ${R.fmt(x.qty, 2)} (${R.esc(x.portion)})</span></div>
      </label>`).join('');
    const extra = R.state.grocery.extra.map((x, i) => `<label class="check ${x.done ? 'done' : ''}">
        <input type="checkbox" data-change="extraCheck" data-i="${i}" ${x.done ? 'checked' : ''}/>
        <div class="grow">${R.esc(x.name)}</div>
        <button class="btn sm ghost" data-act="extraRemove" data-i="${i}" aria-label="Remove">×</button>
      </label>`).join('');

    return `
    <div class="grid2">
      <div class="card">
        <div class="card-head"><h3>🗓️ Weekly meal plan</h3><button class="btn sm ghost" data-act="clearPlan">Clear</button></div>
        <p class="small muted" style="margin-top:-6px">Plan your prep for the week. “Log it” copies that day's plan into ${R.esc(R.prettyDate(R.ui.date))}.</p>
        ${days}
      </div>
      <div class="card">
        <div class="card-head"><h3>🛒 Grocery list</h3><button class="btn sm ghost" data-act="clearChecks">Uncheck all</button></div>
        <p class="small muted" style="margin-top:-6px">Built from your plan automatically.</p>
        <div class="list">${gItems || '<div class="empty">Add meals to your plan to build a list.</div>'}${extra}</div>
        <div class="row" style="margin-top:10px">
          <input type="text" id="extraIn" placeholder="Add other item (e.g. paper towels)" data-enter="extraAdd" />
          <button class="btn" data-act="extraAdd">Add</button>
        </div>
      </div>
    </div>`;
  }

  A.planAdd = (el) => {
    R.openSheet({ type: 'addFood', target: { kind: 'plan', day: +el.dataset.day }, tab: R.state.presets.length ? 'presets' : 'fav', q: '', pick: null, mult: 1 });
  };
  A.planRemove = (el) => { R.state.plan[+el.dataset.day].splice(+el.dataset.i, 1); R.save(); R.render(); };
  A.clearPlan = () => R.confirmSheet('Clear the weekly plan?', 'All planned meals for the week will be removed.', 'Clear', () => {
    for (let d = 0; d < 7; d++) R.state.plan[d] = [];
    R.state.grocery.checked = {};
    R.save(); R.render();
  });
  A.logPlan = (el) => {
    const entries = R.state.plan[+el.dataset.day];
    const day = R.getDay(R.ui.date);
    const presets = entries.filter((e) => e.kind === 'preset' || e.kind === 'menu');
    const loose = entries.filter((e) => e.kind === 'item').map((e) => e.item);
    const newMeals = presets.map((e) => JSON.parse(JSON.stringify(entryItems(e)))).filter((m) => m.length);
    if (loose.length) newMeals.push(JSON.parse(JSON.stringify(loose)));
    if (!newMeals.length) { R.toast('Nothing to log for this day'); return; }
    const hasAny = day.meals.some((m) => m.length);
    day.meals = hasAny ? day.meals.concat(newMeals) : newMeals;
    R.save(); R.toast('Logged ' + newMeals.length + ' meal(s) to ' + R.prettyDate(R.ui.date));
    R.setTab('food');
  };
  A.groceryCheck = (el) => { R.state.grocery.checked[el.dataset.k] = el.checked; R.save(); R.render(); };
  A.extraCheck = (el) => { R.state.grocery.extra[+el.dataset.i].done = el.checked; R.save(); R.render(); };
  A.extraAdd = () => {
    const v = document.getElementById('extraIn').value.trim();
    if (!v) return;
    R.state.grocery.extra.push({ name: v, done: false });
    R.save(); R.render();
  };
  A.extraRemove = (el, e) => { e.preventDefault(); R.state.grocery.extra.splice(+el.dataset.i, 1); R.save(); R.render(); };
  A.clearChecks = () => { R.state.grocery.checked = {}; R.state.grocery.extra.forEach((x) => (x.done = false)); R.save(); R.render(); };
})(window.R = window.R || {});
