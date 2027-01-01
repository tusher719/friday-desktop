// The popup that shows big files and twins. Only ticked files go, and only to the Recycle Bin.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
let drives = [], found = null, tab = 'big', busy = false, drive = null, sure = false;
const on = new Set();
const size = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`);
function toast(text) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; }
const rows = () => (found ? (tab === 'big' ? found.big : found.twice.flat()) : []);
function row(f) {
  const li = make('li', 'file found'), tick = make('button', 'tick', on.has(f.id) ? '✓' : ''), open = make('button', 'open');
  tick.setAttribute('role', 'checkbox'); tick.setAttribute('aria-checked', String(on.has(f.id))); tick.setAttribute('aria-label', f.name);
  tick.addEventListener('click', () => { if (busy) return; if (!on.delete(f.id)) on.add(f.id); sure = false; draw(); });
  open.append(make('span', 'text', f.name), make('small', '', f.dir)); open.title = `${f.dir}\\${f.name}\nShow in folder`; open.addEventListener('click', () => api.space({ do: 'show', id: f.id }));
  li.append(tick, open, make('span', 'size', f.size));
  return li;
}
function draw() {
  el('drives').replaceChildren(...drives.map((d) => { const b = make('button', d.part > 0.9 ? 'full' : ''), p = document.createElement('progress'); p.value = d.part; b.append(make('b', '', `${d.id}:`), `${d.free}`, p); b.title = `${d.free} free`; b.disabled = busy; b.setAttribute('aria-pressed', String(d.id === drive)); b.addEventListener('click', () => scan(d.id)); return b; }));
  document.querySelector('nav').classList.toggle('hidden', !found); el('act').classList.toggle('hidden', !found);
  document.querySelectorAll('nav button').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); if (found) b.textContent = b.dataset.tab === 'big' ? `Big files (${found.big.length})` : `Duplicates (${found.twice.length})`; });
  const at = el('items').scrollTop, list = rows(), picked = list.filter((f) => on.has(f.id));
  if (!found) { if (!busy) el('items').replaceChildren(make('li', 'empty', 'Which drive? Choose one above.\nI list big and duplicate files. I delete nothing unless you tick it.')); }
  else if (!list.length) el('items').replaceChildren(make('li', 'empty', tab === 'big' ? 'No files larger than 100 MB' : 'No duplicate files'));
  else el('items').replaceChildren(...(tab === 'big' ? list.map(row) : found.twice.flatMap((g) => [make('li', 'head', `${g.length} identical files, ${g[0].size} each`), ...g.map(row)])));
  el('items').scrollTop = at;
  if (found && !busy) el('note').textContent = tab === 'big' ? 'Click a name to open its folder' : 'I always keep at least one of each group';
  el('extra').classList.toggle('hidden', tab !== 'twice' || !list.length); el('extra').disabled = busy;
  el('go').disabled = busy || !picked.length;
  el('go').textContent = !picked.length ? 'Move to bin' : sure ? `Sure? ${picked.length} file${picked.length === 1 ? '' : 's'}` : `Move to bin (${size(picked.reduce((n, f) => n + f.bytes, 0))})`;
}
async function look() { const r = await api.space({ do: 'drives' }).catch(() => null); drives = r?.drives || []; if (r?.found) { found = r.found; drive = found.drive; } draw(); }
async function scan(id) {
  if (busy) return;
  busy = true; drive = id; found = null; on.clear(); sure = false; toast(''); draw(); el('items').replaceChildren(make('li', 'empty', 'Searching...\nA big drive can take a few minutes. Close the popup to stop.')); el('note').textContent = '';
  const r = await api.space({ do: 'scan', drive: id }).catch(() => null);
  busy = false; found = r; draw(); if (!r) toast('I could not read this drive');
}
el('go').addEventListener('click', async () => {
  const ids = rows().filter((f) => on.has(f.id)).map((f) => f.id);
  if (!sure) { sure = true; draw(); return; }
  sure = false; busy = true; draw();
  const r = await api.space({ do: 'trash', ids }).catch(() => null);
  busy = false; on.clear(); if (r) found = r;
  await look();
  toast(r ? `${r.gone} file${r.gone === 1 ? '' : 's'} (${r.size}) moved to the Recycle Bin${r.kept ? `\n${r.kept} kept: open, changed, or the last copy.` : ''}${r.gone ? '\nEmpty the bin to free up the space.' : ''}` : 'Something went wrong. Please try again.');
});
el('extra').addEventListener('click', () => { on.clear(); for (const g of found.twice) g.slice(1).forEach((f) => on.add(f.id)); sure = false; draw(); });
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => { if (busy) return; tab = b.dataset.tab; on.clear(); sure = false; toast(''); el('items').scrollTop = 0; draw(); }));
el('close').addEventListener('click', () => api.space({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.space({ do: 'close' }); });
api.onSpace((t) => { if (!t) { if (!busy) look(); } else if (busy) el('note').textContent = t.step === 'look' ? `${t.n} files checked...` : t.step === 'sort' ? `Comparing files of the same size: ${t.n} / ${t.of}` : `Matching identical files: ${t.n} / ${t.of}`; });
api.space({ do: 'ready' }).then(look);
