// The project book: what is to be done in each project, when it begins and with which languages.
// She tells it on its day, and when the user opens that project in an editor.
const path = require('path');
const { keyOf, sayDue, findDue } = require('./due');

const AGAIN = 4 * 3600e3; // the same project is not told more often
const MOST = 200;
const clean = (text, most) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const same = (a, b) => a.toLowerCase().replace(/[\s_-]+/g, '') === b.toLowerCase().replace(/[\s_-]+/g, '');
const cut = (text, n = 40) => (text.length > n ? `${text.slice(0, n - 1).trimEnd()}...` : text);

// Does the title of an editor's window belong to the project? "main.js - website - Visual Studio Code"
function fits(title, project) {
  const low = title.toLowerCase(), dir = project.dir?.toLowerCase().replace(/\\+$/, '');
  if (dir && low.includes(`${dir}\\`)) return true;
  const names = [project.name, ...(dir ? [path.win32.basename(dir)] : [])].filter((n) => n.length > 1);
  const parts = title.split(/\s[-–—|]\s/).map((p) => p.replace(/^[●•*\s]+|\s*(?:\((?:workspace|running|debugging)\)|\[[^\]]*\]|\*|@ .*)\s*$/gi, '').trim());
  return parts.some((p) => p && names.some((n) => same(p, n) || same(p.replace(/\.[a-z0-9]{1,10}$/i, ''), n)));
}

function createProjects(store) {
  const all = () => store.get('projects') || [], save = (list) => store.set('projects', list);
  const told = new Map(); // project -> when she last told it
  let near = null, seen = 0, last = null, gone = null;
  const change = (id, fn) => { const list = all(), p = list.find((x) => x.id === id); if (!p) return null; const r = fn(p); if (r !== false) save(list); return r === false ? null : p; };
  const left = (p) => p.tasks.filter((t) => !t.done);
  const mine = {
    all, left,
    get: (id) => all().find((p) => p.id === id) || null,
    find: (name) => all().find((p) => same(p.name, name) || (p.dir && same(path.win32.basename(p.dir), name))) || null,
    add(name) {
      name = clean(name, 60);
      if (!name) return null;
      const list = all(), known = mine.find(name);
      if (known) return known;
      if (list.length >= MOST) return null;
      const p = { id: Math.max(0, ...list.map((x) => x.id)) + 1, name, dir: null, langs: '', start: null, tasks: [] };
      save([...list, p]);
      return p;
    },
    remove(id) { const list = all(), i = list.findIndex((p) => p.id === id); if (i < 0) return null; [gone] = list.splice(i, 1); gone = { p: gone, i }; save(list); return gone.p; },
    undo() { if (!gone) return null; const list = all(), { p, i } = gone; gone = null; if (list.some((x) => x.id === p.id)) return null; list.splice(i, 0, p); save(list); return p; },
    setDir: (id, dir) => change(id, (p) => { p.dir = dir; }),
    setLangs: (id, text) => change(id, (p) => { p.langs = clean(text, 100); }),
    // An empty text takes the day away; a text without a day changes nothing.
    setStart: (id, text, now) => change(id, (p) => { const due = clean(text, 60) ? findDue(clean(text, 60), now).due : null; if (due === undefined) return false; p.start = due; delete p.told; }),
    setDay: (id, key) => change(id, (p) => { p.start = key; delete p.told; }),
    // What is started with it: { editor, url, apps: [{ id, name }] }
    setOpen: (id, what) => change(id, (p) => { p.open = { ...p.open, ...what }; }),
    setKeep: (id, on) => change(id, (p) => { p.keep = Boolean(on); }),
    addTask(id, text, now) {
      const found = findDue(clean(text, 500), now);
      if (!found.text) return null;
      return change(id, (p) => { if (p.tasks.length >= 500) return false; p.tasks.push({ text: found.text, done: false, ...(found.due ? { due: found.due } : {}) }); });
    },
    // `text` makes sure that it is still the task the user saw.
    tick: (id, i, on, text) => change(id, (p) => { const t = p.tasks[i]; if (!t || t.text !== text) return false; t.done = on; }),
    dropTask: (id, i, text) => change(id, (p) => { if (p.tasks[i]?.text !== text) return false; p.tasks.splice(i, 1); }),
    // What has its day today, or had it while the PC was off. Each is told once.
    due(now) {
      const today = keyOf(new Date(now)), list = all(), out = [];
      for (const p of list) {
        const using = p.langs ? ` (with ${p.langs})` : '';
        if (p.start && p.start <= today && p.told !== p.start) { p.told = p.start; out.push(p.start === today ? `${p.name} project: planned to start today${using}` : `${p.name} project: start was planned for ${sayDue(p.start, now)}${using}`); }
        const tasks = p.tasks.filter((t) => t.due && !t.done && t.due <= today && t.told !== t.due);
        tasks.forEach((t) => { t.told = t.due; });
        if (tasks.length) out.push(`${p.name}: ${tasks.slice(0, 3).map((t) => cut(t.text)).join(', ')}${tasks.length > 3 ? ` and ${tasks.length - 3} more` : ''}`);
      }
      if (out.length) save(list);
      return out;
    },
    which: (title) => (title ? all().find((x) => fits(title, x)) || null : null),
    // Fed with the title of the editor in front, or null. Returns what to say once the user stays in a project.
    working(title, now) {
      const p = title ? all().find((x) => fits(title, x)) : null;
      if (p?.id !== near) { near = p?.id ?? null; seen = 0; }
      if (!p) return null;
      last = p.id;
      if (++seen < 4 || now - (told.get(p.id) ?? -Infinity) < AGAIN) return null;
      const todo = left(p).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1), today = keyOf(new Date(now));
      if (!todo.length && !p.langs && !(p.start > today)) return null;
      told.set(p.id, now);
// Three short lines: more does not fit above her head.
      const next = todo[0], day = p.start > today ? `starts ${sayDue(p.start, now)}` : '';
      return [todo.length ? `${cut(p.name, 18)}: ${todo.length} task${todo.length === 1 ? '' : 's'} left` : `Working on ${cut(p.name, 24)}!`, next && cut(`${cut(next.text, 22)}${next.due ? ` (${sayDue(next.due, now)})` : ''}${todo.length > 1 ? ' ...' : ''}`, 36), cut([p.langs && `with ${cut(p.langs, 22)}`, day].filter(Boolean).join(', '), 36)].filter(Boolean).join('\n');
    },
    last: () => mine.get(last),
  };
  return mine;
}
module.exports = { createProjects, fits };
