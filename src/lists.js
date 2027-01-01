// The three lists of the popup: tasks, reminders and notes. No Electron here, so it can be tested.
const { parse } = require('./parser');
const { sayWhen, sayDate, nextTime, afterToday } = require('./when');
const { hello } = require('./moments');
const { nameOf } = require('./timer');
const { findDue, sayDue, keyOf } = require('./due');

const HOW = 'When? For example: "drink water in 10 minutes", "meeting tomorrow at 5 pm"';

// The day `now` belongs to; before 5 in the morning it is still night, and null.
function dayOf(now) { const d = new Date(now); return d.getHours() < 5 ? null : `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

// `onDone(task, allDone)`: a task was finished for the first time.
function createLists(store, onDone = () => {}) {
  let bin = null; // what the last click changed: { name, taken: [{ index, item }] }, or { name, was, now } for one item
  const short = (text) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);
  // The page may show an older list for a moment, so the text has to agree too.
  const at = (kind, index, text) => { const item = store.items(kind)[index]; return item && (text === undefined || item.text === text) ? item : null; };
  const timed = (text, now) => [text, `${text} remind me`].map((t) => parse(t, now)).find((c) => c.type === 'reminder');
  const first = (text) => text.replace(/^./, (c) => c.toUpperCase());
  function change(name, index, was, now) { bin = { name, was, now }; store.replace(name, index, now); }
  const lists = {
    all: (now = Date.now()) => ({
      todo: store.items('todos').map(({ text, done, due }) => ({ text, done: Boolean(done), ...(due ? { when: sayDue(due, now), late: !done && due < keyOf(new Date(now)) } : {}) })),
      reminder: store.items('reminders').map((r) => ({ text: r.text, when: first(sayWhen(r, now)), ...(r.timer ? { ends: r.at } : {}) })),
      note: store.items('notes').map(({ text }) => ({ text })),
    }),
    // What today still brings: reminders until midnight and tasks not done, with their places in the lists.
    // A task for a later day waits for that day; the oldest day comes first, tasks without a day last.
    today(now, birthday = null) {
      const d = new Date(now), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const time = (at) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      return {
        hello: birthday && birthday.day === d.getDate() && birthday.month === d.getMonth() + 1 ? 'Happy Birthday!' : hello(d.getHours()),
        date: sayDate(d, now),
        reminder: store.items('reminders').flatMap((r, index) => (r.at >= now && r.at < end ? [{ index, text: r.text, when: time(r.at), again: Boolean(r.repeat), ...(r.timer ? { ends: r.at } : {}) }] : [])),
        todo: store.items('todos').flatMap((t, index) => (t.done || t.due > keyOf(d) ? [] : [{ index, text: t.text, done: false, ...(t.due ? { due: t.due, when: sayDue(t.due, now), late: t.due < keyOf(d) } : {}) }]))
          .sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.index - b.index),
      };
    },
    // Her words for it.
    brief(now, birthday) {
      const { hello: greeting, reminder: all, todo } = lists.today(now, birthday), reminder = all.filter((r) => !r.ends), what = [reminder.length && `${reminder.length} reminder${reminder.length === 1 ? '' : 's'}`, todo.length && `${todo.length} task${todo.length === 1 ? '' : 's'} left`].filter(Boolean);
      const next = reminder[0] ? `\nFirst at ${reminder[0].when}: ${short(reminder[0].text)}` : '';
      return { any: what.length > 0, say: `${greeting}\n${what.length ? `Today: ${what.join(' and ')}${next}` : 'No reminders or tasks left for today'}` };
    },
    left: () => store.items('todos').filter((t) => !t.done).length,
    add(kind, text, now = Date.now()) {
      text = String(text || '').trim().slice(0, 500);
      if (!text) return { ok: false };
      if (kind === 'todo') {
        const found = findDue(text, now);
        store.addTodo(found.text || text, found.due);
        return { ok: true, text: found.text || text, ...(found.due ? { due: found.due, day: sayDue(found.due, now), say: `${sayDue(found.due, now)}: ${short(found.text)}` } : {}) };
      }
      if (kind === 'note') { store.addNote(text); return { ok: true, added: 'note' }; }
      const timer = parse(text, now);
      if (timer.type === 'timer') { lists.timer(timer, now); return { ok: true }; }
      const cmd = timed(text, now);
      if (!cmd) return { ok: false, say: HOW };
      store.addReminder(cmd.at, cmd.text, cmd.repeat);
      return { ok: true, added: 'reminder' };
    },
    timer(cmd, now = Date.now()) { store.addReminder(now + cmd.seconds * 1000, nameOf(cmd), undefined, true); },
    timers: () => store.items('reminders').filter((r) => r.timer),
    stopTimers() {
      const on = store.items('reminders').flatMap((r, i) => (r.timer ? [i] : []));
      if (on.length) store.takeOut('reminders', on);
      return on.length;
    },
    tick(index, done, text) {
      const item = at('todos', index, text);
      if (!item) return null;
      if (Boolean(item.done) === done) return item;
      store.changeTodo(index, { done, ...(done ? { counted: true, doneAt: Date.now() } : {}) });
      if (done && !item.counted) onDone(item, lists.left() === 0);
      return item;
    },
    // Other words for an item. A reminder also takes another time: "meeting tomorrow at 5 pm".
    edit(kind, index, text, next, now = Date.now()) {
      const name = `${kind}s`, item = at(name, index, text);
      next = String(next || '').trim().slice(0, 500);
      if (!item || !next || next === item.text) return null;
      const cmd = kind === 'reminder' && !timed(item.text, now) ? timed(next, now) : null;
      if (kind === 'todo') {
        const found = findDue(next, now), { due: old, ...rest } = item, due = found.due === undefined ? old : found.due;
        const fresh = { ...rest, text: found.text || item.text, ...(due ? { due } : {}) };
        change(name, index, item, fresh);
        return { ok: true, say: `${found.due ? `${sayDue(found.due, now)}: ` : found.due === null ? 'Date removed: ' : 'Changed: '}${short(fresh.text)}`, undo: true };
      }
      if (!cmd) { change(name, index, item, { ...item, text: next }); return { ok: true, say: `Changed: ${short(next)}`, undo: true }; }
      const { at: old, repeat, ...rest } = item, fresh = { ...rest, text: cmd.text, at: cmd.at, ...(cmd.repeat ? { repeat: cmd.repeat } : {}) };
      // "9 tay oshudh" for a daily or weekly one is another hour, and it stays daily or weekly.
      if (!cmd.repeat && (repeat === 'day' || repeat === 'week' || repeat?.days)) {
        fresh.repeat = repeat;
        if (repeat !== 'day') { const d = new Date(old), t = new Date(cmd.at); d.setHours(t.getHours(), t.getMinutes(), 0, 0); fresh.at = d.getTime() > now ? d.getTime() : nextTime(d.getTime(), repeat, now); }
      }
      change(name, index, item, fresh);
      return { ok: true, say: `${first(sayWhen(fresh, now))}: ${short(fresh.text)}`, undo: true };
    },
    // A repeating reminder keeps quiet for the rest of today only.
    skip(index, text, now = Date.now()) {
      const item = at('reminders', index, text);
      if (!item?.repeat) return null;
      const next = { ...item, at: afterToday(item.at, item.repeat, now) };
      change('reminders', index, item, next);
      return { ok: true, say: `Skipped for today: ${short(item.text)}\nNext: ${sayWhen({ at: next.at }, now)}`, undo: true };
    },
    remove(kind, index, text) {
      const name = `${kind}s`, item = at(name, index, text);
      if (!item) return null;
      bin = { name, taken: [{ index, item }] };
      store.takeOut(name, [index]);
      return { ok: true, item, say: `Deleted: ${short(item.text)}`, undo: true };
    },
    clear() {
      const taken = store.items('todos').flatMap((item, index) => (item.done ? [{ index, item }] : []));
      if (!taken.length) return { ok: false };
      bin = { name: 'todos', taken };
      store.takeOut('todos', taken.map((t) => t.index));
      return { ok: true, say: `${taken.length} finished task${taken.length === 1 ? '' : 's'} deleted`, undo: true };
    },
    undo() {
      if (!bin) return { ok: false };
      const { name, taken, was, now } = bin;
      bin = null;
      if (taken) { store.putBack(name, taken); return { ok: true }; }
      const index = store.items(name).findIndex((item) => JSON.stringify(item) === JSON.stringify(now));
      if (index < 0) return { ok: false, say: 'This cannot be undone any more, it has changed since.' };
      store.replace(name, index, was);
      return { ok: true };
    },
  };
  return lists;
}
module.exports = { createLists, dayOf };
