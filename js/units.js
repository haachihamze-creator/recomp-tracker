// Units: data is always stored in lb / inches / fl oz and converted for display.
(function (R) {
  const LB_PER_KG = 2.20462;
  const CM_PER_IN = 2.54;
  const ML_PER_OZ = 29.5735;
  R.CONV = { LB_PER_KG, CM_PER_IN, ML_PER_OZ };

  R.metric = () => !!(R.state && R.state.settings && R.state.settings.units === 'metric');

  const round1 = (v) => Math.round(v * 10) / 10;

  R.U = {
    // body / lifting weight
    w: (lb) => (lb == null || lb === '' ? null : R.metric() ? round1(lb / LB_PER_KG) : round1(+lb)),
    wIn: (v) => (R.metric() ? v * LB_PER_KG : v),
    wu: () => (R.metric() ? 'kg' : 'lb'),
    // body measurements
    len: (inch) => (inch == null ? null : R.metric() ? round1(inch * CM_PER_IN) : round1(inch)),
    lenIn: (v) => (R.metric() ? v / CM_PER_IN : v),
    lu: () => (R.metric() ? 'cm' : 'in'),
    // water: always millilitres / litres (stored in fl oz for older data)
    vol: (oz) => Math.round((oz * ML_PER_OZ) / 10) * 10,
    volIn: (v) => v / ML_PER_OZ,
    vu: () => 'ml',
  };
  // 250 ml, 1.5 L
  R.fmtVol = (oz) => {
    const ml = Math.round((+oz || 0) * ML_PER_OZ / 10) * 10;
    return ml >= 1000 ? (Math.round(ml / 100) / 10).toLocaleString() + ' L' : ml + ' ml';
  };

  R.fmtW = (lb) => (lb == null ? '–' : R.fmt(R.U.w(lb), 1) + ' ' + R.U.wu());

  // Height: total inches -> 5'9"  or  175 cm
  R.fmtHeight = function (totalIn, metric) {
    if (totalIn == null || isNaN(totalIn)) return '';
    if (metric == null) metric = R.metric();
    if (metric) return Math.round(totalIn * CM_PER_IN) + ' cm';
    const r = Math.round(totalIn);
    return Math.floor(r / 12) + "'" + (r % 12) + '"';
  };

  // Accepts 5'9"  5' 9  5ft 9in  5 9  5.9 (= 5'9")  69in  175cm  1.75m  175
  R.parseHeight = function (raw, metric) {
    if (raw == null) return null;
    let s = String(raw).trim().toLowerCase()
      .replace(/[’‘′`´]/g, "'").replace(/[”“″]/g, '"').replace(/''/g, '"')
      .replace(/\s+/g, ' ');
    if (!s) return null;
    let inches = null, m;
    if ((m = s.match(/^(\d+(?:\.\d+)?) ?cm$/))) inches = +m[1] / CM_PER_IN;
    else if ((m = s.match(/^(\d(?:\.\d+)?) ?m$/))) inches = (+m[1] * 100) / CM_PER_IN;
    else if ((m = s.match(/^(\d) ?(?:'|ft|feet|foot) ?(?:(\d{1,2}(?:\.\d+)?) ?(?:"|in|inch|inches)?)?$/))) {
      const i = m[2] ? +m[2] : 0;
      if (i >= 12) return null;
      inches = +m[1] * 12 + i;
    } else if ((m = s.match(/^(\d{2,3}(?:\.\d+)?) ?(?:"|in|inch|inches)$/))) inches = +m[1];
    else if (metric) {
      if ((m = s.match(/^(\d+(?:\.\d+)?)$/))) inches = +m[1] < 3 ? (+m[1] * 100) / CM_PER_IN : +m[1] / CM_PER_IN;
    } else if ((m = s.match(/^(\d) (\d{1,2})$/)) || (m = s.match(/^(\d)\.(\d{1,2})$/))) {
      const i = +m[2];
      if (i >= 12) return null;
      inches = +m[1] * 12 + i;
    } else if ((m = s.match(/^(\d)$/))) inches = +m[1] * 12;
    else if ((m = s.match(/^(\d{2,3})$/))) inches = +m[1] >= 100 ? +m[1] / CM_PER_IN : +m[1];
    if (inches == null || !isFinite(inches) || inches < 36 || inches > 108) return null;
    return Math.round(inches * 10) / 10;
  };
})(window.R = window.R || {});
