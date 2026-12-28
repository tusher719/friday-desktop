const test = require('node:test');
const assert = require('node:assert');
const { createBody } = require('../src/body');

const SCREEN = { left: 0, top: 0, right: 1920, bottom: 1050 };
const win = (id, left, top, width, height) => ({ id, left, top, right: left + width, bottom: top + height });

function setup(list, random = () => 0.9, area = () => SCREEN) {
  const events = [];
  const world = { list };
  const body = createBody({
    windows: () => world.list, windowRect: (id) => world.list.find((w) => w.id === id) || null,
    area, place: () => {}, emit: (name, data) => events.push([name, data]), random,
  });
  const run = (ms) => { for (let t = 0; t < ms; t += 16) body.tick(16); };
  return { body, world, events, run, s: body.state, last: (name) => events.filter((e) => e[0] === name).at(-1)?.[1] };
}
function dropAt(g, x, y) { g.body.grab(); g.body.dragTo(x, y); g.body.release(); }

test('falls to the bottom of the screen', () => {
  const g = setup([]);
  g.body.start(500, 300);
  g.run(2000);
  assert.strictEqual(g.s.y, 1050);
  assert.strictEqual(g.last('land').on, 'floor');
});

test('lands on a window below, moves with it, falls when it closes', () => {
  const g = setup([win(1, 400, 500, 600, 400)]);
  dropAt(g, 600, 200);
  g.run(2000);
  assert.deepStrictEqual([g.s.x, g.s.y, g.last('land').on], [600, 500, 'top']);
  g.world.list = [win(1, 550, 620, 600, 400)];
  g.run(32);
  assert.deepStrictEqual([g.s.x, g.s.y], [750, 620]);
  g.world.list = [];
  g.run(2000);
  assert.strictEqual(g.s.y, 1050);
  assert.strictEqual(g.last('land').reason, 'gone');
});

test('falls when another window covers her place, and when the window gets too narrow', () => {
  const g = setup([win(1, 400, 500, 600, 400)]);
  dropAt(g, 900, 200);
  g.run(2000);
  g.world.list = [win(2, 700, 300, 500, 500), win(1, 400, 500, 600, 400)];
  g.run(3000);
  assert.strictEqual(g.last('fall').reason, 'covered');
  const h = setup([win(1, 400, 500, 600, 400)]);
  dropAt(h, 900, 200);
  h.run(2000);
  h.world.list = [win(1, 400, 500, 300, 400)];
  h.run(3000);
  assert.deepStrictEqual([h.last('fall').reason, h.s.y], ['slipped', 1050]);
});

test('does not land on a hidden edge or one without headroom', () => {
  const g = setup([win(2, 300, 400, 900, 500), win(1, 400, 600, 600, 300)]);
  g.body.start(600, 450);
  g.run(2000);
  assert.strictEqual(g.s.y, 1050);
  const h = setup([win(1, 0, 40, 1920, 900)]);
  h.body.start(600, 0);
  h.run(2000);
  assert.strictEqual(h.s.y, 1050);
});

test('dropped on a title bar sits on top, dropped in the middle goes inside', () => {
  const g = setup([win(1, 400, 400, 600, 400)]);
  dropAt(g, 600, 440);
  g.run(1000);
  assert.deepStrictEqual([g.s.y, g.last('land').on], [400, 'top']);
  dropAt(g, 600, 600);
  g.run(1500);
  assert.deepStrictEqual([g.s.y, g.last('land').on], [794, 'inside']);
});

test('climbs onto the front window, reports when there is none, and hops down', () => {
  const g = setup([win(9, 0, 0, 1920, 1050)]);
  g.body.start(100, 1000);
  g.run(500);
  assert.strictEqual(g.body.climb('top'), false);
  g.world.list = [win(1, 800, 500, 600, 400), win(9, 0, 0, 1920, 1050)];
  assert.strictEqual(g.body.climb('top'), true);
  g.run(1500);
  assert.deepStrictEqual([g.s.x, g.s.y, g.last('land').on], [980, 500, 'top']);
  assert.strictEqual(g.body.down(), true);
  g.run(2000);
  assert.strictEqual(g.s.y, 1050);
});

