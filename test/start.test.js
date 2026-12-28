const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { toBijoy, toUnicode, change } = require('../src/bangla'), { createTimes, sayTime } = require('../src/times'), { createSeries, episodeOf } = require('../src/series'), { createKeeper } = require('../src/keep'), { findEditors, webAddress, startProject, sayStart } = require('../src/launch'), { createStore } = require('../src/store');
const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-st-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const same = (s) => s.normalize('NFC').replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df');

test('Bijoy as people type it', () => {
  const known = { 'আমি তুমি': 'Avwg Zzwg', 'কিছু একটু': 'wKQz GKUz', 'প্রকৃতি': 'cÖK…wZ', 'কেন দেশ হয়েছে': '†Kb †`k n‡q‡Q', 'তৈরি': 'ˆZwi', 'কর্তা': 'KZ©v', 'বাংলাদেশ।': 'evsjv‡`k|', 'শুরু গুরু হৃদয়': 'ïiæ ¸iæ ü`q', 'স্বাধীনতা': '¯^vaxbZv', 'বিজ্ঞান': 'weÁvb', 'চাঁদ': 'Puv`' };
  for (const [u, b] of Object.entries(known)) { assert.equal(toUnicode(toBijoy(u)), same(u)); if (u !== 'চাঁদ') assert.equal(toBijoy(u), b); }
  assert.equal(toUnicode('Pvu`'), 'চাঁদ');
});
test('hard words survive both ways', () => {
  const words = 'শিক্ষা কর্তৃপক্ষ রাষ্ট্র সংস্কৃতি বিশ্ববিদ্যালয় ঐতিহ্য সৌন্দর্য কৌশল সম্পূর্ণ লক্ষ্মী যন্ত্র মন্ত্রী স্বাস্থ্য উজ্জ্বল চট্টগ্রাম সিদ্ধান্ত অর্থনৈতিক বৃহস্পতিবার ১২৩৪৫ শ্রেণি আর্দ্র ব্রাহ্মণ চিহ্ন অপরাহ্ণ কার্যক্রম কিন্তু বস্তু পৌঁছানো উৎসব দুঃখ গাঢ় প্ল্যান র‍্যাব ত্রুটি নির্দিষ্ট স্ফূর্তি';
  for (const w of words.split(' ')) { assert.equal(toUnicode(toBijoy(w)), same(w)); assert.doesNotMatch(toBijoy(w), /[\u0980-\u09ff]/); }
  assert.equal(toUnicode('AšÍi Mš—e¨ c\u00advb'), 'অন্তর গন্তব্য প্লান');
  assert.deepEqual(change('Avwg'), { to: 'unicode', text: 'আমি' }); assert.equal(change('আমি').to, 'bijoy');
});
test('time is counted per program, project and day', (t) => {
  const file = path.join(temp(t), 't.json'), a = createTimes(file), day = new Date(2026, 11, 26, 10).getTime();
  const go = (from, minutes, what) => { for (let i = 0; i <= minutes * 40; i++) a.feed({ idle: 0, ...what }, from + i * 1500); };
  go(day - 864e5, 10, { exe: 'code', project: 'shop' }); go(day, 30, { exe: 'code', project: 'shop' }); go(day + 36e5, 5, { exe: 'explorer' }); go(day + 72e5, 5, { exe: 'chrome', idle: 500 }); go(day + 72e5 + 1e6, 2, { exe: 'vlc', idle: 500, watching: true }); go(day + 108e5, 0.5, { exe: 'maya' });
  a.save(); const b = createTimes(file), l = (k, f, u) => b.list(k, f, u, day).map((x) => [x.name, Math.round(x.ms / 60e3)]);
  assert.deepEqual(l('apps', 0, 0), [['VS Code', 30], ['VLC', 2]]); assert.deepEqual(l('projects', 1, 1), [['shop', 10]]); assert.deepEqual(l('apps', 0, 6)[0], ['VS Code', 40]);
  assert.equal(sayTime(90 * 60e3), '1 ghonta 30 min'); b.clear(); assert.deepEqual(createTimes(file).list('apps', 0, 6, day), []);
});
test('names of episodes', () => {
  for (const [n, s] of [['Some Long Show S06E05  1080p x265.mkv', 'Some Long Show 6 5'], ['Show.Name.s01.e12.mkv', 'Show Name 1 12'], ['Show 2x07.avi', 'Show 2 7'], ['[Grp] Anime - Episode 9.mp4', 'Anime 1 9'], ['Show - Season 2 Ep 3.mkv', 'Show 2 3']]) { const e = episodeOf(n); assert.equal(`${e?.show} ${e?.season} ${e?.ep}`, s, n); }
  for (const n of ['2025-08-28 18-05-38.mkv', '221-40-074.mp4', 'Movie.2017.720p.mkv', '010 intro.mp4', 'film 1920x1080.mp4']) assert.equal(episodeOf(n), null, n);
});
test('the last episode is remembered and the next one found', async (t) => {
  const d = temp(t), s1 = path.join(d, 'tv', 'Season 1'), s2 = path.join(d, 'tv', 'Season 2'), recent = path.join(d, 'recent'); for (const x of [s1, s2, recent]) fs.mkdirSync(x, { recursive: true });
  for (const n of ['Show S01E01.mkv', 'Show S01E02.mkv', 'Show S01E10.mkv', 'Other S01E03.mkv']) fs.writeFileSync(path.join(s1, n), ''); fs.writeFileSync(path.join(s2, 'Show S02E01.mkv'), '');
  const link = (n, at) => { const l = path.join(recent, `${n}.lnk`); fs.writeFileSync(l, ''); fs.utimesSync(l, at, at); }; link('Show S01E02.mkv', 2000); link('Show S01E01.mkv', 1000);
  const s = createSeries(createStore(path.join(d, 'd.json')), { recent, target: (l) => path.join(s1, path.basename(l, '.lnk')) }); await s.look();
  assert.deepEqual((await s.list()).map((x) => [x.show, x.season, x.ep, x.next]), [['Show', 1, 2, { season: 1, ep: 10 }]]);
  assert.ok(await s.playing('Show S01E10.mkv - VLC media player', 3e6)); assert.deepEqual((await s.next('show')).season, 2); assert.equal(s.find('sho'), 'show');
  s.drop('show'); await s.look(); assert.equal((await s.list()).length, 0); s.note(path.join(s2, 'Show S02E01.mkv'), Date.now() + 1000); assert.equal((await s.list())[0].next, null);
});
test('older versions are kept, limited, and never replace a file', async (t) => {
  const d = temp(t), dir = path.join(d, 'poster'), home = path.join(d, 'home'), p = { id: 1, name: 'Poster: 1', dir }; fs.mkdirSync(path.join(dir, 'in'), { recursive: true }); fs.mkdirSync(home);
  const k = createKeeper({ home, free: async () => 1e12, limits: { versions: 3 } }), f = path.join(dir, 'in', 'a.ai'), base = new Date(2026, 5, 1, 10).getTime();
  const save = (text, at) => { fs.writeFileSync(f, text); fs.utimesSync(f, at / 1000, at / 1000); }; fs.writeFileSync(path.join(dir, 'note.txt'), 'x');
  for (let i = 0; i < 5; i++) { save(`v${i}`, base + i * 36e5); assert.equal(await k.run([p], base + i * 36e5 + 60e3), 1); assert.equal(await k.run([p], base + i * 36e5 + 90e3), 0); }
  save('soon', base + 4 * 36e5 + 6e5); assert.equal(await k.run([p], base + 5 * 36e5), 0);
  const [one] = await k.list(p); assert.equal(one.versions.length, 3); assert.equal(fs.readFileSync(one.versions[2].file, 'utf8'), 'v2');
  const back = await k.back(p, { name: one.name, version: one.versions[2] }); assert.equal(back, path.join(dir, 'in', 'a (2026-06-01 12.00).ai')); assert.notEqual(await k.back(p, { name: one.name, version: one.versions[2] }), back); assert.equal(fs.readFileSync(f, 'utf8'), 'soon');
  const full = createKeeper({ home, free: async () => 1e9 }); save('later', base + 9 * 36e5); assert.equal(await full.run([p], base + 10 * 36e5), 0);
  const small = createKeeper({ home, free: async () => 1e12, limits: { all: 5 } }); await small.run([p], base + 10 * 36e5); assert.deepEqual((await small.list(p)).map((x) => x.versions.length)[0], 1);
});
test('a project starts its editor, apps and browser', async (t) => {
  const d = temp(t), seen = [], dir = path.join(d, 'shop'); fs.mkdirSync(dir);
  assert.equal(webAddress('localhost:3000'), 'http://localhost:3000/'); assert.equal(webAddress('shop.test/admin'), 'http://shop.test/admin'); assert.equal(webAddress('github.com/x'), 'https://github.com/x'); for (const x of ['', 'shop', 'file:///c:/x', 'javascript:alert(1)', 'a b.com']) assert.equal(webAddress(x), null, x);
  const how = { editors: [{ id: 'code', name: 'VS Code', exe: 'code.exe' }], apps: async () => [{ Name: 'Laragon', AppID: 'l' }, { Name: 'Figma', AppID: 'f' }], count: (n) => (n === 'figma' ? 1 : 0), open: (a) => seen.push(a.Name), browse: async (u) => seen.push(u), edit: async (e, x) => seen.push(`${e} ${path.basename(x)}`), wait: async () => {} };
  const p = { name: 'shop', dir, open: { editor: 'code', url: 'http://localhost/', apps: [{ id: 'l', name: 'Laragon' }, { id: 'f', name: 'Figma' }, { id: 'x', name: 'Gone' }] } }, r = await startProject(p, how);
  assert.deepEqual(seen, ['Laragon', 'code.exe shop', 'http://localhost/']); assert.equal(sayStart(p, r), 'shop er kaj shuru! Khulchi: Laragon, VS Code, browser\nAge thekei khola: Figma\nPelam na: Gone');
  assert.deepEqual((await startProject({ ...p, dir: path.join(d, 'gone'), open: { editor: 'code' } }, how)).missing, ['project er folder']);
  fs.writeFileSync(path.join(d, 'a.lnk'), ''); fs.writeFileSync(path.join(d, 'b.lnk'), ''); assert.deepEqual(findEditors([d], (l) => (l.endsWith('a.lnk') ? 'C:\\x\\Code.exe' : 'C:\\x\\setup.exe'), () => true).map((e) => e.id), ['code']);
});
