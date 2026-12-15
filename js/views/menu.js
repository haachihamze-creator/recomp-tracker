// Built-in food menu: ready-made, pork-free meals. Nutrition is calculated from the food list.
(function (R) {
  const A = R.actions;

  R.MENU = [
    // Breakfast
    { id: 'm-eggs-toast', cat: 'Breakfast', emoji: '🍳', name: 'Eggs & toast', desc: '3 eggs, 2 slices of toast, a little butter.', items: [['egg-large', 3], ['white-toast', 2], ['butter', 0.5]] },
    { id: 'm-protein-oats', cat: 'Breakfast', emoji: '🥣', name: 'Protein oats with banana', desc: 'Oats cooked with a scoop of whey, topped with banana.', items: [['rolled-oats-dry', 1], ['whey-protein-shake-water', 1], ['banana', 1]] },
    { id: 'm-yogurt-bowl', cat: 'Breakfast', emoji: '🫐', name: 'Greek yogurt berry bowl', desc: 'Greek yogurt, blueberries, granola and honey.', items: [['greek-yogurt-nonfat', 1], ['blueberries', 1], ['granola', 0.5], ['honey', 0.5]] },
    { id: 'm-veggie-omelette', cat: 'Breakfast', emoji: '🥬', name: 'Veggie cheese omelette', desc: 'Cheese omelette with spinach and mushrooms, wholewheat toast.', items: [['cheese-omelette', 1], ['spinach', 1], ['mushrooms', 0.5], ['whole-wheat-toast', 1]] },
    { id: 'm-egg-muffin', cat: 'Breakfast', emoji: '🥪', name: 'Turkey bacon egg muffin', desc: 'English muffin, 2 eggs, turkey bacon and cheddar.', items: [['english-muffin', 1], ['egg-large', 2], ['turkey-bacon', 1], ['cheddar-cheese', 1]] },
    { id: 'm-cottage-fruit', cat: 'Breakfast', emoji: '🍍', name: 'Cottage cheese & pineapple', desc: 'Low-fat cottage cheese, pineapple and a few almonds.', items: [['cottage-cheese-low-fat', 1], ['pineapple', 1], ['almonds', 0.5]] },
    { id: 'm-avo-toast', cat: 'Breakfast', emoji: '🥑', name: 'Avocado toast with eggs', desc: 'Sourdough, ½ avocado and 2 eggs.', items: [['sourdough-toast', 2], ['avocado', 1], ['egg-large', 2]] },

    // Lunch
    { id: 'm-rice-chicken', cat: 'Lunch', emoji: '🍗', name: 'Chicken, rice & broccoli', desc: 'The classic: 6 oz chicken, 1 cup rice, broccoli.', items: [['white-rice-cooked', 1], ['chicken-breast-cooked', 1.5], ['broccoli', 1]] },
    { id: 'm-chicken-wrap', cat: 'Lunch', emoji: '🌯', name: 'Chicken salad wrap', desc: 'Chicken, greens, cheddar and light ranch in a tortilla.', items: [['flour-tortilla', 1], ['chicken-breast-cooked', 1], ['mixed-salad-greens', 0.5], ['cheddar-cheese', 0.5], ['ranch-dressing', 0.5]] },
    { id: 'm-tuna-bowl', cat: 'Lunch', emoji: '🐟', name: 'Tuna rice bowl', desc: 'Tuna, brown rice, cucumber, avocado and soy sauce.', items: [['tuna-canned-in-water', 1], ['brown-rice-cooked', 1], ['cucumber', 1], ['avocado', 0.5], ['soy-sauce', 1]] },
    { id: 'm-burrito-bowl', cat: 'Lunch', emoji: '🥙', name: 'Beef burrito bowl', desc: 'Lean beef, rice, black beans, salsa, cheese and greens.', items: [['ground-beef-90-lean', 1], ['white-rice-cooked', 1], ['black-beans', 0.5], ['salsa', 1], ['cheddar-cheese', 0.5], ['mixed-salad-greens', 0.5]] },
    { id: 'm-turkey-sandwich', cat: 'Lunch', emoji: '🥪', name: 'Turkey sandwich & apple', desc: 'Turkey sandwich with an apple on the side.', items: [['turkey-sandwich', 1], ['apple', 1]] },
    { id: 'm-lentil-stew', cat: 'Lunch', emoji: '🍲', name: 'Chicken lentil stew', desc: 'Lentils, chicken and carrots, very high fiber.', items: [['lentils-cooked', 1], ['chicken-breast-cooked', 0.5], ['carrots', 1]] },
    { id: 'm-shrimp-quinoa', cat: 'Lunch', emoji: '🍤', name: 'Shrimp quinoa salad', desc: 'Shrimp, quinoa, greens, tomato and olive oil.', items: [['shrimp', 1], ['quinoa-cooked', 1], ['mixed-salad-greens', 1], ['tomato', 1], ['olive-oil', 0.5]] },
    { id: 'm-chickpea-feta', cat: 'Lunch', emoji: '🥗', name: 'Chickpea feta salad', desc: 'Chickpeas, feta, cucumber, tomato and olive oil.', items: [['chickpeas', 1], ['feta-cheese', 1], ['cucumber', 1], ['tomato', 1], ['olive-oil', 0.5]] },

    // Dinner
    { id: 'm-salmon', cat: 'Dinner', emoji: '🍣', name: 'Salmon, sweet potato & asparagus', desc: 'Omega-3 rich salmon with sweet potato and asparagus.', items: [['salmon', 1], ['sweet-potato', 1], ['asparagus', 1]] },
    { id: 'm-steak', cat: 'Dinner', emoji: '🥩', name: 'Steak & potato', desc: '6 oz sirloin, baked potato, green beans, butter.', items: [['sirloin-steak', 1.5], ['baked-potato', 1], ['green-beans', 1], ['butter', 0.5]] },
    { id: 'm-stir-fry', cat: 'Dinner', emoji: '🥢', name: 'Chicken stir fry & rice', desc: 'Chicken and vegetable stir fry over rice.', items: [['chicken-stir-fry', 1], ['white-rice-cooked', 1]] },
    { id: 'm-turkey-pasta', cat: 'Dinner', emoji: '🍝', name: 'Turkey tomato pasta', desc: 'Lean ground turkey with tomato over pasta.', items: [['ground-turkey-93-lean', 1], ['pasta-cooked', 1.5], ['tomato', 1]] },
    { id: 'm-lamb', cat: 'Dinner', emoji: '🍖', name: 'Lamb, couscous & hummus', desc: 'Lamb chops, couscous, cucumber and hummus.', items: [['lamb-chops', 1], ['couscous-cooked', 1], ['cucumber', 1], ['hummus', 1]] },
    { id: 'm-cod', cat: 'Dinner', emoji: '🐠', name: 'Cod with rice & veg', desc: 'Light, very high protein white fish plate.', items: [['cod', 1.5], ['basmati-rice-cooked', 1], ['mixed-vegetables', 1]] },
    { id: 'm-fajitas', cat: 'Dinner', emoji: '🌮', name: 'Chicken fajitas', desc: 'Chicken, peppers and onion in 2 tortillas with salsa.', items: [['chicken-breast-cooked', 1.5], ['flour-tortilla', 2], ['bell-pepper', 1], ['onion', 1], ['salsa', 1]] },
    { id: 'm-tofu-bowl', cat: 'Dinner', emoji: '🥦', name: 'Tofu veggie bowl', desc: 'Firm tofu, brown rice, broccoli and soy sauce.', items: [['tofu-firm', 1.5], ['brown-rice-cooked', 1], ['broccoli', 1], ['soy-sauce', 1]] },

    // Snacks
    { id: 'm-apple-pb', cat: 'Snacks', emoji: '🍎', name: 'Apple & peanut butter', desc: 'Sweet, crunchy and filling.', items: [['apple', 1], ['peanut-butter', 1]] },
    { id: 'm-bar-banana', cat: 'Snacks', emoji: '🍌', name: 'Protein bar & banana', desc: 'Quick pre- or post-workout snack.', items: [['protein-bar', 1], ['banana', 1]] },
    { id: 'm-yogurt-berries', cat: 'Snacks', emoji: '🍓', name: 'Greek yogurt & strawberries', desc: 'High protein, low calorie.', items: [['greek-yogurt-nonfat', 1], ['strawberries', 1]] },
    { id: 'm-hummus-veg', cat: 'Snacks', emoji: '🥕', name: 'Hummus & veggies', desc: 'Hummus with carrots and cucumber.', items: [['hummus', 2], ['carrots', 2], ['cucumber', 1]] },
    { id: 'm-jerky-almonds', cat: 'Snacks', emoji: '🥜', name: 'Beef jerky & almonds', desc: 'Protein and healthy fats on the go.', items: [['beef-jerky', 1], ['almonds', 1]] },
    { id: 'm-ricecake-pb', cat: 'Snacks', emoji: '🍘', name: 'Rice cakes & peanut butter', desc: 'Light crunchy snack.', items: [['rice-cakes', 1], ['peanut-butter', 1]] },

    // Shakes
    { id: 'm-post-shake', cat: 'Shakes', emoji: '🥤', name: 'Post-workout shake', desc: 'Whey with milk and a banana.', items: [['whey-protein-shake-2-milk', 1], ['banana', 1]] },
    { id: 'm-pb-shake', cat: 'Shakes', emoji: '🥜', name: 'Peanut butter oat shake', desc: 'Whey, milk, peanut butter and oats. Great for muscle gain.', items: [['whey-protein-shake-2-milk', 1], ['peanut-butter', 1], ['rolled-oats-dry', 0.5]] },
    { id: 'm-berry-shake', cat: 'Shakes', emoji: '🫐', name: 'Berry protein smoothie', desc: 'Whey, blueberries and Greek yogurt.', items: [['whey-protein-shake-water', 1], ['blueberries', 1], ['greek-yogurt-nonfat', 0.5]] },
  ];
  const CATS = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Shakes'];

  R.menuItems = function (m) {
    return m.items.map(([fid, mult]) => { const f = R.findFood(fid); return f ? R.makeItem(f, mult) : null; }).filter(Boolean);
  };
  R.menuTotals = function (m) {
    return R.sumItems(R.menuItems(m));
  };
  function tags(t) {
    const out = [];
    if (t[1] >= 30) out.push('High protein');
    if (t[0] > 0 && t[1] / t[0] >= 0.075 && t[0] <= 650) out.push('Recomp pick');
    if (t[4] >= 8) out.push('High fiber');
    return out;
  }

  // Segment shown at the top of all Food pages.
  R.foodSeg = (active) => `<div class="seg">
      <button class="${active === 'food' ? 'on' : ''}" data-act="tab" data-tab="food">Food log</button>
      <button class="${active === 'menu' ? 'on' : ''}" data-act="tab" data-tab="menu">Food menu</button>
      <button class="${active === 'plan' ? 'on' : ''}" data-act="tab" data-tab="plan">Meal plan</button>
    </div>`;

  R.views.menu = function () {
    const cat = R.ui.menuCat || 'All';
    const sort = R.ui.menuSort || 'default';
    let list = R.MENU.filter((m) => cat === 'All' || m.cat === cat).map((m) => ({ m, t: R.menuTotals(m) }));
    if (sort === 'protein') list.sort((a, b) => b.t[1] - a.t[1]);
    if (sort === 'light') list.sort((a, b) => a.t[0] - b.t[0]);

    const cards = list.map(({ m, t }) => `<div class="card menu-card">
        <div class="row" style="align-items:flex-start">
          <div class="menu-emoji">${m.emoji}</div>
          <div class="grow" style="min-width:0">
            <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700">${m.cat}</div>
            <h3>${R.esc(m.name)}</h3>
            <div class="small muted">${R.esc(m.desc)}</div>
          </div>
        </div>
        <div class="stat-row" style="margin-top:12px">
          <div class="stat"><div class="k">kcal</div><div class="v num">${R.fmt(t[0])}</div></div>
          <div class="stat"><div class="k">Protein</div><div class="v num">${R.fmt(t[1])}g</div></div>
          <div class="stat"><div class="k">Carbs</div><div class="v num">${R.fmt(t[2])}g</div></div>
          <div class="stat"><div class="k">Fat</div><div class="v num">${R.fmt(t[3])}g</div></div>
        </div>
        <div class="row wrap" style="gap:6px;margin-top:10px">${tags(t).map((x) => `<span class="badge">${x}</span>`).join('')}<span class="small muted">${R.fmt(t[4])}g fiber · ${R.fmt(t[5])}g sugar</span></div>
        <button class="btn primary block" style="margin-top:12px" data-act="menuOpen" data-id="${m.id}">View & add</button>
      </div>`).join('');

    return `${R.foodSeg('menu')}
      <div class="card">
        <div class="chips">${CATS.map((c) => `<button class="chip ${cat === c ? 'on' : ''}" data-act="menuCat" data-v="${c}">${c}</button>`).join('')}</div>
        <div class="row wrap" style="margin-top:10px;gap:8px"><span class="small muted">Sort:</span>
          ${[['default', 'Default'], ['protein', 'Most protein'], ['light', 'Fewest calories']].map(([k, l]) => `<button class="chip ${sort === k ? 'on' : ''}" data-act="menuSort" data-v="${k}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="grid2">${cards}</div>`;
  };

  A.menuCat = (el) => { R.ui.menuCat = el.dataset.v; R.render(); };
  A.menuSort = (el) => { R.ui.menuSort = el.dataset.v; R.render(); };
  A.menuOpen = (el) => R.openSheet({ type: 'menuAdd', id: el.dataset.id, meal: R.firstEmptyMeal(R.ui.date) });

  R.sheets.menuAdd = (s) => {
    const m = R.MENU.find((x) => x.id === s.id);
    if (!m) return '';
    const items = R.menuItems(m);
    const t = R.sumItems(items);
    const day = R.peekDay(R.ui.date) || R.emptyDay();
    const n = Math.max(day.meals.length, s.meal + 1);
    return `${R.sheetHead(m.emoji + ' ' + m.name, R.esc(m.desc))}
      <div class="stat-row">
        <div class="stat"><div class="k">kcal</div><div class="v num">${R.fmt(t[0])}</div></div>
        <div class="stat"><div class="k">Protein</div><div class="v num">${R.fmt(t[1])}g</div></div>
        <div class="stat"><div class="k">Carbs</div><div class="v num">${R.fmt(t[2])}g</div></div>
        <div class="stat"><div class="k">Fat</div><div class="v num">${R.fmt(t[3])}g</div></div>
      </div>
      <div class="label" style="margin-top:14px">What's in it</div>
      <div class="list">${items.map((it) => { const v = R.itemTotals(it); return `<div class="item"><div class="grow"><div class="name">${R.esc(it.name)}</div><div class="sub">${R.esc(it.portion)}${R.multLabel(it.mult)} · ${R.fmt(v[1])}P ${R.fmt(v[2])}C ${R.fmt(v[3])}F</div></div><div class="kcal num">${R.fmt(v[0])}</div></div>`; }).join('')}</div>
      <div class="label" style="margin-top:14px">Add to ${R.esc(R.prettyDate(R.ui.date).toLowerCase())}</div>
      <div class="chips" style="margin-top:6px">${Array.from({ length: n }, (_, i) => `<button class="chip ${s.meal === i ? 'on' : ''}" data-act="menuMeal" data-v="${i}">Meal ${i + 1}</button>`).join('')}<button class="chip ${s.meal === n ? 'on' : ''}" data-act="menuMeal" data-v="${n}">+ New meal</button></div>
      <button class="btn primary block" style="margin-top:12px" data-act="menuAddToday">Add to ${s.meal >= n ? 'a new meal' : 'Meal ' + (s.meal + 1)}</button>
      <div class="label" style="margin-top:16px">Or add to your weekly meal plan</div>
      <div class="chips" style="margin-top:6px">${R.DAYS.map((d, i) => `<button class="chip" data-act="menuAddPlan" data-v="${i}">${d.slice(0, 3)}</button>`).join('')}</div>`;
  };
  A.menuMeal = (el) => { R.ui.sheet.meal = +el.dataset.v; R.renderSheet(); };
  A.menuAddToday = () => {
    const s = R.ui.sheet;
    const m = R.MENU.find((x) => x.id === s.id);
    const day = R.getDay(R.ui.date);
    while (day.meals.length <= s.meal) day.meals.push([]);
    R.menuItems(m).forEach((it) => day.meals[s.meal].push(it));
    R.save(); R.closeSheet(); R.render();
    R.toast(m.name + ' added to Meal ' + (s.meal + 1));
  };
  A.menuAddPlan = (el) => {
    const s = R.ui.sheet;
    const m = R.MENU.find((x) => x.id === s.id);
    R.state.plan[+el.dataset.v].push({ kind: 'menu', id: m.id });
    R.save(); R.closeSheet(); R.render();
    R.toast(m.name + ' added to ' + R.DAYS[+el.dataset.v]);
  };
})(window.R = window.R || {});
