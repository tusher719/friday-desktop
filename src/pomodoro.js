// Work and rest by turns: 25 minutes of work, 5 of rest, a long rest after four.
const MINUTE = 60 * 1000;
function createPomodoro() {
  let run = null; // { phase: 'work' | 'rest', until, work, done }
  return {
    get phase() { return run && run.phase; },
    start(now, minutes = 25) { run = { phase: 'work', work: minutes, until: now + minutes * MINUTE, done: 0 }; },
    stop() { const was = run; run = null; return was; },
    left: (now) => (run ? { phase: run.phase, minutes: Math.max(1, Math.ceil((run.until - now) / MINUTE)), done: run.done } : null),
    // Returns { phase, minutes, done } when the next part begins, otherwise null.
    tick(now) {
      if (!run || now < run.until) return null;
      let minutes;
      if (run.phase === 'work') { run.done += 1; minutes = run.done % 4 ? 5 : 15; run.phase = 'rest'; } else { minutes = run.work; run.phase = 'work'; }
      run.until = now + minutes * MINUTE;
      return { phase: run.phase, minutes, done: run.done };
    },
  };
}
module.exports = { createPomodoro };
