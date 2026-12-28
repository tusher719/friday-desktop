const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFriend } = require('../src/friend');
const { createStore } = require('../src/store');
const { createRps } = require('../src/renderer/rps');

const memory = () => { let f = {}; return { friend: () => f, setFriend: (v) => { f = structuredClone(v); } }; };

test('points have a daily limit and start again the next day', () => {
  let day = new Date(2026, 0, 1);
  const f = createFriend(memory(), () => day);
  for (let i = 0; i < 30; i++) f.add('pet');
  assert.strictEqual(f.points, 10);
  day = new Date(2026, 0, 2);
  assert.ok(f.add('pet').counted);
  assert.strictEqual(f.add('hack').counted, false);
});

test('levels unlock and wear clothes, and are never lost', () => {
  let d = 0;
  const f = createFriend(memory(), () => new Date(2026, 0, 1 + d));
  assert.strictEqual(f.wear('princess'), false);
  const ups = [];
  for (; d < 12; d++) for (const k of ['visit', 'food', 'food', 'food', 'game', 'game']) { const u = f.add(k).levelUp; if (u) ups.push(u.outfit); }
  assert.deepStrictEqual(ups, ['pink', 'cat', 'boishakh', 'princess']);
  assert.strictEqual(f.outfit, 'princess');
  assert.ok(f.wear('school'));
  const g = createFriend(memory(), () => new Date(2026, 0, 1 + d));
  for (let i = 0; i < 4; i++, d++) g.add('visit');
  assert.strictEqual(g.level, 2);
  for (let i = 0; i < 5; i++, d++) g.add('angry');
  assert.deepStrictEqual([g.level, g.points], [2, 20]);
});

test('friendship is saved next to existing reminders and notes', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'friend-')), 'data.json');
  fs.writeFileSync(file, JSON.stringify({ reminders: [{ at: 5, text: 'a' }], notes: [{ text: 'n' }] })); // a file from before levels existed
  createFriend(createStore(file)).add('visit');
  const again = createStore(file);
  assert.deepStrictEqual([createFriend(again).points, again.reminders().length, again.notes().length], [5, 1, 1]);
});

test('rock paper scissors', () => {
  const rounds = (hers, yours) => createRps(() => ({ rock: 0, paper: 0.4, scissors: 0.9 })[hers]).play(yours).result;
  assert.deepStrictEqual([rounds('rock', 'paper'), rounds('rock', 'scissors'), rounds('paper', 'scissors'), rounds('scissors', 'scissors')], ['win', 'lose', 'win', 'draw']);
  const g = createRps(() => 0);
  g.play('paper'); g.play('paper');
  assert.strictEqual(g.play('paper').winner, 'you');
  assert.strictEqual(g.play('paper').you, 1);
});

test('four outfits are free, remembered, and only offered when asked for', () => {
  let saved = {};
  const store = { friend: () => saved, setFriend: (f) => { saved = { ...f }; } }, f = createFriend(store);
  assert.deepStrictEqual(f.outfits().map((o) => o.id), ['school', 'pink', 'cat', 'boishakh', 'princess']);
  assert.deepStrictEqual(f.outfits(true).slice(5).map((o) => [o.id, o.open]), [['pajama', true], ['winter', true], ['eid', true], ['denim', true]]);
  assert.ok(f.wear('winter'));
  assert.strictEqual(createFriend(store).outfit, 'winter');
  assert.strictEqual(createFriend(store).outfits(true).find((o) => o.worn).id, 'winter');
  assert.strictEqual(f.wear('jersey'), false);
});
