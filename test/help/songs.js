// Made-up music for the tests: returns samples of `seconds` at `rate`.
const TAU = 2 * Math.PI, hz = (note) => 440 * 2 ** ((note - 69) / 12);
function rng(seed = 7) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function make(kind, seconds, rate) {
  const n = Math.round(seconds * rate), out = new Float32Array(n), random = rng();
  const add = (from, long, fn) => { const a = Math.round(from * rate), b = Math.min(n, a + Math.round(long * rate)); for (let i = Math.max(0, a); i < b; i++) out[i] += fn((i - a) / rate); };
  const piano = (from, note, vol, long = 2.5) => { const f = hz(note); add(from, long, (t) => vol * Math.min(1, t * 200) * Math.exp(-t * 2.2) * (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 2) + 0.2 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 4))); };
  const pad = (from, note, vol, long) => { const f = hz(note); add(from, long, (t) => vol * Math.min(1, t * 2, (long - t) * 2) * (Math.sin(TAU * f * t + 0.3 * Math.sin(TAU * 5 * t)) + 0.3 * Math.sin(TAU * 2 * f * t))); };
  const kick = (from, vol) => add(from, 0.3, (t) => vol * Math.exp(-t * 11) * Math.sin(TAU * (48 * t + 3.2 * (1 - Math.exp(-t * 32)))));
  const hiss = (from, vol, fade, long = 0.25) => { let last = 0; add(from, long, (t) => { const w = random() * 2 - 1, v = w - last; last = w; return vol * v * Math.exp(-t * fade); }); };
  const snare = (from, vol) => { hiss(from, vol, 18); add(from, 0.15, (t) => vol * 0.7 * Math.exp(-t * 22) * Math.sin(TAU * 190 * t)); };
  const saw = (from, note, vol, long) => { const f = hz(note); add(from, long, (t) => { const p = (f * t) % 1; return vol * (2 * p - 1) * Math.exp(-t * 4); }); };
  const minor = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 55, 59]], major = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]];
  if (kind === 'sad') { // slow piano and strings in a minor key
    for (let bar = 0, t = 0; t < seconds; bar++, t += 3.6) { const c = minor[bar % 4]; piano(t, c[0] - 12, 0.22, 3.4); c.concat(c[1]).forEach((k, i) => piano(t + 0.05 + i * 0.9, k + (i === 2 ? 12 : 0), 0.16)); c.forEach((k) => pad(t, k, 0.035, 3.6)); }
  } else if (kind === 'soft') { // gentle guitar-like picking, major
    for (let bar = 0, t = 0; t < seconds; bar++, t += 2.6) { const c = major[bar % 4]; [0, 1, 2, 1, 2, 1].forEach((k, i) => piano(t + i * 0.433, c[k], 0.15, 1.6)); piano(t, c[0] - 12, 0.18); }
  } else if (kind === 'dj') { // four on the floor
    const s = 60 / 128; for (let i = 0; i * s < seconds; i++) { kick(i * s, 0.85); hiss((i + 0.5) * s, 0.14, 30, 0.1); if (i % 2) snare(i * s, 0.16); const c = minor[(i >> 3) % 4]; saw((i + 0.5) * s, c[0] - 24, 0.25, 0.22); [0, 0.25, 0.5, 0.75].forEach((o) => saw((i + o) * s, c[(i + o * 4) % 3] + 12, 0.06, 0.12)); }
  } else if (kind === 'rock') { // distorted guitars and fast drums
    const s = 60 / 150, raw = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate, c = [40, 40, 43, 45][Math.floor(t / (s * 4)) % 4]; let v = 0; for (const k of [0, 7, 12]) for (const d of [-0.07, 0.05]) v += 2 * ((hz(c + k + d) * t) % 1) - 1; raw[i] = 0.3 * Math.tanh(v * 6 + (random() - 0.5) * 2.4); }
    for (let i = 0; i < n; i++) out[i] += raw[i];
    for (let i = 0; i * s < seconds; i++) { kick(i * s, 0.4); if (i % 2) snare(i * s, 0.4); hiss(i * s, 0.2, 7, 0.38); hiss((i + 0.5) * s, 0.2, 7, 0.2); }
  } else if (kind === 'pop') { // a cheerful middle-speed song with drums, bass, chords
    const s = 60 / 108; for (let i = 0; i * s < seconds; i++) { const c = major[(i >> 2) % 4]; if (i % 2) snare(i * s, 0.2); else kick(i * s, 0.4); hiss(i * s, 0.07, 40, 0.08); hiss((i + 0.5) * s, 0.07, 40, 0.08); piano(i * s, c[0] - 24, 0.3, 0.5); c.forEach((k) => piano((i + 0.5) * s, k, 0.12, 0.6)); pad(i * s, c[2] + 12, 0.1, s); }
  }
  if (kind === 'talk') { // syllables whose tone glides, with pauses between the sentences
    for (let t = 0; t < seconds;) { const words = 6 + Math.floor(random() * 8); for (let w = 0; w < words; w++) { const long = 0.12 + random() * 0.12, f0 = 110 + random() * 60, slide = (random() - 0.6) * 160; add(t, long, (x) => { const p = TAU * (f0 * x + slide * x * x / 2); let v = 0; for (let h = 1; h < 14; h++) v += Math.sin(p * h) / h; return 0.2 * v * Math.sin(Math.PI * x / long); }); if (random() < 0.3) hiss(t + long, 0.06, 20, 0.08); t += long + 0.02 + random() * 0.05; } t += 0.5 + random() * 0.6; }
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v));
  return out.map((v) => v / top * 0.8);
}
module.exports = { make };
