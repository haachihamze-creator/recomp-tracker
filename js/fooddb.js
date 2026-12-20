// Verified food database + nutrition breakdown.
// Data: USDA FoodData Central, SR Legacy (public domain), bundled as data/usda.json so it works offline
// once loaded. Nutrition numbers always come from here (or a package label), never from the AI.
(function (R) {
  const A = R.actions;
  const URL_ = 'data/usda.json?v=1';
  let DB = null, loading = null, idxById = null, tok = null, df = null;

  const STOP = new Set(['and', 'or', 'with', 'without', 'in', 'of', 'the', 'a', 'an', 'to', 'for', 'from', 'ns', 'as', 'nfs', 'type', 'style', 'made', 'prepared', 'includes', 'only', 'regular', 'commercial', 'all', 'grades', 'usda', 'commodity']);
  const SYN = { fries: 'french fried', yoghurt: 'yogurt', soda: 'carbonated', chips: 'chips', beef: 'beef', mince: 'ground', minced: 'ground', omelet: 'omelet', omelette: 'omelet', grilled: 'broiled', baked: 'roasted', boiled: 'boiled', steamed: 'cooked', fried: 'fried', hamburger: 'ground beef', aubergine: 'eggplant', courgette: 'squash', coriander: 'coriander', capsicum: 'peppers', prawns: 'shrimp', prawn: 'shrimp', porridge: 'oats', mutton: 'lamb', goat: 'goat', camel: 'camel' };
  function stem(w) {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (/(ches|shes|xes|zes|sses|oes)$/.test(w) && w.length > 4) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
    return w;
  }
  function words(s) {
    const out = [];
    String(s || '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').split(' ').forEach((w) => {
      if (!w || STOP.has(w) || /^\d+$/.test(w)) return;
      (SYN[w] || w).split(' ').forEach((x) => out.push(stem(x)));
    });
    return out;
  }

  // Everyday words -> the plain, typical USDA entry (matched by name prefix), so "rice" means regular cooked rice.
  const DEFAULTS = [
    ['rice', 'Rice, white, long-grain, regular, enriched, cooked'], ['white rice', 'Rice, white, long-grain, regular, enriched, cooked'],
    ['brown rice', 'Rice, brown, long-grain, cooked'], ['olive oil', 'Oil, olive, salad or cooking'], ['canola oil', 'Oil, canola'],
    ['vegetable oil', 'Oil, canola'], ['cooking oil', 'Oil, canola'], ['milk', 'Milk, whole, 3.25% milkfat, with added vitamin D'],
    ['whole milk', 'Milk, whole, 3.25% milkfat, with added vitamin D'], ['pasta', 'Pasta, cooked, enriched, without added salt'],
    ['spaghetti', 'Pasta, cooked, enriched, without added salt'], ['macaroni', 'Pasta, cooked, enriched, without added salt'],
    ['salmon', 'Fish, salmon, Atlantic, farmed, cooked, dry heat'], ['egg', 'Egg, whole, raw, fresh'], ['boiled egg', 'Egg, whole, cooked, hard-boiled'],
    ['tomato', 'Tomatoes, red, ripe, raw, year round average'], ['sugar', 'Sugars, granulated'], ['white bread', 'Bread, white, commercially prepared'],
    ['bread', 'Bread, white, commercially prepared'], ['whole wheat bread', 'Bread, whole-wheat, commercially prepared'], ['cheese', 'Cheese, cheddar'],
    ['cheddar', 'Cheese, cheddar'], ['ground beef', 'Beef, ground, 85% lean meat / 15% fat, patty, cooked, broiled'], ['beef', 'Beef, ground, 85% lean meat / 15% fat, patty, cooked, broiled'],
    ['chicken breast', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted'], ['chicken', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted'],
    ['potato', 'Potatoes, boiled, cooked without skin, flesh, without salt'], ['almond', 'Nuts, almonds'], ['yogurt', 'Yogurt, plain, whole milk'],
    ['chickpea', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt'], ['apple', 'Apples, raw, with skin'],
    ['oat', 'Cereals, oats, regular and quick, unenriched, cooked with water'], ['oatmeal', 'Cereals, oats, regular and quick, unenriched, cooked with water'],
    ['butter', 'Butter, salted'], ['onion', 'Onions, raw'], ['goat', 'Game meat, goat, cooked, roasted'], ['lamb', 'Lamb, ground, cooked, broiled'],
    ['tea', 'Beverages, tea, black, brewed, prepared with tap water'], ['coffee', 'Beverages, coffee, brewed, prepared with tap water'],
    ['peanut butter', 'Peanut butter, smooth style, with salt'], ['french fried', 'Potatoes, french fried, all types, salt added in processing, frozen, home-prepared, oven heated'],
    ['pizza', 'Pizza, cheese topping, regular crust, frozen, cooked'], ['lentil', 'Lentils, mature seeds, cooked, boiled, without salt'],
    ['kidney bean', 'Beans, kidney, all types, mature seeds, cooked, boiled, without salt'], ['spinach', 'Spinach, raw'], ['carrot', 'Carrots, raw'],
    ['tuna', 'Fish, tuna, light, canned in water, drained solids'], ['banana', 'Bananas, raw'],
  ];
  let defaults = null; // [{ w: [words], i: food index }]

  R.foodDB = {
    ready: () => !!DB,
    source: 'USDA FoodData Central (SR Legacy)',
    load() {
      if (DB) return Promise.resolve(DB);
      if (loading) return loading;
      loading = fetchWithRetry(URL_, 3).then((d) => {
        if (!d || !Array.isArray(d.foods)) throw new Error('bad data');
        DB = d; idxById = new Map(); tok = []; df = {};
        d.foods.forEach((f, i) => {
          idxById.set(f[0], i);
          const head = f[1].split(',')[0];
          // Words in brackets are notes or synonyms: they can match, but never count as 'unusual extras'.
          const main = f[1].replace(/\([^)]*\)/g, ' ');
          const t = [...new Set(words(main))];
          const p = [...new Set(words((f[1].match(/\(([^)]*)\)/g) || []).join(' ')))].filter((w) => !t.includes(w));
          tok.push({ t, p, h: new Set(words(head.replace(/\([^)]*\)/g, ' '))), len: f[1].length });
          t.concat(p).forEach((w) => { df[w] = (df[w] || 0) + 1; });
        });
        defaults = DEFAULTS.map(([k, prefix]) => ({ w: words(k), i: d.foods.findIndex((f) => f[1].startsWith(prefix)) })).filter((x) => x.i >= 0);
        return DB;
      }).catch((e) => { loading = null; throw e; });
      return loading;
    },
    // Ranked matches: [{ id, name, cat, score }] (score 0..1).
    search(q, n) {
      if (!DB) return [];
      // Words the database never uses (e.g. 'basmati') can't help, so they're left out of the ranking.
      let qw = [...new Set(words(q))];
      const asked = qw.length;
      if (qw.some((w) => df[w])) qw = qw.filter((w) => df[w] || DB.foods.length < 0);
      if (!qw.length) return [];
      const N = DB.foods.length;
      const idf = (w) => Math.log(1 + N / (df[w] || 0.3));
      const total = qw.reduce((a, w) => a + idf(w), 0);
      const wantRaw = qw.includes('raw'), wantCooked = qw.some((w) => /cook|roast|broil|boil|fri|bake|grill|stew|steam|braise/.test(w));
      const boost = new Map();
      // A default only applies when every other word asked for also fits it ('grilled chicken' never becomes 'roasted').
      (defaults || []).forEach((x) => {
        if (!x.w.every((w) => qw.includes(w))) return;
        const t = tok[x.i].t.concat(tok[x.i].p);
        if (qw.every((w) => x.w.includes(w) || t.includes(w) || ['cooked', 'plain'].includes(w))) boost.set(x.i, Math.max(boost.get(x.i) || 0, 0.5 + 0.1 * x.w.length));
      });
      const res = [];
      for (let i = 0; i < tok.length; i++) {
        const r = tok[i];
        let hit = 0, headHit = 0;
        for (const w of qw) {
          if (r.t.includes(w)) { hit += idf(w); if (r.h.has(w)) headHit++; }
          else if (r.p.includes(w)) hit += idf(w) * 0.8;
          else if (w.length >= 4 && r.t.some((x) => x.startsWith(w))) hit += idf(w) * 0.6;
        }
        if (!hit) continue;
        let score = hit / total;
        if (headHit) score += 0.12;
        // Unusual extra words (rare variants like 'glutinous' or 'Navajo') count against a food.
        let extra = 0;
        for (const w of r.t) if (!qw.includes(w)) extra += idf(w);
        score -= Math.min(0.35, 0.035 * extra / Math.max(1, total / qw.length));
        const raw = DB.foods[i][1];
        const name = raw.toLowerCase();
        const caps = raw.match(/[A-Z][A-Z'&.]{2,}/g); // brand / restaurant names in capitals
        if (caps && !caps.some((c) => qw.includes(stem(c.toLowerCase().replace(/[^a-z]/g, ''))))) score -= 0.25;
        if ([...r.h].every((w) => qw.includes(w))) score += 0.1; // the food's main word(s) are exactly what was asked for
        const qn = qw.join(' '), nn = r.t.join(' ');
        if (nn === qn) score += 0.3; else if (nn.startsWith(qn)) score += 0.1;
        if (boost.has(i)) score += boost.get(i);
        if (/^fast foods|restaurant/.test(name) && !qw.includes('restaurant')) score -= 0.15;
        if (/dehydrated|powder|dried|\bdry\b|frozen|concentrate|\bmix\b|canned|babyfood|imitation/.test(name) && !qw.some((w) => /dehydrat|powder|dri|dry|frozen|concentrat|mix|can/.test(w))) score -= 0.12;
        if (!wantRaw && wantCooked && /\braw\b/.test(name)) score -= 0.15;
        if (wantRaw && /cooked|roasted|boiled|fried/.test(name)) score -= 0.15;
        if (!wantRaw && !wantCooked && /\braw\b/.test(name) && /meat|beef|chicken|lamb|fish|egg|turkey|veal|goat/.test(name)) score -= 0.08;
        res.push([score, i]);
      }
      res.sort((a, b) => b[0] - a[0]);
      return res.slice(0, n || 20).map(([score, i]) => ({ id: DB.foods[i][0], name: DB.foods[i][1], cat: DB.cats[DB.foods[i][2]], score: Math.max(0, Math.min(1, score)) * (qw.length / asked) }));
    },
    // Full record: { id, name, cat, per100: {key: value}, portions: [[label, grams]] }. Missing keys = not measured.
    get(id) {
      if (!DB) return null;
      const i = idxById.get(+id);
      if (i == null) return null;
      const f = DB.foods[i];
      const per100 = {};
      DB.keys.forEach((k, j) => { if (f[3][j] != null) per100[k] = f[3][j]; });
      return { id: f[0], name: f[1], cat: DB.cats[f[2]], per100, portions: f[4] || [] };
    },
  };

  async function fetchWithRetry(url, tries) {
    let last;
    for (let t = 0; t < tries; t++) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      } catch (e) { last = e; await new Promise((r) => setTimeout(r, 800 * (t + 1))); }
    }
    throw last;
  }

  // ---------- Turning a database food into a log item ----------
  const MACRO_KEYS = ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sugar_g'];
  R.usdaItem = function (rec, grams, extra) {
    const k = grams / 100;
    const base = MACRO_KEYS.map((key) => Math.round((rec.per100[key] || 0) * k * 10) / 10);
    const micros = {};
    Object.keys(rec.per100).forEach((key) => { if (!MACRO_KEYS.includes(key)) micros[key] = rec.per100[key] * k; });
    return Object.assign({
      fid: null, name: shortName(rec.name), portion: Math.round(grams) + ' g', grams: Math.round(grams), mult: 1,
      base, micros, other: [], src: 'usda', fdc: rec.id, dbName: rec.name, measured: Object.keys(rec.per100),
    }, extra || {});
  };
  // "Chicken, broilers or fryers, breast, meat only, cooked, roasted" -> "Chicken breast, cooked, roasted" style
  function shortName(n) {
    const parts = n.split(', ');
    if (parts.length <= 2) return n.slice(0, 70);
    return (parts[0] + ', ' + parts.slice(1).filter((p) => !/broilers or fryers|meat only|enriched|regular|separable lean only|all grades|commercial|without salt/.test(p)).slice(0, 3).join(', ')).slice(0, 70);
  }

  // ---------- Nutrition breakdown ----------
  // Daily values (US FDA, adults & children 4+). [key, label, unit, DV, group, isLimit]
  const NUTRIENTS = [
    ['vitamin_a_mcg', 'Vitamin A', 'mcg', 900, 'v'], ['thiamin_mg', 'Vitamin B1 (thiamin)', 'mg', 1.2, 'v'],
    ['riboflavin_mg', 'Vitamin B2 (riboflavin)', 'mg', 1.3, 'v'], ['niacin_mg', 'Vitamin B3 (niacin)', 'mg', 16, 'v'],
    ['pantothenic_mg', 'Vitamin B5 (pantothenic acid)', 'mg', 5, 'v'], ['vitamin_b6_mg', 'Vitamin B6', 'mg', 1.7, 'v'],
    ['biotin_mcg', 'Vitamin B7 (biotin)', 'mcg', 30, 'v'], ['folate_mcg', 'Vitamin B9 (folate)', 'mcg', 400, 'v'],
    ['vitamin_b12_mcg', 'Vitamin B12', 'mcg', 2.4, 'v'], ['vitamin_c_mg', 'Vitamin C', 'mg', 90, 'v'],
    ['vitamin_d_mcg', 'Vitamin D', 'mcg', 20, 'v'], ['vitamin_e_mg', 'Vitamin E', 'mg', 15, 'v'],
    ['vitamin_k_mcg', 'Vitamin K', 'mcg', 120, 'v'], ['choline_mg', 'Choline', 'mg', 550, 'v'],
    ['calcium_mg', 'Calcium', 'mg', 1300, 'm'], ['iron_mg', 'Iron', 'mg', 18, 'm'], ['magnesium_mg', 'Magnesium', 'mg', 420, 'm'],
    ['zinc_mg', 'Zinc', 'mg', 11, 'm'], ['potassium_mg', 'Potassium', 'mg', 4700, 'm'], ['phosphorus_mg', 'Phosphorus', 'mg', 1250, 'm'],
    ['selenium_mcg', 'Selenium', 'mcg', 55, 'm'], ['copper_mg', 'Copper', 'mg', 0.9, 'm'], ['manganese_mg', 'Manganese', 'mg', 2.3, 'm'],
  ];
  const LIMITS = [['sodium_mg', 'Sodium', 'mg', 2300], ['cholesterol_mg', 'Cholesterol', 'mg', 300], ['caffeine_mg', 'Caffeine', 'mg', 400]];
  R.NUTRIENT_INFO = NUTRIENTS;
  const f1 = (v) => (v >= 100 ? R.fmt(v) : v >= 10 ? R.fmt(v, 0) : R.fmt(v, v > 0 && v < 1 ? 2 : 1));

  // Totals across items. Returns { n: {key: total}, have: {key: count of items with data}, count }.
  R.sumNutrition = function (items) {
    const n = {}, have = {};
    items.forEach(({ item, m }) => {
      const b = item.base || [];
      const measured = item.measured ? new Set(item.measured) : null;
      MACRO_KEYS.forEach((key, j) => {
        if (measured && !measured.has(key) && !['kcal', 'protein_g', 'carbs_g', 'fat_g'].includes(key)) return; // e.g. a label that doesn't list sugar
        n[key] = (n[key] || 0) + (b[j] || 0) * m; have[key] = (have[key] || 0) + 1;
      });
      Object.keys(item.micros || {}).forEach((key) => {
        if (measured && !measured.has(key)) return;
        if (!measured && !item.micros[key]) return; // older AI items: zeros mean "unknown", not "none"
        n[key] = (n[key] || 0) + item.micros[key] * m; have[key] = (have[key] || 0) + 1;
      });
    });
    return { n, have, count: items.length };
  };

  // opts: { sources: [string], partialNote: bool }
  R.nutritionPanel = function (sum, opts) {
    opts = opts || {};
    const { n, have, count } = sum;
    const T = (R.state && R.state.targets) || {};
    const kcal = n.kcal || 0;
    const macro = (label, key, color, target) => {
      const g = n[key] || 0;
      const pctCal = kcal ? Math.round((g * (key === 'fat_g' ? 9 : 4) / kcal) * 100) : 0;
      return `<div class="np-macro" style="--c:${color}">
          <div class="np-mk">${label}</div><div class="np-mv num">${f1(g)}<small>g</small></div>
          ${R.bar(target ? g / target : 0, color)}
          <div class="tiny muted">${pctCal}% of calories${target ? ` · ${Math.round((g / target) * 100)}% of your day` : ''}</div>
        </div>`;
    };
    const row = (label, v, unit, extra) => `<div class="np-row"><span>${label}</span><span class="num">${v == null ? '<span class="muted">not measured</span>' : f1(v) + ' ' + unit}${extra || ''}</span></div>`;
    const val = (k) => (have[k] ? n[k] : null);

    // Vitamins & minerals ranked by how much of the daily value this food gives.
    const ranked = NUTRIENTS.filter(([k]) => have[k]).map(([k, label, unit, dv, g]) => ({ k, label, unit, v: n[k], pct: n[k] / dv, g, partial: have[k] < count }))
      .sort((a, b) => b.pct - a.pct);
    const missing = NUTRIENTS.filter(([k]) => !have[k]).map((x) => x[1].replace(/ \(.+\)/, ''));
    const tag = (p) => (p >= 0.2 ? '<span class="np-tag hi">High</span>' : p >= 0.1 ? '<span class="np-tag good">Good source</span>' : '');
    const vmRow = (x) => `<div class="np-vm"><div class="np-vm-top"><span>${x.label} ${tag(x.pct)}</span><span class="num"><b>${Math.round(x.pct * 100)}%</b> <span class="muted">${f1(x.v)} ${x.unit}${x.partial ? '*' : ''}</span></span></div>${R.bar(x.pct, x.g === 'v' ? 'var(--c-protein)' : 'var(--c-carbs, #4aa8ff)')}</div>`;
    const main = ranked.filter((x) => x.pct >= 0.05), low = ranked.filter((x) => x.pct < 0.05);
    const rich = ranked.filter((x) => x.pct >= 0.2).slice(0, 6);
    const limits = LIMITS.filter(([k]) => have[k] && (k !== 'caffeine_mg' || n[k] > 0)).map(([k, label, unit, dv]) => {
      const p = n[k] / dv;
      return `<div class="np-vm"><div class="np-vm-top"><span>${label}${p >= 0.2 ? ' <span class="np-tag warn">High</span>' : ''}</span><span class="num"><b>${Math.round(p * 100)}%</b> <span class="muted">${f1(n[k])} ${unit}</span></span></div>${R.bar(p, 'var(--c-steps)')}</div>`;
    }).join('');

    return `<div class="np">
      <div class="np-cal"><div><div class="np-mk">Calories</div><div class="np-calv num">${R.fmt(kcal)}<small> kcal</small></div></div>
        ${T.cal ? `<div class="np-calpct"><b class="num">${Math.round((kcal / T.cal) * 100)}%</b><span class="tiny muted">of your daily ${R.fmt(T.cal)}</span></div>` : ''}</div>
      <div class="np-macros">${macro('Protein', 'protein_g', 'var(--c-protein)', T.protein)}${macro('Carbs', 'carbs_g', 'var(--c-carbs, #4aa8ff)', T.carbs)}${macro('Fat', 'fat_g', 'var(--c-fat, #ffb020)', T.fat)}</div>
      <div class="np-sub">
        <div class="np-subcol"><div class="ghead">Fats</div>
          ${row('Saturated', val('sat_fat_g'), 'g', have.sat_fat_g && n.sat_fat_g / 20 >= 0.2 ? ' <span class="np-tag warn">High</span>' : '')}
          ${row('Unsaturated', have.mono_fat_g || have.poly_fat_g ? (n.mono_fat_g || 0) + (n.poly_fat_g || 0) : null, 'g')}
          ${have.mono_fat_g ? row('· Monounsaturated', n.mono_fat_g, 'g') : ''}${have.poly_fat_g ? row('· Polyunsaturated', n.poly_fat_g, 'g') : ''}
          ${have.omega3_g && n.omega3_g >= 0.05 ? row('· Omega-3', n.omega3_g, 'g') : ''}
          ${have.trans_fat_g && n.trans_fat_g > 0.05 ? row('Trans', n.trans_fat_g, 'g', ' <span class="np-tag warn">Avoid</span>') : ''}</div>
        <div class="np-subcol"><div class="ghead">Carbs</div>
          ${row('Fibre', val('fiber_g'), 'g', have.fiber_g && n.fiber_g / 28 >= 0.1 ? ' <span class="np-tag good">' + Math.round((n.fiber_g / 28) * 100) + '%</span>' : '')}
          ${row('Sugar', val('sugar_g'), 'g')}</div>
      </div>
      ${ranked.length ? `<div class="ghead" style="margin-top:14px">Vitamins & minerals · % of daily value</div>
        ${rich.length ? `<div class="np-rich">Rich in ${rich.map((x) => `<span>${x.label.replace(/ \(.+\)/, '')}</span>`).join('')}</div>` : ''}
        ${main.map(vmRow).join('') || '<div class="small muted">No vitamin or mineral gives 5% or more of the daily value.</div>'}
        ${low.length ? `<details class="np-more"><summary>Smaller amounts (${low.length})</summary>${low.map(vmRow).join('')}</details>` : ''}` : '<div class="small muted" style="margin-top:12px">No vitamin or mineral data for this food.</div>'}
      ${limits ? `<div class="ghead" style="margin-top:14px">Keep an eye on</div>${limits}` : ''}
      ${missing.length && ranked.length ? `<div class="tiny muted" style="margin-top:8px">Not measured: ${missing.join(', ')}.</div>` : ''}
      ${ranked.some((x) => x.partial) ? '<div class="tiny muted">* Some foods here have no data for this nutrient, so the real total may be higher.</div>' : ''}
      ${(opts.sources || []).length ? `<div class="np-src">${opts.sources.map((s) => `<div>${s}</div>`).join('')}</div>` : ''}
      <div class="tiny muted" style="margin-top:6px">% daily value is based on a 2,000 kcal reference diet (US FDA).</div>
    </div>`;
  };

  // Source badges shown on every food.
  R.srcBadge = function (it) {
    if (it.src === 'usda') return '<span class="src-badge ok" title="Lab-measured values from the USDA database">✓ USDA verified</span>';
    if (it.src === 'off') return '<span class="src-badge pkg" title="Values from the package label, entered into Open Food Facts">📦 Package label</span>';
    if (it.src === 'label') return '<span class="src-badge est" title="The AI read these numbers from your label photo. Check them against the package.">🔎 Read from label photo</span>';
    if (it.src === 'none') return '<span class="src-badge none">No verified data</span>';
    return '';
  };

  // ---------- Manual search: pick a USDA food and choose how much ----------
  R.openUsdaFood = function (id, target, back) {
    const rec = R.foodDB.get(id);
    if (!rec) return;
    const portions = [['100 g', 100]].concat(rec.portions.filter((p) => p[1] !== 100));
    R.openSheet({ type: 'usdaFood', rec, target, back, grams: rec.portions[0] ? rec.portions[0][1] : 100, portions });
  };
  R.sheets.usdaFood = (s) => {
    const it = R.usdaItem(s.rec, s.grams);
    const sum = R.sumNutrition([{ item: it, m: 1 }]);
    return `${R.sheetHead(R.esc(it.name), R.esc(s.rec.cat))}
      <div class="row wrap" style="gap:6px;margin-bottom:8px">${R.srcBadge(it)}<span class="tiny muted">FDC #${s.rec.id}: ${R.esc(s.rec.name)}</span></div>
      <div class="label">How much?</div>
      <div class="chips" style="margin:6px 0 8px">${s.portions.map(([l, g]) => `<button class="chip ${Math.abs(s.grams - g) < 0.01 ? 'on' : ''}" data-act="usdaPortion" data-g="${g}">${R.esc(l)}${l === '100 g' ? '' : ` · ${R.fmt(g)} g`}</button>`).join('')}</div>
      <div class="row" style="gap:8px;align-items:center"><input type="number" inputmode="decimal" min="1" max="3000" step="1" value="${Math.round(s.grams)}" data-change="usdaGrams" style="width:110px" aria-label="Grams" /><span class="small muted">grams</span></div>
      <div style="margin-top:12px">${R.nutritionPanel(sum, { sources: ['Source: ' + R.foodDB.source + ', lab-measured values, scaled to ' + Math.round(s.grams) + ' g.'] })}</div>
      <button class="btn primary block" style="margin-top:12px" data-act="usdaAdd">Add ${R.fmt(it.base[0])} kcal to ${s.target.kind === 'meal' ? 'Meal ' + (s.target.meal + 1) : R.DAYS[s.target.day] + ' plan'}</button>
      ${s.back ? '<button class="btn ghost block" style="margin-top:8px" data-act="usdaBack">← Back to search</button>' : ''}`;
  };
  A.usdaPortion = (el) => { R.ui.sheet.grams = +el.dataset.g; R.renderSheet(); };
  A.usdaGrams = (el) => { const v = parseFloat(el.value); if (v > 0 && v <= 3000) { R.ui.sheet.grams = v; R.renderSheet(); } };
  A.usdaBack = () => { const s = R.ui.sheet; R.openSheet(s.back); };
  A.usdaAdd = () => {
    const s = R.ui.sheet;
    const it = R.usdaItem(s.rec, s.grams);
    if (s.target.kind === 'meal') {
      const day = R.getDay(R.ui.date);
      while (day.meals.length <= s.target.meal) day.meals.push([]);
      day.meals[s.target.meal].push(it);
    } else R.state.plan[s.target.day].push({ kind: 'item', item: it });
    R.save(); R.closeSheet(); R.render();
    R.toast(it.name + ' added');
  };
})(window.R = window.R || {});
