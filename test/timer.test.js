const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { parse } = require('../src/parser');
const { sayLeft, sayLength } = require('../src/timer');
const { findDue } = require('../src/due');
const { createStore } = require('../src/store');
const { createLists } = require('../src/lists');
const { createBrain } = require('../src/brain');
const backup = require('../src/backup');
const at = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime(), now = at(25, 14);
const make = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); const store = createStore(path.join(dir, 'data.json')); return { dir, store, l: createLists(store) }; };

test('timers: words, ringing once, stopping', async (t) => {
  for (const [text, seconds, label] of [['5 min timer', 300], ['timer 10', 600], ['1 ghonta 30 min timer', 5400], ['৫ মিনিট টাইমার', 300], ['cha er jonno 3 min timer', 180, 'cha'], ['90 sec timer dao', 90]])
    assert.deepEqual(parse(text, now), { type: 'timer', seconds, ...(label ? { label } : {}) }, text);
  for (const [text, type] of [['timer bondho koro', 'timer-stop'], ['timer koto baki', 'timer-left'], ['0 min timer', 'timer-help'], ['kaj: timer kena', 'todo'], ['youtube e timer khojo', 'search'], ['gaan bondho koro', 'media']]) assert.equal(parse(text, now).type, type, text);
  assert.deepEqual([sayLeft(272e3), sayLeft(3845e3), sayLeft(-5), sayLength(5400)], ['4:32', '1:04:05', '0:00', '1 ghonta 30 minute']);
  const { store, l } = make(t), ask = createBrain({ lists: l }, store);
  l.timer({ seconds: 300, label: 'cha' }, now); assert.equal(l.all(now).reminder[0].ends, now + 300e3); assert.doesNotMatch(l.brief(now).say, /reminder,|1 ta reminder/);
  assert.equal(store.takeDue(now + 299e3).length, 0); assert.deepEqual(store.takeDue(now + 300e3), [{ at: now + 300e3, text: 'Cha 5 minute timer', timer: true }]); assert.equal(store.items('reminders').length, 0);
  store.addReminder(Date.now() + 9e6, 'meeting');
  assert.match(await ask('5 min timer'), /5 minute por/); assert.match(await ask('timer koto baki'), /ar (5:00|4:59)/); assert.match(await ask('timer bondho'), /bondho korlam/);
  assert.deepEqual(store.items('reminders').map((r) => r.text), ['meeting']); assert.match(await ask('timer koto baki'), /Kono timer/);
  assert.ok(l.add('reminder', '5 min timer').ok); assert.equal(l.timers().length, 1);
});
test('a task for a day comes up on that day', (t) => {
  for (const [text, rest, due] of [['kal report joma', 'report joma', '2026-12-26'], ['5 january bill dewa', 'bill dewa', '2027-01-05'], ['kal 5 tay Karim ke call', '5 tay Karim ke call', '2026-12-26'], ['৫ জানুয়ারি বিল', 'বিল', '2027-01-05'],
    ['kalker meeting er note lekha', 'kalker meeting er note lekha'], ['protidin bekaron', 'protidin bekaron'], ['31 february x', '31 february x']]) { const r = findDue(text, now); assert.deepEqual([r.text, r.due], [rest, due], text); }
  const { l } = make(t), names = (d) => l.today(at(d, 9)).todo.map((x) => [x.text, x.late]);
  l.add('todo', 'bazar', now); assert.match(l.add('todo', 'kal report joma', now).say, /^Tomorrow: report joma$/); l.add('todo', '28 december bill', now);
  assert.deepEqual(names(25), [['bazar', undefined]]); assert.deepEqual(names(26), [['report joma', false], ['bazar', undefined]]);
  assert.deepEqual(names(29), [['report joma', true], ['bill', true], ['bazar', undefined]]);
  l.edit('todo', 1, 'report joma', '29 december report', now); assert.deepEqual(names(26), [['bazar', undefined]]);
  l.edit('todo', 1, 'report', 'report 2', now); assert.equal(l.today(at(29, 9)).todo[1].text, 'report 2');
  l.edit('todo', 1, 'report 2', 'report 2 tarikh nei', now); assert.equal(l.today(at(25, 9)).todo.length, 2); l.undo(); assert.equal(l.today(at(25, 9)).todo.length, 1);
});
test('a backup goes to another PC and adds only what is missing', (t) => {
  const a = make(t), b = make(t);
  a.l.add('todo', 'kal report', now); a.l.add('todo', 'bazar', now); a.l.tick(1, true); a.store.addNote('n1\nn2'); a.store.addReminder(at(24, 10), 'old'); a.store.addReminder(at(24, 9), 'oshudh', 'day'); a.store.addReminder(at(30, 9), 'meeting'); a.l.timer({ seconds: 60 }, now);
  const data = backup.unpack(backup.pack(a.store, now));
  b.store.addNote('mine'); b.l.add('todo', 'bazar', now);
  assert.equal(backup.say(backup.bring(b.store, data, now)), '1 ta kaj, 2 ta reminder, 1 ta note');
  assert.deepEqual(b.store.items('reminders'), [{ text: 'oshudh', at: at(26, 9), repeat: 'day' }, { text: 'meeting', at: at(30, 9) }]);
  assert.deepEqual([b.store.items('todos').map((x) => [x.text, x.due]), b.store.items('notes').map((x) => x.text)], [[['bazar', undefined], ['report', '2026-12-26']], ['mine', 'n1\nn2']]);
  assert.equal(backup.say(backup.bring(b.store, data, now)), '');
  for (const bad of ['', '{', 'null', '[]', '{"app":"x"}', '{"app":"Friday","todos":1}']) assert.equal(backup.unpack(bad), null);
  assert.deepEqual(backup.unpack(JSON.stringify({ app: 'Friday', todos: [null, { text: 5 }, { text: 'ok', due: 'x' }], reminders: [{ text: 'a', at: 'x' }, { text: 'b', at: 1, repeat: { every: 0 } }, { text: 'c', at: 1, repeat: 1 }], notes: [] })), { projects: [], todos: [{ text: 'ok', done: false }], reminders: [], notes: [], points: 0, outfit: null, settings: null, trophies: {}, birthday: null });
});
test('friendship, clothes and settings go along', (t) => {
  const { createFriend } = require('../src/friend'), a = make(t), b = make(t);
  a.store.setFriend({ points: 70, outfit: 'cat' }); const was = createFriend(a.store), here = createFriend(b.store), set = { walk: false, look: '2d', size: 60, onTop: true, spot: { x: 1, y: 2 }, x: 5, popups: {} };
  const json = backup.pack(a.store, now, was, set), d = backup.unpack(json);
  assert.doesNotMatch(json, /spot|popups/); assert.deepEqual([d.points, d.outfit, d.settings], [70, 'cat', { walk: false, onTop: true, look: '2d', size: 60 }]);
  assert.deepEqual(backup.other(d, { walk: true, onTop: true, look: '2d', size: 60 }), { walk: false });
  assert.equal(here.raise(d.points), true); assert.equal(here.level, 3); assert.ok(here.wear('cat')); assert.equal(here.raise(10), false); assert.equal(createFriend(b.store).points, 70);
  const bad = backup.unpack(JSON.stringify({ app: 'Friday', todos: [], reminders: [], notes: [], friend: { points: 'x', outfit: 3 }, settings: { walk: 'yes', look: 'zzz', size: null, evil: 1, brief: false } }));
  assert.deepEqual([bad.points, bad.outfit, bad.settings], [0, null, { brief: false }]);
});
test('achievements and the birthday go along', (t) => {
  const { createTrophies } = require('../src/trophies'), a = make(t), b = make(t);
  a.store.set('trophies', { note: 12, pet: 3, visit: 2 }); a.store.set('birthday', { day: 29, month: 2 }); b.store.set('trophies', { pet: 5 });
  const d = backup.unpack(backup.pack(a.store, now)), here = createTrophies(b.store);
  assert.deepEqual([d.trophies, d.birthday], [{ note: 12, pet: 3, visit: 2 }, { day: 29, month: 2 }]);
  assert.deepEqual(here.raise(d.trophies), { more: true, badges: 1 }); assert.deepEqual(b.store.get('trophies'), { note: 12, pet: 5, visit: 2 }); assert.deepEqual(here.raise(d.trophies), { more: false, badges: 0 });
  const bad = (x) => backup.unpack(JSON.stringify({ app: 'Friday', todos: [], reminders: [], notes: [], ...x }));
  assert.deepEqual(bad({ trophies: { note: 'x', pet: -1, food: 1.5 }, birthday: { day: 31, month: 4 } }).trophies, {}); assert.equal(bad({ birthday: { day: 31, month: 4 } }).birthday, null); assert.equal(bad({ birthday: 'x' }).birthday, null); assert.deepEqual(bad({}).trophies, {});
});
