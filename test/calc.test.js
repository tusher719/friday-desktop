const test = require('node:test');
const assert = require('node:assert');
const { calc, sayNumber } = require('../src/calc');
const { parse } = require('../src/parser');
const { createWords, WORDS } = require('../src/renderer/words');
const { createMoments, span } = require('../src/moments');
const { createBrain } = require('../src/brain');

test('sums', () => {
  for (const [text, want] of [['250 * 12 koto', '3,000'], ['15% of 800', '120'], ['800 er 15%', '120'], ['800 taka r 15% koto', '120'], ['800 + 15%', '920'], ['1000 - 10%', '900'], ['2+3*4', '14'], ['(2+3)*4=', '20'], ['-5 + 3', '-2'], ['2^10', '1,024'], ['10/4', '2.5'], ['0.1+0.2', '0.3'], ['১২ গুণ ৫ কত', '60'], ['12 x 5', '60'], ['1,50,000 / 3', '50,000'], ['100 bhag 8', '12.5'], ['50 jog 25 biyog 5', '70'], ['hishab: 45 * 3', '135'], ['200 * 5%', '10'], ['1234567 * 1', '1,234,567'], ['10 / 3', '3.333333']])
    { const r = calc(text); assert.ok(r, text); assert.equal(sayNumber(r.value), want, text); assert.equal(parse(text).type, 'calc', text); }
  for (const text of ['5/3/2026', '2026-12-25', '01712-345678', '42', '15%', '5 5 + 2', '2 +', '(2+3', '()', '1..2+3', 'volume 40', 'alert(1)+2', '10 min pore 2 + 2', '1.2.3+4', '2+)']) assert.equal(calc(text), null, text);
  assert.equal(sayNumber(calc('5/0').value), null); assert.equal(calc(`${'('.repeat(90)}1+1${')'.repeat(90)}`), null);
  for (const [text, type] of [['note: 2 + 2', 'note'], ['kaj: 5 * 3', 'todo'], ['volume 40', 'volume'], ['10 min pore 5 + 5 koro mone koriyo', 'reminder']]) assert.equal(parse(text).type, type, text);
});
test('the word game', () => {
  for (const [w] of WORDS) assert.match(w, /^[a-z]{4,12}$/); assert.equal(new Set(WORDS.map(([w]) => w)).size, WORDS.length);
  const g = createWords(), seen = [];
  for (let n = 0; n < WORDS.length * 2; n++) {
    const before = g.now, word = WORDS.find(([, h]) => h === before.hint)[0]; seen.push(word);
    assert.equal([...before.letters].sort().join(''), [...word].sort().join('')); assert.notEqual(before.letters.join(''), word); assert.equal(g.answer, null);
    assert.equal(g.guess('zzz'), 'letters'); assert.equal(g.guess(before.letters.join('')), 'wrong'); assert.equal(g.guess(' '), null);
    const helped = n % 2; if (helped) for (let k = 0; k < 20; k++) assert.ok(g.help().length <= word.length - 2);
    if (n % 5 === 4) { assert.equal(g.skip(), word); assert.ok(g.last); } else { assert.equal(g.guess(word.toUpperCase()), 'right'); assert.equal(g.now.points, before.points + (helped ? 1 : 2)); }
    assert.equal(g.guess(word), null); assert.equal(g.answer, word); g.next(); assert.equal(g.now.number, (n + 1) % 5 + 1); if (n % 5 === 4) assert.equal(g.now.points, 0);
  }
  assert.equal(new Set(seen.slice(0, WORDS.length)).size, WORDS.length); // no word again before all have been
});
test('the break comes when the user wants it', async () => {
  const MIN = 60e3, noon = new Date(2026, 5, 10, 12).getTime(), first = (breakAfter) => { const m = createMoments({ random: () => 0 }); for (let i = 0; i <= 300; i++) { const r = m.next({ now: noon + i * MIN, idle: 0, breakAfter }); if (r?.id === 'break') return [i, r.say]; } return null; };
  assert.equal(first(45)[0], 45); assert.match(first(45)[1], /45 minute/); assert.equal(first(90)[0], 90); assert.match(first(90)[1], /1 hour 30 minutes/); assert.equal(first(undefined)[0], 60); assert.equal(first(0), null); assert.equal(span(120), '2 hours');
  for (const [text, want] of [['45 minute por por break', { type: 'break', minutes: 45 }], ['2 ghonta por por break dio', { type: 'break', minutes: 120 }], ['break bondho', { type: 'break', minutes: 0 }], ['break kotokkhon por por', { type: 'break' }]]) assert.deepEqual(parse(text), want, text);
  assert.equal(parse('30 min por por pani khabo').type, 'reminder');
  let now = 60; const games = [], ask = createBrain({ setBreak: (m) => { now = m; }, breakAfter: () => now, talks: () => true, showGame: (g) => games.push(g), act: () => {} }, {});
  assert.match(await ask('45 minute por por break'), /45 minute/); assert.equal(now, 45); await ask('5 min por por break'); assert.equal(now, 45); await ask('break bondho'); assert.equal(now, 0); assert.match(await ask('break koto khon por por'), /not reminding/);
  for (const t of ['shobdo khela', 'word game kheli', 'memory kheli', 'tic tac toe', 'cholo kheli']) await ask(t); assert.deepEqual(games, ['word', 'word', 'memory', 'ttt', undefined]); assert.match(await ask('5/0'), /zero/); assert.match(await ask('250 * 12 koto'), /3,000/);
});