test('walking turns around at the screen edge and at a window corner', () => {
  const g = setup([], () => 0.99);
  g.body.start(900, 1050);
  g.run(100);
  g.body.walk({ run: true });
  const dirs = () => g.events.filter((e) => e[0] === 'walk').map((e) => e[1].dir);
  let min = g.s.x;
  let max = g.s.x;
  for (let i = 0; i < 400; i++) { g.body.tick(16); min = Math.min(min, g.s.x); max = Math.max(max, g.s.x); }
  assert.ok(min >= 65 && max <= 1855);
  assert.strictEqual(new Set(dirs().filter(Boolean)).size, 2, 'changed direction');
  const h = setup([win(1, 400, 500, 260, 300)]);
  dropAt(h, 500, 300);
  h.run(1500);
  h.body.walk({ run: true });
  for (let i = 0; i < 400; i++) { h.body.tick(16); assert.ok(h.s.x >= 425 && h.s.x <= 635 && h.s.y === 500); }
});

test('prefers a window on her own monitor over one in front on another', () => {
  const LEFT = { left: -1920, top: 0, right: 0, bottom: 1050 };
  const list = [win(2, -541, 300, 522, 500), win(1, 1109, 300, 403, 500)];
  const g = setup(list, () => 0.9, (x) => (x < 0 ? LEFT : SCREEN));
  g.body.start(500, 1050);
  g.run(100);
  g.body.climb('inside');
  g.run(1500);
  assert.strictEqual(g.s.support.id, 1);
  g.world.list = [list[0]];
  g.run(1500);
  assert.strictEqual(g.body.climb('top'), true, 'other monitor is still an option');
});

test('a slow release drops her, a fast one throws, bounces and stays on screen', () => {
  const g = setup([]);
  g.body.grab(); g.body.dragTo(900, 500); g.body.release(0.2, 0.1);
  assert.strictEqual(g.last('fall').reason, 'drop');
  g.run(2000);
  for (const [vx, vy] of [[2.5, -1.5], [-9, -9], [0, -3], [1, 2]]) {
    g.body.grab(); g.body.dragTo(900, 600); g.body.release(vx, vy);
    assert.strictEqual(g.last('fall').reason, 'thrown');
    const before = g.events.filter((e) => e[0] === 'bounce').length;
    for (let i = 0; i < 600 && g.s.mode === 'fall'; i++) {
      g.body.tick(16);
      assert.ok(g.s.x >= 65 && g.s.x <= 1855 && g.s.y >= 0 && g.s.y <= 1050, `${g.s.x},${g.s.y}`);
    }
    assert.deepStrictEqual([g.s.mode, g.s.y, g.last('land').reason], ['rest', 1050, 'thrown']);
    assert.ok(g.events.filter((e) => e[0] === 'bounce').length > before);
  }
});

test('runs to a given place and stops there', () => {
  const g = setup([]);
  dropAt(g, 300, 900); g.run(1000);
  assert.ok(g.body.walk({ run: true, to: 960 }));
  g.run(4000);
  assert.ok(Math.abs(g.s.x - 960) < 6, String(g.s.x));
  assert.strictEqual(g.last('walk').dir, 0);
  assert.strictEqual(g.body.walk({ run: true, to: 960 }), false);
});

test('hides on the floor or a visible window top of her own screen, away from where she was', () => {
  for (const pick of [0, 0.2, 0.45, 0.7, 0.99]) {
    const g = setup([win(1, 400, 500, 600, 400), win(2, 300, 300, 900, 700), win(3, 2100, 500, 600, 400)], () => pick);
    dropAt(g, 1700, 900); g.run(1000);
    assert.ok(g.body.hide());
    assert.ok(Math.abs(g.s.x - 1700) + Math.abs(g.s.y - 1050) > 300 && g.s.x < 1920);
    assert.ok(g.s.support ? [500, 300].includes(g.s.y) : g.s.y === 1050);
    const { x, y } = g.s;
    g.run(1000);
    assert.deepStrictEqual([g.s.x, g.s.y, g.s.mode], [x, y, 'rest']);
  }
});
