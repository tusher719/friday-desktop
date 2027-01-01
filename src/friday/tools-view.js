// The popup with the calculator, the stopwatch and the texts copied lately.
const api = window.assistant;
const el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
const TITLES = { calc: 'Calculator', watch: 'Stopwatch', clip: 'Copied texts', bangla: 'Bijoy and Unicode (Bangla)' };
let tab = 'calc';

// ---- Calculator. The sum itself is worked out by the same code as in the chat.
const sum = el('sum');
let asked = 0, value = null;
async function work() {
  const mine = ++asked, r = sum.value.trim() ? await api.tool({ do: 'calc', text: sum.value }).catch(() => null) : null;
  if (mine !== asked) return;
  value = r; el('answer').textContent = r ? `= ${r.say}` : '';
}
function put(text) { const a = sum.selectionStart, b = sum.selectionEnd; sum.setRangeText(text, a, b, 'end'); work(); sum.focus(); }
const KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '%', '+', '='];
async function press(k) {
  if (k === 'C') { sum.value = ''; work(); sum.focus(); } else if (k === '⌫') { if (sum.selectionStart === sum.selectionEnd && sum.selectionStart) sum.setSelectionRange(sum.selectionStart - 1, sum.selectionEnd); put(''); } else if (k === '=') {
    await work();
    if (value) { sum.value = value.plain; asked++; value = null; el('answer').textContent = ''; } else if (sum.value.trim()) el('answer').textContent = 'That does not add up';
    sum.focus();
  } else put(k);
}
for (const k of KEYS) { const b = make('button', k === '=' ? 'is' : /[\d.]/.test(k) ? '' : 'op', k); b.setAttribute('aria-label', { C: 'Delete', '⌫': 'Delete one', '÷': 'Divide', '×': 'Multiply', '-': 'Minus', '+': 'Plus', '=': 'Equals' }[k] || k); if (k === '=') b.style.gridColumn = '1 / -1'; b.addEventListener('click', () => press(k)); el('keys').append(b); }
sum.addEventListener('input', work);
sum.addEventListener('keydown', (e) => { if (e.key === 'Enter') press('='); });

// ---- Stopwatch. It goes on while the popup is closed: main keeps when it began.
let watch = { since: null, before: 0, laps: [] };
const passed = () => watch.before + (watch.since === null ? 0 : Date.now() - watch.since);
function show2(ms) { const t = Math.floor(ms / 100), h = Math.floor(t / 36000), m = Math.floor(t / 600) % 60, s = Math.floor(t / 10) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}.${t % 10}`; }
function drawClock() { el('clock').textContent = show2(passed()); }
function drawWatch() {
  drawClock();
  el('start').textContent = watch.since !== null ? 'Stop' : watch.before ? 'Continue' : 'Start';
  el('lap').disabled = watch.since === null; el('zero').disabled = !passed();
  el('laps').replaceChildren(...watch.laps.map((ms, i) => { const li = make('li', ''); li.append(make('span', '', `Lap ${i + 1}`), make('span', '', show2(ms - (watch.laps[i - 1] || 0))), make('b', '', show2(ms))); return li; }).reverse());
}
async function turn(what) { const r = await api.tool({ do: 'watch', what }).catch(() => null); if (r) { watch = r; drawWatch(); } }
el('start').addEventListener('click', () => turn(watch.since === null ? 'start' : 'stop'));
el('lap').addEventListener('click', () => turn('lap')); el('zero').addEventListener('click', () => turn('zero'));
setInterval(() => { if (tab === 'watch' && watch.since !== null) drawClock(); }, 100);

// ---- Copied texts.
let shown = '';
function toast(text) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; }
async function drawClips() {
  const r = await api.tool({ do: 'clips' }).catch(() => null);
  if (!r || tab !== 'clip' || JSON.stringify(r) === shown) return;
  shown = JSON.stringify(r);
  el('clear').classList.toggle('hidden', !r.list.length);
  el('items').replaceChildren(...(r.list.length ? r.list.map((c) => {
    const li = make('li', ''), b = make('button', 'copy'), x = make('button', 'x', '×');
    b.append(make('span', 'text', c.text)); b.title = 'Copy again';
    b.addEventListener('click', async () => { const done = await api.tool({ do: 'copy', id: c.id }); toast(done ? 'Copied. Press Ctrl+V to paste.' : ''); drawClips(); });
    x.setAttribute('aria-label', 'Remove from the list'); x.addEventListener('click', async () => { await api.tool({ do: 'drop', id: c.id }); drawClips(); });
    li.append(b, x); return li;
  }) : [make('li', 'empty', r.on ? 'Nothing copied yet\nWhile I am running, the last 30 texts you copy are kept here.' : 'Remembering copied texts is off.\nTurn it on in Menu > Settings.')]));
}
el('clear').addEventListener('click', async () => { await api.tool({ do: 'clear' }); toast(''); drawClips(); });
setInterval(() => { if (tab === 'clip') drawClips(); }, 1000);

// ---- Bangla: Bijoy and Unicode. The result is copied at once.
document.querySelectorAll('#ways button').forEach((b) => b.addEventListener('click', async () => {
  const text = el('from').value; if (!text.trim()) { el('from').focus(); return; }
  const to = b.dataset.to, bangla = /[\u0980-\u09ff]/.test(text);
  if (bangla !== (to === 'bijoy')) { el('result').value = ''; el('hint').textContent = bangla ? 'This is Unicode already' : 'There is no Unicode Bangla in this text'; return; }
  const r = await api.tool({ do: 'bangla', to, text, copy: true }).catch(() => null);
  el('result').value = r ?? ''; el('result').classList.toggle('bijoy', to === 'bijoy');
  el('hint').textContent = r === null ? 'Something went wrong' : to === 'bijoy' ? 'Copied. Use the font SutonnyMJ when you paste it.' : 'Copied. Press Ctrl+V to paste.';
}));

function show(next) {
  if (!TITLES[next]) return;
  tab = next; toast(''); shown = '';
  el('title').textContent = TITLES[tab];
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.dataset.tool === tab));
  if (tab === 'calc') sum.focus(); else if (tab === 'watch') turn('look'); else if (tab === 'bangla') el('from').focus(); else drawClips();
}
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
el('close').addEventListener('click', () => api.tool({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.tool({ do: 'close' }); });
api.onTool(show);
api.tool({ do: 'ready' }).then(show);
