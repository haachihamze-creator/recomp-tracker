// Daily quote that grows with the person: day 1 starts with taking action, and over the weeks it moves
// through discipline, patience, sacrifice, resilience, self-respect, accountability, purpose and change.
// All lines are original to Recomp.
(function (R) {
  const STAGES = [
    ['Taking action', [
      'You don’t need a perfect plan. You need a first rep.',
      'Start before you feel ready. Ready shows up later.',
      'The hardest part of the workout is putting your shoes on. Put them on.',
      'Small today beats big someday.',
      'Motion first. Motivation follows.',
      'Do the next right thing, then do it again.',
      'One honest meal. One honest set. That’s how it begins.',
      'Waiting for Monday is just a quieter way of saying no.',
      'You can’t steer a car that isn’t moving.',
      'Five minutes counts. Zero doesn’t.',
      'Your future body is built from boring todays.',
      'Begin badly. You’ll get better on the way.',
      'Thinking about it burns zero calories.',
      'Show up. The rest is details.',
    ]],
    ['Discipline & consistency', [
      'Discipline is remembering what you want when you don’t feel like it.',
      'Motivation is a guest. Habit lives here.',
      'Consistency is quiet. Results are loud.',
      'Make it so normal that skipping feels strange.',
      'You don’t rise to your goals. You fall to your routines.',
      'The days you don’t want to are the days that count double.',
      'Average effort, every day, beats perfect effort once a month.',
      'Do it tired. Do it bored. Just do it.',
      'A streak is a promise you keep to yourself, one day at a time.',
      'Don’t negotiate with the version of you that wants to stay in bed.',
      'Easy choices, hard life. Hard choices, easier life.',
      'Repeat what works until it becomes who you are.',
      'Track it honestly. What you hide from the log, you hide from yourself.',
      'Discipline isn’t punishment. It’s self-care with a plan.',
      'Win the morning, and the day has less to argue with.',
      'You never regret the workout. You only regret the excuse.',
    ]],
    ['Patience', [
      'Muscle is built in months, not in moods.',
      'The scale tells you a number. The mirror tells a story. Give it time.',
      'Slow progress is still progress. Fast progress rarely stays.',
      'Plant now. Harvest later. Don’t dig up the seed to check on it.',
      'You didn’t get here in a week. You won’t leave in one.',
      'Patience is trusting the work when you can’t see it yet.',
      'Most people quit right before it starts to show.',
      'Compare yourself to last year, not to last week.',
      'Rome wasn’t built in a day, but they laid bricks every hour.',
      'Results lag behind effort. Keep paying in.',
      'Don’t judge the season by one cold morning.',
      'Bored with the basics? That’s usually when they start working.',
    ]],
    ['Sacrifice', [
      'Every yes to something easy is a no to something you want more.',
      'You can have the craving or the goal. Not both, not today.',
      'What you give up is the price. What you become is the reward.',
      'Comfort is expensive. It charges you in years.',
      'Trade a little pleasure now for a lot of pride later.',
      'Sacrifice isn’t losing something. It’s choosing what matters more.',
      'The late night snack never remembers you. Your goals do.',
      'You don’t find time. You take it from something smaller.',
      'Discomfort is the entry fee for every version of you worth meeting.',
      'Some nights out cost more than the bill.',
      'Choose the hard thing on purpose, so life doesn’t have to choose it for you.',
      'Hunger fades. Regret stays longer.',
    ]],
    ['Resilience', [
      'Falling off isn’t failure. Staying off is.',
      'One bad day is a data point, not a verdict.',
      'Missed a day? Don’t miss two.',
      'Strong isn’t never breaking. It’s coming back faster each time.',
      'The weight doesn’t care how you feel. Lift it anyway, and you’ll feel different.',
      'Setbacks are the tax on trying. Pay it and keep going.',
      'Pain teaches what comfort never could.',
      'Your comeback starts with the very next meal.',
      'Bend, don’t break. Rest, don’t quit.',
      'You’ve survived every hard day so far. That’s a perfect record.',
      'Storms end. Habits built inside them stay.',
      'When it gets heavy, you get stronger. That’s the deal.',
    ]],
    ['Self-respect', [
      'Keep the promises you make to yourself. That’s where confidence comes from.',
      'Treat your body like someone you’re responsible for.',
      'You teach yourself who you are by what you do when no one is watching.',
      'Self-respect is choosing your long-term self over your short-term mood.',
      'Don’t speak to yourself in a way you’d never speak to a friend.',
      'You deserve the version of you that you keep putting off.',
      'Every kept promise is a vote for who you’re becoming.',
      'Train because you love your body, not because you hate it.',
      'Standards aren’t pressure. They’re a form of respect.',
      'Rest is not weakness. Running yourself down is not strength.',
      'The way you eat is a message to yourself. Make it a kind one.',
      'Be the person your younger self needed to see.',
    ]],
    ['Accountability', [
      'No one is coming to do this for you. That’s the good news: no one can stop you either.',
      'Excuses explain. They never change anything.',
      'Own the result, and you own the power to change it.',
      'If it’s important, you’ll find a way. If not, you’ll find a reason.',
      'The log doesn’t lie. Neither should you.',
      'Blame keeps you comfortable. Responsibility makes you free.',
      'Your habits are your real opinions about yourself.',
      'Choose your hard: the hard of discipline or the hard of regret.',
      'Say less about what you’ll do. Let the weeks speak.',
      'Ask "what did I do?" before "what happened to me?"',
      'Accountability is just honesty that keeps going.',
      'You are the average of your choices, not your intentions.',
    ]],
    ['Purpose', [
      'Know why you started, and the how gets lighter.',
      'Train for the life you want to live, not the photo you want to take.',
      'Strength isn’t the goal. It’s what lets you show up for everything else.',
      'Build a body that can carry your children, your parents, your dreams.',
      'Health is the quiet engine under every other goal.',
      'When the why is big enough, the excuses get small.',
      'You’re not chasing a number. You’re building a life with more energy in it.',
      'Your discipline today is someone else’s inspiration tomorrow.',
      'Purpose turns effort into meaning.',
      'Do it for the person you’ll be at sixty.',
      'Be strong enough to be useful.',
      'The goal isn’t to look finished. It’s to keep growing.',
    ]],
    ['Becoming', [
      'You’re not the same person who started. Notice that.',
      'The real transformation isn’t in the mirror. It’s in what you no longer negotiate.',
      'Once it was a goal. Now it’s just who you are.',
      'Change isn’t a moment. It’s a thousand ordinary days, stacked.',
      'Identity first: I am someone who trains. The rest follows.',
      'You stopped waiting to feel like it. That was the turning point.',
      'Growth is uncomfortable because you’re outgrowing who you were.',
      'The person you’re becoming is built by the person you are today.',
      'You don’t arrive. You keep becoming.',
      'Look back to see how far you’ve come. Look ahead to keep going.',
      'Discipline became freedom when you weren’t looking.',
      'You were never too far gone. You were just one decision away.',
    ]],
  ];
  const ALL = [];
  STAGES.forEach(([stage, list], si) => list.forEach((q) => ALL.push({ q, stage, si })));
  const LAST_STAGES_FROM = ALL.findIndex((x) => x.si === STAGES.length - 3); // keep cycling the deepest stages

  // Day 1 = the first day this person used the app on this device/account.
  function startKey() {
    const st = R.state;
    if (!st.journeyStart) {
      const keys = Object.keys(st.days || {}).sort();
      st.journeyStart = keys[0] && keys[0] < R.todayKey() ? keys[0] : R.todayKey();
      R.save();
    }
    return st.journeyStart;
  }
  R.dailyQuote = function () {
    const a = new Date(startKey() + 'T12:00:00'), b = new Date(R.todayKey() + 'T12:00:00');
    const day = Math.max(0, Math.round((b - a) / 864e5));
    const i = day < ALL.length ? day : LAST_STAGES_FROM + ((day - ALL.length) % (ALL.length - LAST_STAGES_FROM));
    return Object.assign({ day: day + 1, total: STAGES.length }, ALL[i]);
  };
  R.quoteCardHtml = function () {
    const q = R.dailyQuote();
    return `<div class="card quote-card" data-noi18n>
        <div class="quote-meta"><span>Day ${q.day}</span><span>·</span><span>${R.esc(q.stage)}</span></div>
        <blockquote class="quote-text">${R.esc(q.q)}</blockquote>
        <div class="quote-dots" aria-hidden="true">${Array.from({ length: q.total }, (_, i) => `<i class="${i <= q.si ? 'on' : ''}"></i>`).join('')}</div>
      </div>`;
  };
  R.QUOTE_COUNT = ALL.length;
})(window.R = window.R || {});
