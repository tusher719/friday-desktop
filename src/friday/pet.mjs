// Is the mouse stroking her head? Going back and forth over it counts, just crossing it does not.
// Times in seconds. `head` is { x, y, r } in the same pixels as the mouse.
export function createPetting() {
  let last = null, way = 0, turns = 0, far = 0, touched = -9, on = false;
  const reset = () => { last = null; way = 0; turns = 0; far = 0; };
  return {
    move(x, y, head, time) {
      if (Math.hypot(x - head.x, y - head.y) > head.r * (on ? 1.5 : 1.15)) { last = null; return; }
      if (time - touched > 0.9) reset();
      if (last) {
        const dx = x - last.x, dy = y - last.y;
        const step = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 2 * Math.sign(dy);
        far += Math.hypot(dx, dy);
        if (step && step === -way) turns++;
        if (step) { way = step; touched = time; }
      } else touched = time;
      last = { x, y };
      if (turns >= 2 && far > head.r * 1.5) on = true;
    },
    // Still going on? She enjoys it a moment longer after the hand has stopped.
    check(time) { if (on && time - touched > 0.9) { on = false; reset(); } return on; },
    stop() { on = false; reset(); },
  };
}
