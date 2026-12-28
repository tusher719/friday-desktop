const test = require('node:test');
const assert = require('node:assert');
const { createFeelings, createStroke } = require('../src/renderer/feelings');

test('many quick pokes make her angry, slow ones do not', () => {
  let t = 0;
  const f = createFeelings(() => t);
  const seen = [];
  for (let i = 0; i < 9; i++) { t += 300; seen.push(f.annoy()); }
  assert.deepStrictEqual([seen[0], seen[4], seen.includes('angry'), seen.at(-1)], ['fine', 'annoyed', true, 'still']);
  const g = createFeelings(() => t);
  for (let i = 0; i < 30; i++) { t += 9000; assert.strictEqual(g.annoy(), 'fine'); }
});

test('three throws in a row make her angry; only sorry or three minutes calm her', () => {
  let t = 0;
  const f = createFeelings(() => t);
  const mad = () => { while (f.annoy(3) !== 'angry') t += 1000; };
  mad();
  assert.strictEqual(f.sorry(), true);
  assert.strictEqual(f.angry, false);
  assert.strictEqual(f.sorry(), false);
  mad();
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(() => f.pet()), ['refuse', 'refuse', 'soften', 'soften', 'soften']);
  assert.strictEqual(f.angry, true, 'only sorry helps');
  t += 100 * 1000; assert.strictEqual(f.annoy(3), 'still');
  t += 81 * 1000;
  assert.strictEqual(f.angry, false);
});

test('a stroke is moving back and forth, not passing by', () => {
  const go = (xs) => { const s = createStroke(); let t = 0; return xs.filter((x) => s.move(x, t += 20)).length; };
  const sweep = [...Array(10).keys()].map((i) => i * 8);
  assert.strictEqual(go([...sweep, ...sweep.map((x) => x + 80)]), 0);
  assert.strictEqual(go([10, 11, 10, 11, 10, 11, 10, 11, 10, 11]), 0);
  assert.ok(go([0, 60, 0, 60, 0, 60]) >= 1, 'very fast strokes count too');
  assert.ok(go([0, 1, 2, 3, 4, 5].flatMap((i) => (i % 2 ? [...sweep].reverse() : sweep))) >= 1);
});
