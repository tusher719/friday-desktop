const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { createFinder, runs } = require('../src/finder');
const { createDownloads, sayArrived, short } = require('../src/downloads');
const { createWorkMode, sayWork } = require('../src/workmode');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');

test('files are found by part of their name, best first, own folders before other drives', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'khoja-')), put = (p) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), ''); };
  try {
    ['own/Report.pdf', 'own/work/monthly_report_2025.docx', 'own/node_modules/report.js', 'own/.git/report', 'own/~$report.docx', 'own/preporting.txt', 'far/report old.txt', 'far/রিপোর্ট.txt', 'far/a+b (1).txt'].forEach(put);
    const f = createFinder({ near: [path.join(dir, 'own')], far: [path.join(dir, 'far'), path.join(dir, 'own'), path.join(dir, 'gone')] });
    assert.deepStrictEqual(f.find('  '), { total: 0, files: [], reading: false });
    assert.strictEqual(f.find('report').reading, true); await f.idle();
    const names = (q) => f.find(q).files.map((x) => x.name);
    assert.deepStrictEqual(names('REPORT'), ['Report.pdf', 'report old.txt', 'monthly_report_2025.docx', 'preporting.txt']);
    assert.deepStrictEqual(names('2025 report'), ['monthly_report_2025.docx']);
    assert.deepStrictEqual([names('রিপোর্ট'), names('a+b (1)'), names('nai')], [['রিপোর্ট.txt'], ['a+b (1).txt'], []]);
    const r = f.find('report', 1); assert.deepStrictEqual([r.total, r.files.length, r.reading, r.files[0].dir], [4, 1, false, path.join(dir, 'own')]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('programs are not opened from the list', () => {
  assert.ok(['a.exe', 'A.BAT', 'x.pdf.lnk', 'x.exe. ', 'y.ps1'].every(runs));
  assert.ok(!['a.pdf', 'exe.txt', 'photo.jpg', 'a.docx'].some(runs));
});
test('a download is told once, when it is complete', async () => {
  let list = ['old.pdf', 'half.zip.fdmdownload'], t = 1e9; const size = {}, born = {};
  const d = createDownloads('x', { names: async () => list, stat: async (n) => ({ size: size[n] ?? 5, birthtimeMs: born[n] ?? t }), now: () => t }), look = async () => { t += 3000; return d.check(); };
  assert.deepStrictEqual(await look(), []);
  list = [...list, 'Unconfirmed 1.crdownload']; assert.deepStrictEqual(await look(), []);
  list = ['old.pdf', 'half.zip.fdmdownload', 'song.mp3']; assert.deepStrictEqual([await look(), await look(), await look()], [[], ['song.mp3'], []]);
  // Firefox keeps an empty file beside the part; a growing file waits.
  size['f.pdf'] = 0; list.push('f.pdf', 'f.pdf.part'); await look(); assert.deepStrictEqual(await look(), []);
  size['f.pdf'] = 9; list = list.filter((n) => n !== 'f.pdf.part'); assert.deepStrictEqual([await look(), await look()], [[], ['f.pdf']]);
});
test('a long download counts, an old file that is renamed or put back does not', async () => {
  let list = ['big.iso.part2.crdownload'], t = 1e9; const born = { 'big.iso': 1, 'old2.pdf': 1 };
  const d = createDownloads('x', { names: async () => list, stat: async (n) => ({ size: 5, birthtimeMs: born[n] ?? t }), now: () => t }), look = async () => { t += 3000; return d.check(); };
  await look(); list = ['big.iso']; await look(); assert.deepStrictEqual(await look(), ['big.iso']);
  t += 60000; list = ['big.iso', 'old2.pdf']; await look(); assert.deepStrictEqual(await look(), []);
  assert.match(sayArrived(['a.pdf']), /a\.pdf/); assert.match(sayArrived(['a', 'b', 'c', 'd']), /^4 ta .*\nar 1 ta$/s);
  assert.ok(short('x'.repeat(90) + '.pdf').length <= 44 && short('x'.repeat(90) + '.pdf').endsWith('.pdf'));
});
test('work mode opens the chosen apps that are not open yet', async () => {
  const data = {}, opened = [], apps = [{ Name: 'Google Chrome', AppID: 'c' }, { Name: 'Notepad', AppID: 'n' }, { Name: 'Uninstall X', AppID: 'u' }, { Name: 'Gone', AppID: 'g' }];
  const w = createWorkMode({ get: (k) => data[k], set: (k, v) => { data[k] = v; } }, { apps: async () => apps, count: (n) => (n === 'google chrome' ? 1 : 0), open: (a) => opened.push(a.AppID), pause: async () => {} });
  for (const id of ['c', 'n', 'g', 'n', 'u', 'bad']) await w.choose(id, true);
  assert.deepStrictEqual(w.chosen().map((a) => a.id), ['c', 'g', 'n']);
  apps.pop(); const r = await w.start();
  assert.deepStrictEqual([opened, r], [['n'], { opened: ['Notepad'], already: ['Google Chrome'], missing: ['Gone'] }]);
  assert.match(sayWork(r), /Khulchi: Notepad\nAge thekei khola: Google Chrome\nPelam na: Gone/);
  await w.choose('n', false); assert.strictEqual(w.chosen().length, 2);
});
test('the sentences for it, and those that are something else', () => {
  const q = (s) => { const c = parse(s); return c.type === 'find' ? c.query : c.type; };
  assert.deepStrictEqual(['file khojo', 'file khojo: Report 2025', 'report file khojo', 'budget namer file ta kothay', 'Report_final.pdf khojo', 'CV file kothay ache?', 'রিপোর্ট ফাইল খুঁজে দাও', 'find file invoice'].map(q), ['', 'Report 2025', 'report', 'budget', 'Report_final.pdf', 'CV', 'রিপোর্ট', 'invoice']);
  assert.deepStrictEqual(['lofi song khojo', 'youtube e file khojo', 'note: file khojo', 'downloads folder kholo', 'download gochao', 'file explorer kholo', 'chrome kholo'].map(q), ['search', 'search', 'note', 'folder', 'tidy', 'app', 'app']);
  assert.deepStrictEqual(['work mode', 'work mode shuru koro', 'work mode bodlao', 'ওয়ার্ক মোড', 'kaj: work mode dekha'].map(q), ['work', 'work', 'work-edit', 'work', 'todo']);
  assert.deepStrictEqual([parse('shesh download kholo'), parse('notun download dekhao')], [{ type: 'last-download', show: false }, { type: 'last-download', show: true }]);
});
test('the chat only points to the popup', async () => {
  const calls = [], reply = createBrain({ act() {}, showFind: (x) => calls.push(x) }, {});
  assert.match(await reply('report file khojo'), /popup/); await reply('work mode bodlao');
  assert.deepStrictEqual(calls, [{ tab: 'file', query: 'report' }, { tab: 'work' }]);
});
