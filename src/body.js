// Where the girl is and how she moves: gravity, standing on windows, walking, jumping.
// `x` is her centre and `y` the line she stands or sits on. No Electron here, so it can be tested.

// The same fall as Friday's in 3D (friday/body.js), for a girl of 115 px a metre.
const GRAVITY = 0.0022; // px per ms^2
const MAX_FALL = 2.76; // px per ms
const HOP = 1.03; // px per ms: harder than this and she bounces once
const THROW = 0.7; // px per ms; slower than this is just letting go
const MAX_THROW = 3;
const EDGE = 26; // how close to a window's corner she may stand
const HEADROOM = 175; // space needed above a window to be on top of it
const HALF = 65; // half her visible width

function createBody({ windows, windowRect, area, place, emit, random = Math.random }) {
  const s = { mode: 'rest', x: 0, y: 0, seated: false, support: null, walk: null, half: HALF };
  let vy = 0;
  let fall = null;
  let jump = null;
  let cache = { at: -1e9, list: [] };
  let clock = 0;
  let coveredFor = 0;
  let nextCheck = 0;
  let moved = 0;

  function openWindows(fresh) {
    if (fresh || clock - cache.at > 100) cache = { at: clock, list: windows() };
    return cache.list;
  }
  const contains = (w, x, y) => x >= w.left && x < w.right && y >= w.top && y < w.bottom;
  function covered(id, x, y) {
    for (const w of openWindows()) {
      if (w.id === id) return false;
      if (contains(w, x, y)) return true;
    }
    return false;
  }
  const edgeY = (r, edge) => (edge === 'top' ? r.top : Math.min(r.bottom - 6, area(r.left + s.support?.rel || s.x, r.top).bottom));
  const probeY = (r, edge) => (edge === 'top' ? r.top + 2 : r.bottom - 24);
  const clampX = (x, a) => Math.min(Math.max(x, a.left + s.half), a.right - s.half);
  const update = () => place(s.x, s.y, s.seated && s.support?.edge === 'top' && s.mode === 'rest');

  function stopWalk() {
    if (!s.walk) return;
    s.walk = null;
    emit('walk', { dir: 0 });
  }

  function startFall(reason, options = {}) {
    stopWalk();
    const from = s.support;
    s.support = null;
    s.mode = 'fall';
    vy = 0;
    fall = { reason, from: s.y, skip: from?.id, toFloor: false, inside: null, vx: 0, bounces: 0, ...options };
    jump = null;
    emit('fall', { reason, dir: fall.vx < 0 ? -1 : 1 });
  }

  function land(y, support) {
    const height = y - fall.from;
    s.y = y;
    s.mode = 'rest';
    s.support = support;
    coveredFor = 0;
    moved = 0;
    const { reason } = fall;
    fall = null;
    emit('surface', support ? support.edge : 'floor');
    emit('land', { height, reason, on: support ? support.edge : 'floor' });
    update();
  }

  function tickFall(dt) {
    vy = Math.min(MAX_FALL, vy + GRAVITY * dt);
    const a = area(s.x, s.y);
    const wanted = s.x + fall.vx * dt;
    s.x = clampX(wanted, a);
    if (s.x !== wanted) fall.vx *= -0.55; // off the side of the screen
    let next = s.y + (vy - GRAVITY * dt / 2) * dt; // exact, however long one step takes
    if (fall.reason === 'thrown' && vy < 0 && next < a.top + HEADROOM) {
      next = Math.max(next, Math.min(s.y, a.top + HEADROOM));
      vy = -vy * 0.3; // off the top
    }
    fall.from = Math.min(fall.from, next);
    if (fall.inside) {
      const r = windowRect(fall.inside);
      if (r && next >= r.bottom - 6 && r.bottom - 6 < a.bottom - 10) {
        return land(r.bottom - 6, { id: fall.inside, edge: 'inside', rel: s.x - r.left });
      }
    } else if (!fall.toFloor && vy > 0) {
      for (const w of openWindows()) {
        if (w.id === fall.skip || w.top < s.y - 1 || w.top > next || w.top - a.top < HEADROOM || w.top > a.bottom - 20) continue;
        if (s.x < w.left + EDGE || s.x > w.right - EDGE || covered(w.id, s.x, w.top + 2)) continue;
        return land(w.top, { id: w.id, edge: 'top', rel: s.x - w.left });
      }
    }
    if (next >= a.bottom) {
      const flung = fall.reason === 'thrown';
      if (vy < (flung ? 0.52 : HOP) || fall.bounces >= (flung ? 2 : 1) || fall.reason === 'start') return land(a.bottom, null);
      fall.bounces += 1;
      vy *= flung ? -0.45 : -0.24;
      fall.vx *= 0.6;
      next = a.bottom;
      emit('bounce', {});
    }
    s.y = next;
    return update();
  }

  function tickJump(dt) {
    const r = windowRect(jump.id);
    if (!r) return startFall('missed');
    jump.t = Math.min(1, jump.t + dt / jump.time);
    const { t } = jump;
    const tx = r.left + jump.rel;
    const ty = edgeY(r, jump.edge);
    s.x = jump.x + (tx - jump.x) * t;
    s.y = jump.y + (ty - jump.y) * t - 4 * jump.arc * t * (1 - t);
    if (t < 1) return update();
    const support = { id: jump.id, edge: jump.edge, rel: jump.rel };
    jump = null;
    fall = { reason: 'jump', from: ty };
    return land(ty, support);
  }

  // Stay on the window: move with it, or fall when it is gone.
  function tickSupport(dt) {
    const { support } = s;
    const r = windowRect(support.id);
    if (!r) return startFall('gone');
    const x = r.left + support.rel;
    const y = edgeY(r, support.edge);
    if (support.rel > r.right - r.left - EDGE / 2) return startFall('slipped');
    const a = area(x, y);
    if (support.edge === 'top' && (y - a.top < HEADROOM / 2 || y > a.bottom)) return startFall('noroom');
    const step = Math.abs(x - s.x) + Math.abs(y - s.y);
    moved = Math.max(0, moved * (1 - dt / 400)) + step;
    if (step) {
      stopWalk();
      s.x = x;
      s.y = y;
      if (moved > 500) { moved = 0; emit('ride', {}); }
      update();
    }
    if (clock >= nextCheck) {
      nextCheck = clock + 150;
      coveredFor = covered(support.id, s.x, probeY(r, support.edge)) ? coveredFor + 1 : 0;
      if (coveredFor >= 2) return startFall('covered');
    }
    return undefined;
  }

  function tickFloor() {
    const a = area(s.x, s.y);
    const x = clampX(s.x, a);
    if (Math.abs(a.bottom - s.y) < 1 && x === s.x) return;
    s.x = x;
    s.y = a.bottom;
    update();
  }

  function walkRange() {
    const a = area(s.x, s.y);
    let left = a.left + s.half;
    let right = a.right - s.half;
    if (s.support) {
      const r = windowRect(s.support.id);
      if (!r) return null;
      left = Math.max(left, r.left + EDGE);
      right = Math.min(right, r.right - EDGE);
    }
    return right - left > 60 ? { left, right } : null;
  }

  function tickWalk(dt) {
    const range = walkRange();
    if (!range) { stopWalk(); return; }
    const w = s.walk;
    const step = w.speed * dt;
    let x = s.x + w.dir * step;
    if ((w.dir > 0 && x >= range.right) || (w.dir < 0 && x <= range.left)) {
      x = w.dir > 0 ? range.right : range.left; // the end: turn around
      w.dir = -w.dir;
      emit('walk', { dir: w.dir, run: w.run });
    }
    if (s.support) s.support.rel += x - s.x;
    s.x = x;
    w.left -= step;
    update();
    if (w.left <= 0) stopWalk();
  }

  return {
    state: s,
    start(x, y) {
      s.x = x;
      s.y = y;
      startFall('start');
    },
    tick(dt) {
      clock += dt;
      if (s.mode === 'fall') tickFall(dt);
      else if (s.mode === 'jump') tickJump(dt);
      else if (s.mode === 'rest') {
        if (s.support) tickSupport(dt); else tickFloor();
        if (s.mode === 'rest' && s.walk) tickWalk(dt);
      }
    },
    stopWalk,
    // `to`: walk to this x instead of a random stretch.
    walk({ run = false, to = null } = {}) {
      stopWalk();
      const range = s.mode === 'rest' && walkRange();
      if (!range) return false;
      let distance = run ? 500 + random() * 500 : 120 + random() * 200;
      let dir = random() < 0.5 ? -1 : 1;
      if (s.x - range.left < distance) dir = 1; // go where there is more room
      if (range.right - s.x < distance && s.x - range.left > range.right - s.x) dir = -1;
      if (to !== null) {
        const goal = Math.min(Math.max(to, range.left), range.right);
        if (Math.abs(goal - s.x) < 5) return false;
        dir = goal < s.x ? -1 : 1;
        distance = Math.abs(goal - s.x);
      }
      s.walk = { dir, run, left: distance, speed: run ? 0.31 : 0.094 };
      emit('walk', { dir, run });
      return true;
    },
    setSeated(value) {
      s.seated = value;
      if (s.mode === 'rest') update();
    },
    // Room needed on each side; more while the chat panel is open.
    setHalf(value) {
      s.half = value || HALF;
      if (s.mode !== 'rest') return;
      const x = clampX(s.x, area(s.x, s.y));
      if (s.support) s.support.rel += x - s.x;
      s.x = x;
      update();
    },
    grab() {
      stopWalk();
      s.mode = 'drag';
      s.support = null;
      jump = null;
      fall = null;
      emit('surface', 'floor');
    },
    dragTo(x, y) {
      if (s.mode !== 'drag') return;
      s.x = x;
      s.y = y;
      update();
    },
    // vx and vy: how fast the mouse was moving, in px per ms.
    release(vx = 0, vy0 = 0) {
      if (s.mode !== 'drag') return;
      const a = area(s.x, s.y);
      s.x = clampX(s.x, a);
      const speed = Math.hypot(vx, vy0);
      if (speed > THROW) {
        const k = Math.min(1, MAX_THROW / speed);
        startFall('thrown', { vx: vx * k });
        vy = vy0 * k;
        return;
      }
      if (speed > 0.26) { startFall('drop', { vx }); vy = vy0; return; } // she keeps the speed of the hand
      for (const w of openWindows(true)) {
        if (!contains(w, s.x, s.y)) continue;
        // Feet just below a title bar means "sit up here"; further down means "go inside".
        const onTop = s.y - w.top < 70 && w.top - a.top >= HEADROOM && s.x >= w.left + EDGE && s.x <= w.right - EDGE;
        if (onTop) s.y = w.top - 1;
        startFall('drop', onTop ? {} : { inside: w.id });
        return;
      }
      startFall('drop');
    },
    // Jump onto (edge 'top') or into (edge 'inside') a window with room.
    climb(edge = 'top', _far = true, only = null) {
      if (s.mode !== 'rest') return false;
      const here = area(s.x, s.y);
      const onThisScreen = (w) => area((w.left + w.right) / 2, w.top + 60).left === here.left;
      const all = openWindows(true).filter((w) => !only || only.includes(w.id));
      // Windows on her own screen first, front to back.
      for (const w of [...all.filter(onThisScreen), ...all.filter((o) => !onThisScreen(o))]) {
        const width = w.right - w.left;
        if (s.support && s.support.id === w.id && s.support.edge === edge) return true;
        const spots = [0.3, 0.5, 0.15, 0.7].map((f) => Math.min(Math.max(width * f, EDGE + 40), width - EDGE - 40));
        for (const rel of spots) {
          const x = w.left + rel;
          const y = edge === 'top' ? w.top : w.bottom - 6;
          const a = area(x, y);
          if (x < a.left + HALF || x > a.right - HALF) continue;
          if (edge === 'top' && (w.top - a.top < HEADROOM + 25 || w.top > a.bottom - 40)) continue;
          if (covered(w.id, x, probeY(w, edge))) continue;
          stopWalk();
          s.support = null;
          s.mode = 'jump';
          const far = Math.hypot(x - s.x, y - s.y);
          jump = { id: w.id, edge, rel, x: s.x, y: s.y, t: 0, time: Math.min(1000, 450 + far * 0.5), arc: 70 + far * 0.08 };
          emit('jump', { dir: x < s.x ? -1 : 1 });
          return true;
        }
      }
      return false;
    },
    // Appear somewhere else on this screen, for hide and seek.
    hide() {
      if (s.mode !== 'rest') return false;
      stopWalk();
      const here = area(s.x, s.y);
      const spots = [];
      for (const w of openWindows(true)) {
        for (const f of [0.15, 0.4, 0.65, 0.9]) {
          const x = w.left + (w.right - w.left) * f;
          if (x < here.left + HALF || x > here.right - HALF || x < w.left + EDGE || x > w.right - EDGE) continue;
          if (w.top - here.top < HEADROOM || w.top > here.bottom - 40 || covered(w.id, x, w.top + 2)) continue;
          spots.push({ x, y: w.top, support: { id: w.id, edge: 'top', rel: x - w.left } });
        }
      }
      const floor = () => ({ x: here.left + HALF + random() * (here.right - here.left - 2 * HALF), y: here.bottom, support: null });
      const far = (p) => Math.hypot(p.x - s.x, p.y - s.y) > 300;
      const choices = [...spots, floor(), floor(), floor()];
      const good = choices.filter(far);
      const spot = (good.length ? good : choices)[Math.floor(random() * (good.length || choices.length))];
      s.x = spot.x;
      s.y = spot.y;
      s.support = spot.support;
      s.seated = false;
      coveredFor = 0;
      moved = 0;
      emit('surface', spot.support ? 'top' : 'floor');
      update();
      return true;
    },
    // Hop off a window, down to the bottom of the screen.
    down() {
      if (s.mode !== 'rest' || !s.support) return false;
      startFall('down', { toFloor: true });
      return true;
    },
  };
}

module.exports = { createBody };
