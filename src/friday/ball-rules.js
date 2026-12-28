// Mochi's ball: how it flies, bounces and rolls. No Electron here, so it can be tested.
// Pixels on the screen, y grows downwards; (x, y) is the middle of the ball.
const RADIUS = 0.095; // metres
const GRAVITY = 2600, FASTEST = 2600; // px a second, each second; px a second

// `area(x, y)`: the screen there, { left, top, right, bottom }. It rolls on to the next screen where there is one.
function createBall({ x, y, area, ppm }) {
  const s = { x, y: area(x, y).bottom - RADIUS * ppm, vx: 0, vy: 0, angle: 0, mode: 'rest', thrown: false, from: x };
  let trail = [], clock = 0;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  // Is there another screen just past this side, at this height?
  function open(a, side, r) {
    const px = side < 0 ? a.left - r - 2 : a.right + r + 2, n = area(px, s.y);
    return px >= n.left && px <= n.right && s.y > n.top + r && s.y < n.bottom + r * 4;
  }
  return {
    state: s,
    // The mouse takes it, also out of his mouth.
    grab() { s.mode = 'held'; s.vx = s.vy = 0; s.thrown = false; trail = []; },
    // `now`: seconds by a real clock, so that a slow moment does not make the throw look faster.
    drag(px, py, ppm, now = clock) {
      if (s.mode !== 'held') return;
      const a = area(px, py), r = RADIUS * ppm;
      s.x = clamp(px, a.left + r, a.right - r); s.y = clamp(py, a.top + r, a.bottom - r);
      trail.push({ t: now, x: s.x, y: s.y }); trail = trail.filter((p) => now - p.t < 0.1);
    },
    // Flies on as fast as the mouse was moving.
    release() {
      if (s.mode !== 'held') return;
      const a = trail[0], b = trail.at(-1), dt = b ? b.t - a.t : 0;
      this.toss(dt > 0.01 ? (b.x - a.x) / dt : 0, dt > 0.01 ? (b.y - a.y) / dt : 0);
    },
    toss(vx, vy) {
      const k = Math.min(1, FASTEST / (Math.hypot(vx, vy) || 1));
      Object.assign(s, { vx: vx * k, vy: vy * k, mode: 'air', thrown: true, from: s.x });
    },
    // In his mouth, and laid down again at x.
    carry(px, py) { s.angle += (px - s.x) * 0.004; s.x = px; s.y = py; s.mode = 'mouth'; s.vx = s.vy = 0; },
    // In Friday's hand, before she throws it.
    hand(px, py) { s.angle += (px - s.x) * 0.004; s.x = px; s.y = py; s.mode = 'hand'; s.thrown = false; s.vx = s.vy = 0; },
    drop() { if (s.mode === 'mouth') { s.mode = 'air'; s.thrown = true; } },
    lay() { s.mode = 'air'; s.thrown = false; s.vx = s.vy = 0; },
    tick(dt, ppm) {
      clock += dt;
      if (['held', 'mouth', 'hand'].includes(s.mode)) return;
      const a = area(s.x, s.y), r = RADIUS * ppm, ground = a.bottom - r;
      if (s.mode === 'rest') { s.y = ground; if (!open(a, s.x < (a.left + a.right) / 2 ? -1 : 1, r)) s.x = clamp(s.x, a.left + r, a.right - r); return; }
      const rolling = s.y >= ground - 0.5 && Math.abs(s.vy) < 90;
      if (rolling) { s.y = ground; s.vy = 0; s.vx *= Math.exp(-dt * 1.3); } else { s.vy += GRAVITY * dt; s.y += s.vy * dt; }
      s.x += s.vx * dt; s.angle += s.vx * dt / r;
      if (s.y > ground) { s.y = ground; s.vy = s.vy > 90 ? -s.vy * 0.62 : 0; s.vx *= 0.93; }
      if (s.y < a.top + r) { s.y = a.top + r; s.vy = Math.abs(s.vy) * 0.6; }
      if (s.x < a.left + r && !open(a, -1, r)) { s.x = a.left + r; s.vx = Math.abs(s.vx) * 0.7; }
      if (s.x > a.right - r && !open(a, 1, r)) { s.x = a.right - r; s.vx = -Math.abs(s.vx) * 0.7; }
      if (rolling && Math.abs(s.vx) < 14) { s.vx = 0; s.mode = 'rest'; }
    },
  };
}
module.exports = { createBall, RADIUS };
