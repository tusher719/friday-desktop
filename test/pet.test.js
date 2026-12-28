const test = require('node:test');
const assert = require('node:assert');
const { createPet } = require('../src/friday/pet-rules');

const PPM = 100;
function world(x = 900) {
  const w = { girl: { x, y: 1040, pose: 'stand', mode: 'rest', walking: 0, asleep: false }, seen: [] };
  // Two screens side by side, with their floors at different heights.
  w.area = (px) => (px < 1920 ? { left: 0, top: 0, right: 1920, bottom: 1040 } : { left: 1920, top: 300, right: 3286, bottom: 1037 });
  w.pet = createPet({ area: w.area, random: () => 0.5 });
  w.run = (seconds, each) => { for (let t = 0; t < seconds; t += 0.016) { each?.(0.016); w.pet.tick(0.016, w.girl, PPM); if (w.seen.at(-1) !== w.pet.state.pose) w.seen.push(w.pet.state.pose); } };
  w.gap = () => Math.abs(w.pet.state.x - w.girl.x);
  w.run(0.1);
  return w;
}

test('sits beside her on the floor, turned to her', () => {
  const w = world();
  assert.equal(w.pet.state.y, 1040);
  assert.ok(w.gap() > 40 && w.gap() < 100);
  assert.equal(w.pet.state.pose, 'sit');
  assert.equal(w.pet.state.dir, Math.sign(w.girl.x - w.pet.state.x));
});
test('walks after her and sits down when she stops', () => {
  const w = world(500);
  w.girl.walking = 1; w.girl.pose = 'walk';
  w.run(6, (dt) => { w.girl.x += 45 * dt; });
  assert.equal(w.pet.state.pose, 'walk');
  assert.ok(w.pet.state.x < w.girl.x, 'behind her');
  w.girl.walking = 0; w.girl.pose = 'stand';
  w.run(6);
  assert.equal(w.pet.state.pose, 'sit');
  assert.ok(w.gap() < 100);
});
test('runs when she is far away', () => {
  const w = world(200);
  w.girl.x = 1500;
  w.run(12);
  assert.ok(w.seen.includes('run'));
  assert.ok(w.gap() < 100);
});
test('stays on the screen in a corner', () => {
  for (const x of [20, 1900]) {
    const w = world(x);
    w.run(5);
    assert.ok(w.pet.state.x >= 0 && w.pet.state.x <= 1920);
    assert.ok(w.gap() > 40);
  }
});
test('waits while she is in the air or hiding', () => {
  const w = world(500), x = w.pet.state.x;
  w.girl.mode = 'drag'; w.girl.x = 1500; w.girl.y = 300;
  w.run(5);
  assert.equal(w.pet.state.x, x);
  assert.equal(w.pet.state.pose, 'sit');
});
test('stays on the floor when she sits on a window', () => {
  const w = world(500);
  w.girl.x = 1000; w.girl.y = 400; w.girl.pose = 'sit';
  w.run(10);
  assert.equal(w.pet.state.y, 1040);
  assert.ok(w.gap() < 100);
});
test('appears on the other screen when she goes there', () => {
  const w = world(1800);
  w.girl.x = 2500; w.girl.y = 1037;
  w.run(2);
  assert.equal(w.pet.state.y, 1037);
  assert.ok(w.pet.state.x > 1920 && w.gap() < 100);
});
test('sleeps when she sleeps and wakes with her', () => {
  const w = world();
  w.girl.asleep = true; w.girl.pose = 'lie';
  w.run(12);
  assert.equal(w.pet.state.pose, 'sleep');
  assert.ok(w.gap() > 90, 'not on top of her');
  w.run(400);
  assert.equal(w.pet.state.pose, 'sleep');
  w.girl.asleep = false; w.girl.pose = 'stand';
  w.run(4);
  assert.notEqual(w.pet.state.pose, 'sleep');
});
test('wakes with her after a short sleep too', () => {
  const w = world();
  w.girl.asleep = true;
  w.run(8);
  assert.equal(w.pet.state.pose, 'sleep');
  w.girl.asleep = false;
  w.run(4);
  assert.equal(w.pet.state.pose, 'sit');
});
test('takes a nap now and then, and wakes up to follow her', () => {
  const w = world(400);
  w.run(160);
  assert.equal(w.pet.state.pose, 'sleep');
  w.girl.x = 1400;
  w.run(1.2);
  assert.equal(w.pet.state.pose, 'sit');
  w.run(10);
  assert.ok(w.gap() < 100);
});
test('settles instead of pacing up and down', () => {
  const w = world();
  for (const pose of ['stand', 'sit', 'lie', 'getup', 'sit', 'rise', 'stand']) { w.girl.pose = pose; w.run(8); assert.ok(['sit', 'sleep'].includes(w.pet.state.pose), pose); }
});

