const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parse } = require('../src/parser');
const { createStore } = require('../src/store');
const { createLists, dayOf } = require('../src/lists');
const { createBrain } = require('../src/brain');

const file = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return path.join(dir, 'data.json'); };

test('words for tasks', () => {
  for (const [text, want] of [['kaj: Report lekha', { type: 'todo', text: 'Report lekha' }], ['Friday, kaj: 5 tay Karim ke call', { type: 'todo', text: '5 tay Karim ke call' }], ['todo: note kena', { type: 'todo', text: 'note kena' }], ['কাজ: বাজার', { type: 'todo', text: 'বাজার' }],
    ['bazar kora kajer list e rakho', { type: 'todo', text: 'bazar kora' }], ['kajer list', { type: 'todo-list' }], ['kajer list dekhao', { type: 'todo-list' }], ['todo', { type: 'todo-list' }], ['ki ki kaj baki', { type: 'todo-list' }],
    ['kaj 2 shesh', { type: 'todo-done', number: 2 }], ['কাজ ২ শেষ', { type: 'todo-done', number: 2 }], ['kaj 1 delete', { type: 'todo-delete', number: 1 }], ['kaj 3 muche dao', { type: 'todo-delete', number: 3 }]]) assert.deepEqual(parse(text), want, text);
  for (const [text, type] of [['task manager kholo', 'app'], ['note: kaj: bazar', 'note'], ['10 min pore kaj korbo mone koriyo', 'reminder'], ['note dekhao', 'note-list']]) assert.equal(parse(text).type, type, text);
});
test('ticking, taking away and putting back', (t) => {
  const f = file(t), done = [], store = createStore(f), l = createLists(store, (item, all) => done.push([item.text, all]));
  let told = 0; store.onChange(() => told++);
  for (const x of ['a', 'b', 'c']) assert.ok(l.add('todo', ` ${x} `).ok); assert.equal(l.add('todo', '  ').ok, false); assert.equal(told, 3);
  l.tick(1, true, 'b'); l.tick(1, false, 'b'); l.tick(1, true, 'b'); assert.deepEqual(done, [['b', false]]); // praised once
  assert.equal(l.tick(0, true, 'b'), null); assert.equal(l.tick(9, true), null); assert.equal(l.left(), 2);
  assert.equal(l.remove('todo', 0, 'zzz'), null); assert.ok(l.remove('todo', 0, 'a').undo); assert.deepEqual(l.all().todo.map((x) => x.text), ['b', 'c']);
  l.undo(); assert.deepEqual(l.all().todo.map((x) => x.text), ['a', 'b', 'c']); assert.equal(l.undo().ok, false);
  l.tick(0, true); l.tick(2, true); assert.deepEqual(done.at(-1), ['c', true]);
  l.tick(1, false); assert.match(l.clear().say, /^2 finished tasks deleted/); assert.deepEqual(l.all().todo, [{ text: 'b', done: false }]);
  l.undo(); assert.deepEqual(createLists(createStore(f)).all().todo, [{ text: 'a', done: true }, { text: 'b', done: false }, { text: 'c', done: true }]); // kept in the file
});
test('reminders and notes in the popup', (t) => {
  const store = createStore(file(t)), l = createLists(store), now = Date.now();
  assert.ok(l.add('reminder', '10 min pore pani khabo', now).ok); assert.ok(l.add('reminder', 'protidin 10 tay oshudh', now).ok); assert.match(l.add('reminder', 'pani khabo').say, /^When\?/);
  assert.equal(l.all().reminder.length, 2); assert.equal(store.reminders().find((r) => /pani/.test(r.text)).at, now + 600e3); assert.ok(l.all().reminder.every((r) => r.when && r.text));
  const before = l.all(now).reminder; l.remove('reminder', 0); l.undo(); assert.deepEqual(l.all(now).reminder, before);
  l.add('note', 'x'); l.remove('note', 0, 'x'); assert.equal(store.notes().length, 0); l.undo(); assert.equal(store.notes()[0].text, 'x');
});
test('an older data file still opens', (t) => { const f = file(t); fs.writeFileSync(f, JSON.stringify({ reminders: [], notes: [{ text: 'n', at: 1 }] })); const l = createLists(createStore(f)); assert.deepEqual(l.all().todo, []); assert.equal(l.all().note.length, 1); });
test('the chat opens the popup instead of listing', async (t) => {
  const store = createStore(file(t)), shown = [], ask = createBrain({ lists: createLists(store), showList: (x) => shown.push(x) }, store);
  await ask('kaj: gopon'); await ask('note: chupi'); for (const x of ['kajer list', 'note dekhao', 'reminder dekhao']) assert.doesNotMatch(await ask(x), /gopon|chupi/);
  assert.deepEqual(shown, ['todo', 'todo', 'note', 'reminder']); assert.match(await ask('kaj 1 shesh'), /gopon/); assert.match(await ask('kaj 7 shesh'), /no task/); assert.match(await ask('kaj 1 delete'), /gopon/);
});
test('what today brings', (t) => {
  const store = createStore(file(t)), l = createLists(store), at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), now = at(25, 8);
  assert.match(l.brief(now).say, /Good Morning.*\nNo reminders or tasks/s); assert.equal(l.brief(now).any, false);
  store.addReminder(at(26, 9), 'kal'); store.addReminder(at(25, 17), 'meeting'); store.addReminder(at(25, 10), 'oshudh', 'day'); for (const x of ['a', 'b', 'c']) l.add('todo', x); l.tick(1, true);
  const d = l.today(now); assert.deepEqual(d.reminder.map((r) => [r.text, r.when]), [['oshudh', '10:00 AM'], ['meeting', '5:00 PM']]); assert.deepEqual(d.todo.map((x) => [x.index, x.text]), [[0, 'a'], [2, 'c']]);
  for (const r of d.reminder) assert.equal(store.reminders()[r.index].text, r.text);
  assert.match(l.brief(now).say, /2 reminders and 2 tasks left.*\nFirst at 10:00 AM: oshudh/s); assert.match(l.brief(at(25, 8), { day: 25, month: 12 }).say, /Happy Birthday/);
  assert.equal(l.today(at(25, 18)).reminder.length, 0);
  assert.equal(dayOf(at(25, 3)), null); assert.equal(dayOf(at(25, 6)), dayOf(at(25, 23))); assert.notEqual(dayOf(at(25, 6)), dayOf(at(26, 6)));
  for (const text of ['ajker khobor', 'shokaler khobor dekhao', 'aj ki ki ache', 'আজকের খবর']) assert.equal(parse(text).type, 'today', text);
  for (const [text, type] of [['aj koto tarikh', 'date'], ['kaj: ajker khobor pora', 'todo']]) assert.equal(parse(text).type, type, text);
});
