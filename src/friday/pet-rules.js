// Where Friday's cat is and what he does: he stays on the floor beside her, follows
// when she goes away, and naps. No Electron here, so it can be tested.
// `ppm`: pixels per metre, the same as hers.
const WALK = 0.6, RUN = 2.1; // metres a second
const NECK = 0.24, GRAVITY = 2600; // where he is held, metres above his feet; px a second, each second, as for her
const EAT = 4.6, STAY = 25; // seconds: a meal, and how long he stays where he was put down
const GAP = { lie: 1.05, getup: 1.05, sit: 0.72, rise: 0.72 }, NEAR = 0.62; // from her middle, in metres
const SNUG = { lie: 0.68, getup: 0.68, sit: 0.4, rise: 0.4 }, TOUCH = 0.3; // the same, when he presses himself against her

function createPet({ area, random = Math.random }) {
  const s = { x: 0, y: 0, pose: 'sit', dir: 1, v: 0, swing: 0, joy: false, food: null, lean: 0 };
  let home = null, side = 1, going = false, wait = 0, away = 0, idle = 0, still = 0, nap = 0, napAt = 90 + random() * 120, waking = 0;
  let grip = null, pull = 0, spin = 0, vy = 0, stay = 0, joy = 0, meal = 0, called = null, game = null;
  let bed = null; // good night: he comes to sleep right beside her
  let worry = null; // she fell: he starts up, then runs to her
  let snug = null, close = false, love = 8 + random() * 10; // rubbing himself against her; he is right beside her; seconds until he wants to
  const same = (a, b) => a && ['left', 'right', 'bottom'].every((k) => a[k] === b[k]);

  // Asleep beside her: at her pillow, or nearer at her feet. She lies with her head towards `dir`.
  const BED = { head: 1.2, feet: 0.9 };
  const gapOf = (girl) => (bed && girl.asleep && girl.pose === 'lie' ? (side === girl.dir ? BED.head : BED.feet) : close ? SNUG[girl.pose] || TOUCH : GAP[girl.pose] || NEAR);
  function apart() { if (snug) s.joy = false; if (snug || close) love = 6 + random() * 12; snug = null; close = false; s.lean = 0; }
  function spot(girl, ppm) {
    const gap = (called ? called.gap : gapOf(girl)) * ppm, edge = 0.3 * ppm;
    const fits = (n) => girl.x + n * gap > home.left + edge && girl.x + n * gap < home.right - edge;
    if (!fits(side) && fits(-side)) side = -side;
    return Math.min(Math.max(girl.x + side * gap, home.left + edge), home.right - edge);
  }
  function rest(pose) { s.pose = pose; s.v = 0; idle = 0; }
  function appear(girl, ppm) {
    apart();
    home = area(girl.x, girl.y);
    s.x = spot(girl, ppm); s.y = home.bottom;
    s.dir = girl.x < s.x ? -1 : 1;
    going = false; wait = away = nap = still = 0;
    rest('sit');
    return true;
  }

  // Held by the scruff he swings; let go, he drops to the floor of the screen he is on.
  function swing(dt) { const want = Math.min(0.6, Math.max(-0.6, -pull * 0.22)); spin += ((want - s.swing) * 70 - spin * 7) * dt; s.swing += spin * dt; pull *= Math.exp(-dt * 8); }
  function tickFall(dt) {
    vy += GRAVITY * dt; s.y += vy * dt; swing(dt);
    home = area(s.x, s.y);
    if (s.y < home.bottom) return;
    s.y = home.bottom; s.swing = spin = vy = 0; stay = worry ? 0 : STAY; wait = 0; going = false;
    rest('sit');
  }

  // Friday calls him: he comes close and waits there.
  function answer(dt, girl, ppm) {
    if (!same(home, area(girl.x, girl.y))) return appear(girl, ppm);
    if (called.there) return false;
    if (s.pose === 'sleep') { rest('sit'); called.wait = 0.6; }
    if ((called.wait -= dt) > 0) return false;
    if (!called.side) { called.side = true; side = s.x < girl.x ? -1 : 1; }
    const left = spot(girl, ppm) - s.x, m = Math.abs(left) / ppm;
    if (m < 0.02) { s.x += left; s.dir = girl.x < s.x ? -1 : 1; rest('sit'); called.there = true; return false; }
    s.v += (Math.min(m > 1.2 ? RUN : WALK, 0.12 + m * 2.4) - s.v) * (1 - Math.exp(-dt * 6));
    s.dir = left < 0 ? -1 : 1;
    s.x += Math.sign(left) * Math.min(Math.abs(left), s.v * ppm * dt);
    s.pose = s.v > 1 ? 'run' : 'walk';
    return false;
  }

  // At her side as fast as he can, then he leans on her until she is better.
  function comfort(dt, girl, ppm) {
    if (girl.mode !== 'rest' || girl.walking) { worry = null; apart(); rest('sit'); return false; }
    if (!same(home, area(girl.x, girl.y))) { appear(girl, ppm); close = true; return true; }
    if ((worry.wait -= dt) > 0) { s.dir = girl.x < s.x ? -1 : 1; return false; }
    if (!worry.t) {
      close = true;
      if (!moveTo(spot(girl, ppm), dt, ppm, FAST)) return false;
      rest('sit'); s.dir = girl.x < s.x ? -1 : 1; s.lean = s.dir;
    }
    worry.t += dt;
    if (worry.t > 5) { worry = null; s.lean = 0; love = 40 + random() * 50; }
    return false;
  }

  // Playing with a ball (see ball-rules.js): he watches it, runs after it when it is thrown,
  // and brings it back to where it was thrown from.
  const FAST = 2.7, MOUTH = { x: 0.24, y: 0.2 }; // metres a second; where the ball is while he carries it, from his feet
  function moveTo(x, dt, ppm, top) {
    const left = x - s.x, m = Math.abs(left) / ppm;
    s.v += (Math.min(top, 0.2 + m * 3) - s.v) * (1 - Math.exp(-dt * 7));
    s.dir = left < 0 ? -1 : 1;
    s.x += Math.sign(left) * Math.min(Math.abs(left), s.v * ppm * dt);
    settle();
    s.pose = s.v > 1 ? 'run' : 'walk';
    return Math.abs(x - s.x) < 1;
  }
  const settle = (y = s.y) => { home = area(s.x, y); s.y = home.bottom; }; // on the floor of the screen he has come to
  // As far as he goes towards x: not half out of the last screen, but on to a next one where there is one.
  function reach(x, ppm) {
    const a = area(x, s.y), wall = (px) => same(a, area(px, s.y)), far = 0.25 * ppm;
    if (x < a.left + far && wall(a.left - 5)) return a.left + far;
    if (x > a.right - far && wall(a.right + 5)) return a.right - far;
    return x;
  }
  const mouth = (ball, ppm) => ball.carry(reach(s.x + s.dir * (MOUTH.x + 0.13) * ppm, ppm) - s.dir * 0.13 * ppm, s.y - MOUTH.y * ppm);
  const inside = (x, ppm) => { const a = area(x, s.y); return Math.min(Math.max(x, a.left + 0.5 * ppm), a.right - 0.5 * ppm); };
  function playing(dt, ppm) {
    const { ball } = game, b = ball.state, dx = b.x - s.x, m = Math.abs(dx) / ppm;
    if (s.pose === 'sleep') { rest('sit'); game.wait = 0.7; }
    if (joy > 0) { joy -= dt; if (joy <= 0 || game.phase !== 'watch') { joy = 0; s.joy = false; } }
    if ((game.wait -= dt) > 0) return;
    if (game.phase === 'back' && b.mode !== 'mouth') game.phase = 'watch'; // taken out of his mouth
    if (game.phase === 'back') {
      const done = moveTo(game.to, dt, ppm, WALK * 2.4);
      mouth(ball, ppm);
      if (!done) return;
      ball.lay(); game.brought++; game.phase = 'watch';
      rest('sit'); joy = 1.8; s.joy = true;
    } else if (b.thrown) {
      game.phase = 'chase';
      if (m < 0.1 && !same(home, area(b.x, b.y))) settle(b.y); // on a screen above or below
      if (m < 0.3 && home.bottom - b.y < 0.34 * ppm && Math.abs(b.vx) < 2.4 * ppm) {
        game.phase = 'back'; game.to = inside(b.from, ppm);
        mouth(ball, ppm);
      } else if (Math.abs(reach(b.x, ppm) - s.x) / ppm > (s.pose === 'sit' && reach(b.x, ppm) === b.x ? 0.3 : 0.1)) moveTo(reach(b.x, ppm), dt, ppm, FAST);
      else if (s.pose !== 'sit') rest('sit'); // right under it: waits for it to come down
    } else {
      if (game.phase !== 'watch' || s.pose !== 'sit') { game.phase = 'watch'; rest('sit'); }
      if (m > 0.12) s.dir = dx < 0 ? -1 : 1;
    }
  }

  // Comes right up to her, strokes along her legs from side to side, then sits leaning on her.
  function nuzzle(dt, girl, ppm) {
    if (snug.phase === 'come') { if (moveTo(spot(girl, ppm), dt, ppm, WALK)) snug.phase = snug.passes ? 'rub' : 'lean'; return; }
    if (snug.phase === 'rub') {
      s.joy = true;
      const to = girl.x - side * gapOf(girl) * ppm, room = to > home.left + 0.3 * ppm && to < home.right - 0.3 * ppm;
      if (!room) { snug.phase = 'lean'; return; }
      if (!moveTo(to, dt, ppm, 0.42)) return;
      side = -side;
      if (!--snug.passes) snug.phase = 'lean';
      return;
    }
    if (!snug.t) { rest('sit'); s.joy = true; s.dir = girl.x < s.x ? -1 : 1; s.lean = s.dir; }
    snug.t += dt;
    if (snug.t < 4.5) return;
    snug = null; s.joy = false; love = 40 + random() * 50; // stays there
  }

  return {
    state: s,
    // What he is doing to her: 'come', 'rub', 'lean' or nothing.
    get snug() { return snug ? snug.phase : null; },
    get close() { return close; },
    wantHer() { love = 0; },
    // Starts a game with this ball; null ends it.
    play(ball) { if (ball && (!home || ['held', 'fall', 'eat'].includes(s.pose))) return false; if (game && !ball && ['walk', 'run'].includes(s.pose)) rest('sit'); game = ball ? { ball, phase: 'watch', wait: 0.3, to: 0, brought: 0 } : null; called = null; going = false; waking = nap = stay = 0; return true; },
    get game() { return game && { phase: game.phase, brought: game.brought }; },
    get home() { return home; },
    // She fell from high up. False when he has something else to do.
    startle(girl) {
      if (!home || called || game || ['held', 'fall', 'eat'].includes(s.pose)) return false;
      apart(); going = false; waking = nap = joy = stay = wait = 0; s.joy = false;
      side = s.x < girl.x ? -1 : 1; worry = { wait: 0.35, t: 0 };
      vy = -430; rest('fall');
      return true;
    },
    bed() { if (!home) return; worry = null; bed = { since: 0 }; stay = 0; love = 60; },
    get worried() { return Boolean(worry); },
    // `gap`: how close, in metres; null lets him go again.
    call(gap) { if (gap && ['held', 'fall', 'eat'].includes(s.pose)) return false; if (called && !gap && ['walk', 'run'].includes(s.pose)) rest('sit'); called = gap ? { gap, wait: 0 } : null; if (gap) { going = false; joy = waking = nap = stay = 0; s.joy = false; } return true; },
    get there() { return Boolean(called?.there); },
    // Back on the floor at x, or (with y) falling out of her arms.
    put(x, floor, y) { called = null; s.x = x; s.y = y ?? floor; going = false; wait = 0; vy = 0; stay = 6; rest(y === undefined ? 'sit' : 'fall'); },
    get held() { return s.pose === 'held'; },
    // (x, y): the mouse.
    grab(x, y) { called = null; if (game) { game.ball.drop(); game.phase = 'watch'; } grip = { x: x - s.x, y: y - s.y }; going = false; waking = nap = meal = joy = 0; s.joy = false; s.food = null; pull = spin = 0; rest('held'); },
    drag(x, y, dt, ppm) {
      if (s.pose !== 'held') return;
      const k = 1 - Math.exp(-dt * 12), was = s.x;
      grip.x -= grip.x * k; grip.y += (-NECK * ppm - grip.y) * k;
      s.x = x - grip.x; s.y = y - grip.y;
      if (dt > 0) pull += ((s.x - was) / ppm / dt - pull) * (1 - Math.exp(-dt * 14));
      swing(dt);
    },
    release() { if (s.pose === 'held') { vy = 0; rest('fall'); } },
    // Stroked: he enjoys it, also half asleep.
    cuddle() { if (['held', 'fall', 'eat'].includes(s.pose) || (game && game.phase !== 'watch')) return false; joy = 2.6; s.joy = true; if (s.pose !== 'sleep') { going = false; rest('sit'); } return true; },
    feed(food) { if (!home || ['held', 'fall', 'eat'].includes(s.pose) || (game && game.phase !== 'watch')) return false; going = false; waking = nap = joy = 0; s.joy = false; s.food = food; meal = EAT; rest('eat'); return true; },
    // girl: { x, y, pose, mode, walking: -1 | 0 | 1, asleep, near: the mouse is on him, snug: he may rub himself against her }, mode 'rest' unless she is in the air or hiding. True when he has just appeared somewhere else.
    tick(dt, girl, ppm) {
      if (!home) return appear(girl, ppm);
      if (worry && (called || game || meal > 0 || s.pose === 'held')) worry = null;
      if (called || game || meal > 0 || ['held', 'fall'].includes(s.pose)) apart();
      if (s.pose === 'held') return false;
      if (s.pose === 'fall') { tickFall(dt); return false; }
      if (meal > 0) { meal -= dt; if (meal > 0) return false; s.food = null; rest('sit'); joy = 2.6; s.joy = true; }
      if (game) { playing(dt, ppm); return false; }
      if (called) return answer(dt, girl, ppm);
      if (worry) return comfort(dt, girl, ppm);
      if (bed && !girl.asleep && (bed.since += dt) > 1) bed = null;
      if (joy > 0) { joy -= dt; if (joy > 0) { idle += dt; return false; } s.joy = false; }
      if (girl.near && !going && s.pose === 'sit') { idle = 0; return false; } // the mouse is on him: he waits for it
      if (stay > 0 && !girl.asleep) { stay -= dt; if (stay > 0) return false; }
      const settled = girl.mode === 'rest';
      const other = settled && !same(home, area(girl.x, girl.y));
      away = other ? away + dt : 0;
      if (away > 0.8) return appear(girl, ppm);
      if (girl.walking || !settled || other) apart();
      const may = girl.snug && settled && !other && !girl.walking && !girl.asleep && Math.abs(girl.y - home.bottom) < 0.15 * ppm;
      if (snug) { if (may) { nuzzle(dt, girl, ppm); return false; } apart(); rest('sit'); } else if (may && !going && !(waking > 0) && s.pose === 'sit' && !girl.near && (love -= dt) <= 0) {
        side = s.x < girl.x ? -1 : 1; close = true; s.lean = 0;
        snug = { phase: 'come', passes: (GAP[girl.pose] ? 0 : random() < 0.5 ? 2 : 3), t: 0 };
        return false;
      }
      if (settled && !other) {
        if (girl.walking && going) side = -girl.walking; // walks behind her
        const to = spot(girl, ppm), far = Math.abs(to - s.x) / ppm, close = Math.abs(girl.x - s.x) / ppm < gapOf(girl) - 0.25;
        if (!going) {
          if (!far && !close) wait = 0;
          wait = far > (s.pose === 'sleep' ? 1.4 : 0.5) || close ? wait + dt : 0;
          if (waking > 0) { waking -= dt; if (waking <= 0) going = true; } else if (wait > 0.5) {
            // Beside her on whichever side he already is.
            side = s.x < girl.x ? -1 : 1;
            wait = 0;
            if (s.pose === 'sleep') { rest('sit'); nap = 0; waking = 0.9; } else going = true;
          }
        }
        if (going) {
          s.lean = 0;
          const left = spot(girl, ppm) - s.x, m = Math.abs(left) / ppm;
          if (m < 0.04 && !girl.walking) { going = false; s.x += left; s.dir = girl.x < s.x ? -1 : 1; rest('sit'); return false; }
          const top = m > 2 || (s.pose === 'run' && m > 0.8) ? RUN : WALK, want = Math.min(top, 0.12 + m * 2.4);
          s.v += (want - s.v) * (1 - Math.exp(-dt * 6));
          if (m > 0.04) s.dir = left < 0 ? -1 : 1;
          s.x += Math.sign(left) * Math.min(Math.abs(left), s.v * ppm * dt);
          s.pose = s.v > 1 ? 'run' : 'walk';
          return false;
        }
      } else if (going) { going = false; rest('sit'); }

      // Resting: sleeps when she does, and takes a nap now and then.
      idle += dt;
      still = girl.asleep ? still + dt : 0;
      if (bed && girl.asleep) {
        if (!bed.come && s.pose === 'sit') { side = s.x < girl.x ? -1 : 1; bed.come = going = true; return false; }
        if (still > 2 && s.pose === 'sit') still = 9;
      }
      if (girl.asleep && s.pose === 'sleep') nap = idle + 3; // wakes a little after her
      if (s.pose === 'sit' && !waking && (still > 4 || idle > napAt)) { nap = 60 + random() * 90; napAt = 90 + random() * 120; rest('sleep'); }
      else if (s.pose === 'sleep' && !girl.asleep && idle > nap) rest('sit');
      if (waking < 0) waking = 0;
      return false;
    },
  };
}

module.exports = { createPet, WALK, RUN };
