const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');
const { createBody } = require('../src/body');
const now = new Date(2026, 5, 10, 21, 45).getTime();
for (const [text, seconds] of [['pc bondho koro', 60], ['10 min pore pc bondho koro', 600], ['pc 10 min pore bondho koro', 600], ['pc bondho koro 5 min por', 300], ['1 ghonta pore computer off kore dao', 3600], ['adha ghonta pore laptop ta bondho koro', 1800],
  ['ek ghonta pore pc bondho kore dio', 3600], ['raat 11 tay pc bondho koro', 4500], ['raat 11 tay shutdown', 4500], ['১০ মিনিট পরে পিসি বন্ধ করো', 600], ['30 min pore shutdown', 1800]]) {
  test(`"${text}" switches the PC off in ${seconds} s`, () => assert.deepStrictEqual(parse(text, now), { type: 'shutdown', seconds }));
}
test('other sentences are left alone', () => {
  assert.strictEqual(parse('chrome bondho koro', now).type, 'close');
  assert.strictEqual(parse('10 min pore pc bondho korte mone koriyo', now).type, 'reminder');
  assert.notStrictEqual(parse('pc bondho koro na', now).type, 'shutdown');
  assert.strictEqual(parse('protidin raat 11 tay pc bondho koro', now).cannot, 'repeat');
});
test('it still asks first, and nothing happens without a yes', async () => {
  const calls = [], reply = createBrain({ shutdown: async (s) => calls.push(s), act() {} }, {});
  assert.match(await reply('10 min pore pc bondho koro'), /^10 minute pore \(.+\) PC bondho korbo\?/);
  await reply('na'); assert.deepStrictEqual(calls, []);
  assert.match(await reply('protidin raat 11 tay pc bondho koro'), /Protidin/);
  await reply('ha'); assert.deepStrictEqual(calls, []);
  await reply('90 min pore pc bondho koro');
  assert.match(await reply('ha'), /^1 ghonta 30 minute pore/); assert.ok(calls[0] > 5395 && calls[0] <= 5400);
});
test('the 2D girl falls with weight too', () => {
  const drop = (height, step, v = [0, 0]) => {
    const seen = []; let t = 0;
    const b = createBody({ windows: () => [], windowRect: () => null, area: () => ({ left: 0, top: 0, right: 1920, bottom: 1050 }), place() {}, emit: (n) => seen.push([n, t]) });
    b.start(500, 1050); b.tick(16); b.grab(); b.dragTo(500, 1050 - height); seen.length = 0; b.release(...v);
    for (; t < 4000; t += step) b.tick(step);
    return { time: seen.find(([n]) => n === 'bounce' || n === 'land')[1], hops: seen.filter(([n]) => n === 'bounce').length, x: b.state.x, y: b.state.y };
  };
  const low = drop(200, 16), high = drop(800, 16);
  assert.ok(Math.abs(high.time / low.time - 2) < 0.15, `${low.time} ${high.time}`);
  assert.ok(Math.abs(high.time - drop(800, 33).time) < 50);
  assert.deepStrictEqual([low.hops, high.hops, high.y], [0, 1, 1050]);
  assert.ok(drop(600, 16, [0.4, 0]).x > 600);
});
