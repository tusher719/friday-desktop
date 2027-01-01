// Tasks, reminders, notes, friendship, achievements, birthday, clothes and settings in one file, and back again.
// Bringing back only adds the items that are missing; clothes and settings are taken over when the user says so.
const { nextTime } = require('./when');
const { known } = require('./themes');
const APP = 'Friday', MOST = 20000;

const SWITCHES = ['walk', 'onTop', 'react', 'aside', 'talk', 'brief', 'pet', 'arrived', 'clips', 'notice', 'festive', 'project', 'render', 'times', 'series'], LOOKS = ['chibi', '3d', '2d'];
// What of the settings goes along: not where she stood, that belongs to this PC's screens.
const chosen = (s) => Object.fromEntries([...SWITCHES, 'look', 'theme', 'size', 'breakEvery'].filter((k) => s[k] !== undefined).map((k) => [k, s[k]]));

function pack(store, now, friend = null, settings = null) {
  return JSON.stringify({ app: APP, version: 2, saved: new Date(now).toISOString(), todos: store.items('todos'), reminders: store.items('reminders').filter((r) => !r.timer), notes: store.items('notes'), projects: store.get('projects') || [], trophies: store.get('trophies'), birthday: store.get('birthday'), ...(friend ? { friend: { points: friend.points, outfit: friend.outfit } } : {}), ...(settings ? { settings: chosen(settings) } : {}) }, null, 2);
}
const whole = (n, from, to) => Number.isInteger(n) && n >= from && n <= to;
const goodRepeat = (r) => r === undefined || r === 'day' || r === 'week' || (Number.isFinite(r) && r >= 60e3)
  || (r !== null && typeof r === 'object' && (r.every === undefined ? whole(r.days, 1, 400) : Number.isFinite(r.every) && r.every >= 60e3 && whole(r.from, 0, 1440) && whole(r.to, r.from, 2880)));

// Only what Friday understands is taken out of the file; it may have been changed by hand. Null when it is no backup.
function unpack(json) {
  let d;
  try { d = JSON.parse(String(json).replace(/^\uFEFF/, '')); } catch { return null; }
  if (!d || d.app !== APP || !['todos', 'reminders', 'notes'].every((k) => Array.isArray(d[k]))) return null;
  const take = (list, good, make) => list.slice(0, MOST).filter((x) => x && typeof x.text === 'string' && x.text.trim() && good(x)).map((x) => ({ text: x.text.slice(0, 5000), ...make(x) }));
  const f = d.friend, s = d.settings;
  const settings = s && typeof s === 'object' ? Object.fromEntries(Object.entries(chosen(s)).filter(([k, v]) => (SWITCHES.includes(k) ? typeof v === 'boolean' : k === 'look' ? LOOKS.includes(v) : k === 'theme' ? known(v) : k === 'size' ? Number.isFinite(v) : whole(v, 0, 1440)))) : null;
  const b = d.birthday, counts = d.trophies && typeof d.trophies === 'object' ? Object.entries(d.trophies).filter(([, n]) => whole(n, 1, 1e6)) : [];
  const at = (x) => (Number.isFinite(x.at) ? { at: x.at } : {});
  return {
    todos: take(d.todos, () => true, (x) => ({ done: Boolean(x.done), ...at(x), ...(x.counted || x.done ? { counted: true } : {}), ...(/^\d{4}-\d\d-\d\d$/.test(x.due) ? { due: x.due } : {}) })),
    reminders: take(d.reminders, (x) => Number.isFinite(x.at) && Math.abs(x.at) < 8e15 && goodRepeat(x.repeat), (x) => ({ at: x.at, ...(x.repeat ? { repeat: x.repeat } : {}) })),
    notes: take(d.notes, () => true, at),
    projects: goodProjects(d.projects),
    points: Number.isFinite(f?.points) ? Math.min(1e6, Math.max(0, Math.round(f.points))) : 0,
    outfit: typeof f?.outfit === 'string' ? f.outfit : null,
    settings,
    trophies: Object.fromEntries(counts),
    birthday: whole(b?.month, 1, 12) && whole(b?.day, 1, new Date(2024, b.month, 0).getDate()) ? { day: b.day, month: b.month } : null,
  };
}

