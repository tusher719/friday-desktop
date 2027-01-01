const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { THEMES, known } = require('../src/themes'), { parse } = require('../src/parser'), backup = require('../src/backup');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
test('every theme is drawn, and every colour used exists', () => {
  const css = read('renderer/theme.css'), all = new Set([...css.matchAll(/(--[a-z0-9]+):/g)].map((m) => m[1]));
  for (const [id] of THEMES) if (id !== 'golapi') assert.ok(css.includes(`[data-theme="${id}"]`), id);
  for (const f of ['friday/list.css', 'friday/games.css', 'friday/tools.css']) for (const [, v] of read(f).matchAll(/var\((--[a-z0-9]+)\)/g)) assert.ok(all.has(v), `${f}: ${v}`);
});
test('every page with words has the theme', () => { for (const f of ['list', 'tidy', 'games', 'find', 'tools', 'size', 'index']) assert.match(read(`friday/${f}.html`), /theme\.css[^]*theme\.js/, f); });
test('asking for a colour', () => {
  for (const [s, w] of [['rong nil koro', 'akashi'], ['dark mode', 'raat'], ['beguni theme', 'beguni'], ['komla rong koro', 'komla'], ['rong bodlao', 'next'], ['rong', 'list'], ['কালো থিম', 'raat']]) assert.deepStrictEqual(parse(s), { type: 'theme', what: w }, s);
  for (const [s, t] of [['komla ke dudh dao', 'cat'], ['note: rong kinte hobe', 'note'], ['nil rong er file khojo', 'find'], ['work mode', 'work']]) assert.strictEqual(parse(s).type, t, s);
});
test('the colour is in the backup, and only a known one comes back', () => {
  const store = { items: () => [], get: () => null }, back = (theme) => backup.unpack(backup.pack(store, 0, null, { theme }))?.settings?.theme;
  assert.strictEqual(back('beguni'), 'beguni'); assert.strictEqual(back('hack"]'), undefined); assert.ok(!known('toString'));
});
test('every icon a page asks for is drawn', () => {
  const all = new Set([...read('renderer/icons.js').matchAll(/(?:^|\s)(\w+): '</gm)].map((m) => m[1]));
  for (const f of ['list', 'tidy', 'games', 'find', 'tools', 'index']) { const t = read(`friday/${f}.html`); assert.match(t, /icons\.js/); for (const [, n] of t.matchAll(/data-icon="(\w+)"/g)) assert.ok(all.has(n), `${f}: ${n}`); }
  for (const f of ['friday/list-view.js', 'friday/games-view.js', 'friday/find-view.js', 'friday/tidy-view.js']) for (const [, n] of read(f).matchAll(/(?:icon|putIcon|button)\((?:[^()']*(?:\('[a-z]+'\))?, )?'(\w+)'/g)) assert.ok(all.has(n), `${f}: ${n}`);
  for (const [, n] of read('renderer/memory.js').match(/PICTURES = \[(.*)\]/)[1].matchAll(/'(\w+)'/g)) assert.ok(all.has(n), n);
});