test('is lifted, swings, and falls back to the floor', () => {
  const w = world(500), s = w.pet.state;
  w.pet.grab(s.x, s.y - 30);
  assert.equal(s.pose, 'held');
  let x = s.x, tilted = 0;
  for (let i = 0; i < 60; i++) { x += 12; w.pet.drag(x, 500, 0.016, PPM); w.pet.tick(0.016, w.girl, PPM); tilted = Math.max(tilted, Math.abs(s.swing)); }
  assert.ok(tilted > 0.1);
  assert.ok(Math.abs(s.x - x) < 15 && Math.abs(s.y - 524) < 3, 'hangs from the mouse');
  w.pet.release();
  w.run(2);
  assert.equal(s.y, 1040);
  assert.equal(s.pose, 'sit');
  const put = s.x;
  w.run(15);
  assert.equal(s.x, put, 'stays there for a while');
  w.run(25);
  assert.ok(w.gap() < 100, 'then goes back to her');
});
test('can be put down on the other screen and comes back later', () => {
  const w = world(500), s = w.pet.state;
  w.pet.grab(s.x, s.y);
  for (let i = 0; i < 60; i++) w.pet.drag(2500, 600, 0.016, PPM);
  w.pet.release();
  w.run(3);
  assert.equal(s.y, 1037);
  assert.ok(s.x > 1920);
  w.run(30);
  assert.equal(s.y, 1040);
  assert.ok(w.gap() < 100);
});
test('enjoys being stroked, also asleep', () => {
  const w = world();
  assert.ok(w.pet.cuddle());
  w.run(1);
  assert.equal(w.pet.state.joy, true);
  w.run(3);
  assert.equal(w.pet.state.joy, false);
  w.girl.asleep = true;
  w.run(8);
  assert.ok(w.pet.cuddle());
  w.run(1);
  assert.deepEqual([w.pet.state.pose, w.pet.state.joy], ['sleep', true]);
});
test('eats what he is given, one meal at a time, and is happy after it', () => {
  const w = world(500);
  assert.ok(w.pet.feed('fish'));
  assert.equal(w.pet.feed('milk'), false);
  assert.equal(w.pet.cuddle(), false);
  w.girl.x = 1500;
  w.run(4);
  assert.deepEqual([w.pet.state.pose, w.pet.state.food], ['eat', 'fish']);
  w.run(1);
  assert.deepEqual([w.pet.state.pose, w.pet.state.food, w.pet.state.joy], ['sit', null, true]);
  w.run(15);
  assert.ok(w.gap() < 100);
});
test('waits while the mouse is on him', () => {
  const w = world(500), x = w.pet.state.x;
  w.girl.near = true; w.girl.x = 1200;
  w.run(5);
  assert.equal(w.pet.state.x, x);
  w.girl.near = false;
  w.run(10);
  assert.ok(w.gap() < 100);
});
test('chat: caring for the cat', () => {
  const { parse } = require('../src/parser');
  for (const [text, what] of [['komla ke ador koro', 'cuddle'], ['mochi ke ador koro', 'cuddle'], ['Mochi ke dudh dao', 'dudh'], ['মোচি কে মাছ দাও', 'mach'], ['biral ke mach dao', 'mach'], ['komla ke dudh dao', 'dudh'], ['Komla ke murgi dao', 'murgi'], ['komla ke khabar dao', 'mach'], ['কমলা কে মাছ দাও', 'mach']]) assert.deepEqual(parse(text), { type: 'cat', what }, text);
  assert.notEqual(parse('komla kinte hobe').type, 'cat');
});

