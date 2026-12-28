// Friday's rules: where she sits, how she swings, walks, jumps, and when she is being petted.
const test = require('node:test');
const assert = require('node:assert');

test('edges', async (suite) => {
  const checks = [];
  const ok = (what, yes) => checks.push([what, yes]);
  const { seatAt, holds } = require('../src/friday/edges');
  const screen = { top: 0, floor: 1050 };
  const w = (id, left, top, right, bottom) => ({ id, left, top, right, bottom });
  const at = (x, y, windows, ppm = 160) => seatAt({ x, y, ppm, windows, screen });
  const cases = {
    'hips at a window edge: sits there': () => assert.deepStrictEqual(at(500, 600, [w(7, 300, 500, 900, 900)]), { id: 7, y: 500 }),
    'feet just above the edge: sits there': () => assert.strictEqual(at(500, 470, [w(7, 300, 500, 900, 900)]).id, 7),
    'far above everything: falls': () => assert.strictEqual(at(500, 300, [w(7, 300, 500, 900, 900)]), null),
    'beside the window: falls': () => assert.strictEqual(at(950, 600, [w(7, 300, 500, 900, 900)]), null),
    'maximised window has no room above': () => assert.strictEqual(at(500, 100, [w(7, 0, 0, 1920, 1050)]), null),
    'edge hidden behind another window': () => assert.strictEqual(at(500, 600, [w(1, 200, 300, 1000, 1000), w(7, 300, 500, 900, 900)]), null),
    'two windows: the one nearest her hips': () => assert.strictEqual(at(500, 600, [w(1, 300, 580, 900, 900), w(7, 300, 510, 900, 900)]).id, 7),
    'low down: the taskbar': () => assert.deepStrictEqual(at(500, 1040, []), { id: 0, y: 1050 }),
    'window closed, covered or narrowed: cannot stay': () => {
      const mine = w(7, 300, 500, 900, 900);
      const stays = (windows) => holds({ id: 7, x: 500, ppm: 160, windows, screen });
      assert.strictEqual(stays([mine]), true);
      assert.strictEqual(stays([]), false);
      assert.strictEqual(stays([w(1, 200, 300, 1000, 1000), mine]), false);
      assert.strictEqual(stays([w(7, 300, 500, 505, 900)]), false);
    },
  };
  for (const [name, fn] of Object.entries(cases)) await suite.test(name, fn);
  for (const [what, yes] of checks) await suite.test(what, () => assert.ok(yes));
});

test('hang', async (suite) => {
  const checks = [];
  const ok = (what, yes) => checks.push([what, yes]);
  const { swing, still, MOST } = require('../src/friday/hang');
  const run = (s, pull, seconds, held) => { let far = 0; for (let t = 0; t < seconds; t += 0.016) { s = swing(s, pull, 0.016, held); far = Math.max(far, Math.abs(s.angle)); } return { s, far }; };
  ok('hangs straight when held still', run(still(), 0, 3).far === 0);
  ok('feet stay behind when moved right', run(still(), 3, 0.3).s.angle < -5);
  ok('and when moved left', run(still(), -3, 0.3).s.angle > 5);
  const moved = run(still(), 3, 0.5).s;
  let s = moved, turns = 0;
  for (let t = 0; t < 3; t += 0.016) { const n = swing(s, 0, 0.016); if (Math.sign(n.angle) !== Math.sign(s.angle)) turns++; s = n; }
  ok('swings back and forth after stopping', turns >= 3);
  ok('comes to rest', Math.abs(run(moved, 0, 8).s.angle) < 0.5);
  ok('never swings out of the picture', run(run(still(), 60, 0.4).s, -60, 3).far <= MOST);
  ok('straight again soon after letting go', run(moved, 0, 1.5, false).s.angle === 0);
  ok('a slow step gives the same swing', Math.abs(swing(moved, 1, 0.048).angle - run(moved, 1, 0.047).s.angle) < 0.5);
  for (const [what, yes] of checks) await suite.test(what, () => assert.ok(yes));
});

test('stride', async (suite) => {
  const checks = [];
  const ok = (what, yes) => checks.push([what, yes]);
  const { PACE, start, step } = require('../src/friday/stride');
  const dt = 0.016, place = { left: 40, right: 1880, ppm: 158 };
  for (const kind of ['walk', 'run']) {
    const m = start(kind, 1);
    let x = 900, jump = 0, most = 0;
    const go = (seconds, where = place) => { for (let t = 0; t < seconds && !m.done; t += dt) { const v = m.v; x = step(m, x, where, dt); jump = Math.max(jump, Math.abs(m.v - v)); most = Math.max(most, m.v); } };
    go(0.3); ok(`${kind}: turns before setting off`, x === 900);
    go(1.8); ok(`${kind}: reaches full speed`, m.v === PACE[kind].top);
    m.stop = true; const from = x; go(3);
    ok(`${kind}: comes to a halt a little further on`, m.done && x > from && x - from < 120);
    ok(`${kind}: speed never jumps`, jump < 0.05);
  }
  const m = start('run', 1);
  let x = 1700, turned = null, out = false, fast = 0;
  for (let t = 0; t < 6; t += dt) { const d = m.dir; x = step(m, x, place, dt); if (x < 40 || x > 1880) out = true; if (d !== m.dir && turned === null) { turned = x; fast = m.v; } }
  ok('slows down before the edge and turns there', turned > 1860 && fast === 0);
  ok('walks back after turning and stays on the screen', m.dir === -1 && x < turned && !out);
  const s = start('walk', 1); s.stop = true; step(s, 500, place, dt);
  ok('told to stop before setting off, she just stays', s.done);
  for (const [what, yes] of checks) await suite.test(what, () => assert.ok(yes));
});

