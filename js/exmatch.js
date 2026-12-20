// Finds the closest pictured exercise in the open demo library for any exercise name,
// so exercises people type themselves still get a demonstration. Works in the browser and in Node (for testing).
(function (root) {
  const SYN = {
    db: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', kettlebells: 'kettlebell',
    pullup: 'pullup', pullups: 'pullup', pushup: 'pushup', pushups: 'pushup', chinup: 'chinup', chinups: 'chinup',
    situp: 'situp', situps: 'situp', ohp: 'shoulder press', rdl: 'romanian deadlift', bench: 'bench',
    tricep: 'triceps', bicep: 'biceps', delt: 'deltoid', delts: 'deltoid', lat: 'lat', lats: 'lat', ab: 'ab', abs: 'ab',
    hamstrings: 'hamstring', calves: 'calf', glutes: 'glute', raises: 'raise', curls: 'curl', rows: 'row', presses: 'press',
    lunges: 'lunge', squats: 'squat', extensions: 'extension', flyes: 'fly', flys: 'fly', flies: 'fly', crunches: 'crunch',
    pulldowns: 'pulldown', deadlifts: 'deadlift', thrusts: 'thrust', bridges: 'bridge', dips: 'dip', shrugs: 'shrug',
    jacks: 'jack', climbers: 'climber', kicks: 'kick', twists: 'twist', swings: 'swing', jumps: 'jump', planks: 'plank',
    machine: 'machine', cable: 'cable', band: 'band', bands: 'band', smith: 'smith',
  };
  const STOP = new Set(['the', 'a', 'an', 'with', 'and', 'or', 'on', 'of', 'to', 'for', 'each', 'side', 'slow', 'lowering', 'sturdy', 'under', 'table', 'step', 'grip', 'medium', 'standing', 'seated']);
  function tokens(s) {
    s = String(s || '').toLowerCase().replace(/[‘’']/g, '').replace(/pull[\s-]?ups?/g, 'pullup').replace(/push[\s-]?ups?/g, 'pushup')
      .replace(/chin[\s-]?ups?/g, 'chinup').replace(/sit[\s-]?ups?/g, 'situp').replace(/[^a-z0-9]+/g, ' ');
    const out = [];
    s.split(' ').forEach((w) => {
      if (!w || STOP.has(w) || /^\d+$/.test(w)) return;
      (SYN[w] || w).split(' ').forEach((t) => out.push(t));
    });
    return out;
  }
  // The movement itself (squat, curl, row...) must match, so 'jumping lunges' never shows a jump-rope demo.
  const MOVES = new Set(['squat', 'lunge', 'curl', 'press', 'row', 'pullup', 'chinup', 'pushup', 'deadlift', 'raise', 'fly', 'extension', 'pulldown', 'crunch', 'plank', 'bridge', 'thrust', 'dip', 'shrug', 'kickback', 'swing', 'jump', 'situp', 'twist', 'stretch', 'clean', 'snatch', 'carry', 'walk', 'run', 'pullover', 'crossover', 'rollout', 'step', 'skullcrusher', 'pushdown']);
  let prepared = null;
  function prepare(idx) {
    const df = {};
    const rows = idx.map(([id, name, equip]) => {
      const t = [...new Set(tokens(name.replace(/_/g, ' ')).concat(equip === 'body only' ? [] : tokens(equip)))];
      t.forEach((w) => { df[w] = (df[w] || 0) + 1; });
      return { id, name, t };
    });
    const n = rows.length;
    const idf = (w) => Math.log(1 + n / (df[w] || 0.5));
    prepared = { rows, idf, src: idx };
    return prepared;
  }
  // Returns { id, name, score } or null. score 0..1 (share of the name's meaning that matched).
  function match(name, idx) {
    const p = prepared && prepared.src === idx ? prepared : prepare(idx);
    const q = [...new Set(tokens(name))];
    if (!q.length) return null;
    const qw = q.reduce((a, w) => a + p.idf(w), 0);
    const moves = q.filter((w) => MOVES.has(w));
    let best = null;
    for (const r of p.rows) {
      let hit = 0;
      for (const w of q) if (r.t.includes(w)) hit += p.idf(w);
      if (!hit || !moves.every((w) => r.t.includes(w))) continue;
      const extra = r.t.filter((w) => !q.includes(w)).reduce((a, w) => a + p.idf(w), 0);
      const score = hit / qw - 0.08 * extra / (qw || 1);
      if (!best || score > best.score) best = { id: r.id, name: r.name, score };
    }
    return best && best.score >= (moves.length ? 0.45 : 0.55) ? best : null;
  }
  const api = { match, tokens };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.R = root.R || {}).exMatch = api;
})(typeof window !== 'undefined' ? window : globalThis);
