// The popup with the time per program and per project.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
const DAYS = ['Today', 'Yesterday', '7 days'];
let tab = 'apps', day = 0, asked = 0, sure = false;
async function look() {
  const n = ++asked, r = await api.time({ do: 'look', tab, days: day }).catch(() => null);
  if (n !== asked) return;
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  el('days').replaceChildren(...DAYS.map((label, i) => { const b = make('button', '', label); b.setAttribute('aria-pressed', String(i === day)); b.addEventListener('click', () => { day = i; look(); }); return b; }));
  el('note').textContent = r?.list.length ? `Total ${r.all}` : '';
  el('clear').textContent = sure ? 'Really delete?' : 'Delete all';
  const at = el('items').scrollTop;
  el('items').replaceChildren(...(r?.list.length ? r.list.map((x) => { const li = make('li', 'bar'), row = make('div', ''), p = document.createElement('progress'); p.value = x.ms / r.list[0].ms; row.append(make('b', '', x.name), make('span', '', x.say)); li.append(row, p); return li; }) : [make('li', 'empty', !r ? 'Something went wrong' : !r.on ? 'Time tracking is off.\nTurn it on in Menu > Settings.' : tab === 'projects' ? 'Nothing here yet.\nOpen a project from the project book in an editor, and its time adds up here.' : 'Nothing here yet.\nKeep working, I am counting.')]));
  el('items').scrollTop = at;
}
el('clear').addEventListener('click', async () => { if (sure) await api.time({ do: 'clear' }); sure = !sure; look(); });
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; sure = false; look(); }));
el('close').addEventListener('click', () => api.time({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.time({ do: 'close' }); });
const show = (what) => { tab = what?.tab || tab; look(); };
api.onTime(show); setInterval(look, 30000);
api.time({ do: 'ready' }).then(show);
