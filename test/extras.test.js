const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBeat } = require('../src/beat');
const { createMoments, findDay, dayName, partOfDay } = require('../src/moments');
const { createPomodoro } = require('../src/pomodoro');
const { createTrophies, LIST } = require('../src/trophies');
const { createTtt } = require('../src/renderer/ttt');
const { matching } = require('../src/control');
const { createStore } = require('../src/store');
const { createBrain } = require('../src/brain');
const { parse } = require('../src/parser');

for (const bpm of [80, 104, 128, 150]) test(`beat: finds ${bpm} beats a minute and where they fall`, () => {
  const beat = createBeat(), ms = 60000 / bpm;
  let found = null;
  for (let t = 0; t < 12000; t += 17) { const p = t % ms, h = t % (ms / 2); const f = beat.feed(0.1 + 0.4 * Math.exp(-p / 60) + 0.1 * Math.exp(-h / 30) + 0.04 * Math.sin(t / 370), t); if (f !== undefined) found = f; }
  assert.ok(Math.abs(60000 / found.period - bpm) < 3, `${60000 / found.period}`);
  const away = found.last % ms;
  assert.ok(Math.min(away, ms - away) < 60, `${away}`);
});
test('beat: silence is noticed, steady noise has no beat', () => {
  const beat = createBeat();
  assert.ok(beat.quiet(0));
  let found;
  for (let t = 0; t < 8000; t += 20) { const f = beat.feed(0.3, t); if (f !== undefined) found = f; }
  assert.strictEqual(found, null);
  assert.ok(!beat.quiet(8000));
  assert.ok(beat.quiet(11000));
});

