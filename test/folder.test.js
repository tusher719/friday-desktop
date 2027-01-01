const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { createTidier, refuse } = require('../src/tidy'), { createStore } = require('../src/store'), { createBrain } = require('../src/brain'), { parse } = require('../src/parser'), { sayDate } = require('../src/when');
const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fri-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const put = (d, ...n) => n.forEach((f) => { fs.writeFileSync(path.join(d, f), f); fs.utimesSync(path.join(d, f), 1, 1); });
const all = (d) => fs.readdirSync(d, { recursive: true }).map((f) => String(f).replace(/\\/g, '/')).sort();
test('a folder the user picks: each keeps its own way back, also after a restart', async (t) => {
  const a = folder(t), b = folder(t), file = path.join(folder(t), 'd.json'); put(a, 'x.png', 'y.pdf', 'z.dwg'); put(b, 'x.png', 'package.json');
  let s = createStore(file); const make = () => createTidier(s, (w) => (w === 'folder' ? s.get('tidyFolder') : null)); let m = make();
  assert.deepEqual(await m.look('folder'), { where: 'folder', dir: null, files: [], back: 0, times: 0 });
  s.set('tidyFolder', a); const seen = await m.look('folder'); assert.equal(seen.files.length, 2); assert.equal(seen.project, false); assert.deepEqual(all(a), ['x.png', 'y.pdf', 'z.dwg']);
  assert.equal((await m.run('folder', ['x.png', 'y.pdf'])).moved, 2); assert.deepEqual(all(a), ['Documents', 'Documents/y.pdf', 'Pictures', 'Pictures/x.png', 'z.dwg']);
  s.set('tidyFolder', b); const other = await m.look('folder'); assert.equal(other.project, true); assert.equal(other.times, 0); assert.deepEqual(await m.undo('folder'), { back: 0, gone: 0, left: 0, more: 0 }); await m.run('folder', ['x.png']);
  s = createStore(file); m = make(); assert.equal((await m.look('folder')).times, 1); assert.equal((await m.undo('folder')).back, 1); assert.deepEqual(all(b), ['package.json', 'x.png']);
  s.set('tidyFolder', a); assert.equal((await m.undo('folder')).back, 2); assert.deepEqual(all(a), ['x.png', 'y.pdf', 'z.dwg']);
  s.set('tidyFolder', path.join(a, 'nei')); assert.equal((await m.look('folder')).missing, true);
});
test("Windows', programs' and whole drives are refused, what the user keeps is not", () => {
  const no = { own: ['C:\\Windows', 'C:\\Program Files', 'C:\\Users\\me\\AppData', undefined], whole: ['C:\\', 'C:\\Users', 'C:\\Users\\me'] };
  for (const d of ['C:\\Windows', 'c:\\windows\\System32', 'C:\\Program Files\\App', 'C:\\Users\\me\\AppData\\Local', 'C:\\', 'C:\\Users\\me', 'C:\\Users\\me\\']) assert.ok(refuse(d, no), d);
  for (const d of ['C:\\Users\\me\\Documents', 'D:\\', 'D:\\Kaj', 'C:\\Windows old photos', 'C:\\Users\\me\\..me']) assert.equal(refuse(d, no), null, d);
});
test('asking for it in the chat', async () => {
  for (const x of ['folder gochao', 'onno folder gochao', 'je kono folder organize koro', 'ekta folder guchiye dao']) assert.deepEqual(parse(x), { type: 'tidy', where: 'folder' }, x);
  assert.deepEqual(parse('documents folder gochao'), { type: 'tidy', where: 'folder', at: 'documents' }); assert.deepEqual(parse('chobi folder organize koro'), { type: 'tidy', where: 'folder', at: 'pictures' });
  assert.deepEqual(parse('download folder organize koro'), { type: 'tidy', where: 'downloads' }); assert.deepEqual(parse('folder ager moto koro'), { type: 'tidy-undo', where: 'folder' });
  for (const [x, type] of [['note: folder gochao', 'note'], ['kaj: folder gochano', 'todo'], ['documents folder kholo', 'folder']]) assert.equal(parse(x).type, type, x);
  const shown = [], ask = createBrain({ showTidy: (...a) => shown.push(a) }, {}); assert.match(await ask('folder gochao'), /Choose a folder/); await ask('music folder gochao'); assert.deepEqual(shown, [['folder', undefined], ['folder', 'music']]);
});
test('dates look like "Sat 26 Dec"', () => {
  const now = new Date(2026, 11, 26, 9).getTime(); assert.equal(sayDate(now, now), 'Sat 26 Dec'); assert.equal(sayDate(now + 6 * 864e5, now), 'Fri 1 Jan 2027'); assert.equal(sayDate(now, now, true), 'Sat 26 Dec 2026');
});
