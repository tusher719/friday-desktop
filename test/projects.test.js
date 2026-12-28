const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { createStore } = require('../src/store'), { createProjects, fits } = require('../src/projects'), { parseProject } = require('../src/projectwords'), { describe, compose } = require('../src/commit');
const now = new Date(2026, 11, 26, 10).getTime(), DAY = 864e5;
const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-pr-')); t.after(() => fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 })); return d; };

test('a project keeps its tasks, day and languages after a restart', (t) => {
  const file = path.join(temp(t), 'd.json'), b = createProjects(createStore(file)), p = b.add(' My  Shop ');
  assert.equal(b.add('my-shop').id, p.id);
  b.addTask(p.id, 'login page tomorrow', now); b.addTask(p.id, 'cart', now); b.setLangs(p.id, 'React, Node'); b.setStart(p.id, '28 december', now);
  assert.equal(b.setStart(p.id, 'jokhon pari', now), null);
  const again = createProjects(createStore(file)).get(p.id);
  assert.deepEqual([again.name, again.langs, again.start, again.tasks], ['My Shop', 'React, Node', '2026-12-28', [{ text: 'login page', done: false, due: '2026-12-27' }, { text: 'cart', done: false }]]);
  assert.equal(b.tick(p.id, 0, true, 'cart'), null); b.tick(p.id, 1, true, 'cart'); assert.equal(b.left(b.get(p.id)).length, 1);
  b.remove(p.id); assert.equal(b.all().length, 0); b.undo(); assert.equal(b.get(p.id).tasks.length, 2);
});
test('its day is told once, also when the PC was off', (t) => {
  const b = createProjects(createStore(path.join(temp(t), 'd.json'))), p = b.add('Shop');
  b.setLangs(p.id, 'PHP'); b.setStart(p.id, 'tomorrow', now); b.addTask(p.id, 'cart 28 december', now);
  assert.deepEqual(b.due(now), []);
  assert.deepEqual(b.due(now + DAY), ['Shop project today shuru korar kotha (PHP diye)']); assert.deepEqual(b.due(now + DAY), []);
  assert.deepEqual(b.due(now + 4 * DAY), ['Shop: cart']); assert.deepEqual(b.due(now + 5 * DAY), []);
});
test('an editor window tells the project', () => {
  const p = { name: 'My Shop', dir: 'D:\\work\\shop-web' };
  for (const s of ['main.js - shop-web - Visual Studio Code', '● a.ts - shop-web (Workspace) - Cursor', 'Adobe After Effects 2023 - D:\\work\\shop-web\\intro.aep *', 'my-shop.ai @ 50 % (RGB)', 'My Shop - SampleScene - Windows - Unity 2022']) assert.ok(fits(s, p), s);
  for (const s of ['shop.js - other - Visual Studio Code', 'Visual Studio Code', 'x - D:\\work\\shop-web2\\a.aep']) assert.ok(!fits(s, p), s);
});
test('working in a project is told after a moment and not again for hours', (t) => {
  const b = createProjects(createStore(path.join(temp(t), 'd.json'))), p = b.add('shop'), title = 'a.js - shop - Visual Studio Code';
  b.addTask(p.id, 'cart', now); b.setLangs(p.id, 'React');
  const four = (at) => [0, 1, 2, 3].map(() => b.working(title, at));
  assert.deepEqual(four(now), [null, null, null, 'shop: 1 ta kaj baki\ncart\nReact diye']);
  assert.equal(b.last().id, p.id); b.working(null, now); assert.ok(four(now + 3600e3).every((x) => !x)); b.working(null, now); assert.ok(four(now + 5 * 3600e3)[3]);
});
test('words in the chat', () => {
  const p = (s) => parseProject(s, now);
  assert.deepEqual(p('project khata'), { type: 'projects' });
  assert.deepEqual(p('commit message likho'), { type: 'commit', name: null });
  assert.deepEqual(p('website er commit msg dao'), { type: 'commit', name: 'website' });
  assert.deepEqual(p('My Shop project er commit message'), { type: 'commit', name: 'My Shop' });
  assert.deepEqual(p('My Shop project er kaj: login page tomorrow'), { type: 'project-task', name: 'My Shop', text: 'login page tomorrow' });
  assert.deepEqual(p('website project er ki ki kaj baki?'), { type: 'project-left', name: 'website' });
  assert.deepEqual(p('website project tomorrow shuru korbo React ar Node diye korbo'), { type: 'project-plan', name: 'website', due: '2026-12-27', langs: 'React, Node' });
  assert.deepEqual(p('website project kal React, Node diye shuru korbo'), { type: 'project-plan', name: 'website', due: '2026-12-27', langs: 'React, Node' });
  assert.deepEqual(p('website project C# diye korbo'), { type: 'project-plan', name: 'website', due: null, langs: 'C#' });
  assert.deepEqual(p('website project shuru korbo tomorrow React, Node diye'), { type: 'project-plan', name: 'website', due: '2026-12-27', langs: 'React, Node' });
  assert.deepEqual(p('website project tomorrow shuru korbo React diye'), { type: 'project-plan', name: 'website', due: '2026-12-27', langs: 'React' });
  for (const s of ['notun project shuru korbo', 'project khojo website', 'website project kothay', 'ami project korbo', 'note: project er kaj']) assert.equal(p(s), null, s);
});
test('commit messages from a real git project', async (t) => {
  const d = temp(t), g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { cwd: d, stdio: 'pipe' }), put = (f, s) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
  const say = async () => { const r = await describe(d); return r.why || `${r.type}${r.scope ? `(${r.scope})` : ''}: ${r.subject}`; };
  assert.equal(await say(), 'norepo');
  g('init', '-q'); assert.equal(await say(), 'clean');
  put('src/auth.js', 'function login() {\n  return 1;\n}\n'); assert.equal(await say(), 'feat: add auth');
  g('add', '.'); g('commit', '-qm', 'a'); assert.equal(await say(), 'clean');
  put('src/auth.js', 'function login() {\n  return 1;\n}\nfunction logout() {\n}\nconst check = (a) => a;\n'); assert.equal(await say(), 'feat: add logout and check in auth');
  assert.equal((await describe(d)).body, '');
  put('README.md', 'hi'); g('add', 'README.md'); assert.equal(await say(), 'docs: add README'); assert.equal((await describe(d)).staged, true);
  g('add', '.'); g('commit', '-qm', 'b');
  put('src/auth.js', 'function login() {\n  if (x === null) return 0;\n  return 1;\n}\nfunction logout() {\n}\nconst check = (a) => a;\n'); assert.match(await say(), /^fix: update (login|auth)/);
  g('checkout', '-q', '.'); g('mv', 'src/auth.js', 'src/session.js'); assert.equal(await say(), 'refactor: rename auth to session');
  put('বাংলা.css', 'a{}'); g('add', '.'); assert.equal((await describe(d)).count, 2);
});
test('a commit message stays short and knows packages', () => {
  assert.equal(compose([{ path: 'package.json', status: 'M', added: ['    "axios": "^1.2.0",'], removed: [] }, { path: 'package-lock.json', status: 'M', added: ['x'] }]).subject, 'add axios');
  const many = compose(Array.from({ length: 20 }, (_, i) => ({ path: `shop/veryLongFileNameForTheShoppingCartNumber${i}.js`, status: 'A' })));
  assert.ok(`${many.type}(${many.scope}): ${many.subject}`.length <= 72); assert.equal(many.body.split('\n').length, 9);
});
test('projects go along in a backup, and one that is here stays', (t) => {
  const backup = require('../src/backup'), a = createStore(path.join(temp(t), 'a.json')), b = createStore(path.join(temp(t), 'b.json')), pa = createProjects(a), pb = createProjects(b);
  pa.add('Shop'); pa.addTask(1, 'cart tomorrow', now); pa.setLangs(1, 'React'); pa.add('Blog'); pb.add('blog'); pb.addTask(1, 'mine', now);
  const data = backup.unpack(backup.pack(a, now));
  assert.equal(backup.say(backup.bring(b, data, now)), '1 ta project'); assert.equal(backup.say(backup.bring(b, data, now)), '');
  assert.deepEqual(pb.all().map((p) => [p.id, p.name, p.tasks.map((x) => x.text)]), [[1, 'blog', ['mine']], [2, 'Shop', ['cart']]]); assert.equal(pb.find('shop').tasks[0].due, '2026-12-27');
});
