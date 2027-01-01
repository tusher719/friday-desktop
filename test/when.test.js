const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');
const { createStore } = require('../src/store');
const { nextTime, sayWhen } = require('../src/when');

const now = new Date(2026, 5, 10, 15, 0).getTime(); // a Wednesday, 3 in the afternoon
const at = (day, hour, minute = 0, month = 5, year = 2026) => new Date(year, month, day, hour, minute).getTime();
const cases = [
  ['5 tay meeting reminder', at(10, 17), 'meeting'],
  ['10 tay ghumabo mone koriyo', at(10, 22), 'ghumabo'],
  ['2 tay khabo mone koriyo', at(11, 2), 'khabo'],
  ['kal 5 tay meeting reminder', at(11, 17), 'meeting'],
  ['kal bikal 5 tay meeting reminder', at(11, 17), 'meeting'],
  ['agamikal shokal 8:30 tay class mone koriyo', at(11, 8, 30), 'class'],
  ['kal 10 tay daktar mone koriyo', at(11, 10), 'daktar'],
  ['kal meeting mone koriyo', at(11, 9), 'meeting'],
  ['kal bikale bazar mone koriyo', at(11, 17), 'bazar'],
  ['kal raat 1 tay khela mone koriyo', at(12, 1), 'khela'],
  ['aj raat 1 tay khela mone koriyo', at(11, 1), 'khela'],
  ['porshu 11 tay bank mone koriyo', at(12, 11), 'bank'],
  ['3 din pore 4 tay dentist mone koriyo', at(13, 16), 'dentist'],
  ['shukrobar 1 tay namaz mone koriyo', at(12, 13), 'namaz'],
  ['shukrobare dupur 1:30 tay namaz mone koriyo', at(12, 13, 30), 'namaz'],
  ['budhbar 5 tay call mone koriyo', at(10, 17), 'call'],
  ['budhbar 2 tay call mone koriyo', at(17, 14), 'call'],
  ['agami budhbar 5 tay call mone koriyo', at(17, 17), 'call'],
  ['5 july 10 tay exam mone koriyo', at(5, 10, 0, 6), 'exam'],
  ['5 january exam mone koriyo', at(5, 9, 0, 0, 2027), 'exam'],
  ['remind me to call Rahim tomorrow at 5 pm', at(11, 17), 'call Rahim'],
  ['remind me on friday at 10 to pay rent', at(12, 10), 'pay rent'],
  ['কাল বিকাল ৫ টায় মিটিং মনে করিয়ে দিও', at(11, 17), 'মিটিং'],
  ['bazar list 5 tay mone koriyo', at(10, 17), 'bazar list'],
];
for (const [text, time, about] of cases) test(`reminder: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'reminder', at: time, text: about }));
const repeats = [
  ['protidin 10 tay pani khabo mone koriyo', at(11, 10), 'pani khabo', 'day'],
  ['protidin raat 11 tay ghumabo mone koriyo', at(10, 23), 'ghumabo', 'day'],
  ['protidin raat 1 tay backup mone koriyo', at(11, 1), 'backup', 'day'],
  ['every day at 5 pm walk reminder', at(10, 17), 'walk', 'day'],
  ['proti shukrobar 1 tay namaz mone koriyo', at(12, 13), 'namaz', 'week'],
  ['প্রতিদিন সকাল ৮ টায় ওষুধ মনে করিয়ে দিও', at(11, 8), 'ওষুধ', 'day'],
];
for (const [text, time, about, repeat] of repeats) test(`repeats: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'reminder', at: time, text: about, repeat }));

