const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { createChess, moves, play } = require('../src/renderer/chess');
const { rename, copyTo } = require('../src/fileops');
const { dayOfWork } = require('../src/diary');
const { createHistory } = require('../src/cliphistory');
const { createWeather, sayWeather } = require('../src/weather');
const { festivalOf } = require('../src/festival');
const { createHeat, createVolumeWatch } = require('../src/notice');
const { createFinder } = require('../src/finder');
const { createBrain } = require('../src/brain');
const { parse } = require('../src/parser');
const tmp = async (run) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tero-')); try { await run(d, (n, t = '') => { const p = path.join(d, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); return p; }); } finally { fs.rmSync(d, { recursive: true, force: true }); } };

const fen = (f) => { const [b, w, c, e] = f.split(' '); return { b: [...b.replace(/\//g, '').replace(/\d/g, (n) => '.'.repeat(n))], white: w === 'w', castle: c, ep: e === '-' ? -1 : (8 - e[1]) * 8 + e.charCodeAt(0) - 97, quiet: 0 }; };
const perft = (s, d) => { const l = moves(s); return d === 1 ? l.length : l.reduce((a, m) => a + perft(play(s, m), d - 1), 0); };
test('chess has exactly the right number of moves', () => {
  for (const [f, d, n] of [['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 3, 8902], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 2, 2039], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', 3, 9467]]) assert.strictEqual(perft(fen(f), d), n, f);
});
test('a game of chess: only right moves, she answers, mate ends it', () => {
  const c = createChess(() => 0), at = (n) => (8 - n[1]) * 8 + n.charCodeAt(0) - 97;
  assert.strictEqual(c.you(at('e2'), at('e5')), false); assert.deepStrictEqual(c.from(at('g1')).sort(), [at('f3'), at('h3')].sort());
  assert.ok(c.you(at('e2'), at('e4'))); assert.strictEqual(c.turn, 'her'); assert.deepStrictEqual(c.from(at('d2')), []); assert.ok(c.her()); assert.strictEqual(c.turn, 'you');
});
test('renaming keeps the kind of file and never writes over another', () => tmp(async (d, put) => {
  const a = put('a.txt', 'A'); put('b.txt', 'B');
  assert.strictEqual((await rename(a, 'b')).why, 'taken'); assert.strictEqual((await rename(a, 'x/y')).why, 'letters'); assert.strictEqual((await rename(a, '..\\z')).why, 'letters'); assert.strictEqual((await rename(a, ' . ')).why, 'empty'); assert.strictEqual((await rename(a, 'CON')).why, 'letters');
  assert.strictEqual(path.basename((await rename(a, 'Notun nam.txt')).file), 'Notun nam.txt'); assert.strictEqual(path.basename((await rename(path.join(d, 'Notun nam.txt'), 'x.pdf')).file), 'x.pdf.txt');
  assert.strictEqual(path.basename((await rename(path.join(d, 'x.pdf.txt'), 'X.PDF')).file), 'X.PDF.txt'); assert.strictEqual(fs.readFileSync(path.join(d, 'b.txt'), 'utf8'), 'B');
  const c = [await copyTo(path.join(d, 'b.txt'), d), await copyTo(path.join(d, 'b.txt'), d)].map((r) => path.basename(r.file)); assert.deepStrictEqual(c, ['b (2).txt', 'b (3).txt']);
  assert.strictEqual((await copyTo(path.join(d, 'no.txt'), d)).why, 'gone');
}));
test('the work of a day comes from the recent list and the ticked tasks', () => tmp(async (d, put) => {
  const now = new Date(2025, 5, 10, 14).getTime(), file = put('work/plan.docx'), set = (n, h, back) => { const p = put(`recent/${n}.lnk`), t = new Date(2025, 5, 10 - back, h); fs.utimesSync(p, t, t); };
  set('plan', 10, 1); set('gone', 12, 1); set('today', 9, 0); set('web', 11, 1); set('plan2', 9, 1);
  const go = (back) => dayOfWork({ recent: path.join(d, 'recent'), back, now, target: (l) => ({ plan: file, plan2: file, gone: 'C:\\nai\\old.pdf', web: 'https://x', today: file })[path.basename(l, '.lnk')], todos: [{ text: 'a', done: true, doneAt: new Date(2025, 5, 9, 20).getTime() }, { text: 'b', done: true }, { text: 'c', done: false }] });
  const y = await go(1); assert.deepStrictEqual([y.files.map((f) => [f.name, f.gone]), y.tasks], [[['old.pdf', true], ['plan.docx', false]], ['a']]);
  assert.deepStrictEqual([(await go(0)).files.length, (await go(3)).files.length], [1, 0]);
}));
test('copied texts: newest first, once each, no secrets, nothing from before', async () => {
  let n = 1, text = 'before', secret = false; const h = createHistory({ read: () => text, sequence: () => n, secret: () => secret }), copy = async (t, on) => { n++; text = t; await h.look(on); };
  await h.look(); assert.deepStrictEqual(h.list(), []); await copy('a'); await copy('b'); await copy('a'); await h.look(); assert.deepStrictEqual(h.list().map((i) => i.text), ['a', 'b']);
  secret = true; await copy('pass'); secret = false; await h.look(); await copy('  '); await copy('off', false); await copy('x'.repeat(20001)); assert.strictEqual(h.list().length, 2);
  for (let i = 0; i < 40; i++) await copy(`t${i}`); assert.strictEqual(h.list().length, 30); h.drop(h.list()[0].id); assert.strictEqual(h.list()[0].text, 't38'); h.clear(); assert.strictEqual(h.list().length, 0);
});
test('the weather sends only the town and says it plainly', async () => {
  const urls = [], w = createWeather({ get: async (u) => { urls.push(u); return u.includes('geocoding') ? { results: u.includes('nai') ? undefined : [{ name: 'Dhaka', country: 'Bangladesh', latitude: 23.7104, longitude: 90.40744 }] } : { current: { temperature_2m: 30.4, apparent_temperature: 35.6, relative_humidity_2m: 80, weather_code: 0, is_day: 0 }, daily: { weather_code: [0, 63], temperature_2m_max: [33, 31], temperature_2m_min: [25, 24], precipitation_probability_max: [0, 90] } }; } });
  const p = await w.place('Dhaka'), r = await w.at(p); assert.strictEqual(await w.place('nai'), null);
  assert.match(sayWeather(p, r), /Dhaka, now: 30° Clear sky\nFeels like 36°/); assert.match(sayWeather(p, r, true), /tomorrow: Rain\n24° to 31°\nChance of rain 90%, take an umbrella/);
  assert.ok(urls.every((u) => /^https:\/\/(?:geocoding-)?api\.open-meteo\.com\//.test(u)));
});
test('Eid and Boishakh fall on the days they had in Bangladesh', () => {
  const on = (s) => festivalOf(new Date(`${s}T12:00`))?.id;
  assert.deepStrictEqual(['2024-04-11', '2025-03-31', '2026-03-21', '2024-06-17', '2025-06-07', '2026-04-14', '2025-03-30', '2026-01-10'].map(on), ['fitr', 'fitr', 'fitr', 'adha', 'adha', 'boishakh', undefined, undefined]);
});
test('heat and volume are noticed once, not all the time', () => {
  const h = createHeat(), hot = []; for (let t = 0; t < 600000; t += 5000) if (h(t > 60000 ? 95 : 20, t)) hot.push(t); assert.strictEqual(hot.length, 1); const h2 = createHeat(); for (let t = 0; t < 200000; t += 5000) assert.ok(!h2(t % 30000 ? 95 : 10, t));
  const run = (list) => { const v = createVolumeWatch(), out = []; list.forEach((l, i) => { const w = v(l, i * 400); if (w) out.push(w); }); return out; }, hold = (l, n = 6) => Array(n).fill(l);
  assert.deepStrictEqual([run([...hold(40), 50, 60, 70, ...hold(90)]), run([...hold(40), ...hold(44)]), run([...hold(70), ...hold(30)]), run([...hold(50), ...hold(0)]), run([...hold(20), ...hold(50)]), run([...hold(null), ...hold(90)])], [['loud'], [], ['down'], ['mute'], ['up'], []]);
});
test('project folders come first and new names are found', () => tmp(async (d, put) => {
  put('a/shop/package.json'); put('a/shop/src/x.js'); put('a/old shop/notes.txt'); put('b/site.sln');
  const f = createFinder({ near: [d] }); await f.idle(); const n = (q) => f.folders(q).files.map((x) => x.name);
  assert.deepStrictEqual([n('shop'), n('').sort()], [['shop', 'old shop'], ['b', 'shop']]);
  const { id } = f.find('notes').files[0]; f.renamed(id, 'khata.txt'); assert.deepStrictEqual([f.find('notes').total, f.find('khata').total], [0, 1]); f.added(path.join(d, 'c'), 'new.pdf'); assert.strictEqual(f.find('new').files[0].dir, path.join(d, 'c'));
}));
test('the sentences, and those that mean something else', () => {
  const k = (s) => { const c = parse(s); return [c.type, c.tab ?? c.back ?? c.place ?? c.query ?? c.value ?? c.which].filter((x) => x !== undefined && x !== null).join(' '); };
  assert.deepStrictEqual(['weather dhaka', 'ajker abohawa', 'brightness 60', 'brightness komao', 'kal ki kaj korechi', 'shop project khojo', 'stopwatch', 'copy history', 'hishab', 'daba kheli', 'cursor dhoro'].map(k), ['weather dhaka', 'weather', 'brightness 60', 'brightness -20', 'diary 1', 'project shop', 'tool watch', 'tool clip', 'tool calc', 'game chess', 'chase']);
  assert.deepStrictEqual(['note: weather dekhte hobe', 'aj ki ki ache', 'kaj: project khojo', 'copy koro: weather', 'calculator kholo', 'kal 5 tay weather dekha mone koriyo', 'volume 60', 'ball khelo', 'clipboard dekhao'].map((s) => parse(s).type), ['note', 'today', 'todo', 'copy', 'app', 'reminder', 'volume', 'cat', 'clipboard']);
});
test('brightness says what it did', async () => {
  const r = createBrain({ act() {}, brightness: async (a, v) => (a === 'set' ? [v, v, -1] : [-1]) }, {});
  assert.match(await r('brightness 60'), /set to 60%\nIt did not work on 1 monitor\./); assert.match(await r('brightness'), /cannot change/);
});
