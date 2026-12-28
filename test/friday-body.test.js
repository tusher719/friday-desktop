const test = require('node:test');
const assert = require('node:assert');
const { createFriday } = require('../src/friday/body');
const { parse } = require('../src/parser');

function world(windows = [], random = () => 0.5) {
  const w = { windows, events: [], shown: {}, mouse: { x: 0, y: 0 } };
  w.body = createFriday({
    windows: () => w.windows, windowRect: (id) => w.windows.find((o) => o.id === id) || null,
    area: () => ({ left: 0, top: 0, right: 1920, bottom: 1040 }), below: () => 1080, cursor: () => w.mouse,
    place: () => {}, emit: (name, data) => w.events.push([name, data]), show: (d) => Object.assign(w.shown, d), random,
  });
  w.run = (seconds) => { for (let t = 0; t < seconds * 1000; t += 16) w.body.tick(16); };
  w.names = () => w.events.map(([n]) => n);
  w.last = (name) => (w.events.findLast(([n]) => n === name) || [])[1];
  w.body.start(500, 1040);
  w.run(3);
  return w;
}
const win = (id, left, top, right, bottom) => ({ id, left, top, right, bottom });

test('stands on the floor after starting', () => {
  const w = world();
  assert.equal(w.body.state.y, 1040);
  assert.equal(w.shown.pose, 'stand');
  assert.deepEqual(w.last('land').on, 'floor');
});
test('walks, comes to a halt and says so', () => {
  const w = world();
  assert.ok(w.body.walk());
  w.run(1);
  assert.ok(w.last('walk').dir);
  w.run(14);
  assert.equal(w.last('walk').dir, 0);
  assert.equal(w.body.state.walk, null);
});
test('runs to a place and stops there', () => {
  const w = world();
  w.body.walk({ run: true, to: 1300 });
  w.run(8);
  assert.ok(Math.abs(w.body.state.x - 1300) < 12, `at ${w.body.state.x}`);
  assert.equal(w.last('walk').dir, 0);
});
test('gets up before she walks', () => {
  const w = world();
  w.body.setSeated(true);
  w.run(2);
  assert.equal(w.shown.pose, 'sit');
  w.body.setSeated(false);
  w.body.walk();
  w.run(1);
  assert.equal(w.shown.pose, 'rise');
  w.run(1.5);
  assert.equal(w.shown.pose, 'walk');
});
test('halts before sitting down', () => {
  const w = world();
  w.body.walk({ run: true });
  w.run(2);
  w.body.stopWalk();
  w.body.setSeated(true);
  assert.equal(w.shown.pose, 'run');
  w.run(3);
  assert.equal(w.shown.pose, 'sit');
});
test('jumps onto a window, rides on it and falls when it closes', () => {
  const w = world([win(7, 700, 600, 1300, 1000)]);
  assert.ok(w.body.climb('top'));
  w.run(4);
  assert.equal(w.body.state.support.id, 7);
  assert.equal(w.body.state.y, 600);
  assert.equal(w.last('land').on, 'top');
  assert.equal(w.shown.pose, 'sit');
  Object.assign(w.windows[0], { left: 800, right: 1400, top: 550, bottom: 950 });
  w.run(0.1);
  assert.equal(w.body.state.y, 550);
  w.windows = [];
  w.run(3);
  assert.equal(w.last('land').reason, 'gone');
  assert.equal(w.body.state.y, 1040);
});
test('sits inside a window, and falls when it is covered', () => {
  const w = world([win(7, 700, 300, 1300, 800)]);
  assert.ok(w.body.climb('inside'));
  w.run(4);
  assert.deepEqual([w.body.state.support.edge, w.body.state.y], ['inside', 794]);
  w.windows = [win(8, 600, 200, 1400, 900), ...w.windows];
  w.run(3);
  assert.equal(w.last('land').reason, 'covered');
});
test('says no when there is no window, and comes down when asked', () => {
  assert.equal(world().body.climb('top'), false);
  const w = world([win(7, 700, 600, 1300, 1000)]);
  assert.equal(w.body.down(), false);
  w.body.climb('top');
  w.run(4);
  assert.ok(w.body.down());
  w.run(4);
  assert.deepEqual([w.body.state.support, w.body.state.y], [null, 1040]);
});
test('hangs from the mouse, sits where she is let go, flies when thrown', () => {
  const w = world([win(7, 700, 600, 1300, 1000)]);
  w.mouse = { x: 500, y: 900 };
  w.body.grab();
  w.mouse = { x: 1000, y: 450 };
  w.run(1);
  assert.equal(w.shown.pose, 'drag');
  assert.ok(Math.abs(w.body.state.y - (450 + 1.36 * 158)) < 2);
  w.body.release(0, 0);
  w.run(1);
  assert.deepEqual([w.body.state.support.id, w.shown.pose], [7, 'sit']);
  w.body.grab();
  w.body.release(2, -1);
  w.run(0.05);
  assert.ok(w.shown.thrown);
  w.run(5);
  assert.equal(w.last('land').reason, 'thrown');
  assert.equal(w.body.state.mode, 'rest');
});
test('sleeps lying down until she is woken', () => {
  const w = world();
  w.body.sleep(true);
  w.body.setSeated(false); // the page says this when she falls asleep
  w.run(200);
  assert.equal(w.shown.pose, 'lie');
  w.body.sleep(false);
  w.body.setSeated(false);
  w.run(6);
  assert.equal(w.shown.pose, 'stand');
});
test('lies down by herself while sitting, but not when busy', () => {
  const w = world([], () => 0.3);
  w.body.setSeated(true);
  w.body.setBusy(true);
  w.run(100);
  assert.equal(w.shown.pose, 'sit');
  w.body.setBusy(false);
  let lay = false;
  for (let i = 0; i < 60; i++) { w.run(1); lay ||= w.shown.pose === 'lie'; }
  assert.ok(lay);
});
test('sits, stands or lies the way the menu asked', () => {
  const w = world();
  w.body.prefer({ sit: 3 });
  w.body.setSeated(true);
  w.run(2);
  assert.equal(w.shown.sit, 3);
  w.body.prefer({ lie: true });
  w.body.setSeated(true);
  w.run(1);
  assert.equal(w.shown.pose, 'lie');
  w.body.prefer({ stand: 7 });
  w.body.setSeated(false);
  w.run(6);
  assert.deepEqual([w.shown.pose, w.shown.stand], ['stand', 7]);
});
test('hides somewhere else', () => {
  const w = world([win(7, 1300, 600, 1800, 1000)]);
  const before = w.body.state.x;
  assert.ok(w.body.hide());
  assert.ok(Math.abs(w.body.state.x - before) > 200);
});
test('answers to her name without losing what was asked', () => {
  assert.deepEqual(parse('Friday'), { type: 'chat', topic: 'called' });
  assert.deepEqual(parse('friday, chrome kholo'), parse('chrome kholo'));
  assert.deepEqual(parse('hey friday volume 40'), parse('volume 40'));
  assert.deepEqual(parse('friday hato'), parse('hato'));
  assert.equal(parse('friday tumi ke').topic, 'who');
  assert.match(parse('Friday meeting 10 min pore reminder').text, /Friday meeting/);
  assert.equal(parse('Friday, 10 min pore pani khabo mone koriyo').text, 'pani khabo');
  assert.deepEqual(parse('shuye thako'), { type: 'act', pose: 'lie' });
  assert.deepEqual(parse('window e laf dao'), { type: 'climb', where: 'top' });
});

