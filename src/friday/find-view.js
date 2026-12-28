// The popup for finding files by name, and for choosing the apps of the work mode.
const api = window.assistant;
const el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
const TITLES = { file: 'File khoja', project: 'Project khoja', diary: 'Ki ki korechi', work: 'Work mode' };
const HINTS = { file: 'File er nam likho...', project: 'Project ba folder er nam...', diary: '', work: 'App er nam likho...' };
let tab = 'file', timer = null, asked = 0, apps = null, chosen = [];
let back = 1, undoing = null, editing = false;
const typed = { project: '', diary: '', file: '', work: '' };

function toast(text, undo = null) { undoing = undo; el('undo').classList.toggle('hidden', !undo); el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; }
const empty = (text) => el('items').replaceChildren(make('li', 'empty', text));

function button(sign, label, name, fn) { const b = make('button', 'x'); putIcon(b, sign); b.title = label; b.setAttribute('aria-label', `${name}: ${label}`); b.addEventListener('click', fn); return b; }
// The name becomes a field; the ending (.pdf) stays.
function rename(li, f) {
  const dot = f.name.lastIndexOf('.'), ext = dot > 0 ? f.name.slice(dot) : '', input = make('input', 'edit');
  input.value = ext ? f.name.slice(0, -ext.length) : f.name; input.maxLength = 180; input.setAttribute('aria-label', 'Notun nam');
  editing = true; clearTimeout(timer);
  li.replaceChildren(input, make('small', '', `${ext} - Enter dile bodlabe, Esc dile thakbe`)); li.classList.add('naming');
  let over = false;
  const end = () => { if (over) return false; over = true; editing = false; return true; };
  input.addEventListener('keydown', async (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { if (end()) look(); return; }
    if (e.key !== 'Enter' || over) return;
    const r = await api.find({ do: 'rename', id: f.id, name: input.value }).catch(() => null);
    if (r?.ok || !r) { end(); await look(); toast(r ? r.say : 'Ekta jhamela hoyeche', r?.undo ? { id: f.id } : null); } else toast(r.say);
  });
  input.addEventListener('blur', () => setTimeout(() => { if (document.hasFocus() && end()) look(); }, 150));
  input.focus(); input.select();
}
function drawFiles(r) {
  if (editing) return;
  const rows = r.files.map((f) => {
    const li = make('li', 'file found'), open = make('button', 'open'), folder = make('button', 'x');
    const name = make('span', 'text', f.name);
    if (f.project || f.folder) name.prepend(icon(f.project ? 'star' : 'folder'));
    putIcon(folder, 'folder');
    open.append(name, make('small', '', f.dir));
    open.title = `${f.dir}\\${f.name}`;
    folder.title = 'Folder e dekhao'; folder.setAttribute('aria-label', `${f.name} folder e dekhao`);
    open.addEventListener('click', () => act('open', f.id));
    folder.addEventListener('click', () => act('show', f.id));
    li.append(open);
    if (tab === 'file') li.append(button('pen', 'Nam bodlao', f.name, () => rename(li, f)), button('copy', 'Onno folder e copy koro', f.name, () => act('copy', f.id)));
    li.append(folder);
    if (f.gone && tab === 'diary') { li.classList.add('off'); open.disabled = folder.disabled = true; open.lastChild.textContent = 'ekhon ar oi jaygay nei'; }
    return li;
  });
  if (tab === 'diary') {
    el('note').textContent = r.files.length || r.tasks.length ? `${r.files.length} ta file/folder khulecho, ${r.tasks.length} ta kaj shesh` : '';
    rows.unshift(...r.tasks.map((t) => { const li = make('li', 'file'); li.append(make('span', 'text', t)); li.firstChild.prepend(icon('check')); return li; }));
    if (rows.length) el('items').replaceChildren(...rows); else empty('Oi din er kichu pelam na\nWindows jegulo mone rakhe ar tumi je kaj e tik diyecho, shudhu segulo ekhane ashe.');
    return;
  }
  el('note').textContent = r.total ? `${r.total > r.files.length ? `${r.total} ta pelam, prothom ${r.files.length} ta` : `${r.total} ta pelam`}${r.reading ? ', aro khujchi...' : ''}` : '';
  if (!rows.length) { empty(r.reading ? 'Khujchi...\nProthom bar shob drive dekhte ektu shomoy lage.' : `Ei name kono ${now2()} pelam na\nNam er ektu ongsho likhe dekho.`); return; }
  const at = el('items').scrollTop;
  el('items').replaceChildren(...rows);
  el('items').scrollTop = at;
}
const now2 = () => (tab === 'project' ? 'folder' : 'file');
async function act(what, id) {
  const r = await api.find({ do: what, id }).catch(() => null);
  if (r?.none) return;
  toast(r?.say || (r ? '' : 'Eta khulte parlam na'));
}
// Asks again while the disks are still being read, so more files keep coming in.
async function look() {
  clearTimeout(timer);
  const mine = ++asked, now = tab, query = typed[tab].trim();
  if (now === 'file' && !query) { el('note').textContent = ''; empty('Nam er ektu ongsho likhlei hobe\nTomar folder ar onno drive e khujbo.'); return; }
  const r = await api.find(now === 'diary' ? { do: 'diary', back } : { do: now === 'project' ? 'folders' : 'find', query }).catch(() => null);
  if (mine !== asked || tab !== now) return;
  if (!r) { empty('Ekta jhamela hoyeche. Abar cheshta koro.'); return; }
  drawFiles(r);
  if (r.reading) timer = setTimeout(look, 900);
}
function drawWork() {
  const q = typed.work.trim().toLowerCase(), has = (a) => chosen.some((c) => c.id === a.id);
  const list = q ? (apps || []).filter((a) => a.name.toLowerCase().includes(q)).slice(0, 60) : chosen;
  el('note').textContent = q ? '' : chosen.length ? '"work mode" likhle egulo ek shathe khulbe' : '';
  el('go').disabled = !chosen.length;
  el('go').textContent = `Shob kholo${chosen.length ? ` (${chosen.length})` : ''}`;
  if (!list.length) { empty(!apps ? 'App er list anchi...' : q ? 'Ei name kono app pelam na' : 'Kaj er shomoy je app gulo lage, upore nam likhe tik dao'); return; }
  el('items').replaceChildren(...list.map((a) => {
    const on = has(a), li = make('li', 'file'), b = make('button', 'tick', on ? '✓' : '');
    b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', a.name);
    b.addEventListener('click', () => choose(a, !on));
    li.append(b, make('span', 'text', a.name));
    return li;
  }));
}
async function choose(a, on) {
  const r = await api.find({ do: 'choose', id: a.id, on }).catch(() => null);
  toast(r?.full ? 'Ar beshi app rakha jabe na' : r ? '' : 'Ekta jhamela hoyeche');
  if (r?.chosen) chosen = r.chosen;
  if (tab === 'work') drawWork();
}
async function loadWork() {
  const r = await api.find({ do: 'work' }).catch(() => null);
  if (r) ({ apps, chosen } = r); else { apps = []; toast('App er list ta ante parlam na'); }
  if (tab === 'work') drawWork();
}
const DAYS = [[0, 'Today'], [1, 'Yesterday'], [2, '2 days ago'], [3, '3 days ago']];
function drawDays() { el('days').replaceChildren(...DAYS.map(([n, label]) => { const b = make('button', '', label); b.setAttribute('aria-pressed', String(n === back)); b.addEventListener('click', () => { back = n; drawDays(); look(); }); return b; })); }
function show({ tab: next, query, back: day }) {
  clearTimeout(timer); asked++; editing = false;
  if (day !== undefined) back = day;
  tab = next; toast('');
  if (query !== undefined) typed[tab] = query;
  el('title').textContent = TITLES[tab];
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  el('input').value = typed[tab]; el('input').placeholder = HINTS[tab]; el('input').setAttribute('aria-label', HINTS[tab]);
  el('act').classList.toggle('hidden', tab !== 'work');
  el('input').parentElement.classList.toggle('hidden', tab === 'diary'); el('days').classList.toggle('hidden', tab !== 'diary'); drawDays();
  el('items').scrollTop = 0;
  if (tab === 'work') { drawWork(); loadWork(); } else look();
  el('input').focus();
}
el('input').addEventListener('input', () => {
  typed[tab] = el('input').value; toast(''); el('items').scrollTop = 0;
  if (tab === 'work') { drawWork(); return; }
  clearTimeout(timer); asked++;
  timer = setTimeout(look, 180);
});
el('undo').addEventListener('click', async () => { const u = undoing; toast(''); if (!u) return; const r = await api.find({ do: 'unname', id: u.id }).catch(() => null); await look(); toast(r?.say || 'Ferot nite parlam na'); });
el('go').addEventListener('click', async () => { el('go').disabled = true; const r = await api.find({ do: 'start' }).catch(() => null); toast(r?.say || 'Ekta jhamela hoyeche'); if (tab === 'work') drawWork(); });
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show({ tab: b.dataset.tab })));
el('close').addEventListener('click', () => api.find({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.find({ do: 'close' }); });
api.onFind(show);
api.find({ do: 'ready' }).then((s) => s && show(s));
