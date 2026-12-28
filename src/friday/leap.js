// Jumping onto the edge of another window. Plain rules, no Electron.
// Pixels on the screen; `ppm` is pixels per metre; y grows downwards.
const { usable, SIDE } = require('./edges');
const REACH = { side: 4, up: 3, down: 5 }; // metres
const PULL = 14, OVER = 0.3; // gravity, and how far above the higher edge she passes

// Every window she can reach from (x, y), with the spot on it nearest to her.
function reachable({ x, y, id, ppm, windows, screen, reach = REACH }) {
  const found = [];
  windows.forEach((w, i) => {
    if (w.id === id) return;
    const up = (y - w.top) / ppm;
    if (up > reach.up || up < -reach.down) return;
    const side = Math.max(SIDE, 0.35 * ppm);
    const left = Math.max(w.left + side, screen.left + side), right = Math.min(w.right - side, screen.right - side);
    if (left > right) return;
    let best = null;
    const near = Math.max(left, Math.min(right, x));
    for (const at of [near, ...Array.from({ length: 13 }, (_v, n) => left + (right - left) * n / 12)]) {
      const off = Math.abs(at - x);
      if (off <= reach.side * ppm && (!best || off < best.off) && usable(windows, i, at, ppm, screen)) best = { id: w.id, x: at, y: w.top, off };
    }
    if (best && Math.hypot(best.off, best.y - y) > 0.2 * ppm) found.push(best);
  });
  return found;
}
// Which one? Any of them, but not straight back to `before` if there is another.
function choose(found, before, random = Math.random) {
  const fresh = found.filter((f) => f.id !== before);
  const from = fresh.length ? fresh : found;
  return from.length ? from[Math.floor(random() * from.length)] : null;
}
function launch(x, y, to, ppm) {
  const top = Math.min(y, to.y) - OVER * ppm;
  const rise = Math.sqrt(2 * (y - top) / ppm / PULL), sink = Math.sqrt(2 * (to.y - top) / ppm / PULL);
  return { id: to.id, x, y, to: { x: to.x, y: to.y }, top, rise, time: rise + sink, t: 0, ppm };
}
// Where she is after `t` seconds. `to` is where the edge is now, in case the window moves.
function flight(j, to = j.to) {
  const k = Math.min(1, j.t / j.time), since = Math.min(j.t, j.time) - j.rise;
  return { x: j.x + (to.x - j.x) * k, y: j.top + PULL * since * since / 2 * j.ppm + (to.y - j.to.y) * k, k, vy: PULL * since * j.ppm };
}
module.exports = { reachable, choose, launch, flight };
