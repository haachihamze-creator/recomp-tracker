// BMI calculator + shared height / weight inputs with unit switching.
(function (R) {
  const A = R.actions;

  // Height box: accepts 5'9", 5 9, 5.9, 69 in, 175 cm. Imperial shows ′ and ″ buttons for phones.
  R.heightInput = function (id, totalIn, live) {
    const metric = R.metric();
    return `<div class="height-wrap">
        <input type="text" id="${id}" value="${totalIn ? R.esc(R.fmtHeight(totalIn, metric)) : ''}" placeholder="${metric ? 'e.g. 175 cm' : 'e.g. 5\'9&quot;'}"
          inputmode="${metric ? 'decimal' : 'text'}" autocomplete="off" autocapitalize="none" spellcheck="false" data-input="heightLive" data-live="${live || ''}" />
        ${metric ? '' : `<button type="button" class="btn sm mark" data-act="insertMark" data-for="${id}" data-v="'" aria-label="Insert feet mark">ft ′</button>
        <button type="button" class="btn sm mark" data-act="insertMark" data-for="${id}" data-v='"' aria-label="Insert inches mark">in ″</button>`}
      </div>
      <div class="tiny muted" id="${id}Hint">${heightHint(totalIn)}</div>`;
  };
  function heightHint(totalIn) {
    if (!totalIn) return R.metric() ? 'Type your height in cm, for example 175.' : 'Type feet and inches, like 5\'9" (or 5 9).';
    const r = Math.round(totalIn);
    return '= ' + Math.floor(r / 12) + ' ft ' + (r % 12) + ' in · ' + Math.round(totalIn * R.CONV.CM_PER_IN) + ' cm';
  }

  A.heightLive = (el) => {
    const v = R.parseHeight(el.value, R.metric());
    const hint = document.getElementById(el.id + 'Hint');
    if (hint) {
      hint.textContent = el.value.trim() && !v ? (R.metric() ? 'Enter a height between 92 and 274 cm.' : 'Type it like 5\'9" (feet, then inches under 12).') : heightHint(v);
      hint.style.color = el.value.trim() && !v ? 'var(--danger)' : '';
    }
    if (el.dataset.live && A[el.dataset.live]) A[el.dataset.live]();
  };
  A.insertMark = (el) => {
    const inp = document.getElementById(el.dataset.for);
    if (!inp) return;
    const mark = el.dataset.v;
    const start = inp.selectionStart != null ? inp.selectionStart : inp.value.length;
    const end = inp.selectionEnd != null ? inp.selectionEnd : inp.value.length;
    inp.value = inp.value.slice(0, start) + mark + inp.value.slice(end);
    inp.focus();
    try { inp.setSelectionRange(start + 1, start + 1); } catch (e) {}
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // BMI result block for a weight (lb) and height (in).
  R.bmiResultHtml = function (lb, inch) {
    const b = R.bmi(lb, inch);
    if (!b) return `<div class="small muted">Enter your height and weight to see your BMI.</div>`;
    const info = R.bmiInfo(b);
    const [lo, hi] = R.healthyRange(inch);
    return `<div class="row" style="gap:14px;align-items:flex-end">
        <div class="bmi-big num" style="color:${info.color}">${R.fmt(b, 1)}</div>
        <div style="padding-bottom:6px"><b style="color:${info.color}">${info.label}</b><div class="tiny muted">Body Mass Index</div></div>
      </div>
      ${R.bmiScale(b)}
      <p class="small" style="margin:12px 0 0">Healthy weight for your height: <b class="num">${R.fmt(R.U.w(lo), 0)}–${R.fmt(R.U.w(hi), 0)} ${R.U.wu()}</b></p>`;
  };

  R.views.bmi = function () {
    const p = R.state.profile;
    const lw = R.latestWeight(R.todayKey());
    const lb = R.ui.bmiLb != null ? R.ui.bmiLb : lw ? lw.lb : p.weightLb;
    const inch = R.ui.bmiIn != null ? R.ui.bmiIn : p.heightIn;
    return `<div class="card">
        <div class="card-head"><h3>⚖️ BMI calculator</h3></div>
        <div class="label">Units</div>
        <div class="seg" style="margin:6px 0 14px">
          <button class="${!R.metric() ? 'on' : ''}" data-act="setUnits" data-v="imperial">ft / in · lb</button>
          <button class="${R.metric() ? 'on' : ''}" data-act="setUnits" data-v="metric">cm · kg</button>
        </div>
        <div class="form-grid">
          <div class="field"><label for="bmiH">Height</label>${R.heightInput('bmiH', inch, 'bmiCalc')}</div>
          <div class="field"><label for="bmiW">Weight (${R.U.wu()})</label><input type="number" id="bmiW" inputmode="decimal" step="0.1" value="${lb ? R.U.w(lb) : ''}" data-input="bmiCalc" /></div>
        </div>
        <div class="divider"></div>
        <div id="bmiOut">${R.bmiResultHtml(lb, inch)}</div>
      </div>
      <div class="card">
        <h3>What BMI means</h3>
        <table class="t" style="margin-top:8px"><tbody>
          <tr><td>Under 18.5</td><td style="color:var(--c-water);font-weight:600">Underweight</td></tr>
          <tr><td>18.5 – 24.9</td><td style="color:var(--c-cal);font-weight:600">Healthy weight</td></tr>
          <tr><td>25 – 29.9</td><td style="color:var(--c-steps);font-weight:600">Overweight</td></tr>
          <tr><td>30 and over</td><td style="color:var(--danger);font-weight:600">Obese</td></tr>
        </tbody></table>
        <p class="small muted" style="margin:12px 0 0">BMI doesn't know muscle from fat, so people who lift a lot can read "overweight" while being lean. Track your waist measurement and progress photos too.</p>
      </div>`;
  };
  A.bmiCalc = () => {
    const inch = R.parseHeight(document.getElementById('bmiH').value, R.metric());
    const raw = parseFloat(document.getElementById('bmiW').value);
    const lb = isNaN(raw) ? null : R.U.wIn(raw);
    R.ui.bmiIn = inch; R.ui.bmiLb = lb;
    document.getElementById('bmiOut').innerHTML = R.bmiResultHtml(lb, inch);
  };

  // Switch units everywhere (stored data is unchanged, only display converts).
  A.setUnits = (el) => {
    R.keepProfileDraft && R.keepProfileDraft();
    R.state.settings.units = el.dataset.v;
    R.save(); R.render();
    R.toast(el.dataset.v === 'metric' ? 'Using cm, kg and ml' : "Using ft/in, lb and fl oz");
  };
})(window.R = window.R || {});
