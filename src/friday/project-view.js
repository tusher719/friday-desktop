// The popup with the projects: their tasks, the plan, and a commit message for what changed.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'test', 'chore'];
let list = [], id = null, tab = 'todo', asked = 0, waits = {}, apps = null, editors = [], copies = null;
const mine = () => list.find((p) => p.id === id) || null;
function toast(text, undo = false) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; el('undo').classList.toggle('hidden', !undo); }
async function ask(what) {
  const r = await api.project({ id, ...what }).catch(() => null);
  if (!r?.list) { toast('Ekta jhamela hoyeche. Abar cheshta koro.'); return null; }
  list = r.list; if (id !== null && !mine()) id = null;
  draw(); toast(r.say || '');
  return r;
}
const empty = (text) => make('li', 'empty', text);
function card(p) {
  const li = make('li', 'file found'), open = make('button', 'open');
  open.append(make('b', '', p.name), make('small', '', [waits[p.id] && `${waits[p.id]} ta file commit baki`, p.day && `Shuru: ${p.day}`, p.langs].filter(Boolean).join(' | ') || (p.dir ?? 'Plan ekhono lekha nei')));
  open.addEventListener('click', () => show({ id: p.id, tab: ['commit', 'open'].includes(tab) ? tab : 'todo' }));
  li.append(open, make('span', 'count', p.left ? `${p.left} ta baki` : p.tasks.length ? 'shesh' : 'khali'));
  return li;
}
function task(t, i) {
  const li = make('li', t.done ? 'file done' : 'file'), tick = make('button', 'tick', t.done ? '✓' : ''), text = make('span', 'text', t.text), x = make('button', 'x', '×');
  tick.setAttribute('role', 'checkbox'); tick.setAttribute('aria-checked', String(t.done)); tick.setAttribute('aria-label', t.text);
  tick.addEventListener('click', () => ask({ do: 'tick', index: i, text: t.text, on: !t.done }));
  if (t.day) text.append(make('small', t.late ? 'late' : '', t.day));
  x.setAttribute('aria-label', `Muche dao: ${t.text}`); x.addEventListener('click', () => ask({ do: 'drop', index: i, text: t.text }));
  li.append(tick, text, x);
  return li;
}
// What starts with the project.
function drawOpen(p) {
  const o = p.open || {}, chosen = o.apps || [], q = el('search').value.trim().toLowerCase();
  el('editors').replaceChildren(...[...editors, { id: '', name: 'Editor chhara' }].map((e) => { const b = make('button', '', e.name); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String((o.editor || '') === e.id)); b.addEventListener('click', () => ask({ do: 'editor', text: e.id })); return b; }));
  if (document.activeElement !== el('url')) el('url').value = o.url || '';
  const rows = q ? (apps || []).filter((a) => a.name.toLowerCase().includes(q)).slice(0, 40) : chosen;
  el('items').replaceChildren(...(rows.length ? rows.map((a) => {
    const on = chosen.some((c) => c.id === a.id), li = make('li', 'file'), b = make('button', 'tick', on ? '✓' : '');
    b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', a.name); b.addEventListener('click', () => ask({ do: 'app', app: a.id, on: !on }));
    li.append(b, make('span', 'text', a.name)); return li;
  }) : [empty(q ? (apps ? 'Ei name kono app pelam na' : 'App er list anchi...') : p.dir || !o.editor ? 'Laragon er moto ar kono app lagle upore nam likho' : 'Editor e project khulte age "Plan" tab e folder ta dekhiye dao')]));
  el('go').textContent = 'Shuru koro'; el('go').disabled = !(o.editor || o.url || chosen.length);
}
function drawCopies(p) {
  const on = Boolean(p.keep);
  el('keeping').textContent = on ? '✓' : ''; el('keeping').setAttribute('aria-checked', String(on)); el('keeping').disabled = !p.dir;
  const rows = (copies || []).flatMap((f) => [make('li', 'head', f.name), ...f.versions.map((v) => { const li = make('li', 'file'), b = make('button', 'back', 'Ferot ano'); b.addEventListener('click', async () => { const r = await api.project({ do: 'back', id, text: f.name, at: v.at }).catch(() => null); toast(r?.say || 'Ekta jhamela hoyeche'); }); li.append(make('span', 'text', v.when), make('span', 'size', v.size), b); return li; })]);
  el('items').replaceChildren(...(rows.length ? rows : [empty(!p.dir ? 'Age "Plan" tab e project er folder ta dekhiye dao' : on ? 'Design file save korle tar copy ekhane jombe.\nEk file er shesh 5 ta, adha ghonta por por.' : 'On korle file nosto hole ager ta ferot pabe.\nCopy gulo ei PC te "Friday copy" folder e thakbe, mot 5 GB er moddhe.')]));
  el('folder').disabled = !rows.length;
}
async function lookCopies() { const n = id, r = await api.project({ do: 'copies', id }).catch(() => null); if (n === id && tab === 'copy') { copies = r; draw(); } }
async function lookApps() { if (apps) return; const r = await api.project({ do: 'apps' }).catch(() => null); if (r) { ({ apps, editors } = r); if (tab === 'open') draw(); } }
async function lookWaits() { const r = await api.project({ do: 'pending' }).catch(() => null); if (r) { waits = r; if (!mine()) draw(); } }
function draw() {
  const p = mine();
  el('title').textContent = p ? p.name : 'Project khata';
  el('home').classList.toggle('hidden', !p); document.querySelector('nav').classList.toggle('hidden', !p);
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  const at = p ? tab : 'list';
  el('items').classList.toggle('hidden', at === 'plan' || at === 'commit'); el('form').classList.toggle('hidden', at !== 'list' && at !== 'todo');
  el('plan').classList.toggle('hidden', at !== 'plan'); el('commit').classList.toggle('hidden', at !== 'commit'); el('act').classList.toggle('hidden', !['commit', 'open', 'copy'].includes(at));
  el('open').classList.toggle('hidden', at !== 'open'); el('keep').classList.toggle('hidden', at !== 'copy');
  el('again').classList.toggle('hidden', at !== 'commit'); el('folder').classList.toggle('hidden', at !== 'copy'); el('go').classList.toggle('hidden', at === 'copy');
  if (at === 'commit') el('go').textContent = 'Copy koro';
  if (at === 'open') drawOpen(p); if (at === 'copy') drawCopies(p);
  el('input').placeholder = p ? 'Notun kaj...' : 'Notun project er nam...'; el('input').setAttribute('aria-label', el('input').placeholder);
  if (at === 'list') el('items').replaceChildren(...(list.length ? list.map(card) : [empty('Ekhono kono project nei\nNiche nam likhe + chapo. Tarpor kaj, tarikh ar language likhe rakho, ami mone koriye debo.')]));
  if (at === 'todo') el('items').replaceChildren(...(p.tasks.length ? p.tasks.map((t, i) => [t, i]).sort((a, b) => a[0].done - b[0].done).map(([t, i]) => task(t, i)) : [empty('Ei project e ki ki korte hobe, niche ek ek kore likhe rakho')]));
  if (at === 'plan') {
    const cut = p.dir ? p.dir.lastIndexOf('\\') : -1, box = el('place');
    box.querySelector('b').textContent = p.dir ? p.dir.slice(cut + 1) || p.dir : 'Folder'; box.querySelector('small').textContent = p.dir ? p.dir.slice(0, cut) : 'commit er jonno'; box.title = p.dir || '';
    el('pick').textContent = p.dir ? 'Bodlao' : 'Folder bacho';
    if (document.activeElement !== el('start')) el('start').value = p.day; if (document.activeElement !== el('langs')) el('langs').value = p.langs;
  }
}
// The commit message, made anew each time it is asked for.
function drawTypes(now) {
  el('types').replaceChildren(...TYPES.map((t) => {
    const b = make('button', '', t); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(t === now));
    b.addEventListener('click', () => { el('message').value = el('message').value.replace(/^[a-z]+(?=[(:])/, t); drawTypes(t); });
    return b;
  }));
}
async function write() {
  const n = ++asked; el('go').disabled = true; el('message').value = ''; el('types').replaceChildren(); el('about').textContent = 'Code er bodol dekhchi...';
  const r = await api.project({ do: 'commit', id }).catch(() => null);
  if (n !== asked || tab !== 'commit') return;
  el('message').classList.toggle('hidden', !r || Boolean(r.why));
  if (!r || r.why) { el('about').textContent = r?.why || 'Ekta jhamela hoyeche. Abar cheshta koro.'; return; }
  drawTypes(r.type);
  el('message').value = `${r.type}${r.scope ? `(${r.scope})` : ''}: ${r.subject}${r.body ? `\n\n${r.body}` : ''}`;
  el('about').textContent = `${r.count} ta ${r.staged ? 'stage kora ' : ''}file dekhe likhechi. Ki bodleche seta bujhi, keno bodleche seta dorkar hole tumi likhe dio.`;
  el('go').disabled = false;
}
function show(what) { asked++; ({ id = null, tab = 'todo' } = what || {}); toast(''); copies = null; el('search').value = ''; draw(); if (!mine()) lookWaits(); if (mine() && tab === 'commit') write(); if (mine() && tab === 'open') lookApps(); if (mine() && tab === 'copy') lookCopies(); if (!el('form').classList.contains('hidden')) el('input').focus(); }
async function leave() { if (tab === 'open' && mine() && el('url').value.trim() !== (mine().open?.url || '')) await ask({ do: 'url', text: el('url').value }); for (const [field, was] of [['start', 'day'], ['langs', 'langs']]) if (tab === 'plan' && mine() && el(field).value.trim() !== mine()[was]) await ask({ do: field, text: el(field).value }); }