test('takes the window she is told, also from another one, and says no when it has no room', () => {
  const w = world([win(7, 700, 600, 1300, 1000), win(8, 1200, 500, 1800, 1000), win(9, 0, 0, 1920, 1040)]);
  for (const id of [8, 7, 8]) { assert.ok(w.body.climb('top', true, [id])); w.run(5); assert.equal(w.body.state.support.id, id); }
  assert.equal(w.body.climb('top', true, [9]), false, 'fills the screen');
  assert.equal(w.body.climb('top', true, [5]), false, 'gone');
  assert.ok(w.body.climb('inside', true, [7])); w.run(5);
  assert.deepEqual([w.body.state.support.id, w.body.state.support.edge], [7, 'inside']);
});
for (const [text, where, name] of [['notepad er upore bosho', 'top', 'notepad'], ['Friday, chrome er upore uthe bosho', 'top', 'google chrome'], ['chrome e bosho', 'top', 'google chrome'], ['notepad er window er upore bosho', 'top', 'notepad'],
  ['explorer er upor bosho', 'top', 'file explorer'], ['vs code er bhitore bosho', 'inside', 'visual studio code'], ['spotify te giye bosho', 'top', 'spotify'], ['notepad er upore laf dao', 'top', 'notepad'], ['নোটপ্যাডের উপরে বসো', 'top', 'notepad'], ['ক্রোম এর ভিতরে বসো', 'inside', 'google chrome'],
  ['ei window er upore bosho', 'top', undefined]]) test(`sit on: ${text}`, () => assert.deepEqual(parse(text), { type: 'climb', where, ...(name && { name }) }));
test('sitting and going still mean what they did', () => {
  for (const [text, type] of [['bosho', 'act'], ['ektu bosho', 'act'], ['window e bosho', 'climb'], ['niche namo', 'climb'], ['notepad kholo', 'app'], ['komla ke kole nao', 'cat'], ['note: chrome er upore bosho', 'note']]) assert.equal(parse(text).type, type, text);
});
test('after a deep fall she sits down where she lands, after a small one she stands', () => {
  for (const [y, flop, pose] of [[300, true, 'sit'], [650, false, 'stand']]) {
    const w = world(); w.mouse = { x: 1000, y }; w.body.grab(); w.run(1.5); w.body.release(0, 0); w.run(2.5);
    assert.equal(w.last('land').flop, flop, `from ${y}`); assert.equal(w.shown.pose, pose);
    w.body.setSeated(true); w.run(1); assert.equal(w.shown.pose, 'sit'); w.body.setSeated(false); w.run(3); assert.equal(w.shown.pose, 'stand');
  }
});
