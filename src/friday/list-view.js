// The popup with the tasks, reminders and notes. What is in them is kept by main.js.
const api = window.assistant;
const el = (id) => document.getElementById(id);
const TITLES = { today: 'Today', todo: 'Task list', reminder: 'Reminders', note: 'Notes' };
const HINTS = { today: 'New task...', todo: 'New task, or "shop tomorrow"', reminder: 'drink water in 10 minutes', note: 'New note...' };
const EMPTY = { todo: 'No tasks\nType below and press Enter.', reminder: 'No reminders\nType below: "meeting tomorrow at 5 pm"', note: 'No notes\nType below and press Enter.' };
let tab = 'todo';
let lists = { todo: [], reminder: [], note: [] };
let today = null; // the reminders and tasks of today, with their places in `lists`
let toastTimer;
let editing = null; // the box in which an item is being rewritten; nothing is drawn anew meanwhile

function make(tag, name, text) { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; }
function row(item, i, kind = tab) {
  const li = make('li', item.done ? 'done' : ''), text = make('span', 'text', item.text), pen = make('button', 'pen'), x = make('button', 'x', '×'), skip = tab === 'today' && item.again;
  putIcon(pen, 'pen');
  if (kind === 'todo') {
    const tick = make('button', 'tick', item.done ? '✓' : '');
    tick.setAttribute('role', 'checkbox'); tick.setAttribute('aria-checked', String(Boolean(item.done))); tick.setAttribute('aria-label', item.text);
    tick.addEventListener('click', () => send({ kind, do: 'tick', index: i, text: item.text, done: !item.done }));
    li.append(tick);
  }
  if (tab !== 'today') li.append(make('span', 'n', i + 1));
  if (item.when) { const when = make('small', item.late ? 'late' : '', item.when); if (item.ends) { when.dataset.ends = item.ends; when.dataset.when = item.when; } text.prepend(when); }
  pen.setAttribute('aria-label', `Edit: ${item.text}`); pen.title = 'Edit';
  pen.addEventListener('click', () => edit(li, text, item, i, kind));
  x.title = skip ? 'Skip today only' : 'Delete';
  x.setAttribute('aria-label', `${x.title}: ${item.text}`);
  x.addEventListener('click', () => send({ kind, do: skip ? 'skip' : 'remove', index: i, text: item.text }));
  li.append(text, ...(item.ends ? [] : [pen]), x);
  return li;
}
// Enter keeps the new words, and so does a click elsewhere; Esc leaves everything as it was.
function edit(li, words, item, index, kind) {
  const box = make('textarea', 'edit'), hold = make('div', 'text');
  box.value = item.text; box.rows = 1; box.maxLength = 500; box.setAttribute('aria-label', 'New text');
  const end = (keep) => {
    if (editing !== box) return;
    editing = null;
    const next = box.value.trim();
    if (keep && next && next !== item.text) send({ kind, do: 'edit', index, text: item.text, next }).finally(() => draw()); else draw();
  };
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); end(false); } else if (e.key === 'Enter' && !e.isComposing && !(e.shiftKey && kind === 'note')) { e.preventDefault(); end(true); }
  });
  box.addEventListener('blur', () => { if (document.hasFocus()) end(true); }); // not when another program is only looked at
  hold.append(box);
  if (kind === 'reminder') hold.append(make('small', '', 'To change the time: "... tomorrow at 5 pm"'));
  if (kind === 'todo') hold.append(make('small', '', `To set a date: "... tomorrow"${item.when ? ', to remove it: "no date"' : ''}`));
  words.replaceWith(hold);
  li.classList.add('editing');
  box.finish = end;
  editing = box;
  box.focus(); box.select();
}
// Today: her greeting, then the reminders until midnight and the tasks still open.
function head(sign, title) { const li = make('li', 'head', title); li.prepend(icon(sign)); return li; }
function todayRows() {
  const first = make('li', 'hello', today.hello), part = (sign, title, kind) => (today[kind].length ? [head(sign, title), ...today[kind].map((r) => row(r, r.index, kind))] : []);
  first.append(make('small', '', today.date));
  const rows = [...part('clock', 'Reminders', 'reminder'), ...part('check', 'Tasks left', 'todo')];
  return [first, ...(rows.length ? rows : [make('li', 'empty', 'No reminders or tasks left for today')])];
}
function draw(fresh = false) {
  if (editing) return; // drawn when that is finished
  const list = tab === 'today' ? [] : lists[tab], done = lists.todo.filter((t) => t.done).length;
  el('title').textContent = TITLES[tab];
  document.querySelectorAll('nav button').forEach((b) => {
    const kind = b.dataset.tab, n = kind === 'today' ? today.reminder.length + today.todo.length : kind === 'todo' ? lists.todo.length - done : lists[kind].length;
    b.setAttribute('aria-selected', String(kind === tab));
    b.querySelector('b').textContent = n || '';
  });
  const at = el('items').scrollTop;
  el('items').replaceChildren(...(tab === 'today' ? todayRows() : list.length ? list.map((r, i) => row(r, i)) : [make('li', 'empty', EMPTY[tab])]));
  el('items').scrollTop = at;
  countDown();
  if (fresh && list.length) { const last = el('items').lastChild; last.classList.add('new'); last.scrollIntoView({ block: 'nearest' }); }
  el('bar').classList.toggle('hidden', tab !== 'todo' || !list.length);
  el('bar').firstElementChild.style.width = `${lists.todo.length ? done / lists.todo.length * 100 : 0}%`;
  el('foot').classList.toggle('hidden', tab !== 'todo' || !done);
  el('foot').firstElementChild.textContent = `${done} / ${lists.todo.length} done`;
  el('input').placeholder = HINTS[tab];
  el('input').setAttribute('aria-label', HINTS[tab]);
}
// Running timers show the time that is left.
function countDown() {
  document.querySelectorAll('[data-ends]').forEach((e) => {
    const s = Math.max(0, Math.ceil((e.dataset.ends - Date.now()) / 1000)), two = (n) => String(n).padStart(2, '0'), h = Math.floor(s / 3600);
    e.textContent = `${e.dataset.when} · ${h ? `${h}:` : ''}${h ? two(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)}:${two(s % 60)} left`;
  });
}
setInterval(countDown, 1000);
function toast(text, undo) {
  clearTimeout(toastTimer);
  el('toast').firstElementChild.textContent = text;
  el('toast').lastElementChild.classList.toggle('hidden', !undo);
  el('toast').classList.remove('hidden');
  toastTimer = setTimeout(() => el('toast').classList.add('hidden'), 7000);
}
async function send(what) {
  const r = await api.list({ kind: tab, ...what });
  if (r?.say) toast(r.say, r.undo); else if (what.do === 'undo' || r?.ok) el('toast').classList.add('hidden');
  return r;
}
function show(next) { editing?.finish(true); tab = next; el('toast').classList.add('hidden'); draw(); }
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => { show(b.dataset.tab); el('input').focus(); }));
el('toast').lastElementChild.addEventListener('click', () => send({ do: 'undo' }));
el('foot').lastElementChild.addEventListener('click', () => send({ do: 'clear' }));
el('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = el('input').value.trim();
  if (text && (await send({ ...(tab === 'today' ? { kind: 'todo' } : {}), do: 'add', text }))?.ok) el('input').value = '';
});
el('close').addEventListener('click', () => api.list({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.list({ do: 'close' }); });
api.onList((d) => {
  const now = d.tab || tab, more = now !== 'today' && d.lists[now].length > lists[now].length;
  lists = d.lists;
  today = d.today;
  if (d.tab && d.tab !== tab) show(d.tab);
  draw(more);
  if (d.tab && !d.quiet) el('input').focus();
});
api.list({ do: 'ready' });