for (const [field, was] of [['start', 'day'], ['langs', 'langs']]) {
  el(field).addEventListener('change', () => { if (mine() && el(field).value.trim() !== mine()[was]) ask({ do: field, text: el(field).value }); });
  el(field).addEventListener('keydown', (e) => { if (e.key === 'Enter') el(field).blur(); });
}
el('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = el('input').value.trim(); if (!text) return;
  const fresh = !mine(), r = await ask({ do: fresh ? 'add' : 'task', text });
  if (!r?.ok) return;
  el('input').value = ''; if (fresh) show({ id: r.made, tab: 'todo' });
});
el('pick').addEventListener('click', () => ask({ do: 'dir' }));
el('remove').addEventListener('click', async () => { const name = mine().name, r = await ask({ do: 'remove' }); if (r?.ok) { show(null); toast(`"${name}" khata theke muchlam. Project er folder jemon chilo temon-i ache.`, true); } });
el('undo').addEventListener('click', async () => { const r = await ask({ do: 'undo' }); if (r?.made) show({ id: r.made, tab: 'todo' }); });
el('again').addEventListener('click', write);
el('url').addEventListener('change', () => { if (mine()) ask({ do: 'url', text: el('url').value }); });
el('url').addEventListener('keydown', (e) => { if (e.key === 'Enter') el('url').blur(); });
el('search').addEventListener('input', () => draw());
el('keeping').addEventListener('click', async () => { await ask({ do: 'keep', on: !mine().keep }); lookCopies(); });
el('folder').addEventListener('click', () => api.project({ do: 'copies-folder', id }));
el('go').addEventListener('click', async () => { if (tab === 'open') { el('go').disabled = true; toast('Khulchi...'); const r = await api.project({ do: 'go', id }).catch(() => null); draw(); toast(r?.say || 'Ekta jhamela hoyeche'); return; } if (await api.project({ do: 'copy', text: el('message').value })) toast('Copy korlam. Commit er jaygay Ctrl+V dao.'); });
el('home').addEventListener('click', () => show(null));
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show({ id, tab: b.dataset.tab })));
el('close').addEventListener('click', async () => { await leave(); api.project({ do: 'close' }); });
document.addEventListener('keydown', async (e) => { if (e.key === 'Escape') { await leave(); api.project({ do: 'close' }); } });
api.onProject(async (what) => { await ask({ do: 'look' }); show(what); });
api.project({ do: 'ready' }).then(async (what) => { await ask({ do: 'look' }); show(what); });