const goodDay = (x) => (typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) ? x : null);
const str = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
const goodOpen = (o) => ({ editor: str(o.editor, 20), url: /^https?:\/\//i.test(o.url) ? str(o.url, 500) : '', apps: (Array.isArray(o.apps) ? o.apps : []).filter((a) => a && str(a.id, 300) && str(a.name, 100)).slice(0, 8).map((a) => ({ id: str(a.id, 300), name: str(a.name, 100) })) });
const goodProjects = (list) => (Array.isArray(list) ? list : []).slice(0, 200).filter((p) => typeof p?.name === 'string' && p.name.trim()).map((p) => ({
  name: p.name.trim().slice(0, 60), dir: typeof p.dir === 'string' && /^[a-z]:\\/i.test(p.dir) ? p.dir : null, langs: typeof p.langs === 'string' ? p.langs.slice(0, 100) : '', start: goodDay(p.start), ...(p.open && typeof p.open === 'object' ? { open: goodOpen(p.open) } : {}),
  tasks: (Array.isArray(p.tasks) ? p.tasks : []).slice(0, 500).filter((t) => typeof t?.text === 'string' && t.text.trim()).map((t) => ({ text: t.text.slice(0, 500), done: Boolean(t.done), ...(goodDay(t.due) ? { due: t.due } : {}) })),
}));
// Returns how many of each were new. A single reminder whose time is over is not brought back.
function bring(store, data, now) {
  const same = {
    todos: (x) => JSON.stringify([x.text, x.due || '']), notes: (x) => x.text,
    reminders: (x) => { const d = new Date(x.at); return JSON.stringify([x.text, x.repeat || '', x.repeat ? (typeof x.repeat === 'number' ? '' : `${d.getHours()}:${d.getMinutes()}`) : x.at]); },
  };
  const fresh = {};
  for (const name of ['todos', 'reminders', 'notes']) {
    const have = new Set(store.items(name).map(same[name]));
    fresh[name] = data[name].filter((x) => { const k = same[name](x); if (have.has(k) || (name === 'reminders' && x.at <= now && !x.repeat)) return false; have.add(k); return true; })
      .map((x) => (name === 'reminders' && x.at <= now ? { ...x, at: nextTime(x.at, x.repeat, now) } : x));
  }
  const count = { todos: fresh.todos.length, reminders: fresh.reminders.length, notes: fresh.notes.length };
  if (count.todos + count.reminders + count.notes) store.addAll(fresh);
  // A project that is here already stays as it is.
  const books = store.get('projects') || [], names = new Set(books.map((p) => p.name.toLowerCase())), more = (data.projects || []).filter((p) => !names.has(p.name.toLowerCase()) && names.add(p.name.toLowerCase()));
  let id = Math.max(0, ...books.map((p) => p.id));
  if (more.length) { store.set('projects', [...books, ...more.map((p) => ({ id: ++id, ...p }))]); count.projects = more.length; }
  return count;
}
const say = (c) => [c.todos && `${c.todos} task${c.todos === 1 ? '' : 's'}`, c.reminders && `${c.reminders} reminder${c.reminders === 1 ? '' : 's'}`, c.notes && `${c.notes} note${c.notes === 1 ? '' : 's'}`, c.projects && `${c.projects} project${c.projects === 1 ? '' : 's'}`].filter(Boolean).join(', ');
// The settings of the backup that are not so here now.
const other = (data, settings) => Object.fromEntries(Object.entries(data.settings || {}).filter(([k, v]) => settings[k] !== v));
module.exports = { other, pack, unpack, bring, say };
