// Exercise demos: animated start/end positions + step-by-step instructions.
// Images and instructions come from the open "free-exercise-db" project (github.com/yuhonas/free-exercise-db).
(function (R) {
  const A = R.actions;
  const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

  // Our exercise name (lowercase) -> [database id, isSimilarMovement]
  const MAP = {
    'barbell back squat': ['Barbell_Squat'], 'squat': ['Barbell_Squat'], 'goblet squat': ['Goblet_Squat'], 'bodyweight squat': ['Bodyweight_Squat'],
    'leg press': ['Leg_Press'], 'dumbbell split squat': ['Split_Squat_with_Dumbbells'], 'bulgarian split squat': ['Split_Squat_with_Dumbbells'],
    'romanian deadlift': ['Romanian_Deadlift'], 'dumbbell romanian deadlift': ['Stiff-Legged_Dumbbell_Deadlift'],
    'single-leg hip hinge': ['Kettlebell_One-Legged_Deadlift', true], 'deadlift': ['Barbell_Deadlift'], 'dumbbell deadlift': ['Stiff-Legged_Dumbbell_Deadlift', true],
    'glute bridge': ['Butt_Lift_Bridge'], 'barbell bench press': ['Barbell_Bench_Press_-_Medium_Grip'], 'bench press': ['Barbell_Bench_Press_-_Medium_Grip'],
    'dumbbell floor press': ['Dumbbell_Floor_Press'], 'push-up': ['Pushups'], 'incline dumbbell press': ['Incline_Dumbbell_Press'],
    'incline dumbbell press (bench or floor)': ['Incline_Dumbbell_Press'], 'decline push-up': ['Decline_Push-Up'], 'explosive push-up': ['Plyo_Push-up'],
    'overhead press': ['Barbell_Shoulder_Press'], 'dumbbell shoulder press': ['Dumbbell_Shoulder_Press'],
    'barbell row': ['Bent_Over_Barbell_Row'], 'one-arm dumbbell row': ['One-Arm_Dumbbell_Row'], 'inverted row': ['Inverted_Row'],
    'inverted row (under a sturdy table)': ['Inverted_Row'], 'seated cable row': ['Seated_Cable_Rows'], 'chest-supported dumbbell row': ['Dumbbell_Incline_Row'],
    'lat pulldown / pull-up': ['Wide-Grip_Lat_Pulldown'], 'lat pulldown': ['Wide-Grip_Lat_Pulldown'], 'pull-up': ['Pullups'],
    'pull-up or band pulldown': ['Pullups'], 'pull-up (door bar) or negatives': ['Pullups'],
    'walking lunge': ['Bodyweight_Walking_Lunge'], 'dumbbell walking lunge': ['Dumbbell_Lunges'], 'reverse lunge': ['Crossover_Reverse_Lunge', true], 'lunges': ['Dumbbell_Lunges'],
    'hip thrust': ['Barbell_Hip_Thrust'], 'dumbbell hip thrust': ['Barbell_Hip_Thrust', true], 'single-leg glute bridge': ['Single_Leg_Glute_Bridge'],
    'lying leg curl': ['Lying_Leg_Curls'], 'leg curl': ['Lying_Leg_Curls'], 'dumbbell hamstring curl': ['Lying_Leg_Curls', true],
    'standing calf raise': ['Standing_Calf_Raises'], 'calf raise': ['Standing_Calf_Raises'], 'dumbbell calf raise': ['Standing_Dumbbell_Calf_Raise'],
    'cable lateral raise': ['Cable_Seated_Lateral_Raise'], 'dumbbell lateral raise': ['Side_Lateral_Raise'], 'lateral raise': ['Side_Lateral_Raise'],
    'face pull': ['Face_Pull'], 'dumbbell rear-delt fly': ['Seated_Bent-Over_Rear_Delt_Raise'],
    'barbell curl': ['Barbell_Curl'], 'dumbbell curl': ['Dumbbell_Bicep_Curl'], 'chin-up': ['Chin-Up'], 'chin-up (slow lowering)': ['Chin-Up'],
    'tricep rope pushdown': ['Triceps_Pushdown_-_Rope_Attachment'], 'tricep pushdown': ['Triceps_Pushdown_-_Rope_Attachment'],
    'overhead dumbbell extension': ['Standing_Dumbbell_Triceps_Extension'], 'bench dip': ['Bench_Dips'], 'dips': ['Parallel_Bar_Dip'],
    'cable crunch': ['Cable_Crunch'], 'dead bug': ['Dead_Bug'], 'plank': ['Plank'], 'hanging leg raise': ['Hanging_Leg_Raise'],
    'russian twist': ['Russian_Twist'], 'side plank': ['Side_Bridge'], "farmer's carry": ['Farmers_Walk'], "dumbbell farmer's carry": ['Farmers_Walk'],
    'kettlebell swing': ['One-Arm_Kettlebell_Swings', true], 'dumbbell swing': ['One-Arm_Kettlebell_Swings', true],
    'broad jump': ['Standing_Long_Jump'], 'box jump': ['Front_Box_Jump'], 'box jump (sturdy step)': ['Front_Box_Jump'], 'squat jump': ['Freehand_Jump_Squat'],
    'med ball slam': ['One-Arm_Medicine_Ball_Slam', true], 'med ball or dumbbell slam': ['One-Arm_Medicine_Ball_Slam', true],
    'mountain climbers': ['Mountain_Climbers'], 'lateral bounds': ['Lateral_Bound'], 'jump rope': ['Rope_Jumping'],
    'leg extension': ['Leg_Extensions'],
    // Closest pictured movements for the rest (steps below are ours).
    'pike push-up': ['Handstand_Push-Ups', true], 'wall handstand hold': ['Handstand_Push-Ups', true],
    'towel row (door anchor)': ['Inverted_Row_with_Straps', true], 'sliding leg curl (towel)': ['Platform_Hamstring_Slides', true],
    'single-leg calf raise': ['Standing_Calf_Raises', true], 'prone y-t-w raise': ['Lying_Rear_Delt_Raise', true],
    'bear crawl': ['Spider_Crawl', true], 'skater jumps': ['Lateral_Bound', true], 'agility ladder drills': ['Fast_Skipping', true],
    '5-10-5 cone shuttle': ['Single-Cone_Sprint_Drill', true], 'sprint intervals (60 m)': ['Wind_Sprints'],
    'copenhagen plank': ['Side_Bridge', true], "world's greatest stretch": ['Worlds_Greatest_Stretch'],
    // Exercise library (js/exercises.js): checked by hand where the automatic match was wrong or missing.
    'low-to-high cable fly': ['Low_Cable_Crossover'], 'pec deck': ['Butterfly'], 'reverse pec deck': ['Reverse_Machine_Flyes'],
    'diamond push-up': ['Push-Ups_-_Close_Triceps_Position'], 'pendlay row': ['Bent_Over_Barbell_Row', true],
    'machine row': ['Leverage_Iso_Row'], 'band row': ['Seated_Cable_Rows', true], 'band pulldown': ['Underhand_Cable_Pulldowns', true],
    'superman hold': ['Superman'], 'landmine press': ['Landmine_Linear_Jammer', true], 'band chest press': ['Cable_Chest_Press', true],
    'band curl': ['Close-Grip_EZ-Bar_Curl_with_Band', true], 'step-up': ['Dumbbell_Step_Ups'], 'nordic curl': ['Natural_Glute_Ham_Raise'],
    'hip abduction machine': ['Thigh_Abductor'], 'donkey kick': ['Glute_Kickback', true], 'fire hydrant': ['Hip_Circles_prone', true],
    'bicycle crunch': ['Air_Bike'], 'leg raise': ['Flat_Bench_Lying_Leg_Raise'], 'hanging knee raise': ['Knee_Hip_Raise_On_Parallel_Bars', true],
    'ab wheel rollout': ['Ab_Roller'], 'woodchopper': ['Standing_Cable_Wood_Chop'], 'v-up': ['Jackknife_Sit-Up'],
    'jumping jacks': ['Star_Jump', true], 'high knees': ['Fast_Skipping', true], 'treadmill run': ['Running_Treadmill'],
    'incline treadmill walk': ['Walking_Treadmill'], 'brisk walk': ['Walking_Treadmill', true], 'stationary bike': ['Bicycling_Stationary'],
    'stair climber': ['Stairmaster'], 'battle ropes': ['Battling_Ropes'], 'doorway chest stretch': ['Dynamic_Chest_Stretch', true],
    'cat-cow': ['Cat_Stretch'], 'thoracic rotation': ['Spinal_Stretch', true], 'foam rolling': ['Quadriceps-SMR'],
    'machine lateral raise': ['Seated_Side_Lateral_Raise', true], 'band face pull': ['Face_Pull', true], 'sumo goblet squat': ['Goblet_Squat', true],
  };
  // Moves with no photos anywhere: a drawn, looping animation.
  const SVG_ANIM = {
    burpees: `<svg viewBox="0 0 200 140" class="stick" role="img" aria-label="Burpee animation">
      <line x1="10" y1="128" x2="190" y2="128" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/>
      <g class="f f1"><circle cx="100" cy="30" r="9"/><path d="M100 39 V82 M100 50 L84 66 M100 50 L116 66 M100 82 L90 126 M100 82 L110 126"/></g>
      <g class="f f2"><circle cx="96" cy="62" r="9"/><path d="M98 71 L108 92 M100 76 L88 120 M100 76 L112 120 M108 92 L92 112 M108 92 L122 126 M92 112 L86 126"/></g>
      <g class="f f3"><circle cx="58" cy="84" r="9"/><path d="M66 90 L150 112 M70 92 L70 126 M70 92 L80 126 M150 112 L170 126 M150 112 L160 126"/></g>
      <g class="f f4"><circle cx="100" cy="14" r="9"/><path d="M100 23 V64 M100 32 L86 6 M100 32 L114 6 M100 64 L92 102 M100 64 L108 102"/></g>
    </svg>`,
  };

  // Our own coaching cues for moves without pictures.
  const CUES = {
    'pike push-up': ['Start in a push-up, then walk your feet in so your hips point up (upside-down V).', 'Bend your elbows and lower the top of your head toward the floor between your hands.', 'Press back up until your arms are straight. Keep your hips high the whole time.'],
    'towel row (door anchor)': ['Loop a strong towel around a closed door’s handles, hold both ends and lean back with straight arms.', 'Pull your chest toward the door, squeezing your shoulder blades together.', 'Lower slowly. Walk your feet closer to the door to make it harder.'],
    'sliding leg curl (towel)': ['Lie on your back, heels on a towel (on a smooth floor), hips lifted in a bridge.', 'Pull your heels toward your butt while keeping your hips up.', 'Slide back out slowly. That lowering part works your hamstrings hardest.'],
    'single-leg calf raise': ['Stand on one foot on a step, heel hanging off, holding a wall for balance.', 'Rise up onto your toes as high as you can and pause for a second.', 'Lower slowly until you feel a stretch in your calf. Switch legs.'],
    'wall handstand hold': ['Start with your back to a wall in a push-up position, then walk your feet up the wall.', 'Walk your hands in until your body is nearly upright; push the floor away and keep your core tight.', 'Hold, breathe, then walk back down slowly. Stop if you feel pressure in your head or wrists.'],
    'prone y-t-w raise': ['Lie face down, forehead on a towel, arms out in front.', 'Lift your arms into a Y, then a T, then bend elbows into a W, squeezing your shoulder blades each time.', 'Move slowly with thumbs pointing up. Light weights or no weight.'],
    'bear crawl': ['Start on hands and knees, then lift your knees 2–3 cm off the floor.', 'Crawl forward moving opposite hand and foot together, keeping your back flat.', 'Take small steps and keep your hips low and steady.'],
    'skater jumps': ['Stand on your right leg, knee slightly bent.', 'Jump sideways to the left and land softly on your left leg, swinging your arms like a speed skater.', 'Hold the landing for a moment, then jump back. Keep it controlled.'],
    'agility ladder drills': ['Lay a ladder (or tape lines) on the floor.', 'Run through with quick feet: one foot in each square, then two feet in each, then side-steps.', 'Stay on the balls of your feet and pump your arms. Speed comes after clean footwork.'],
    '5-10-5 cone shuttle': ['Place 3 cones 5 yards (≈4.5 m) apart in a line. Start at the middle one.', 'Sprint 5 yards to one side and touch the line, sprint 10 yards to the far side, then 5 back to the middle.', 'Stay low on the turns and push off hard with your outside leg.'],
    'sprint intervals (60 m)': ['Warm up well first.', 'Sprint 60 m at full effort, staying tall and driving your arms.', 'Walk back to recover fully before the next one.'],
    'copenhagen plank': ['Lie on your side with your top leg resting on a bench (inside of the knee or ankle on top).', 'Lift your hips so your body makes a straight line, bottom leg off the floor.', 'Hold, keeping hips high. Start with the knee on the bench if it’s too hard.'],
    'world’s greatest stretch': ['Step into a deep lunge with your right foot forward and put your left hand on the floor.', 'Drop your right elbow toward your right foot, then rotate and reach your right arm to the ceiling.', 'Hold 2–3 seconds, then switch sides.'],
    'lateral bounds': ['Stand on one leg.', 'Jump sideways as far as you can and land on the other leg, knee bent.', 'Stick the landing for a second before bounding back.'],
    'burpees': ['From standing, squat down and put your hands on the floor.', 'Jump your feet back into a plank, then jump them back to your hands.', 'Explode up into a jump with arms overhead.'],
    'mountain climbers': ['Start in a high plank, shoulders over your hands.', 'Drive one knee toward your chest, then switch legs quickly like running.', 'Keep your hips level and your core tight.'],
    'jump rope': ['Hold the handles at hip height, elbows close to your sides.', 'Turn the rope with your wrists and jump just high enough to clear it.', 'Land softly on the balls of your feet.'],
    'hollow hold': ['Lie on your back and press your lower back into the floor.', 'Lift your shoulders and legs a few centimetres off the floor, arms reaching past your head.', 'Hold the banana shape while breathing. Bend your knees to make it easier.'],
    'wall sit': ['Lean your back flat against a wall and slide down until your knees are bent about 90°.', 'Keep your knees over your ankles and your weight in your heels.', 'Hold and breathe. Stand up slowly when the time is up.'],
    'lateral lunge': ['Stand with feet together, then take a big step out to the side.', 'Bend that knee and sit your hips back, keeping the other leg straight and both feet flat.', 'Push off the bent leg to come back to the middle. Switch sides.'],
    '90/90 hip switch': ['Sit with both knees bent at 90°, one leg in front of you and one to the side.', 'Keep your chest tall and rotate both knees over to the other side.', 'Move slowly, using your hands for support at first.'],
  };

  const norm = (s) => String(s || '').trim().toLowerCase().replace(/[‘’]/g, "'");
  // Index of every pictured exercise in the open library, for exercises we haven't mapped by hand
  // (including ones people type themselves). Small file, loaded once and kept offline by the service worker.
  let INDEX = null;
  R.loadDemoIndex = function () {
    if (INDEX || R._demoIdxLoading) return;
    R._demoIdxLoading = true;
    fetch('data/exercise-index.json?v=1').then((r) => (r.ok ? r.json() : null)).then((d) => { if (Array.isArray(d)) INDEX = d; })
      .catch(() => {}).finally(() => { R._demoIdxLoading = false; });
  };
  const matched = {};
  R.demoInfo = function (name) {
    const n = norm(name);
    let m = MAP[n];
    if (!m && n && INDEX && R.exMatch) {
      if (!(n in matched)) { const hit = R.exMatch.match(n, INDEX); matched[n] = hit ? [hit.id, hit.score < 0.97] : null; }
      m = matched[n];
    }
    const cueKey = Object.keys(CUES).find((k) => norm(k) === n);
    const svg = SVG_ANIM[n] || null;
    return { id: m ? m[0] : null, similar: !!(m && m[1]), cues: cueKey ? CUES[cueKey] : null, svg, any: !!(m || cueKey || svg) };
  };
  R.hasDemo = (name) => !!norm(name);
  R.hasPictureDemo = (name) => R.demoInfo(name).any;
  if (typeof window !== 'undefined') setTimeout(() => R.loadDemoIndex(), 1500);
  R.demoBtn = (name) => `<button class="btn sm ghost demo-btn" data-act="openDemo" data-name="${R.esc(name)}" aria-label="Watch how to do ${R.esc(name)}">▶ Demo</button>`;

  // Picture failed to load: show the text note instead (no inline handlers, so a strict CSP works).
  document.addEventListener('error', (e) => { const a = e.target && e.target.closest && e.target.closest('.demo-anim'); if (a) a.classList.add('noimg'); }, true);

  const cache = {};
  async function loadInfo(id) {
    if (cache[id]) return cache[id];
    const res = await fetch(BASE + encodeURIComponent(id) + '.json');
    if (!res.ok) throw new Error('not found');
    cache[id] = await res.json();
    return cache[id];
  }

  A.openDemo = (el) => {
    const name = el.dataset.name;
    const info = R.demoInfo(name);
    const s = { type: 'demo', name, info, details: null, failed: false };
    R.openSheet(s);
    if (info.id) {
      loadInfo(info.id).then((d) => { s.details = d; if (R.ui.sheet === s) R.renderSheet(); })
        .catch(() => { s.failed = true; if (R.ui.sheet === s) R.renderSheet(); });
    }
  };

  R.sheets.demo = (s) => {
    const { info, details } = s;
    const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(s.name + ' exercise form');
    let media = '';
    if (info.id) {
      media = `<div class="demo-anim" aria-label="Animated demonstration of ${R.esc(s.name)}">
          <img src="${BASE}${info.id}/0.jpg" alt="${R.esc(s.name)}: start position" />
          <img src="${BASE}${info.id}/1.jpg" alt="${R.esc(s.name)}: end position" class="frame2" />
          <span class="demo-tag start">Start</span><span class="demo-tag end">Finish</span>
          <div class="demo-noimg small muted">Pictures couldn't load. Check your internet connection.</div>
        </div>
        ${info.similar ? '<div class="tiny muted" style="margin-top:6px">Shows a very similar movement. Use the same form with your equipment.</div>' : ''}`;
    } else if (info.svg) {
      media = `<div class="demo-svg">${info.svg}</div>`;
    } else {
      media = `<div class="demo-anim noimg" style="min-height:90px"><div class="demo-noimg small muted" style="display:block">No pictures for this one yet. Tap <b>Watch videos</b> below to see it done.</div></div>`;
    }
    const steps = info.cues || (details && Array.isArray(details.instructions) && details.instructions.length ? details.instructions : null);
    const muscles = details && details.primaryMuscles && details.primaryMuscles.length ? details.primaryMuscles.join(', ') : '';
    return `${R.sheetHead(s.name, muscles ? 'Works: ' + R.esc(muscles) : 'How to do it')}
      ${media}
      <div class="label" style="margin-top:14px">How to do it</div>
      ${steps ? `<ol class="demo-steps">${steps.map((x) => `<li>${R.esc(x)}</li>`).join('')}</ol>`
        : info.id && !s.failed ? '<div class="small muted" style="margin-top:6px">Loading steps…</div>'
        : info.id ? '<div class="small muted" style="margin-top:6px">Steps couldn\'t load (no internet?). <button class="btn sm ghost" data-act="openDemo" data-name="' + R.esc(s.name) + '">↻ Try again</button></div>'
        : '<div class="small muted" style="margin-top:6px">Watch a short video below for the correct form.</div>'}
      <div class="tip" style="margin-top:12px"><span>🛡️</span><span>Use a weight you can control for every rep. Stop if you feel sharp pain.</span></div>
      <a class="btn block" style="margin-top:12px" href="${yt}" target="_blank" rel="noopener noreferrer">▶ Watch videos on YouTube ↗</a>
      ${info.id ? '<p class="tiny muted" style="margin:10px 0 0">Pictures and steps: free-exercise-db (open source).</p>' : ''}`;
  };
})(window.R = window.R || {});