test('comes close when Friday calls, and stays until she lets him go', () => {
  for (const far of [40, 700]) {
    const w = world(500), s = w.pet.state;
    s.x = 500 + far;
    assert.ok(w.pet.call(0.45));
    w.run(9);
    assert.ok(w.pet.there);
    assert.ok(Math.abs(w.gap() - 45) < 1);
    assert.deepEqual([s.pose, s.dir], ['sit', -1]);
    w.run(60);
    assert.ok(Math.abs(w.gap() - 45) < 1);
    w.pet.call(null);
    assert.equal(w.pet.there, false);
  }
});
test('wakes when called, and does not come while he eats', () => {
  const w = world(500);
  w.run(160);
  assert.equal(w.pet.state.pose, 'sleep');
  w.pet.call(0.45);
  w.run(5);
  assert.ok(w.pet.there);
  w.pet.call(null); w.pet.feed('fish');
  assert.equal(w.pet.call(0.45), false);
});
test('is put down again, or jumps out of her arms', () => {
  const w = world(500), s = w.pet.state;
  w.pet.put(545, 1040);
  assert.deepEqual([s.x, s.y, s.pose], [545, 1040, 'sit']);
  w.pet.put(520, 1040, 1000);
  assert.equal(s.pose, 'fall');
  w.run(1);
  assert.deepEqual([s.y, s.pose], [1040, 'sit']);
});
test('chat: Friday and the cat', () => {
  const { parse } = require('../src/parser');
  for (const [text, what] of [['komla ke kole nao', 'carry'], ['biral ke kole tolo', 'carry'], ['Friday, komla ke kole nao', 'carry'], ['Friday, mochi ke kole nao', 'carry'], ['komla ke namao', 'down'], ['komla ke namiye dao', 'down'], ['কমলাকে কোলে নাও', 'carry']]) assert.deepEqual(parse(text), { type: 'cat', what }, text);
});