test('things that are not a new reminder', () => {
  assert.equal(parse('aj 2 tay... mone koriyo'.replace('...', ''), at(10, 15)).type, 'reminder-past');
  assert.equal(parse('aj shokal 8 tay class mone koriyo', now).type, 'reminder-past');
  assert.equal(parse('kal er reminder dekhao', now).type, 'reminder-list');
  assert.equal(parse('protidin er reminder 1 delete', now).type, 'reminder-delete');
  assert.equal(parse('kalker kaj 6 tay mone koriyo', now).at, at(11, 18));
  assert.equal(parse('5 ta dim kinbo mone koriyo', now).type, 'reminder-help');
  assert.equal(parse('kal 25:00 e meeting reminder', now).type, 'reminder-help');
  assert.equal(parse('31 february exam mone koriyo', now).type, 'reminder-help');
});
test('"Friday" in front is her name, not the day', () => {
  assert.deepStrictEqual(parse('Friday bikal 5 tay meeting reminder', now), { type: 'reminder', at: at(10, 17), text: 'Friday meeting', named: true });
  assert.equal(parse('Friday, kal 5 tay meeting reminder', now).at, at(11, 17));
  assert.equal(parse('Friday kal 5 tay meeting reminder', now).at, at(11, 17));
  assert.equal(parse('friday te 5 tay meeting reminder', now).at, at(12, 17));
});
test('repeating reminders stay, and missed days ring only once', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')), 'data.json'), s = createStore(file);
  s.addReminder(at(10, 10), 'pani', 'day'); s.addReminder(at(10, 13), 'namaz', 'week'); s.addReminder(at(10, 14), 'once');
  assert.deepStrictEqual(s.takeDue(at(13, 9)).map((r) => r.text), ['pani', 'namaz', 'once']);
  assert.deepStrictEqual(createStore(file).reminders(), [{ at: at(13, 10), text: 'pani', repeat: 'day' }, { at: at(17, 13), text: 'namaz', repeat: 'week' }]);
  assert.equal(s.takeDue(at(13, 9, 1)).length, 0);
  assert.equal(s.takeDue(at(13, 10)).length, 1);
  assert.equal(nextTime(at(10, 10), 'day', at(10, 10)), at(11, 10));
});
test('she says when', () => {
  assert.equal(sayWhen({ at: at(10, 17) }, now), 'Today, 5:00 PM');
  assert.equal(sayWhen({ at: at(11, 17) }, now), 'Tomorrow, 5:00 PM');
  assert.equal(sayWhen({ at: at(12, 13) }, now), 'In 2 days, Fri 12 Jun, 1:00 PM');
  assert.equal(sayWhen({ at: at(11, 10), repeat: 'day' }, now), 'Every day 10:00 AM');
  assert.equal(sayWhen({ at: at(12, 13), repeat: 'week' }, now), 'Every Friday 1:00 PM');
});

const media = { pause: ['gaan thamao', 'gaan bondho koro', 'music pause koro', 'pause', 'pause koro', 'video thamao', 'গান থামাও', 'Friday, gaan ta thamao'], play: ['gaan chalao', 'abar gaan chalao', 'gaan chalu koro', 'play', 'resume', 'গান চালাও'],
  next: ['porer gaan', 'next', 'next song', 'gaan bodlao', 'porer gaan chalao', 'পরের গান'], previous: ['ager gaan', 'previous song', 'আগের গান'], what: ['ki gaan cholche', 'kon gaan bajche', 'gaan er nam ki', 'কি গান চলছে'] };
