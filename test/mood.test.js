const test = require('node:test');
const assert = require('node:assert');
const { createBag, fearOf, liftedLines, createDay, THINGS, LIFTED } = require('../src/renderer/alone');
const { createFriday } = require('../src/friday/body');

test('no line comes back before all the others were used', () => {
  const line = createBag(), list = ['a', 'b', 'c', 'd'];
  let before = null;
  for (let round = 0; round < 50; round++) {
    const got = list.map(() => { const l = line(list); assert.notStrictEqual(l, before); before = l; return l; });
    assert.deepStrictEqual([...got].sort(), list);
  }
});
test('the higher the more scared, and other words each time she is lifted', () => {
  assert.deepStrictEqual([0, 0.3, 0.5, 0.8].map((h) => fearOf(h)), [0, 1, 2, 3]);
  assert.strictEqual(fearOf(0.62, 3), 3); // a trembling hand does not change her mind
  assert.strictEqual(fearOf(0.55, 3), 2);
  assert.deepStrictEqual([1, 2, 3, 4, 7, 50].map((n) => LIFTED.indexOf(liftedLines(n))), [0, 1, 1, 2, 3, 3]);
});
test('by herself she does everything, nothing twice in a row, and keeps quiet when asked', () => {
  const day = createDay(), seen = new Set();
  let last = [];
  for (let i = 0; i < 3000; i++) {
    const { what, ms } = day.next({ sleepy: true });
    assert.ok(!last.includes(what) && ms > 0);
    last = [...last, what].slice(-4); seen.add(what);
  }
  assert.deepStrictEqual([...seen].sort(), Object.keys(THINGS).filter((n) => n !== 'down').sort());
  const calm = createDay();
  for (let i = 0; i < 1000; i++) { const t = THINGS[calm.next({ still: true, quiet: true, floor: i % 2 === 0 }).what]; assert.ok(!t.loud && !t.moves && !t.nap); }
  for (let i = 0; i < 1000; i++) assert.ok(!THINGS[calm.next({ floor: false }).what].floor);
});
test('falls like something with weight, the same at every frame rate, and hops once after a long fall', () => {
  const drop = (height, step, ppm = 100, v = [0, 0]) => {
    const seen = []; let mouse = { x: 500, y: 0 };
    const body = createFriday({ windows: () => [], windowRect: () => null, area: () => ({ left: 0, top: 0, right: 1920, bottom: 1040 }), below: () => 1080, cursor: () => mouse, place: () => {}, emit: (n) => seen.push([n, t]), show: () => {}, ppm });
    let t = 0;
    const run = (s) => { for (const end = t + s; t < end;) { body.tick(step); t += step / 1000; } };
    body.start(500, 1040); run(3);
    mouse = { x: 500, y: 1040 - height - 1.36 * ppm }; body.grab(); run(1.5);
    seen.length = 0; const at = t, x = body.state.x; body.release(...v); run(4);
    const first = seen.find(([n]) => n === 'bounce' || n === 'land');
    return { time: first[1] - at, hops: seen.filter(([n]) => n === 'bounce').length, moved: body.state.x - x, y: body.state.y };
  };
  const low = drop(200, 16), high = drop(800, 16), slow = drop(800, 33);
  assert.ok(Math.abs(high.time / low.time - 2) < 0.2, `${low.time} ${high.time}`); // four times as high, twice as long
  assert.ok(Math.abs(high.time - slow.time) < 0.05);
  assert.deepStrictEqual([low.hops, high.hops, high.y], [0, 1, 1040]);
  assert.ok(drop(600, 16, 100, [0.4, 0]).moved > 100, 'keeps the speed of the hand');
});
