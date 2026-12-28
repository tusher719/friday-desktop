const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { createRenderWatch, sayRender, NAMES } = require('../src/render'), { running } = require('../src/processes'), { scan, mayGo } = require('../src/space'), { savePicture, zip } = require('../src/convert');
const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-h3-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
// loads: cores used in each 3 seconds
function play(loads, name = 'afterfx', leaves = false) { const w = createRenderWatch(), out = []; let cpu = 0, now = 0; w.feed([{ pid: 1, name, cpu }], now); for (const l of loads) { now += 3000; cpu += l * 3000; out.push(...w.feed([{ pid: 1, name, cpu }], now)); } if (leaves) out.push(...w.feed([], now + 3000)); return out; }
const n = (count, load) => Array(count).fill(load);

test('the end of a long render is told once', () => {
  assert.deepEqual(play([...n(100, 6), ...n(20, 0.1)]), [{ name: 'After Effects', ms: 300e3 }]);
  assert.equal(play([...n(50, 6), 0.2, 0.2, ...n(50, 6), ...n(9, 0)]).length, 1);
  assert.equal(sayRender({ name: 'Maya', ms: 3725e3 }), 'Maya er kaj shesh! 1 ghonta 2 minute legeche');
});
test('work by hand and short exports are not renders', () => {
  assert.deepEqual(play(Array.from({ length: 200 }, (_, i) => (i % 6 < 3 ? 4 : 0.2))), []);
  assert.deepEqual(play([...n(20, 8), ...n(20, 0)]), []); assert.deepEqual(play(n(100, 6)), []);
});
test('a render program that closes itself is done; a closed editor is not', () => {
  assert.equal(play(n(60, 6), 'aerender', true).length, 1); assert.equal(play(n(60, 6), 'afterfx', true).length, 0);
});
test('sleeping PCs do not make renders', () => { const w = createRenderWatch(); w.feed([{ pid: 1, name: 'maya', cpu: 0 }], 0); w.feed([{ pid: 1, name: 'maya', cpu: 9e6 }], 3.6e6); assert.deepEqual(w.feed([{ pid: 1, name: 'maya', cpu: 9e6 }], 3.62e6), []); });
test('processor time of a program is read', () => { const me = running({ node: 1 }).find((p) => p.pid === process.pid); assert.ok(me?.cpu > 0); assert.ok(Array.isArray(running(NAMES))); });

test('big files and twins are found, projects and programs left alone', async (t) => {
  const d = temp(t), put = (f, text, time) => { const p = path.join(d, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); fs.utimesSync(p, time, time); return p; };
  const a = 'a'.repeat(3000), b = 'b'.repeat(3000);
  const old = put('x/one.jpg', a, 1000), twin = put('y/two.jpg', a, 2000); put('other.jpg', b, 1); put('big.mp4', 'v'.repeat(9000), 1);
  put('app/package.json', '{}', 1); put('app/img/one.jpg', a, 1); put('node_modules/one.jpg', a, 1); put('game.dll', 'v'.repeat(9000), 1);
  const r = await scan(d, () => {}, { big: 5000, twice: 2000 });
  assert.deepEqual(r.big.map((f) => path.basename(f.file)), ['big.mp4']); assert.deepEqual(r.twice.map((g) => g.map((f) => f.file)), [[old, twin]]);
  const all = await mayGo(r.twice[0], r.twice); assert.equal(all.ok.length, 1); assert.equal(all.kept.length, 1);
  assert.equal((await mayGo([r.twice[0][1]], r.twice)).ok.length, 1);
  fs.appendFileSync(old, 'x'); assert.equal((await mayGo([r.twice[0][1]], r.twice)).ok.length, 0); // its twin is another file now
});
test('new pictures and zips never replace a file', async (t) => {
  const d = temp(t), f = path.join(d, 'ছবি one.png'); fs.writeFileSync(f, 'x'); fs.mkdirSync(path.join(d, 'in', 'deep'), { recursive: true }); fs.writeFileSync(path.join(d, 'in', 'deep', 'b.txt'), 'hello');
  assert.equal(path.basename(await savePicture(f, { type: 'image/png' }, 'new')), 'ছবি one (2).png'); assert.equal(path.basename(await savePicture(f, { size: 1280, type: 'image/jpeg' }, 'new')), 'ছবি one 1280px.jpg');
  assert.equal(fs.readFileSync(f, 'utf8'), 'x');
  const z = await zip([f, path.join(d, 'in')]), out = path.join(d, 'out'); fs.mkdirSync(out);
  execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($env:Z, $env:O)'], { env: { ...process.env, Z: z, O: out } });
  assert.deepEqual(fs.readdirSync(out).sort(), ['in', 'ছবি one.png'].sort()); assert.equal(fs.readFileSync(path.join(out, 'in', 'deep', 'b.txt'), 'utf8'), 'hello');
  await assert.rejects(zip([path.join(d, 'gone.txt')])); assert.ok(!fs.existsSync(path.join(d, 'gone.zip')));
});
