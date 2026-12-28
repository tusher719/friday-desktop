// What a piece of music sounds like, in a few numbers: how it beats, how deep, how rough,
// how lively, and whether it is in a sad (minor) key. Works on short pieces of sound that
// are forgotten at once. Plain sums: no page, no Electron.
const RATE = 22050; // samples a second it expects
const LONG = 4096, SHORT = 1024;
const EVERY = 50; // ms between two pieces
const FRAMES = 200; // 10 seconds are looked at together

const windows = {};
function spectrum(sound, n) { // power at each frequency of the last n samples
  const hann = windows[n] ||= Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  const re = new Float64Array(n), im = new Float64Array(n), from = sound.length - n;
  for (let i = 0, j = 0; i < n; i++) {
    re[j] = sound[from + i] * hann[i];
    let bit = n >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j |= bit;
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, a = -2 * Math.PI / size, cr = Math.cos(a), ci = Math.sin(a);
    for (let s = 0; s < n; s += size) {
      let wr = 1, wi = 0;
      for (let k = s; k < s + half; k++) {
        const m = k + half, xr = re[m] * wr - im[m] * wi, xi = re[m] * wi + im[m] * wr;
        re[m] = re[k] - xr; im[m] = im[k] - xi; re[k] += xr; im[k] += xi;
        [wr, wi] = [wr * cr - wi * ci, wr * ci + wi * cr];
      }
    }
  }
  const out = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) out[i] = (re[i] * re[i] + im[i] * im[i]) / (n * n);
  return out;
}
const at = (hz, n) => Math.max(1, Math.round(hz * n / RATE));
const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const TINY = 1e-12;

// How well the notes fit each major and minor key (Krumhansl's measurements).
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function fits(notes, key) {
  const a = mean(notes), b = mean(key);
  let best = -1;
  for (let k = 0; k < 12; k++) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < 12; i++) { const x = notes[(i + k) % 12] - a, y = key[i] - b; ab += x * y; aa += x * x; bb += y * y; }
    best = Math.max(best, ab / Math.sqrt(aa * bb + TINY));
  }
  return best;
}
// How regularly the deep hits come, 0 to 1, and how many there are in a minute.
function pulse(rises) {
  const m = mean(rises), r = rises.map((v) => v - m), alike = (lag) => { let s = 0; for (let i = lag; i < r.length; i++) s += r[i] * r[i - lag]; return s / (r.length - lag); };
  const all = alike(0) + TINY;
  let top = 0, best = 0;
  for (let lag = 6; lag <= 20; lag++) { const s = (alike(lag) + Math.max(alike(2 * lag - 1), alike(2 * lag), alike(2 * lag + 1))) / 2 / all; if (s > top) { top = s; best = lag; } }
  return { regular: Math.max(0, Math.min(1, top)), bpm: best ? 60000 / (best * EVERY) : 0 };
}

function createEar() {
  let frames = [], before = null, notes = new Float64Array(12), levels = [], tones = [];
  return {
    // `sound`: the last LONG samples, every EVERY ms.
    feed(sound) {
      let power = 0;
      for (let i = LONG - SHORT; i < LONG; i++) power += sound[i] * sound[i];
      power /= SHORT;
      levels.push(10 * Math.log10(power + 1e-10));
      if (levels.length > FRAMES) levels.shift();
      if (power < 1e-9) { before = null; return; } // silence between two songs
      const quick = spectrum(sound, SHORT), f = { loud: 10 * Math.log10(power) };
      const sum = (s, n, a, b) => { let t = 0; for (let i = at(a, n); i < at(b, n); i++) t += s[i]; return t; };
      const bands = [[20, 130], [130, 300], [300, 700], [700, 1500], [1500, 3000], [3000, 6000], [6000, 10500]].map(([a, b]) => 10 * Math.log10(sum(quick, SHORT, a, b) / (power + TINY) + 1e-5) + f.loud);
      f.kick = before ? Math.max(0, bands[0] - before[0]) : 0;
      f.hit = before ? mean(bands.map((v, i) => Math.max(0, v - before[i]))) : 0;
      before = bands;
      if (frames.length % 4 === 0 || !frames.length) { // the slower things four times less often
        const s = spectrum(sound, LONG);
        let up = 0, all = 0, logs = 0, plain = 0, count = 0;
        for (let i = at(80, LONG); i < at(9000, LONG); i++) { const a = Math.sqrt(s[i]); up += a * i * RATE / LONG; all += a; }
        for (let i = at(400, LONG); i < at(5000, LONG); i++) { logs += Math.log(s[i] + 1e-16); plain += s[i]; count++; }
        f.bright = up / (all + TINY);
        f.rough = Math.exp(logs / count) / (plain / count + TINY); // 0: clear notes, 1: noise
        f.deep = sum(s, LONG, 20, 160) / (sum(s, LONG, 20, 10000) + TINY);
        const now = new Float64Array(12);
        for (let i = at(130, LONG); i < at(2000, LONG); i++) if (s[i] > s[i - 1] && s[i] > s[i + 1]) now[((Math.round(12 * Math.log2(i * RATE / LONG / 440)) % 12) + 12) % 12] += Math.sqrt(s[i]);
        // The strongest tones: in music they stand still for a moment, in speech they glide.
        const peaks = [];
        for (let i = at(130, LONG); i < at(2500, LONG); i++) if (s[i] > s[i - 1] && s[i] > s[i + 1]) peaks.push(i);
        const strong = peaks.sort((a, b) => s[b] - s[a]).slice(0, 6);
        f.still = tones.length ? strong.filter((i) => tones.some((o) => Math.abs(o - i) <= 1)).length / 6 : 0.5;
        tones = strong;
        const most = Math.max(...now) + TINY;
        notes = notes.map((v, i) => v * 0.995 + now[i] / most);
      }
      frames.push(f);
      if (frames.length > FRAMES) frames.shift();
    },
    // null until it has heard enough.
    tell() {
      if (frames.length < 100) return null;
      const some = frames.filter((f) => f.bright), loud = mean(frames.map((f) => f.loud));
      const { regular, bpm } = pulse(frames.map((f) => f.kick));
      const beat = pulse(frames.map((f) => f.hit)); // drums without a deep one
      const top = [...levels].sort((a, b) => b - a)[Math.floor(levels.length * 0.1)];
      return {
        gaps: levels.filter((l) => l < top - 20).length / levels.length, still: mean(some.map((f) => f.still)),
        kick: mean(frames.map((f) => f.kick)), hit: mean(frames.map((f) => f.hit)), regular: Math.max(regular, beat.regular), bpm: regular > beat.regular ? bpm : beat.bpm,
        bright: mean(some.map((f) => f.bright)), rough: mean(some.map((f) => f.rough)), deep: mean(some.map((f) => f.deep)),
        swing: Math.sqrt(mean(frames.map((f) => (f.loud - loud) ** 2))), minor: fits([...notes], MINOR) - fits([...notes], MAJOR),
      };
    },
    clear() { frames = []; before = null; notes.fill(0); levels = []; tones = []; },
  };
}
if (typeof module !== 'undefined') module.exports = { createEar, RATE, LONG, EVERY };
