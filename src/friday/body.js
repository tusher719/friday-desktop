// Where Friday is and what her body does: standing, sitting on edges, lying, walking,
// jumping, hanging, falling. Same calls and messages as the 2D girl's src/body.js, so chat,
// reminders and games work with both. No Electron here, so it can be tested.
// x, y: the spot under her feet, or the edge she sits on. `ppm`: pixels per metre.
const { seatAt, usable, clear, SIDE } = require('./edges');
const { NECK, still, swing } = require('./hang');
const { PACE, start, step } = require('./stride');
const { reachable, choose, launch, flight } = require('./leap');

const RISE = 1.65, GETUP = 2.7; // seconds, a little longer than in girl.js
const G = 19, FASTEST = 24; // falling, in metres: a second faster every second, and at most
const FLOP = 2.4; // metres: after a fall this deep she sits down where she lands
const THROW = 700, MAX_THROW = 3000; // px and seconds
const CLIMB = 0.75; // metres a second up a window
const ANYWHERE = { side: 99, up: 99, down: 99 };
const LOW = ['sit', 'rise', 'lie', 'getup'];

function createFriday({ windows, windowRect, area, below, cursor, place, emit, show, ppm = 158, neck = NECK, random = Math.random }) {
  const s = { mode: 'rest', x: 0, y: 0, seated: false, support: null, walk: null, pose: 'stand' };
  let clock = 0, until = 0, after = null, dir = 1;
  let sitPose = 0, standPose = 0, nextSit = 0, nextStand = 0, nextLie = 0;
  let move = null, goal = null, jump = null, cameFrom = 0, fall = null, vy = 0;
  let grip = null, hung = still(), handX = 0, pull = 0;
  let up = null, jolts = [], way = 0, shaken = -9;
  let checkAt = 0, moved = 0, half = 0, asleep = false, busy = false, wish = null;

  const pick = (n) => Math.floor(random() * n);
  const id = () => (s.support ? s.support.id : 0);
  const around = () => { const a = area(s.x, s.y); return { x: s.x, y: s.y, ppm, windows: windows(), screen: { top: a.top, floor: a.bottom, left: a.left, right: a.right } }; };
  const update = () => place(s.x, s.y);

  function setPose(next, seconds = 0) {
    s.pose = next; s.dir = dir;
    if (next !== 'walk' && next !== 'run') move = null;
    until = seconds ? clock + seconds : 0;
    const room = s.support ? (s.support.edge === 'top' ? 1 : 0.2) : (below(s.x, s.y) - s.y) / ppm; // metres free under the edge
    show({ pose: next, dir, sit: sitPose, stand: standPose, room, v: move ? move.v : 0, thrown: Boolean(next === 'fall' && fall?.reason === 'thrown') });
  }
  function standLike(which) {
    standPose = which ?? (standPose + 1 + pick(7)) % 8;
    nextStand = clock + (which === undefined ? 6 : 20) + random() * 5;
    show({ stand: standPose });
  }
  function sitLike(which) {
    sitPose = which ?? (sitPose + 1 + pick(3)) % 4;
    nextSit = clock + (which === undefined ? 8 : 20) + random() * 5;
    show({ sit: sitPose });
  }
  function getUp(fn) {
    if (s.pose === 'lie') setPose('getup', GETUP);
    after = fn;
  }
  function sitDown(which) {
    if (move) { standThen(() => sitDown(which)); return; }
    if (s.pose === 'lie' || s.pose === 'getup') { getUp(() => sitDown(which)); return; }
    after = null;
    sitLike(which);
    nextLie = clock + 14 + random() * 40;
    setPose('sit');
  }
  // On a window's edge she needs room for her whole body.
  function canLie() {
    const r = s.support && windowRect(s.support.id);
    return !r || (s.x - r.left > 0.6 * ppm && r.right - s.x > 0.6 * ppm);
  }
  function lieDown(seconds = 0) {
    if (s.pose === 'lie') { until = seconds ? clock + seconds : 0; return true; }
    if (s.pose === 'getup') { getUp(() => lieDown(seconds)); return true; }
    if (move) { standThen(() => lieDown(seconds)); return true; }
    if (!canLie()) { if (s.pose !== 'sit') sitDown(); return false; }
    const a = area(s.x, s.y);
    dir = random() < 0.5 ? -1 : 1;
    if (s.x < a.left + ppm) dir = 1; else if (s.x > a.right - ppm) dir = -1; // head towards the middle
    after = null;
    setPose('lie', seconds);
    return true;
  }
  // Anything done on her feet waits until she has got up, or come to a halt.
  function standThen(fn) {
    if (move) { move.stop = true; after = fn; return; }
    if (s.pose === 'rise') { after = fn; return; }
    if (s.pose === 'lie' || s.pose === 'getup') { getUp(() => standThen(fn)); return; }
    if (s.pose !== 'sit') { fn(); return; }
    setPose('rise', RISE);
    after = fn;
  }
  const stand = (seconds = 3) => setPose('stand', seconds);

  function startFall(reason, options = {}) {
    s.walk = null; after = null; jump = null; asleep = false;
    const skip = id();
    s.support = null;
    s.mode = 'fall';
    fall = { reason, from: s.y, skip, toFloor: false, vx: 0, bounces: 0, ...options };
    vy = options.vy || 0;
    if (fall.vx) dir = fall.vx < 0 ? -1 : 1;
    setPose('fall');
    emit('fall', { reason, dir: fall.vx < 0 ? -1 : 1 });
  }
  // `on`: floor, taskbar (sits on it), top or inside (of a window).
  function land(y, support, reason, height, on) {
    s.y = y;
    s.mode = 'rest';
    s.support = support;
    fall = null; vy = 0; moved = 0;
    checkAt = clock + 0.4;
    emit('surface', support ? support.edge : 'floor');
    const flop = on === 'floor' && !['jump', 'start'].includes(reason) && height > FLOP * ppm;
    if (reason !== 'jump') { if (flop || on === 'taskbar' || (on !== 'floor' && reason === 'drop')) sitDown(); else stand(1.2); }
    emit('land', { height, reason, on, flop });
    update();
  }
  function tickFall(dt) {
    vy = Math.min(FASTEST * ppm, vy + G * ppm * dt);
    const a = area(s.x, s.y), edge = 0.3 * ppm, wanted = s.x + fall.vx * dt;
    s.x = Math.min(Math.max(wanted, a.left + edge), a.right - edge);
    if (s.x !== wanted) fall.vx *= -0.55; // off the side of the screen
    let next = s.y + (vy - G * ppm * dt / 2) * dt; // exact, however long one step takes
    if (fall.reason === 'thrown' && vy < 0 && next < a.top + 1.5 * ppm) { next = Math.max(next, Math.min(s.y, a.top + 1.5 * ppm)); vy *= -0.3; }
    fall.from = Math.min(fall.from, next);
    if (!fall.toFloor && vy > 0) {
      const now = around(), i = now.windows.findIndex((w, n) => w.id !== fall.skip && w.top >= s.y - 1 && w.top <= next && usable(now.windows, n, s.x, ppm, now.screen));
      if (i >= 0) { const w = now.windows[i]; land(w.top, { id: w.id, edge: 'top', rel: s.x - w.left }, fall.reason, w.top - fall.from, 'top'); return; }
    }
    if (next >= a.bottom) {
      const flung = fall.reason === 'thrown', most = flung ? 2 : 1;
      if (vy < (flung ? 4.5 : 9) * ppm || fall.bounces >= most || fall.reason === 'start') { land(a.bottom, null, fall.reason, a.bottom - fall.from, 'floor'); return; }
      fall.bounces += 1;
      vy *= flung ? -0.45 : -0.24; fall.vx *= 0.6; next = a.bottom;
      emit('bounce', {});
    }
    s.y = next;
  }

  const edgeY = (r, edge, a) => (edge === 'top' ? r.top : Math.min(r.bottom - 6, a.bottom));
  // Moves with the window she is on, or falls when it is gone.
  function tickSupport(dt) {
    const { support } = s, r = windowRect(support.id);
    if (!r) { startFall('gone'); return; }
    const x = r.left + support.rel, y = edgeY(r, support.edge, area(s.x, s.y));
    const far = Math.abs(x - s.x) + Math.abs(y - s.y);
    moved = Math.max(0, moved * (1 - dt / 0.4)) + far;
    s.x = x; s.y = y;
    if (moved > 500) { moved = 0; emit('ride', {}); }
    if (clock < checkAt) return;
    checkAt = clock + 0.4;
    if (x > r.right - SIDE / 2) { startFall('slipped'); return; }
    const now = around(), i = now.windows.findIndex((w) => w.id === support.id);
    if (support.edge === 'inside') { if (i >= 0 && !coveredAt(now.windows, i, x, y - 18)) return; startFall('covered'); return; }
    if (i < 0 || !clear(now.windows, i, x)) startFall('covered');
    else if (!usable(now.windows, i, x, ppm, now.screen)) startFall('noroom');
  }
  const coveredAt = (list, i, x, y) => list.slice(0, i).some((w) => x > w.left && x < w.right && y > w.top && y < w.bottom);

  function limits() {
    const a = area(s.x, s.y), r = s.support && windowRect(s.support.id), edge = Math.max(half, 40);
    return r ? [Math.max(r.left + SIDE, a.left + edge), Math.min(r.right - SIDE, a.right - edge)] : [a.left + edge, a.right - edge];
  }
  function tickWalk(dt) {
    const [left, right] = limits(), v = move.v, x = s.x;
    if (goal !== null) { // slows down in time to stop there
      const togo = (goal - s.x) * move.dir / ppm;
      if (togo <= move.v * move.v / (2 * PACE[move.kind].down) + 0.02) move.stop = true;
    }
    if (clock > move.ends) move.stop = true;
    s.x = step(move, s.x, { left, right, ppm }, dt);
    if (s.support) s.support.rel += s.x - x;
    if (move.dir !== dir || move.v !== v) { dir = move.dir; show({ dir, v: move.v }); }
    if (!move.done) return;
    // Halted: she turns to you first, then does what she was asked.
    s.walk = null; goal = null;
    stand(after ? 0.5 : 3);
    emit('walk', { dir: 0 });
  }

  function jumpTo(to, edge) {
    s.walk = null;
    dir = to.x < s.x ? -1 : 1;
    const from = id();
    standThen(() => {
      setPose('crouch', 0.6);
      show({ aim: Math.abs(to.x - s.x) > 0.4 * ppm ? 62 * dir : 0 });
      emit('jump', { dir });
      after = () => {
        const r = windowRect(to.id); // it may have moved or closed meanwhile
        if (!r) { stand(); emit('land', { height: 0, reason: 'start', on: s.support ? s.support.edge : 'floor' }); return; }
        const rel = Math.min(Math.max(to.rel, SIDE), r.right - r.left - SIDE);
        cameFrom = from;
        s.support = null;
        s.mode = 'jump';
        jump = { ...launch(s.x, s.y, { id: to.id, x: r.left + rel, y: edgeY(r, edge, area(s.x, s.y)) }, ppm), rel, edge };
        setPose('leap');
      };
    });
  }
  function tickJump(dt) {
    const r = windowRect(jump.id), a = area(s.x, s.y);
    jump.t += dt;
    const at = flight(jump, r ? { x: r.left + jump.rel, y: edgeY(r, jump.edge, a) } : jump.to);
    s.x = at.x; s.y = at.y;
    if (!r) { startFall('missed', { vy: Math.max(0, at.vy) }); return; }
    if (at.k < 1) { show({ air: at.k }); return; }
    const { rel, edge, id: on } = jump;
    jump = null;
    s.support = { id: on, edge, rel };
    sitDown();
    land(s.y, s.support, 'jump', 0, edge);
  }

  // Windows right behind her that she can climb up the front of.
  function climbable(now) {
    return now.windows.filter((w, i) => w.id !== id() && now.y - w.top > 1.4 * ppm && w.bottom > now.y - 0.6 * ppm && usable(now.windows, i, s.x, ppm, now.screen)
      && ![0.5, 1.2].some((m) => coveredAt(now.windows, i, s.x, now.y - m * ppm)));
  }
  // Chooses a place on a window and sets off; `only` is the one window she may take.
  function hopOn(edge, now, reach, only) {
    const here = id(), may = (w) => !only || w.id === only;
    if (edge === 'inside') {
      if (!only && s.support?.edge === 'inside') return true;
      for (const [i, w] of now.windows.entries()) {
        if (!may(w)) continue;
        const y = Math.min(w.bottom - 6, now.screen.floor);
        for (const f of [0.5, 0.3, 0.7, 0.15]) {
          const x = w.left + (w.right - w.left) * f;
          if (x < now.screen.left + 0.35 * ppm || x > now.screen.right - 0.35 * ppm || y - 1.1 * ppm < now.screen.top || coveredAt(now.windows, i, x, y - 18)) continue;
          jumpTo({ id: w.id, x, rel: x - w.left }, 'inside');
          return true;
        }
      }
      return false;
    }
    const to = choose(reachable({ id: s.support?.edge === 'top' ? here : 0, ...now, reach }).filter(may), cameFrom, random);
    const walls = climbable(now).filter(may);
    if (walls.length && (!to || random() < 0.8)) { climbUp(walls[pick(walls.length)]); return true; }
    if (!to) return Boolean(!only && s.support?.edge === 'top' && reach);
    const w = now.windows.find((o) => o.id === to.id);
    jumpTo({ ...to, rel: to.x - w.left }, 'top');
    return true;
  }
  function climbUp(w) {
    s.walk = null;
    const from = id();
    standThen(() => {
      const r = windowRect(w.id);
      if (!r) { stand(); return; }
      cameFrom = from;
      s.support = null;
      s.mode = 'climb';
      up = { id: w.id, rel: Math.min(Math.max(s.x - r.left, SIDE), r.right - r.left - SIDE), over: s.y - r.top, wait: 0.5 };
      setPose('climb');
      emit('jump', { dir: 1 });
    });
  }
  function tickClimb(dt) {
    const r = windowRect(up.id);
    if (!r) { startFall('gone'); return; }
    if (up.wait > 0) up.wait -= dt; // turns to the window first
    else up.over -= CLIMB * ppm * dt * (0.55 + 0.45 * Math.abs(Math.sin(clock * 5))); // pull by pull
    s.x = r.left + up.rel; s.y = r.top + Math.max(0, up.over);
    if (clock > checkAt) {
      checkAt = clock + 0.4;
      const now = around(), i = now.windows.findIndex((w) => w.id === up.id);
      if (i < 0 || !usable(now.windows, i, s.x, ppm, now.screen)) { startFall('covered'); return; }
    }
    if (up.over > 0) return;
    s.support = { id: up.id, edge: 'top', rel: up.rel };
    sitDown();
    land(s.y, s.support, 'jump', 0, 'top');
  }
  function tickHang(dt) {
    const c = cursor(), held = s.mode === 'drag';
    if (dt > 0) pull += ((c.x - handX) / ppm / dt - pull) * (1 - Math.exp(-dt * 14));
    handX = c.x;
    // Shaken to and fro: that makes her dizzy.
    if (held && Math.abs(pull) > 2.2 && Math.sign(pull) !== way) {
      way = Math.sign(pull);
      jolts = [...jolts.filter((t) => clock - t < 1.6), clock];
      if (jolts.length >= 5 && clock - shaken > 4) { shaken = clock; jolts = []; emit('shake', {}); }
    }
    if (held) { // wherever she was taken, she soon hangs by her collar
      const k = 1 - Math.exp(-dt * 12);
      if (!grip.stay) { grip.x -= grip.x * k; grip.y += (-neck * ppm - grip.y) * k; }
      s.x = c.x - grip.x; s.y = c.y - grip.y;
    }
    if (held || hung.angle || hung.speed) { hung = swing(hung, pull, dt, held); show({ swing: hung.angle, speed: hung.speed }); }
  }
  function tickRest() {
    if (move) return;
    const calm = !busy && !asleep;
    if (busy) { nextStand = Math.max(nextStand, clock + 2); nextSit = Math.max(nextSit, clock + 2); nextLie = Math.max(nextLie, clock + 8); if (s.pose === 'lie' && until && !asleep) until = Math.max(until, clock + 1.5); }
    if (s.pose === 'stand' && clock > nextStand && calm) standLike();
    if (s.pose === 'sit' && clock > nextSit && calm) sitLike();
    if (s.pose === 'sit' && clock > nextLie && calm && !half) { nextLie = clock + 40 + random() * 60; if (canLie() && random() < 0.6) lieDown(25 + random() * 15); }
    if (!until || clock < until) return;
    until = 0;
    if (s.pose === 'lie') { getUp(null); return; }
    const next = after;
    after = null;
    if (s.pose === 'getup') setPose('sit');
    else if (s.pose === 'rise') setPose('stand');
    if (next) next();
  }

  return {
    state: s,
    get low() { return LOW.includes(s.pose); },
    start(x, y) { s.x = x; s.y = y; handX = cursor().x; startFall('start'); },
    tick(ms) {
      const dt = Math.min(0.05, ms / 1000);
      clock += dt;
      tickHang(dt);
      if (s.mode === 'fall') tickFall(dt);
      else if (s.mode === 'jump') tickJump(dt);
      else if (s.mode === 'climb') tickClimb(dt);
      else if (s.mode === 'rest') {
        if (s.support) tickSupport(dt);
        else { const a = area(s.x, s.y); if (s.y < a.bottom - 1) startFall('start', { toFloor: true }); else s.y = a.bottom; }
        if (s.mode === 'rest' && move) tickWalk(dt);
        if (s.mode === 'rest') tickRest();
      }
      update();
    },
    walk({ run = false, to = null } = {}) {
      if (s.mode !== 'rest' || ['crouch', 'leap'].includes(s.pose)) return false;
      const [left, right] = limits();
      if (right - left < 60) return false;
      const target = to === null ? null : Math.min(Math.max(to, left), right);
      if (target !== null && Math.abs(target - s.x) < 0.15 * ppm) return false;
      const kind = run ? 'run' : 'walk';
      s.walk = { run };
      standThen(() => {
        const [l, r] = limits();
        dir = target !== null ? (target < s.x ? -1 : 1) : s.x < l + 80 ? 1 : s.x > r - 80 ? -1 : random() < 0.5 ? -1 : 1;
        goal = target;
        s.walk = { run, dir };
        move = start(kind, dir);
        setPose(kind);
        // Not the pose's own clock: a walk ends by coming to a halt.
        move.ends = target === null ? clock + (run ? 4 : 5 + random() * 4) : Infinity;
        emit('walk', { dir, run });
      });
      return true;
    },
    stopWalk() {
      if (!s.walk) return;
      if (move) move.stop = true;
      else { s.walk = null; after = null; }
    },
    setSeated(value) {
      s.seated = value;
      if (s.mode !== 'rest' || asleep || ['crouch', 'leap'].includes(s.pose)) return;
      if (value) {
        const w = wish && clock < wish.till ? wish : null;
        wish = null;
        if (w?.lie) lieDown();
        else if (s.pose !== 'sit') sitDown(w?.sit);
        else if (w?.sit !== undefined) sitLike(w.sit);
      } else if (s.pose === 'sit' || s.pose === 'lie' || (s.pose === 'getup' && !after)) standThen(() => stand());
      if (!value && wish && clock < wish.till && wish.stand !== undefined) { const { stand: n } = wish; wish = null; standLike(n); }
    },
    // How the next "sit" or "stand" should be: { sit: 0-3 }, { stand: 0-7 } or { lie: true }.
    prefer(how) { wish = { ...how, till: clock + 3 }; },
    canLie,
    sleep(value) {
      if (value === asleep) return;
      asleep = value;
      if (s.mode !== 'rest') return;
      s.walk = null;
      if (value) lieDown(); else if (s.pose === 'lie') getUp(null);
    },
    // Someone needs her as she is: the mouse is on her, or she has something in her hands.
    setBusy(value) { busy = value; },
    setHalf(value) {
      half = value;
      if (s.mode !== 'rest' || !value) return;
      const [left, right] = limits();
      const x = left > right ? s.x : Math.min(Math.max(s.x, left), right);
      if (s.support) s.support.rel += x - s.x;
      s.x = x;
      update();
    },
    setSize(value) { ppm = value; if (s.pose === 'sit' || s.pose === 'lie') { const left = until ? until - clock : 0; setPose(s.pose, left); } update(); },
    // `stay`: keep the distance to the mouse, she is moved by the title of the chat.
    grab({ stay = false } = {}) {
      const c = cursor();
      s.walk = null; after = null; jump = null; fall = null; asleep = false;
      s.support = null;
      s.mode = 'drag';
      grip = { x: c.x - s.x, y: c.y - s.y, stay };
      setPose('drag');
      emit('surface', 'floor');
    },
    dragTo() {}, // she follows the mouse by herself, see tickHang
    // vx and vy: how fast the mouse was moving, in px per ms.
    release(vx = 0, vy0 = 0) {
      if (s.mode !== 'drag') return;
      const speed = Math.hypot(vx, vy0) * 1000;
      if (speed > THROW) { const k = 1000 * Math.min(1, MAX_THROW / speed); startFall('thrown', { vx: vx * k, vy: vy0 * k }); return; }
      const found = speed < 260 && seatAt(around()); // still moving: she does not stay on an edge
      const on = { vx: vx * 1000, vy: vy0 * 1000 }; // she keeps the speed of the hand
      if (!found) {
        // Let go low inside a window: she goes and sits at its bottom edge.
        const now = around(), i = now.windows.findIndex((w) => s.x > w.left + SIDE && s.x < w.right - SIDE && s.y > w.top && s.y < w.bottom);
        const w = now.windows[i];
        if (w && w.bottom - s.y < 0.6 * ppm && w.bottom < now.screen.floor - 0.3 * ppm) { land(w.bottom - 6, { id: w.id, edge: 'inside', rel: s.x - w.left }, 'drop', 0, 'inside'); return; }
        startFall('drop', speed > 60 ? on : {});
        return;
      }
      const r = found.id && windowRect(found.id);
      if (r) land(found.y, { id: found.id, edge: 'top', rel: s.x - r.left }, 'drop', 0, 'top');
      else land(found.y, null, 'drop', 0, 'taskbar');
    },
    // Jump onto (edge 'top') or into ('inside') a window. `far`: any window on this screen will do.
    // `only`: the windows she may take, wherever they are; otherwise any on her screen.
    climb(edge = 'top', far = true, only = null) {
      if (s.mode !== 'rest' || ['crouch', 'leap'].includes(s.pose)) return false;
      if (only) return only.some((wanted) => {
        const w = windowRect(wanted);
        if (!w) return false;
        const a = area((w.left + w.right) / 2, w.top + 20);
        return hopOn(edge, { ...around(), screen: { top: a.top, floor: a.bottom, left: a.left, right: a.right } }, ANYWHERE, wanted);
      });
      return hopOn(edge, around(), far ? ANYWHERE : undefined);
    },
    down() {
      if (s.mode !== 'rest' || !s.support) return false;
      s.walk = null;
      standThen(() => startFall('down', { toFloor: true }));
      return true;
    },
    // Appear somewhere else on this screen, for hide and seek.
    hide() {
      if (s.mode !== 'rest') return false;
      s.walk = null; after = null;
      const now = around(), { left, right, floor } = now.screen, edge = 0.35 * ppm, spots = [];
      now.windows.forEach((w, i) => { for (const f of [0.15, 0.4, 0.65, 0.9]) { const x = w.left + (w.right - w.left) * f; if (x > left + edge && x < right - edge && usable(now.windows, i, x, ppm, now.screen)) spots.push({ x, y: w.top, support: { id: w.id, edge: 'top', rel: x - w.left } }); } });
      for (let i = 0; i < 3; i++) spots.push({ x: left + edge + random() * (right - left - 2 * edge), y: floor, support: null });
      const good = spots.filter((p) => Math.hypot(p.x - s.x, p.y - s.y) > 300), list = good.length ? good : spots;
      Object.assign(s, list[pick(list.length)]);
      checkAt = clock + 0.4;
      emit('surface', s.support ? 'top' : 'floor');
      setPose('stand');
      update();
      return true;
    },
  };
}
module.exports = { createFriday };
