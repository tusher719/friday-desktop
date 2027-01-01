const test = require('node:test');
const assert = require('node:assert');
const { createEar, RATE, LONG, EVERY } = require('../src/renderer/hear');
const { createSongs, hintOf, scores, createJudge, musical } = require('../src/songmood');
const { classify, couldBeSong } = require('../src/activity');
const { make } = require('./help/songs');
const hear = (kind, vol = 1) => { const s = make(kind, 22, RATE).map((v) => v * vol), e = createEar(); for (let i = LONG; i < s.length; i += Math.round(RATE * EVERY / 1000)) e.feed(s.subarray(i - LONG, i)); return e.tell(); };
const KINDS = [['sad', 'sad'], ['soft', 'soft'], ['dj', 'dj'], ['rock', 'rock'], ['pop', 'happy']];

for (const [music, kind] of KINDS.filter(([m]) => m !== 'rock')) test(`a ${music} song is heard as ${kind}, loud or quiet`, () => {
  for (const vol of [1, 0.03]) {
    const s = createSongs(), n = hear(music, vol);
    let last = null;
    for (let t = 0; t < 9000; t += 1500) last = s.feed(n, t) ?? last;
    assert.strictEqual(last, kind, JSON.stringify(scores(n)));
  }
});
test('the title helps', () => {
  assert.deepStrictEqual(['Koster gaan 2024', 'Bangla DJ remix nonstop', 'Artcell - Oniket Prantor', 'Lofi beats to relax', 'Tumi robe nirobe', 'কষ্টের গান'].map(hintOf), ['sad', 'dj', 'rock', 'soft', null, 'sad']);
  const s = createSongs(); s.title('Sad song - YouTube', 0); s.feed(null, 0);
  assert.strictEqual(s.feed(null, 3000), 'sad'); // even when it cannot be heard
  assert.strictEqual(s.title('(2) Sad song - YouTube', 3500), false);
  assert.strictEqual(s.title('(3) Sad song - YouTube', 4000), false);
});
test('a short quiet part does not change her mind, another song does', () => {
  const s = createSongs(), dj = hear('dj'), sad = hear('sad');
  let t = 0; const play = (n, seconds) => { let got; for (const end = t + seconds * 1000; t < end; t += 1500) got = s.feed(n, t) ?? got; return got; };
  s.title('a', 0); assert.strictEqual(play(dj, 30), 'dj');
  assert.strictEqual(play(sad, 6), undefined);
  assert.strictEqual(play(dj, 10), undefined);
  s.title('b', t); assert.strictEqual(play(sad, 12), 'sad');
});
test('silence says nothing, and more songs on YouTube are known as music', () => {
  const e = createEar(); for (let i = 0; i < 300; i++) e.feed(new Float32Array(LONG));
  assert.strictEqual(e.tell(), null);
  const chrome = 'C:\\x\\chrome.exe';
  assert.strictEqual(classify(chrome, 'Bangla DJ 2025 - YouTube - Google Chrome'), 'music');
  assert.strictEqual(classify(chrome, 'Oporadhi | Official Video - YouTube - Google Chrome'), 'music');
  assert.strictEqual(classify(chrome, 'Movie official trailer - YouTube - Google Chrome'), 'video');
});
test('music is told from talking, and a pause does not end the song', () => {
  for (const [music] of KINDS) assert.ok(musical(hear(music)) > 0.65, music);
  assert.ok(musical(hear('talk')) < 0.4, String(musical(hear('talk'))));
  const j = createJudge(), song = hear('pop'), talk = hear('talk');
  assert.deepStrictEqual([j.feed(song, 0), j.feed(song, 1500), j.feed(song, 3000)], [false, false, true]);
  assert.deepStrictEqual([j.feed(null, 4500), j.feed(talk, 6000), j.feed(song, 9000), j.feed(talk, 10500), j.feed(talk, 19500)], [true, true, true, true, false]);
});
test('which videos may be songs', () => {
  assert.deepStrictEqual(['Tujhe Kitna Chahne Lage - YouTube - Google Chrome', 'Bangla Natok 2025 - YouTube - Google Chrome', 'Phone review - YouTube - Google Chrome', 'YouTube - Google Chrome', 'My bank - YouTube - Google Chrome'].map(couldBeSong), [true, false, false, false, false]);
});
// The numbers of 70 real songs and videos, measured once; the kinds were given by hand.
const REAL = require('./help/real-songs.json');
test('real songs are mostly known by their sound, and better with the title', () => {
  const songs = REAL.filter(([k]) => k !== 'talk'), best = (s, h, n) => Object.entries(scores(s, h, n)).sort((a, b) => b[1] - a[1])[0][0], calm = (k) => (['sad', 'soft'].includes(k) ? 'calm' : k);
  const right = songs.filter(([k, s]) => calm(best(s)) === calm(k)).length / songs.length, told = songs.filter(([k, s]) => best(s, k, 9) === k).length / songs.length;
  assert.ok(right > 0.72, String(right)); assert.ok(told > 0.9, String(told));
  assert.ok(songs.filter(([k, s]) => /sad|soft/.test(k) && ['dj', 'rock'].includes(best(s))).length <= 4); // no jumping to a calm song
});
test('who plays helps too', () => {
  assert.deepStrictEqual(['Martin Garrix - Animals', 'AC/DC - Thunderstruck', 'Adele - Someone Like You', 'Yiruma - River Flows in You', 'Arijit Singh DJ remix', 'ABBA - Dancing Queen'].map(hintOf), ['dj', 'rock', 'sad', 'soft', 'dj', null]);
});
