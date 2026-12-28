// Where she can sit: the taskbar's edge or the top edge of an open window.
// Plain rules, no Electron, so they can be tested.
const SIDE = 24; // keep this far from a window's corners
const HEAD = 1.0; // metres above the edge that must stay on the screen

// Is window number i the front one where she would sit?
function clear(windows, i, x) {
  const { top } = windows[i];
  return !windows.slice(0, i).some((w) => x > w.left && x < w.right && top > w.top - 4 && top < w.bottom);
}
function usable(windows, i, x, ppm, screen) {
  const w = windows[i];
  return x >= w.left + SIDE && x <= w.right - SIDE && w.top - HEAD * ppm >= screen.top && w.top < screen.floor - 0.3 * ppm && clear(windows, i, x);
}
// She was let go with her feet at (x, y). An edge anywhere along her lower body counts,
// so nobody has to aim. Windows are listed front to back; id 0 is the taskbar.
function seatAt({ x, y, ppm, windows, screen }) {
  let best = null;
  windows.forEach((w, i) => {
    if (w.top < y - 1.05 * ppm || w.top > y + 0.3 * ppm || !usable(windows, i, x, ppm, screen)) return;
    const off = Math.abs(w.top - (y - 0.6 * ppm)); // nearest to her hips wins
    if (!best || off < best.off) best = { id: w.id, y: w.top, off };
  });
  if (best) return { id: best.id, y: best.y };
  return y > screen.floor - 0.35 * ppm ? { id: 0, y: screen.floor } : null;
}
// Can she stay on the window she is on?
function holds({ id, x, ppm, windows, screen }) {
  const i = windows.findIndex((w) => w.id === id);
  return i >= 0 && usable(windows, i, x, ppm, screen);
}
module.exports = { seatAt, holds, usable, clear, SIDE };