for (const [action, texts] of Object.entries(media)) for (const text of texts) test(`music: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'media', action }));
test('nearby words still mean what they did', () => {
  for (const [text, type] of [['music folder kholo', 'folder'], ['spotify kholo', 'app'], ['youtube e lofi song khojo', 'search'], ['sound bondho koro', 'volume'], ['chrome bondho koro', 'close'], ['pomodoro thamao', 'pomodoro-stop'], ['nacho', 'play'], ['gaan thamao mone koriyo 10 min pore', 'reminder'], ['note: porer gaan', 'note']]) assert.equal(parse(text, now).type, type, text);
});
test('her answers about music fit what happened', async () => {
  let state; const reply = createBrain({ media: async () => state, act() {} }, {});
  for (const [s, text, want] of [[{ found: true, playing: false }, 'gaan thamao', /Nothing is playing/], [{ found: true, playing: true, ok: true }, 'gaan thamao', /paused/], [{ found: false }, 'gaan chalao', /No music is open/], [{ found: true, playing: true }, 'gaan chalao', /already playing/],
    [{ found: true, playing: true, ok: false }, 'porer gaan', /cannot change songs/], [{ found: true, playing: true, ok: true, title: 'Tara', artist: 'A' }, 'ki gaan cholche', /Tara\nA/]]) { state = s; assert.match(await reply(text), want); }
});

const MIN = 60e3;
for (const [text, minutes, about] of [
  ['2 ghonta por por pani', 120, 'pani'], ['2 ghonta por por pani khabo mone koriyo', 120, 'pani khabo'], ['proti 2 ghonta pani khabo mone koriyo', 120, 'pani khabo'],
  ['every hour water reminder', 60, 'water'], ['every 45 minutes stretch', 45, 'stretch'], ['dui ghonta porpor pani', 120, 'pani'], ['adha ghonta por por chokh bishram', 30, 'chokh bishram'],
  ['der ghonta por por pani', 90, 'pani'], ['1 ghonta 30 minute por por pani', 90, 'pani'], ['proti ghontay pani', 60, 'pani'], ['ghontay ghontay pani mone koriyo', 60, 'pani'],
  ['২ ঘণ্টা পর পর পানি', 120, 'পানি'], ['দেড় ঘণ্টা পর পর পানি', 90, 'পানি'], ['Friday 2 ghonta por por pani', 120, 'pani'],
]) test(`every so often: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'reminder', at: now + minutes * MIN, text: about, repeat: minutes * MIN }));
test('says so when it is too often or too much to understand', () => {
  assert.deepStrictEqual(parse('2 min por por pani', now), { type: 'reminder-every', why: 'short' });
  assert.deepStrictEqual(parse('shukrobar 2 ghonta por por pani', now), { type: 'reminder-every', why: 'cannot' });
  assert.deepStrictEqual(parse('shokal 9 tay theke 2 ghonta por por pani', now), { type: 'reminder-every', why: 'cannot' });
  assert.equal(parse('2 ghonta por por', now).type, 'reminder-help');
  assert.equal(parse('proti din 10 tay pani mone koriyo', now).repeat, 'day');
  assert.equal(parse('2 ghonta pore pani mone koriyo', now).repeat, undefined);
  assert.equal(parse('2 ghonta pore shutdown', now).type, 'shutdown');
});
test('every 2 hours: keeps its rhythm, and starts anew after the PC was off', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')), 'data.json'), s = createStore(file), h = 60 * MIN;
  s.addReminder(now + 2 * h, 'pani', 2 * h);
  assert.equal(s.takeDue(now + 2 * h - 1).length, 0);
  assert.equal(s.takeDue(now + 2 * h + 500).length, 1);
  assert.equal(createStore(file).reminders()[0].at, now + 4 * h, 'does not drift');
  assert.equal(s.takeDue(now + 5 * h).length, 1, 'an hour late: still rings');
  assert.equal(s.reminders()[0].at, now + 7 * h);
  assert.equal(s.takeDue(now + 20 * h).length, 0, 'after a night: quiet');
  assert.equal(s.reminders()[0].at, now + 22 * h);
  assert.equal(sayWhen({ at: now + 90 * MIN, repeat: 90 * MIN }, now), 'Every 1 hour 30 minutes (next 4:30 PM)');
});

