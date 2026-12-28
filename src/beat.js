// Finds the beat in how loud the music is. feed() takes the level about 40 times a second.
const STEP = 25; // ms between the points that are compared
const KEEP = 280; // points: 7 seconds
const SILENT = 0.0008;

function createBeat() {
  let rises = []; // how much louder it got at each point
  let smooth = 0;
  let nextAt = 0;
  let loudest = 0;
  let heardAt = -Infinity;
  let lookAt = 0;
  let found = null;

  function look(now) {
    const mean = rises.reduce((a, b) => a + b, 0) / rises.length;
    const r = rises.map((v) => v - mean);
    const alike = (lag) => { let sum = 0; for (let i = lag; i < r.length; i++) sum += r[i] * r[i - lag]; return sum / (r.length - lag); };
    const power = alike(0);
    if (power < 1e-7) return null;
    let best = 0, score = 0;
    for (let lag = 14; lag <= 32; lag++) { // 75 to 170 beats a minute
      // A real beat also repeats after two; around 120 a minute is the easiest to dance to.
      const s = (alike(lag) + 0.6 * Math.max(alike(lag * 2), alike(lag * 2 + 1), alike(lag * 2 - 1))) * Math.exp(-0.6 * Math.log2(lag / 20) ** 2);
      if (s > score) { score = s; best = lag; }
    }
    if (score / power < 0.25) return null;
    // Finer than one point: the same beat measured four beats apart.
    let far = best * 4, top = -Infinity;
    for (let lag = best * 4 - 3; lag <= best * 4 + 3; lag++) { const a = alike(lag); if (a > top) { top = a; far = lag; } }
    const period = far / 4;
    let start = 0, sum = -Infinity;
    for (let o = 0; o < period; o++) {
      let s = 0;
      for (let k = 0; ; k++) { const i = Math.round(r.length - 1 - o - k * period); if (i < 0) break; s += r[i] * 0.93 ** k; }
      if (s > sum) { sum = s; start = o; }
    }
    return { period: period * STEP, last: now - start * STEP };
  }

  return {
    // Returns { period, last } in ms when it has listened again, null when it has no beat
    // to follow, and undefined in between.
    feed(level, now) {
      if (level > SILENT) heardAt = now;
      loudest = Math.max(loudest, level);
      if (!nextAt || now - nextAt > 1000) { rises = []; smooth = level; nextAt = now; lookAt = now + 3000; }
      while (nextAt <= now) {
        rises.push(Math.max(0, loudest - smooth));
        smooth += (loudest - smooth) * 0.35;
        nextAt += STEP;
        if (nextAt > now) loudest = 0;
      }
      rises = rises.slice(-KEEP);
      if (now < lookAt || rises.length < 110) return undefined;
      lookAt = now + 1000;
      found = look(now);
      return found;
    },
    quiet: (now, ms = 2500) => now - heardAt > ms,
  };
}

module.exports = { createBeat };
