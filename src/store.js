const fs = require('fs');
const { nextTime, oftenOf } = require('./when');

// Tasks, reminders, notes, friendship points, achievements and the user's birthday, kept in one JSON file on this PC.
function createStore(file) {
  let changed = () => {};
  let data = { todos: [], reminders: [], notes: [], friend: {}, trophies: {}, birthday: null, celebrated: '', briefed: '', tidy: null, tidyDownloads: null, tidyOther: null, tidyFolder: null, projects: [], series: {}, workApps: [], feastSaid: '', commitTold: '' };
  if (fs.existsSync(file)) {
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const key of Object.keys(data)) if (saved[key]) data[key] = saved[key];
    } catch {
      fs.renameSync(file, `${file}.broken-${Date.now()}`); // keep it, never overwrite the user's data
    }
  }
  const save = () => {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
    fs.renameSync(`${file}.tmp`, file);
    changed();
  };
  const removeAt = (list, number) => {
    const [item] = number >= 1 ? list.splice(number - 1, 1) : [];
    if (item) save();
    return item || null;
  };
  return {
    get: (key) => structuredClone(data[key]),
    set(key, value) { data[key] = structuredClone(value); save(); },
    friend: () => ({ ...data.friend }),
    setFriend(friend) { data.friend = { ...friend }; save(); },
    // repeat: see findWhen in when.js, or nothing.
    addReminder(at, text, repeat, timer) {
      data.reminders.push({ at, text, ...(repeat ? { repeat } : {}), ...(timer ? { timer: true } : {}) });
      data.reminders.sort((a, b) => a.at - b.at);
      save();
    },
    reminders: () => [...data.reminders],
    removeReminder: (n) => removeAt(data.reminders, n),
    takeDue(now) {
      const due = data.reminders.filter((r) => r.at <= now);
      if (due.length) {
        // Repeating ones move on to their next time, once, however many were missed.
        data.reminders = data.reminders.filter((r) => r.at > now || r.repeat).map((r) => (r.at > now ? r : { ...r, at: nextTime(r.at, r.repeat, now) })).sort((a, b) => a.at - b.at);
        save();
      }
      // "Every 2 hours" from before the PC was turned off is no news: it only starts counting anew.
      return due.filter((r) => !oftenOf(r.repeat) || now - r.at < oftenOf(r.repeat));
    },
    // 'todos', 'reminders' or 'notes', as they are kept.
    items: (name) => structuredClone(data[name]),
    addTodo(text, due) { data.todos.push({ text, done: false, at: Date.now(), ...(due ? { due } : {}) }); save(); },
    // Items from a backup, all at once.
    addAll(fresh) { for (const name of ['todos', 'reminders', 'notes']) data[name].push(...structuredClone(fresh[name])); data.reminders.sort((a, b) => a.at - b.at); save(); },
    changeTodo(index, what) { Object.assign(data.todos[index], what); save(); },
    // Another item in the place of an old one.
    replace(name, index, item) { data[name][index] = structuredClone(item); if (name === 'reminders') data.reminders.sort((a, b) => a.at - b.at); save(); },
    takeOut(name, indexes) { data[name] = data[name].filter((_, i) => !indexes.includes(i)); save(); },
    putBack(name, taken) {
      for (const { index, item } of taken) data[name].splice(index, 0, item);
      if (name === 'reminders') data.reminders.sort((a, b) => a.at - b.at);
      save();
    },
    onChange(fn) { changed = fn; },
    addNote(text) { data.notes.push({ text, at: Date.now() }); save(); },
    notes: () => [...data.notes],
    removeNote: (n) => removeAt(data.notes, n),
  };
}

module.exports = { createStore };