const MIN = 60000;
const noon = new Date(2026, 5, 10, 14, 0).getTime();
test('moments: a break after an hour of work, not after a pause', () => {
  const m = createMoments({ random: () => 0 });
  const said = [];
  for (let i = 0; i <= 130; i++) { const r = m.next({ now: noon + i * MIN, idle: 0 }); if (r) said.push([i, r.id]); }
  assert.deepStrictEqual(said, [[60, 'break'], [120, 'break']]);
  const p = createMoments();
  for (let i = 0; i <= 100; i++) assert.strictEqual(p.next({ now: noon + i * MIN, idle: i % 50 === 49 ? 6 * MIN : 0 }), null);
});
test('moments: waits while busy, then speaks once', () => {
  const m = createMoments();
  for (let i = 0; i < 70; i++) assert.strictEqual(m.next({ now: noon + i * MIN, idle: 0, busy: true }), null);
  assert.strictEqual(m.next({ now: noon + 70 * MIN, idle: 0 }).id, 'break');
  assert.strictEqual(m.next({ now: noon + 71 * MIN, idle: 0 }), null);
});
test('moments: welcome back, late night once, birthday once a year', () => {
  const m = createMoments();
  assert.strictEqual(m.next({ now: noon, idle: 30 * MIN }), null);
  assert.strictEqual(m.next({ now: noon + MIN, idle: 0 }).id, 'back');
  const night = new Date(2026, 5, 11, 1, 0).getTime(), n = createMoments();
  assert.strictEqual(n.next({ now: night, idle: 0 }).id, 'late');
  assert.strictEqual(n.next({ now: night + MIN, idle: 0 }), null);
  const b = createMoments(), day = { day: 10, month: 6 };
  assert.deepStrictEqual([b.next({ now: noon, idle: 0, birthday: day }).year, b.next({ now: noon + MIN, idle: 0, birthday: day })], ['2026', null]);
  assert.strictEqual(createMoments().next({ now: noon, idle: 0, birthday: day, celebrated: '2026' }), null);
  assert.deepStrictEqual([3, 4, 12, 16, 18, 21].map(partOfDay), ['night', 'morning', 'noon', 'afternoon', 'evening', 'night']);
});
test('days are understood', () => {
  assert.deepStrictEqual([findDay('5 march'), findDay('march 5'), findDay('5/3'), findDay('29 feb'), findDay('৫ মার্চ'.replace('৫', '5'))].map((d) => d && `${d.day}/${d.month}`), ['5/3', '5/3', '5/3', '29/2', '5/3']);
  assert.deepStrictEqual([findDay('31 april'), findDay('5/13'), findDay('march')], [null, null, null]);
  assert.strictEqual(dayName({ day: 5, month: 3 }) + dayName({ day: 1, month: 5 }), '5 March1 May');
});
test('pomodoro: work, short rests, a long one after four', () => {
  const p = createPomodoro();
  assert.strictEqual(p.tick(0), null);
  p.start(0, 25);
  let t = 0; const parts = [];
  for (let i = 0; i < 8; i++) { const { phase } = p.left(t); t += p.left(t).minutes * MIN; const r = p.tick(t); parts.push(`${phase}>${r.phase}${r.minutes}`); }
  assert.deepStrictEqual(parts, ['work>rest5', 'rest>work25', 'work>rest5', 'rest>work25', 'work>rest5', 'rest>work25', 'work>rest15', 'rest>work25']);
  assert.ok(p.stop()); assert.strictEqual(p.left(t), null);
});
test('achievements are earned once, saved, and old data files still work', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'troph-')), 'data.json');
  fs.writeFileSync(file, JSON.stringify({ reminders: [], notes: [{ text: 'n' }], friend: { points: 11 } }));
  const t = createTrophies(createStore(file));
  assert.strictEqual(t.add('ttt-win').name, 'Big thinker');
  assert.strictEqual(t.add('ttt-win'), null);
  assert.strictEqual(t.add('nonsense'), null);
  const again = createStore(file);
  assert.strictEqual(createTrophies(again).summary(), `1 / ${LIST.length}`);
  assert.deepStrictEqual([again.friend().points, again.notes()[0].text], [11, 'n']);
});
test('tic-tac-toe: takes a win, blocks, and always ends', () => {
  for (let g = 0; g < 300; g++) {
    const t = createTtt();
    while (!t.over()) { const free = t.cells.flatMap((v, i) => (v ? [] : [i])); assert.ok(t.you(free[Math.floor(Math.random() * free.length)])); t.her(); }
    assert.ok(['you', 'her', 'draw'].includes(t.over().winner));
  }
  const t = createTtt(() => 0);
  t.you(0); t.her(); t.you(1); // 4 is hers
  assert.strictEqual(t.her(), 2);
  assert.strictEqual(t.you(2), false);
  t.you(8);
  assert.strictEqual(t.her(), 6);
  assert.strictEqual(t.over().winner, 'her');
});
test('names are matched to open programs carefully', () => {
  const open = [['chrome'], ['code'], ['unity'], ['unity hub'], ['notepad'], ['notepad++'], ['applicationframehost', 'Calculator'], ['applicationframehost', 'Settings']].map(([exe, title = ''], id) => ({ id, exe, title }));
  const ids = (name) => matching(open, name).map((w) => w.id);
  assert.deepStrictEqual([ids('google chrome'), ids('visual studio code'), ids('unity'), ids('unity hub'), ids('notepad'), ids('calculator'), ids('word'), ids('c'), ids('constructor')], [[0], [1], [2], [3], [4], [6], [], [], []]);
});
for (const [text, want] of [
  ['chrome bondho koro', { type: 'close', name: 'google chrome' }], ['close notepad', { type: 'close', name: 'notepad' }], ['নোটপ্যাড বন্ধ করো', { type: 'close', name: 'notepad' }],
  ['vs code minimize koro', { type: 'minimise', name: 'visual studio code' }], ['shob minimize koro', { type: 'minimise', name: '' }], ['desktop dekhao', { type: 'minimise', name: '' }],
  ['pc bondho koro', { type: 'shutdown', seconds: 60 }], ['sound bondho koro', { type: 'volume', action: 'mute' }],
  ['clipboard dekhao', { type: 'clipboard' }], ['copy koro: Hello World', { type: 'copy', text: 'Hello World' }], ['clipboard note rakho', { type: 'clipboard-note' }],
  ['pomodoro shuru koro', { type: 'pomodoro', minutes: 25 }], ['50 min pomodoro', { type: 'pomodoro', minutes: 50 }], ['pomodoro bondho koro', { type: 'pomodoro-stop' }], ['pomodoro koto baki', { type: 'pomodoro-left' }],
  ['amar jonmodin 5 march', { type: 'birthday', day: 5, month: 3 }], ['amar jonmodin kobe', { type: 'birthday-when' }], ['achievement dekhao', { type: 'trophies' }],
  ['cholo tic tac toe kheli', { type: 'game', which: 'ttt' }], ['code koro', { type: 'play', what: 'code' }], ['shuvo shokal', { type: 'chat', topic: 'day' }], ['shuvo sonda', { type: 'chat', topic: 'day' }], ['good evening', { type: 'chat', topic: 'day' }], ['Friday, chrome bondho koro', { type: 'close', name: 'google chrome' }],
  ['note: chrome bondho koro', { type: 'note', text: 'chrome bondho koro' }], ['chrome kholo', { type: 'app', name: 'google chrome' }],
]) test(`parse: ${text}`, () => assert.deepStrictEqual(parse(text), want));
test('a program is closed only after an immediate yes', async () => {
  const closed = [];
  const reply = createBrain({ count: (n) => (n === 'notepad' ? 2 : 0), close: (n) => closed.push(n) });
  assert.match(await reply('notepad bondho koro'), /2 windows/);
  await reply('na'); await reply('ha');
  await reply('notepad bondho koro'); await reply('help'); await reply('ha');
  assert.deepStrictEqual(closed, []);
  assert.match(await reply('word bondho koro'), /could not find/);
  await reply('notepad bondho koro'); await reply('ha');
  assert.deepStrictEqual(closed, ['notepad']);
});