test('leap', async (suite) => {
  const checks = [];
  const ok = (what, yes) => checks.push([what, yes]);
  const { reachable, choose, launch, flight } = require('../src/friday/leap');
  const screen = { top: 0, floor: 1050, left: 0, right: 1920 }, ppm = 160;
  const win = (id, left, top, right, bottom) => ({ id, left, top, right, bottom });
  const from = (o, windows) => reachable({ x: 500, y: 600, id: 1, ppm, screen, windows, ...o });
  const here = win(1, 200, 600, 800, 1000);
  let f = from({}, [here, win(2, 900, 500, 1500, 900)]);
  ok('jumps to the near end of a window beside her', f.length === 1 && f[0].id === 2 && f[0].x < 1000 && f[0].y === 500);
  ok('not to the one she is on', from({}, [here]).length === 0);
  ok('not too far away', from({}, [here, win(2, 1300, 500, 1800, 900)]).length === 0);
  ok('not too high', from({ y: 1050, id: 0 }, [win(2, 300, 400, 900, 900)]).length === 0);
  ok('up from the taskbar', from({ y: 1050, id: 0 }, [win(2, 300, 700, 900, 1000)]).length === 1);
  ok('not where her head would leave the screen', from({}, [here, win(2, 850, 100, 1500, 500)]).length === 0);
  f = from({}, [win(3, 880, 400, 1100, 700), here, win(2, 900, 500, 1500, 900)]);
  ok('beside what covers the edge, not on it', f.some((w) => w.id === 2 && w.x > 1100));
  ok('not onto a covered edge', !from({}, [win(3, 880, 400, 1600, 700), here, win(2, 900, 500, 1500, 900)]).some((w) => w.id === 2));
  ok('not to another screen', from({ x: 1700 }, [win(2, 1930, 500, 2500, 900)]).length === 0);
  ok('not straight back if there is another', choose([{ id: 1 }, { id: 2 }], 1, () => 0).id === 2 && choose([{ id: 1 }], 1).id === 1 && choose([], 1) === null);
  const j = launch(500, 600, { id: 2, x: 950, y: 500 }, ppm);
  const at = (t, to) => flight({ ...j, t }, to);
  ok('sets off where she stands', Math.abs(at(0).y - 600) < 0.5 && at(0).x === 500);
  ok('lands on the edge from above', Math.abs(at(j.time).y - 500) < 0.5 && at(j.time).x === 950 && at(j.time).vy > 0);
  ok('passes over the edge', at(j.rise).y < 500 - 0.25 * ppm);
  ok('follows a window that moves', Math.abs(at(j.time, { x: 1000, y: 450 }).y - 450) < 0.5 && at(j.time, { x: 1000, y: 450 }).x === 1000);
  ok('is not in the air for long', j.time > 0.4 && j.time < 1.3);
  for (const [what, yes] of checks) await suite.test(what, () => assert.ok(yes));
});

test('petting', async (suite) => {
  const checks = [];
  const ok = (what, yes) => checks.push([what, yes]);
  const { createPetting } = await import('../src/friday/pet.mjs');
  const head = { x: 100, y: 100, r: 24 };
  const rub = (p, from, seconds, side = 14, up = 0) => { let t = from; for (; t < from + seconds; t += 0.03) p.move(100 + Math.sin(t * 9) * side, 90 + Math.sin(t * 9) * up, head, t); return t; };
  let p = createPetting();
  for (let i = 0; i <= 20; i++) p.move(60 + i * 4, 100, head, i * 0.03);
  ok('crossing her head is not petting', !p.check(0.6));
  p = createPetting(); p.move(100, 95, head, 0); p.move(101, 95, head, 0.1); p.move(100, 95, head, 0.2); p.move(101, 95, head, 0.3); p.move(100, 95, head, 0.4);
  ok('a trembling hand is not petting', !p.check(0.4));
  p = createPetting(); let t = rub(p, 0, 1.2);
  ok('back and forth is', p.check(t));
  ok('she enjoys it a moment longer', p.check(t + 0.5));
  ok('then it is over', !p.check(t + 1.2));
  p = createPetting(); t = rub(p, 0, 1.2, 0, 14); ok('up and down counts too', p.check(t));
  p = createPetting(); for (t = 0; t < 1.5; t += 0.03) p.move(100 + Math.sin(t * 9) * 14, 170, head, t);
  ok('stroking her skirt does not', !p.check(t));
  p = createPetting(); for (t = 0; t < 6; t += 1.1) p.move(100 + (Math.round(t / 1.1) % 2 ? 12 : -12), 95, head, t);
  ok('nor does a move now and then', !p.check(t));
  for (const [what, yes] of checks) await suite.test(what, () => assert.ok(yes));
});