const { createBall, RADIUS } = require('../src/friday/ball-rules');
function game(x = 900) {
  const w = world(x), at = w.pet.state.x + w.pet.state.dir * 50;
  w.ball = createBall({ x: at, y: 1000, area: w.area, ppm: PPM });
  assert.ok(w.pet.play(w.ball));
  w.go = (seconds, until = () => false) => { for (let t = 0; t < seconds; t += 0.016) { w.pet.tick(0.016, w.girl, PPM); w.ball.tick(0.016, PPM); if (until()) return t; } return null; };
  w.go(1);
  return w;
}
test('ball: bounces lower each time, stays on the screen and comes to rest', () => {
  const area = { left: 0, top: 0, right: 1920, bottom: 1040 }, b = createBall({ x: 900, y: 900, area: () => area, ppm: PPM }), s = b.state, tops = [];
  b.grab(); b.drag(900, 300, PPM); b.tick(0.016, PPM); b.release();
  let was = 0;
  for (let i = 0; i < 700; i++) { b.tick(0.016, PPM); if (was < 0 && s.vy >= 0) tops.push(s.y); was = s.vy; }
  assert.ok(tops.length > 2 && tops.every((y, i) => !i || y >= tops[i - 1]));
  assert.equal(s.mode, 'rest'); assert.equal(s.y, 1040 - RADIUS * PPM);
  for (const v of [-99999, 99999]) { b.toss(v, -9999); for (let i = 0; i < 900; i++) { b.tick(0.016, PPM); assert.ok(s.x > 0 && s.x < 1920 && s.y > 0 && s.y < 1040); } assert.equal(s.mode, 'rest'); }
});
test('ball: thrown as fast as the mouse moved', () => {
  const b = createBall({ x: 500, y: 900, area: () => ({ left: 0, top: 0, right: 1920, bottom: 1040 }), ppm: PPM });
  b.grab(); for (let i = 0; i < 10; i++) { b.tick(0.016, PPM); b.drag(500 + i * 16, 800, PPM); } b.release();
  assert.ok(Math.abs(b.state.vx - 1000) < 40); assert.ok(Math.abs(b.state.vy) < 1);
  b.grab(); for (let i = 0; i < 20; i++) { b.tick(0.016, PPM); b.drag(700, 800, PPM); } b.release();
  assert.equal(b.state.vx, 0, 'held still first: just falls');
});
test('ball: he watches it, runs after it and brings it back, again and again', () => {
  const w = game(), s = w.pet.state, b = w.ball.state;
  assert.equal(s.pose, 'sit'); assert.equal(s.dir, Math.sign(b.x - s.x));
  for (const [i, v] of [[1, 900], [2, -1500], [3, 200]]) {
    const from = b.x; w.ball.toss(v, -600); w.seen.length = 0;
    let ran = false; const t = w.go(14, () => { ran ||= s.pose === 'run'; return w.pet.game.brought === i; });
    assert.ok(t, `brought back, throw ${i}`); assert.ok(ran || Math.abs(v) < 500);
    assert.ok(Math.abs(b.x - from) < 60, 'near where it was thrown from'); assert.ok(s.joy);
    w.go(2.5); assert.deepEqual([b.mode, b.thrown, s.pose, s.joy], ['rest', false, 'sit', false]);
  }
});
test('ball: can be taken out of his mouth, and he drops it when lifted', () => {
  const w = game(), s = w.pet.state, b = w.ball.state;
  w.ball.toss(900, -500); assert.ok(w.go(10, () => b.mode === 'mouth'));
  assert.equal(w.pet.cuddle(), false); assert.equal(w.pet.feed('fish'), false);
  w.ball.grab(); w.go(0.5); assert.deepEqual([w.pet.game.phase, s.pose, b.mode], ['watch', 'sit', 'held']);
  w.ball.toss(900, -500); assert.ok(w.go(10, () => b.mode === 'mouth'));
  w.pet.grab(s.x, s.y - 20); assert.equal(b.mode, 'air'); w.go(1); w.pet.release();
  assert.ok(w.go(12, () => w.pet.game.brought === 1), 'and goes on after that');
  w.pet.play(null); assert.equal(w.pet.game, null); w.run(20); assert.ok(w.gap() < 100, 'back to Friday');
});
test('ball: wakes him, and he does not start while eating', () => {
  const w = world(500); w.run(160); assert.equal(w.pet.state.pose, 'sleep');
  const b = createBall({ x: 500, y: 1000, area: w.area, ppm: PPM });
  w.pet.play(b); w.run(1); assert.equal(w.pet.state.pose, 'sit'); w.pet.play(null);
  w.pet.feed('fish'); assert.equal(w.pet.play(b), false);
});
test('chat: the ball', () => {
  const { parse } = require('../src/parser');
  for (const [text, what] of [['komla r shathe ball kheli', 'ball'], ['ball khela', 'ball'], ['Friday, ball dao', 'ball'], ['komla ke ball dao', 'ball'], ['mochi r shathe ball khelo', 'ball'], ['বল দাও', 'ball'], ['ball rekhe dao', 'ball-end'], ['ball bondho koro', 'ball-end']]) assert.deepEqual(parse(text), { type: 'cat', what }, text);
  for (const [text, type] of [['chrome bondho koro', 'close'], ['komla ke dudh dao', 'cat'], ['ball kinte hobe mone koriyo 10 min pore', 'reminder'], ['note: ball khela', 'note']]) assert.equal(parse(text).type, type, text);
});
test('ball: rolls on to the next screen, he follows and brings it back', () => {
  const w = game(1700), s = w.pet.state, b = w.ball.state, from = b.x;
  w.ball.toss(1500, -500); let far = 0, cat = 0;
  assert.ok(w.go(20, () => { far = Math.max(far, b.x); cat = Math.max(cat, s.x); return w.pet.game.brought === 1; }));
  assert.ok(far > 1960 && cat > 1930, `ball ${far}, cat ${cat}`); assert.ok(Math.abs(b.x - from) < 60); assert.equal(s.y, 1040);
  w.ball.toss(9999, -300); w.go(20, () => { assert.ok(b.x < 3286); return w.pet.game.brought === 2; });
  assert.equal(w.pet.game.brought, 2);
});
test('ball: thrown on to a screen above, he gets there too', () => {
  const area = (x, y) => (y - 60 < 0 ? { left: 0, top: -1000, right: 1920, bottom: 0 } : { left: 0, top: 0, right: 1920, bottom: 1040 });
  const pet = createPet({ area, random: () => 0.5 }), girl = { x: 900, y: 1040, pose: 'stand', mode: 'rest', walking: 0 }; pet.tick(0.016, girl, PPM);
  const ball = createBall({ x: 950, y: 1000, area, ppm: PPM }); pet.play(ball); ball.grab(); ball.drag(1200, -500, PPM); ball.release();
  for (let t = 0; t < 20 && !pet.game.brought; t += 0.016) { pet.tick(0.016, girl, PPM); ball.tick(0.016, PPM); }
  assert.equal(pet.game.brought, 1); assert.equal(pet.state.y, 0);
});
test('chat: her clothes', () => {
  const { parse } = require('../src/parser');
  for (const [text, what] of [['pajama poro', 'pajama'], ['Friday, denim poro', 'denim'], ['eid er jama poro', 'eid'], ['shiter sweater poro', 'winter'], ['school dress poro', 'school'], ['পাজামা পরো', 'pajama'], ['jama bodlao', 'next'], ['ki ki jama ache', 'list']]) assert.deepEqual(parse(text), { type: 'wear', what }, text);
  for (const [text, type] of [['boi poro', 'play'], ['note: pajama poro', 'note'], ['eid er jama kinbo mone koriyo 10 min pore', 'reminder']]) assert.equal(parse(text).type, type, text);
});

