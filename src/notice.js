// Small things she notices about the PC: working hard for long, and the volume being turned.
function createHeat({ hard = 85, calm = 65, long = 40000, again = 20 * 60000 } = {}) {
  let since = null, told = -Infinity;
  return (percent, now) => {
    if (!Number.isFinite(percent) || percent < calm) { since = null; return false; }
    if (since === null) { if (percent >= hard) since = now; return false; }
    if (now - since < long || now - told < again) return false;
    told = now; return true;
  };
}
// Gives 'loud', 'up', 'down' or 'mute' once the volume has stood still for a moment, not at every step.
function createVolumeWatch({ settle = 1200, again = 45000 } = {}) {
  let from = null, last = null, at = 0, told = -Infinity;
  return (level, now) => {
    if (level === null) { from = last = null; return null; }
    if (last === null) { from = last = level; return null; }
    if (level !== last) { last = level; at = now; return null; }
    if (level === from || now - at < settle) return null;
    const before = from, change = level - from; from = level;
    if (now - told < again) return null;
    const what = level === 0 ? 'mute' : level >= 80 && change >= 10 ? 'loud' : change >= 25 ? 'up' : change <= -25 && before > 0 ? 'down' : null;
    if (what) told = now;
    return what;
  };
}
module.exports = { createHeat, createVolumeWatch };
