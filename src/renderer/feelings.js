// How much teasing she has put up with. Pokes and throws add up and fade with time;
// too many and she stays angry until you say sorry, or for three minutes.
function createFeelings(now = Date.now) {
  const LIMIT = 7;
  const FADE = 8000; // one point is forgotten every 8 seconds
  const SULK = 3 * 60 * 1000;
  let score = 0;
  let at = now();
  let angrySince = 0;
  let petted = 0;

  function fade() {
    const t = now();
    score = Math.max(0, score - (t - at) / FADE);
    at = t;
    if (angrySince && t - angrySince > SULK) forgive();
  }
  function forgive() {
    angrySince = 0;
    petted = 0;
    score = 0;
  }

  return {
    get angry() { fade(); return angrySince > 0; },
    // Returns 'fine', 'annoyed', 'angry' (just now) or 'still' (already was).
    annoy(points = 1) {
      fade();
      if (angrySince) return 'still';
      score += points;
      if (score < LIMIT) return score >= 3 ? 'annoyed' : 'fine';
      angrySince = now();
      petted = 0;
      return 'angry';
    },
    // Returns 'love', or while angry 'refuse' and later 'soften': only sorry ends it.
    pet() {
      fade();
      if (!angrySince) { score = Math.max(0, score - 1); return 'love'; }
      petted += 1;
      return petted >= 3 ? 'soften' : 'refuse';
    },
    // Returns true when there was something to forgive.
    sorry() {
      const was = this.angry;
      forgive();
      return was;
    },
  };
}

// Notices a hand stroking back and forth. `move` returns true once per full stroke.
function createStroke() {
  let lastX = null;
  let dir = 0;
  let turnX = 0;
  let turns = [];
  return {
    move(x, time) {
      if (lastX === null) { lastX = x; turnX = x; return false; }
      const d = Math.sign(x - lastX);
      if (!d) return false;
      if (d !== dir) { dir = d; turnX = lastX; } // turned around at the last point
      lastX = x;
      if (turnX === null || Math.abs(x - turnX) < 12) return false;
      turnX = null; // this sweep is counted; wait for the next turn
      turns = [...turns.filter((t) => time - t < 1600), time];
      if (turns.length < 4) return false;
      turns = turns.slice(-2);
      return true;
    },
    reset() { lastX = null; dir = 0; turns = []; },
  };
}

if (typeof module !== 'undefined') module.exports = { createFeelings, createStroke };
