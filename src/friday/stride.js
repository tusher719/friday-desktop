// How she gets going, slows down and turns round. Plain rules, no Electron.
// Speeds in metres a second; x, left and right in pixels.
const PACE = { walk: { top: 0.6, up: 0.8, down: 1.0 }, run: { top: 1.9, up: 2.2, down: 2.8 } };
const TURN = 0.45, ABOUT = 0.7; // seconds to turn sideways, and to turn right round
const start = (kind, dir) => ({ kind, dir, v: 0, wait: TURN, stop: false, done: false });
// Moves her on by dt seconds and returns her new x. Set `stop` to let her come to a halt; then `done`.
function step(m, x, { left, right, ppm }, dt) {
  if (m.wait > 0 && !m.stop) { m.wait -= dt; return x; }
  const { top, up, down } = PACE[m.kind];
  const room = (m.dir > 0 ? right - x : x - left) / ppm;
  const end = room <= m.v * m.v / (2 * down) + 0.03;
  m.v = m.stop || end ? Math.max(0, m.v - down * dt) : Math.min(top, m.v + up * dt);
  x = Math.max(left, Math.min(right, x + m.dir * m.v * ppm * dt));
  if (m.v === 0) {
    if (m.stop) m.done = true;
    else if (end) { m.dir = -m.dir; m.wait = ABOUT; }
  }
  return x;
}
module.exports = { PACE, start, step };
