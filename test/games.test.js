const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createMemory } = require('../src/renderer/memory');
const { plan, tidy, untidy, createTidier } = require('../src/tidy');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');
const { createStore } = require('../src/store');

const folder = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const put = (dir, ...names) => names.forEach((n) => fs.writeFileSync(path.join(dir, n), n));
const all = (dir) => fs.readdirSync(dir, { recursive: true }).map((f) => f.replaceAll('\\', '/')).sort();

test('memory: pairs count, another turn after a pair, always an end', () => {
  let you = 0, her = 0;
  for (let n = 0; n < 1200; n++) {
    const m = createMemory();
    assert.equal(m.cards.length, 12); assert.ok(m.cards.every((c) => !c.picture)); assert.equal(m.flip(0, 'her'), false);
    for (let k = 0; !m.over(); k++) {
      assert.ok(k < 400);
      const who = m.turn, before = m.score[who], next = () => (who === 'her' ? m.pick() : m.cards.map((c, i) => (c.picture ? -1 : i)).filter((i) => i >= 0).sort(() => Math.random() - 0.5)[0]);
      const a = next(); assert.ok(m.flip(a, who)); assert.equal(m.flip(a, who), false); assert.equal(m.settle(), null);
      assert.ok(m.flip(next(), who)); assert.equal(m.flip(next() ?? 0, who), false);
      const pair = m.settle(); assert.equal(m.score[who], before + (pair ? 1 : 0)); assert.equal(m.turn === who, pair);
    }
    if (m.over() === 'you') you++; if (m.over() === 'her') her++;
  }
  assert.ok(her > you && you > 0, `${you} ${her}`); // she remembers, but can be beaten even by luck
});
test('tidying moves only known files, never overwrites, and goes back', async (t) => {
  const dir = folder(t);
  put(dir, 'a.JPG', 'b.pdf', 'c.lnk', 'desktop.ini', 'map.mxd', 'd.tif', 'e.crdownload', '~$b.docx', 'page.html'); fs.mkdirSync(path.join(dir, 'Documents')); fs.mkdirSync(path.join(dir, 'x.zip')); put(path.join(dir, 'Documents'), 'b.pdf');
  const before = all(dir), files = await plan(dir), steps = [];
  assert.deepEqual(files, [{ name: 'a.JPG', folder: 'Pictures' }, { name: 'b.pdf', folder: 'Documents' }]);
  put(dir, 'late.png'); // came after she asked: not touched
  const { done, failed } = await tidy(dir, [...files, { name: 'gone.png', folder: 'Pictures' }], (d) => steps.push(d.moves.length));
  assert.deepEqual(failed, ['gone.png']); assert.deepEqual(steps, [0, 1, 2]);
  assert.ok(all(dir).includes('Documents/b (2).pdf') && all(dir).includes('Pictures/a.JPG') && all(dir).includes('late.png'));
  fs.unlinkSync(path.join(dir, 'late.png'));
  assert.deepEqual(await untidy(done), { back: 2, gone: 0, left: [] });
  assert.deepEqual(all(dir), before);
});
test('going back leaves a file alone when its old name is taken', async (t) => {
  const dir = folder(t); put(dir, 'a.png', 'b.png');
  const { done } = await tidy(dir, await plan(dir)); put(dir, 'a.png');
  const r = await untidy(done);
  assert.equal(r.back, 1); assert.equal(r.left.length, 1); assert.deepEqual(all(dir), ['Pictures', 'Pictures/a.png', 'a.png', 'b.png']);
});
test('Downloads: installers too, but nothing half downloaded or just finished', async (t) => {
  const dir = folder(t), later = Date.now() + 120e3; put(dir, 'setup-x.exe', 'game.exe', 'a.MSI', 'b.pdf', 'c.zip', 'c.zip.part', 'd.mp4', 'd.mp4.crdownload', 'e.crdownload'); fs.writeFileSync(path.join(dir, 'empty.pdf'), ''); fs.mkdirSync(path.join(dir, 'assitantnt')); put(path.join(dir, 'assitantnt'), 'x.png');
  assert.deepEqual(await plan(dir, { downloads: true }), []);
  assert.deepEqual((await plan(dir, { downloads: true, now: later })).map((f) => `${f.folder}/${f.name}`), ['Documents/b.pdf', 'Installers/a.MSI', 'Installers/setup-x.exe']);
  assert.ok(!(await plan(dir)).some((f) => f.folder === 'Installers'));
});
test('the popup moves only ticked files, and each place has its own way back', async (t) => {
  const dirs = { desktop: folder(t), downloads: folder(t) }, file = path.join(folder(t), 'data.json'); for (const d of Object.values(dirs)) { put(d, 'a.png', 'b.png'); for (const n of ['a.png', 'b.png']) fs.utimesSync(path.join(d, n), 1, 1); }
  let now = Date.now; t.after(() => { Date.now = now; }); Date.now = () => now() + 120e3;
  const make = () => createTidier(createStore(file), (w) => dirs[w]); let m = make();
  assert.equal(m.known('constructor'), false); assert.equal(m.known('documents'), false);
  assert.equal((await m.look('downloads')).files.length, 2); assert.deepEqual(all(dirs.downloads), ['a.png', 'b.png']); // looking moves nothing
  const [first, second] = await Promise.all([m.run('downloads', ['a.png', '../x.png', 'zzz.png']), m.run('downloads', ['b.png'])]);
  assert.deepEqual(first, { moved: 1, failed: [] }); assert.equal(second, null); assert.deepEqual(all(dirs.downloads), ['Pictures', 'Pictures/a.png', 'b.png']);
  await m.run('desktop', ['a.png', 'b.png']); m = make(); // started again
  assert.equal((await m.look('downloads')).back, 1); assert.deepEqual(await m.undo('downloads'), { back: 1, gone: 0, left: 0, more: 0 }); assert.deepEqual(all(dirs.downloads), ['a.png', 'b.png']); assert.equal(all(dirs.desktop).length, 3);
  assert.deepEqual(await m.undo('downloads'), { back: 0, gone: 0, left: 0, more: 0 }); assert.equal((await m.undo('desktop')).back, 2);
  const shown = [], ask = createBrain({ showTidy: (w) => shown.push(w), tidy: m }, createStore(file)); assert.doesNotMatch(await ask('download folder gochano'), /png/); await ask('desktop gochao'); await ask('ha'); assert.deepEqual(shown, ['downloads', 'desktop']); assert.deepEqual(all(dirs.desktop), ['a.png', 'b.png']); assert.match(await ask('download ager moto koro'), /nothing to put back/);
});
test('words for the ball, memory and tidying', () => {
  for (const text of ['tumi ball chhuro', 'friday ball chhuro', 'Friday, ball khelo', 'friday tumi komla r shathe ball khelo', 'tomra ball khelo', 'friday ar komla ball khelo']) assert.deepEqual(parse(text), { type: 'cat', what: 'ball-friday' }, text);
  for (const text of ['ball khela', 'komla r shathe ball kheli', 'friday ball dao', 'ball khelo']) assert.deepEqual(parse(text), { type: 'cat', what: 'ball' }, text);
  for (const text of ['memory kheli', 'cholo memory game kheli', 'memory']) assert.deepEqual(parse(text), { type: 'game', which: 'memory' }, text);
  for (const text of ['desktop gochao', 'amar desktop ta gochiye dao']) assert.equal(parse(text).type, 'tidy', text);
  for (const [text, where] of [['download gochao', 'downloads'], ['Download folder gochano', 'downloads'], ['downloads er file gulo gochiye dao', 'downloads'], ['ডাউনলোড ফোল্ডার গোছাও', 'downloads'], ['desktop gochao', 'desktop']]) assert.deepEqual(parse(text), { type: 'tidy', where }, text);
  assert.deepEqual(parse('download ager moto koro'), { type: 'tidy-undo', where: 'downloads' }); assert.equal(parse('downloads folder kholo').type, 'folder');
  for (const text of ['desktop ager moto koro', 'desktop undo']) assert.equal(parse(text).type, 'tidy-undo', text);
  for (const [text, type] of [['desktop folder kholo', 'folder'], ['note: desktop gochao', 'note']]) assert.equal(parse(text).type, type, text);
});
