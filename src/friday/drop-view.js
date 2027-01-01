// The popup for files dropped on Friday: smaller pictures, JPG or PNG, and zip.
// Pictures are drawn here; the new file is written next to the old one.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
const SIZES = [[0, 'Original'], [1920, '1920'], [1280, '1280'], [800, '800']], KINDS = [['image/jpeg', 'JPG'], ['image/png', 'PNG']];
let files = [], size = 1280, kind = 'image/jpeg', busy = false;
function toast(text, folder = false) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; el('show').classList.toggle('hidden', !folder); }
function choice(box, list, now, pick) { box.replaceChildren(...list.map(([v, label]) => { const b = make('button', '', label); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === now)); b.addEventListener('click', () => { if (!busy) { pick(v); draw(); } }); return b; })); }
function draw() {
  const pictures = files.filter((f) => f.picture).length;
  el('place').querySelector('b').textContent = files.length ? `${files.length} file${files.length === 1 ? '' : 's'}` : 'No files'; el('place').querySelector('small').textContent = files.length ? `${pictures} picture${pictures === 1 ? '' : 's'}` : 'choose or drop some'; el('pick').textContent = files.length ? 'Change' : 'Choose files';
  choice(el('sizes'), SIZES, size, (v) => { size = v; }); choice(el('kinds'), KINDS, kind, (v) => { kind = v; });
  el('how').classList.toggle('hidden', !pictures); el('go').classList.toggle('hidden', !pictures);
  el('go').textContent = `Save pictures${pictures ? ` (${pictures})` : ''}`; el('go').disabled = el('pick').disabled = busy; el('zip').disabled = busy || !files.length;
  el('items').replaceChildren(...(files.length ? files.map((f) => { const li = make('li', 'file'), name = make('span', 'text', f.name); name.prepend(icon(f.picture ? 'image' : f.size === 'folder' ? 'folder' : 'paper')); li.append(name, make('span', 'size', f.made || f.size)); return li; }) : [make('li', 'empty', 'Drop files on me or here.\nI can shrink pictures, turn them into JPG or PNG, and zip any file.\nYour original files stay as they are.')]));
}
async function load(r) { r = await (r || api.drop({ do: 'look' })).catch(() => null); files = r || []; toast(''); draw(); }
async function picture(f) {
  const data = await api.drop({ do: 'read', id: f.id });
  if (!data) return null;
  const image = await createImageBitmap(new Blob([data])), part = size ? Math.min(1, size / Math.max(image.width, image.height)) : 1; // never larger than it was
  const w = Math.max(1, Math.round(image.width * part)), h = Math.max(1, Math.round(image.height * part));
  // Halving step by step keeps fine lines smooth.
  let from = image, fw = image.width, fh = image.height;
  while (fw / 2 > w && fh / 2 > h) { const c = new OffscreenCanvas(Math.round(fw / 2), Math.round(fh / 2)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, c.width, c.height); from = c; fw = c.width; fh = c.height; }
  const out = new OffscreenCanvas(w, h), g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (kind === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } // JPG has no see-through
  g.drawImage(from, 0, 0, w, h); image.close();
  return api.drop({ do: 'save', id: f.id, size, type: kind, data: new Uint8Array(await (await out.convertToBlob({ type: kind, quality: 0.88 })).arrayBuffer()) });
}
el('go').addEventListener('click', async () => {
  busy = true; let ok = 0; const bad = []; toast('');
  for (const f of files.filter((x) => x.picture)) { f.made = '...'; draw(); const r = await picture(f).catch(() => null); if (r) { ok++; f.made = `${r.was} > ${r.size}`; } else { f.made = 'failed'; bad.push(f.name); } }
  busy = false; draw(); toast(`${ok} new picture${ok === 1 ? '' : 's'} saved${bad.length ? `, ${bad.length} failed` : ''}`, ok > 0);
});
el('zip').addEventListener('click', async () => { busy = true; draw(); toast('Zipping...'); const r = await api.drop({ do: 'zip' }).catch(() => null); busy = false; draw(); toast(r ? `${r.name} (${r.size})` : 'I could not zip it. A file may be open.', Boolean(r)); });
el('show').addEventListener('click', () => api.drop({ do: 'show' }));
el('pick').addEventListener('click', () => load(api.drop({ do: 'pick' })));
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); if (!busy && e.dataTransfer.files.length) api.dropped([...e.dataTransfer.files]); });
el('close').addEventListener('click', () => api.drop({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.drop({ do: 'close' }); });
api.onDrop(() => { if (!busy) load(); });
api.drop({ do: 'ready' }).then(() => load());
