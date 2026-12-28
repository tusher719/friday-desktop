const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFriday } = require('../src/friday/body');
const { classify } = require('../src/activity');
const { parse } = require('../src/parser');

function world(windows, neck) {
  const w = { windows, events: [], shown: {}, mouse: { x: 0, y: 0 } };
  w.body = createFriday({ windows: () => w.windows, windowRect: (id) => w.windows.find((o) => o.id === id) || null, area: () => ({ left: 0, top: 0, right: 1920, bottom: 1040 }), below: () => 1080,
    cursor: () => w.mouse, place: () => {}, emit: (n, d) => w.events.push([n, d]), show: (d) => Object.assign(w.shown, d), random: () => 0.5, neck });
  w.run = (s, each) => { for (let t = 0; t < s; t += 0.016) { each?.(t); w.body.tick(16); } };
  w.names = () => w.events.map(([n]) => n);
  w.body.start(500, 1040); w.run(3);
  return w;
}
const win = (id, left, top, right, bottom) => ({ id, left, top, right, bottom });

test('climbs up the front of a tall window behind her and sits on its edge', () => {
  const w = world([win(7, 300, 300, 900, 1030)]);
  assert.ok(w.body.climb('top'));
  w.run(1.5);
  assert.equal(w.shown.pose, 'climb');
  const y = w.body.state.y;
  w.run(1);
  assert.ok(w.body.state.y < y && w.body.state.x === 500);
  w.run(12);
  assert.deepEqual([w.shown.pose, w.body.state.y, w.body.state.support.id], ['sit', 300, 7]);
});
test('moves along while climbing, and falls when the window closes', () => {
  const w = world([win(7, 300, 300, 900, 1030)]);
  w.body.climb('top'); w.run(2);
  w.windows = [win(7, 400, 300, 1000, 1030)]; w.run(0.1);
  assert.equal(w.body.state.x, 600);
  w.windows = []; w.run(3);
  assert.equal(w.body.state.y, 1040);
  assert.ok(w.names().includes('fall'));
});
test('can be picked up while climbing', () => {
  const w = world([win(7, 300, 300, 900, 1030)]);
  w.body.climb('top'); w.run(2);
  w.body.grab();
  assert.equal(w.shown.pose, 'drag');
});
test('gets dizzy when shaken, not when carried', () => {
  const w = world([]);
  w.mouse = { x: 500, y: 900 }; w.body.grab();
  w.run(2, (t) => { w.mouse = { x: 500 + t * 300, y: 900 }; });
  assert.ok(!w.names().includes('shake'));
  w.run(2, (t) => { w.mouse = { x: 1000 + 150 * Math.sin(t * 18), y: 900 }; });
  assert.ok(w.names().includes('shake'));
});
test('hangs from her own collar', () => {
  const w = world([], 0.83);
  w.mouse = { x: 500, y: 600 }; w.body.grab(); w.run(2);
  assert.ok(Math.abs(w.body.state.y - (600 + 0.83 * 158)) < 1);
});
test('takes out her phone for social sites, not for private pages', () => {
  const chrome = 'C:\\Program Files\\Google\\chrome.exe';
  assert.equal(classify(chrome, '(7) Instagram - Google Chrome'), 'social');
  assert.equal(classify(chrome, 'Facebook - Google Chrome'), 'social');
  assert.equal(classify(chrome, 'Log in - Instagram - Google Chrome'), null);
  assert.ok(Object.values(parse('phone dekho')).includes('social'));
});
test('the chibi model has a big head, short legs and every expression', async () => {
  const { toChibi } = await import('../src/friday/chibi.mjs');
  const b = fs.readFileSync(path.join(__dirname, '../src/friday/assets/shino.vrm'));
  const out = toChibi(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), view = new DataView(out);
  assert.equal(view.getUint32(8, true), out.byteLength);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(out, 20, view.getUint32(12, true))));
  const y = (name) => { let i = j.nodes.findIndex((n) => n.name === name), sum = 0; while (i >= 0) { sum += (j.nodes[i].translation || [0, 0, 0])[1]; const c = i; i = j.nodes.findIndex((n) => (n.children || []).includes(c)); } return sum; };
  assert.ok(y('J_Bip_L_UpperLeg') < 0.6 && y('J_Bip_L_Foot') > 0.05);
  const face = j.meshes[j.nodes.find((n) => n.name === 'Face').mesh].primitives[0];
  assert.equal(face.targets.length, 41);
  const top = Math.max(...j.meshes.flatMap((m) => m.primitives.map((p) => j.accessors[p.attributes.POSITION].max[1])));
  assert.ok((top - y('J_Bip_C_Neck')) / top > 0.38, 'her head is more than a third of her');
});
