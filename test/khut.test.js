const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { createStore } = require('../src/store');
const { createLists } = require('../src/lists');
const { createTidier } = require('../src/tidy');
const { undone } = require('../src/friday/tidy-view');
const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'khut-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const H = 3600e3, noon = new Date(2026, 5, 10, 12).getTime(), day = (n, h, m = 0) => new Date(2026, 5, 10 + n, h, m).getTime();

test('today only: a repeating reminder is quiet until tomorrow, and can be taken back', (t) => {
  const store = createStore(path.join(folder(t), 'd.json')), l = createLists(store);
  const cases = [['day', day(0, 22), day(1, 22)], ['week', day(0, 17), day(7, 17)], [{ days: 3 }, day(0, 15), day(3, 15)], [2 * H, day(0, 13), day(1, 1)], [{ every: 2 * H, from: 540, to: 1320 }, day(0, 13), day(1, 9)], [2 * H, day(0, 22), day(1, 0)]];
  for (const [repeat, at, want] of cases) {
    store.addReminder(at, 'x', repeat); store.addReminder(day(0, 18), 'once');
    const i = store.items('reminders').findIndex((r) => r.text === 'x'), before = store.items('reminders');
    assert.equal(l.today(noon).reminder.find((r) => r.text === 'x').again, true); assert.equal(l.today(noon).reminder.find((r) => r.text === 'once').again, false);
    const r = l.skip(i, 'x', noon); assert.match(r.say, /Shudhu today bad/); assert.ok(r.undo);
    assert.equal(store.items('reminders').find((q) => q.text === 'x').at, want, JSON.stringify(repeat)); assert.ok(!l.today(noon).reminder.some((q) => q.text === 'x'));
    assert.ok(l.undo().ok); assert.deepEqual(store.items('reminders'), before); assert.equal(l.undo().ok, false);
    assert.equal(l.skip(store.items('reminders').findIndex((q) => q.text === 'once'), 'once', noon), null); store.takeOut('reminders', [0, 1]);
  }
  store.addReminder(day(0, 22), 'x', 'day'); l.skip(0, 'x', noon); store.takeDue(day(1, 23)); assert.equal(l.undo().ok, false); assert.equal(store.items('reminders')[0].at, day(2, 22)); // it rang meanwhile
});
test('other words for tasks, notes and reminders', (t) => {
  const file = path.join(folder(t), 'd.json'), store = createStore(file), l = createLists(store);
  l.add('todo', 'a'); l.add('todo', 'b'); l.tick(0, true, 'a');
  assert.equal(l.edit('todo', 0, 'zzz', 'c'), null); assert.equal(l.edit('todo', 0, 'a', '  '), null); assert.equal(l.edit('todo', 0, 'a', 'a'), null);
  assert.ok(l.edit('todo', 0, 'a', 'kal 5 tay c').ok); assert.deepEqual(l.all().todo, [{ text: '5 tay c', done: true, when: l.all().todo[0].when, late: false }, { text: 'b', done: false }]); assert.match(l.all().todo[0].when, /^Tomorrow$/); l.undo(); assert.equal(l.all().todo[0].text, 'a');
  l.add('note', 'n'); l.edit('note', 0, 'n', 'n1\nn2'); assert.equal(createStore(file).notes()[0].text, 'n1\nn2');
  const only = () => store.items('reminders')[0], set = (at, text, repeat) => { store.takeOut('reminders', [0]); store.addReminder(at, text, repeat); };
  set(day(0, 17), 'pani', undefined); l.edit('reminder', 0, 'pani', 'pani khabo', noon); assert.deepEqual(only(), { at: day(0, 17), text: 'pani khabo' });
  l.edit('reminder', 0, 'pani khabo', 'kal 5 tay meeting', noon); assert.deepEqual(only(), { text: 'meeting', at: day(1, 17) }); l.undo(); assert.equal(only().at, day(0, 17));
  set(day(1, 10), 'oshudh', 'day'); assert.match(l.edit('reminder', 0, 'oshudh', 'raat 9 tay oshudh khabo', noon).say, /Every day 9:00 PM/); assert.deepEqual(only(), { text: 'oshudh khabo', at: day(0, 21), repeat: 'day' });
  set(day(3, 10), 'class', 'week'); l.edit('reminder', 0, 'class', 'bikal 4 tay class', noon); assert.deepEqual(only(), { text: 'class', at: day(3, 16), repeat: 'week' });
  set(day(1, 10), 'oshudh', 'day'); l.edit('reminder', 0, 'oshudh', 'oshudh ar pani', noon); assert.deepEqual(only(), { at: day(1, 10), text: 'oshudh ar pani', repeat: 'day' });
});
test('every tidying can be taken back, one after another', async (t) => {
  const dir = folder(t), file = path.join(folder(t), 'd.json'), put = (...n) => n.forEach((f) => fs.writeFileSync(path.join(dir, f), f)), all = () => fs.readdirSync(dir, { recursive: true }).map((f) => String(f).replace(/\\/g, '/')).sort();
  const make = () => createTidier(createStore(file), () => dir); let m = make();
  put('a.png'); await m.run('desktop', ['a.png']); put('b.png', 'c.pdf'); await m.run('desktop', ['b.png', 'c.pdf']); put('d.png'); await m.run('desktop', ['d.png']); await m.run('desktop', ['nothing.png']);
  m = make(); assert.deepEqual((({ back, times }) => [back, times])(await m.look('desktop')), [1, 3]);
  put('d.png'); const stuck = await m.undo('desktop'); assert.deepEqual(stuck, { back: 0, gone: 0, left: 1, more: 2 }); assert.match(undone(stuck), /aro 2 bar/); // its old place is taken: the others still go
  assert.deepEqual(await m.undo('desktop'), { back: 2, gone: 0, left: 0, more: 2 }); assert.deepEqual(await m.undo('desktop'), { back: 1, gone: 0, left: 0, more: 1 }); fs.rmSync(path.join(dir, 'd.png'));
  assert.deepEqual(await m.undo('desktop'), { back: 1, gone: 0, left: 0, more: 0 }); assert.deepEqual(all(), ['a.png', 'b.png', 'c.pdf', 'd.png']); assert.equal((await m.undo('desktop')).back, 0);
  for (let i = 0; i < 33; i++) { put(`x${i}.zip`); await m.run('desktop', [`x${i}.zip`]); } assert.equal((await m.look('desktop')).times, 30);
  // What the version before this one had saved.
  const old = path.join(folder(t), 'd.json'); fs.mkdirSync(path.join(dir, 'Gaan')); fs.writeFileSync(path.join(dir, 'Gaan', 's.mp3'), ''); fs.writeFileSync(old, JSON.stringify({ tidy: { dir, moves: [{ name: 's.mp3', folder: 'Gaan', as: 's.mp3' }], made: ['Gaan'] } }));
  const o = createTidier(createStore(old), () => dir); assert.equal((await o.look('desktop')).times, 1); assert.equal((await o.undo('desktop')).back, 1); assert.ok(all().includes('s.mp3') && !all().includes('Gaan'));
});