test('snuggles up to her: comes close, rubs along her legs, leans on her and stays', () => {
  const w = world(), s = w.pet.state, phases = []; w.girl.snug = true; let jump = 0, was = s.x, crossed = 0;
  w.run(60, () => { if (w.pet.snug !== phases.at(-1)) phases.push(w.pet.snug); jump = Math.max(jump, Math.abs(s.x - was)); if ((s.x - w.girl.x) * (was - w.girl.x) < 0) crossed++; was = s.x; });
  assert.deepStrictEqual(phases.filter(Boolean).slice(0, 3), ['come', 'rub', 'lean']); assert.ok(crossed >= 2 && jump < 3, `${crossed} ${jump}`);
  assert.ok(w.gap() <= 32, String(w.gap())); assert.strictEqual(s.pose, 'sit'); assert.strictEqual(s.lean, s.x < w.girl.x ? 1 : -1); assert.strictEqual(s.joy, false);
});
test('snuggles again and again, but not all the time', () => {
  const w = world(); w.girl.snug = true; let times = 0, busy = 0, last = null;
  w.run(600, (dt) => { if (w.pet.snug === 'lean' && last !== 'lean') times++; last = w.pet.snug; if (last) busy += dt; }); assert.ok(times >= 3 && times <= 12, String(times)); assert.ok(busy < 200, String(busy));
});
test('stops snuggling when she walks away, is lifted, sleeps or calls him, and never when it is not the time', () => {
  for (const change of [(w) => { w.girl.walking = 1; }, (w) => { w.girl.mode = 'drag'; }, (w) => { w.girl.asleep = true; }, (w) => { w.girl.snug = false; }, (w) => { w.pet.call(0.45); }, (w) => { w.pet.feed('🐟'); }, (w) => { w.pet.grab(w.pet.state.x, 1000); }]) for (const when of ['come', 'rub', 'lean']) {
    const w = world(); w.girl.snug = true; w.pet.wantHer(); for (let i = 0; i < 4000 && w.pet.snug !== when; i++) w.run(0.016);
    assert.strictEqual(w.pet.snug, when); change(w); w.run(0.1); assert.strictEqual(w.pet.snug, null, `${change} ${when}`); if (!['eat'].includes(w.pet.state.pose)) assert.strictEqual(w.pet.state.joy, false, `${change} ${when}`);
  }
  const w = world(); w.run(120); assert.ok(w.pet.snug === null && w.gap() > 50); w.girl.snug = true; w.girl.y = 600; w.run(60); assert.strictEqual(w.pet.snug, null);
});
test('snuggles in a corner without leaving the screen, and beside her when she sits', () => {
  for (const [x, pose] of [[35, 'stand'], [1890, 'stand'], [900, 'sit'], [900, 'lie']]) { const w = world(x); Object.assign(w.girl, { snug: true, pose }); w.pet.wantHer(); w.run(20, () => assert.ok(w.pet.state.x >= 29 && w.pet.state.x <= 1891, `${x} ${w.pet.state.x}`)); assert.ok(w.gap() < 95, `${x} ${pose} ${w.gap()}`); assert.strictEqual(w.pet.state.pose, 'sit'); }
});
test('when she falls from high up he starts, runs to her and leans on her', () => {
  const w = world(500); w.girl.x = 1300; w.girl.pose = 'sit';
  assert.ok(w.pet.startle(w.girl)); assert.equal(w.pet.state.pose, 'fall'); w.seen.length = 0;
  let high = 1040; w.run(1, () => { high = Math.min(high, w.pet.state.y); }); assert.ok(high < 1030 && high > 960, `${high}`);
  w.run(4); assert.ok(w.seen.includes('run')); assert.equal(w.pet.state.pose, 'sit'); assert.ok(w.gap() < 45, `${w.gap()}`); assert.equal(w.pet.state.lean, Math.sign(w.girl.x - w.pet.state.x));
  w.run(6); assert.equal(w.pet.worried, false); assert.equal(w.pet.state.lean, 0);
  // Picked up meanwhile, he stops worrying; while he eats he does not notice.
  assert.ok(w.pet.startle(w.girl)); w.run(1); w.girl.mode = 'drag'; w.run(0.5); assert.equal(w.pet.worried, false); w.girl.mode = 'rest';
  w.pet.feed('x'); assert.equal(w.pet.startle(w.girl), false);
});
test('good night: he comes right beside her and sleeps until she wakes', () => {
  const w = world(500); w.girl.x = 900; w.pet.bed(); w.girl.asleep = true; w.girl.pose = 'lie'; w.girl.dir = 1;
  w.run(14); assert.equal(w.pet.state.pose, 'sleep'); assert.ok(Math.abs(w.gap() - 90) < 6, `${w.gap()}`);
  w.run(400); assert.equal(w.pet.state.pose, 'sleep');
  w.girl.asleep = false; w.girl.pose = 'stand'; w.run(8); assert.notEqual(w.pet.state.pose, 'sleep');
});
