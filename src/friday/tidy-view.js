// The popup that shows which files would go where. Nothing moves before the button is pressed.
const undone = ({ back, gone, left, more }) => `${back} file${back === 1 ? '' : 's'} put back${gone ? `\n${gone} not in the folders any more, maybe you moved them.` : ''}${left ? `\n${left} could not be put back (open, or the name is taken). Ask me again later.` : ''}${more ? `\nI tidied ${more} more time${more === 1 ? '' : 's'} before this, and that can be undone too.` : ''}`;
if (typeof module !== 'undefined') module.exports = { undone };
else {
  const api = window.assistant;
  const el = (id) => document.getElementById(id);
  const TITLES = { downloads: 'Tidy downloads', desktop: 'Tidy desktop', folder: 'Tidy a folder' };
  let where = 'downloads', files = [], back = 0, times = 0, busy = false, dir = null, project = false, missing = false;
  const off = new Set(); // names the user wants to leave where they are

  const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
  function tick(on, name, fn) {
    const b = make('button', 'tick', on ? '✓' : '');
    b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', name);
    b.addEventListener('click', () => { if (!busy) { fn(); draw(); } });
    return b;
  }
  // The picked folder: its name, where it is, and the button for another one.
  function drawPlace() {
    const cut = dir ? dir.replace(/\\+$/, '').lastIndexOf('\\') : -1, b = el('place').querySelector('b'), small = el('place').querySelector('small');
    el('place').classList.toggle('hidden', where !== 'folder'); el('note').classList.toggle('hidden', where !== 'folder' || !project || !files.length);
    b.textContent = dir ? dir.slice(cut + 1) || dir : 'Which folder?'; small.textContent = dir ? dir.slice(0, Math.max(cut, 0)) : 'Any one'; el('place').title = dir || '';
    el('pick').textContent = dir ? 'Change' : 'Choose folder'; el('pick').disabled = busy;
  }
  function draw() {
    drawPlace();
    el('title').textContent = TITLES[where];
    document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === where)));
    const rows = [];
    for (const folder of new Set(files.map((f) => f.folder))) {
      const mine = files.filter((f) => f.folder === folder), all = mine.every((f) => !off.has(f.name)), head = make('li', 'group');
      const name = make('span', 'text', `${folder} (${mine.length})`);
      name.prepend(icon('folder'));
      head.append(tick(all, `All ${folder}`, () => mine.forEach((f) => (all ? off.add(f.name) : off.delete(f.name)))), name);
      rows.push(head);
      for (const f of mine) {
        const on = !off.has(f.name), li = make('li', on ? 'file' : 'file off');
        li.append(tick(on, f.name, () => (on ? off.add(f.name) : off.delete(f.name))), make('span', 'text', f.name));
        rows.push(li);
      }
    }
    const at = el('items').scrollTop;
    el('items').replaceChildren(...(rows.length ? rows : [make('li', 'empty', where === 'folder' && !dir ? 'Press "Choose folder" above to pick a folder.\nI show you the list first and move nothing until you say so.' : missing ? 'I cannot find the folder right now.\nIt may be deleted, or its drive is unplugged.' : 'No files to move\nI do not touch shortcuts, folders and other kinds of files.')]));
    el('items').scrollTop = at;
    const n = files.filter((f) => !off.has(f.name)).length;
    el('go').textContent = `Tidy${n ? ` (${n})` : ''}`;
    el('go').disabled = busy || !n;
    el('back').textContent = `Undo${times > 1 ? ` (${times} times)` : ''}`;
    el('back').classList.toggle('hidden', !back);
    el('back').disabled = busy;
  }
  function toast(text) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text; }
  async function look() {
    const asked = where, r = await api.tidy({ do: 'look', where }).catch(() => null);
    if (asked !== where) return;
    files = r?.files || []; back = r?.back || 0; times = r?.times || 0; dir = r?.dir || null; project = Boolean(r?.project); missing = Boolean(r?.missing);
    if (!r) toast('I could not open the folder');
    draw();
  }
  function show(next) { if (busy) return; where = next; files = []; back = 0; dir = null; project = missing = false; off.clear(); toast(''); look(); }
  async function work(what, say) {
    if (busy) return;
    busy = true; draw();
    const r = await api.tidy({ where, ...what }).catch(() => null);
    busy = false;
    toast(r ? say(r) : 'Something went wrong. Please try again.');
    await look();
  }
  el('go').addEventListener('click', () => work({ do: 'run', names: files.filter((f) => !off.has(f.name)).map((f) => f.name) }, ({ moved, failed }) => `${moved} file${moved === 1 ? '' : 's'} tidied${failed.length ? `\nCould not move these, they may be open: ${failed.slice(0, 4).join(', ')}` : ''}`));
  el('back').addEventListener('click', () => work({ do: 'undo' }, undone));
  document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  el('pick').addEventListener('click', async () => {
    if (busy) return;
    busy = true; draw();
    const r = await api.tidy({ do: 'pick' }).catch(() => null);
    busy = false;
    if (r?.where) show(r.where); else { draw(); toast(r?.why || (r ? '' : 'Something went wrong. Please try again.')); }
  });
  el('close').addEventListener('click', () => api.tidy({ do: 'close' }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.tidy({ do: 'close' }); });
  api.onTidy(show);
  api.tidy({ do: 'ready' }).then(show);
}