const H = 60;
for (const [text, first, every, from, to, about] of [
  ['shokal 9 ta theke raat 10 ta porjonto 2 ghonta por por pani', at(10, 17), 120, 9 * H, 22 * H, 'pani'], ['2 ghonta por por pani shokal 9 ta theke raat 10 ta porjonto', at(10, 17), 120, 9 * H, 22 * H, 'pani'],
  ['protidin shokal 9 tay theke raat 10 tay porjonto 2 ghonta por por pani mone koriyo', at(10, 17), 120, 9 * H, 22 * H, 'pani'], ['9 ta theke 10 ta 2 ghonta por por pani', at(10, 17), 120, 9 * H, 22 * H, 'pani'],
  ['every 2 hours from 9 am to 5 pm water', at(10, 17), 120, 9 * H, 17 * H, 'water'], ['raat 10 ta theke shokal 6 ta porjonto 2 ghonta por por oshudh', at(10, 22), 120, 22 * H, 30 * H, 'oshudh'],
  ['shokal 8 ta theke raat 12 ta porjonto 4 ghonta por por oshudh', at(10, 16), 240, 8 * H, 24 * H, 'oshudh'], ['সকাল ৯টা থেকে রাত ১০টা পর্যন্ত ২ ঘণ্টা পর পর পানি', at(10, 17), 120, 9 * H, 22 * H, 'পানি'],
]) test(`within hours: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'reminder', at: first, text: about, repeat: { every: every * MIN, from, to } }));
for (const [text, first, days, about] of [
  ['2 din por por gach e pani', at(11, 9), 2, 'gach e pani'], ['3 din por por shokal 8 tay oshudh mone koriyo', at(11, 8), 3, 'oshudh'], ['ek din por por gym', at(11, 9), 2, 'gym'],
  ['proti 2 din e bikal 5 tay gym', at(10, 17), 2, 'gym'], ['২ দিন পর পর গাছে পানি', at(11, 9), 2, 'গাছে পানি'],
]) test(`every few days: ${text}`, () => assert.deepStrictEqual(parse(text, now), { type: 'reminder', at: first, text: about, repeat: { days } }));
test('within hours: stops at night, goes on in the morning, also after the PC was off', () => {
  const day = { every: 120 * MIN, from: 9 * H, to: 22 * H }, night = { every: 120 * MIN, from: 22 * H, to: 30 * H };
  assert.equal(nextTime(at(10, 19), day, at(10, 19)), at(10, 21));
  assert.equal(nextTime(at(10, 21), day, at(10, 21)), at(11, 9));
  assert.equal(nextTime(at(10, 17), day, at(12, 10)), at(12, 11));
  assert.equal(nextTime(at(10, 22), night, at(10, 22)), at(11, 0));
  assert.equal(nextTime(at(11, 6), night, at(11, 6)), at(11, 22));
  assert.equal(nextTime(at(10, 9), { days: 2 }, at(10, 9)), at(12, 9));
  assert.equal(nextTime(at(10, 9), { days: 2 }, at(13, 9)), at(14, 9), 'keeps to its own days');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')), 'data.json'), s = createStore(file);
  s.addReminder(at(10, 21), 'pani', day); s.addReminder(at(10, 9), 'gach', { days: 2 });
  assert.deepEqual(s.takeDue(at(11, 8)).map((r) => r.text), ['gach'], 'last night is no news, a missed day is');
  assert.deepEqual(createStore(file).reminders().map((r) => r.at), [at(11, 9), at(12, 9)]);
  assert.equal(sayWhen({ at: at(10, 17), repeat: day }, now), 'Every 2 hours, 9:00 AM - 10:00 PM (next 5:00 PM)');
  assert.equal(sayWhen({ at: at(12, 9), repeat: { days: 2 } }, now), 'Every 2 days 9:00 AM (next Fri 12 Jun, 9:00 AM)');
});

test('days are named as seen from today', () => {
  const { sayDay } = require('../src/when'), day = (n) => new Date(2026, 5, 10 + n, 0, 5).getTime(), late = new Date(2026, 5, 10, 23, 50).getTime();
  assert.deepEqual([-40, -3, -1, 0, 1, 3, 7].map((n) => sayDay(day(n), late)), ['Fri 1 May', '3 days ago', 'Yesterday', 'Today', 'Tomorrow', 'In 3 days, Sat 13 Jun', 'Wed 17 Jun']);
});
