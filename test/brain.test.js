const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');
const { createStore } = require('../src/store');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cases = [
  ['chrome kholo', { type: 'app', name: 'google chrome' }],
  ['Open Notepad', { type: 'app', name: 'notepad' }],
  ['নোটপ্যাড খোলো', { type: 'app', name: 'notepad' }],
  ['calculator ta khule dao', { type: 'app', name: 'calculator' }],
  ['downloads folder kholo', { type: 'folder', key: 'downloads' }],
  ['ডাউনলোড ফোল্ডার খোলো', { type: 'folder', key: 'downloads' }],
  ['youtube kholo', { type: 'url', url: 'https://www.youtube.com', label: 'youtube' }],
  ['prothomalo.com kholo', { type: 'url', url: 'https://prothomalo.com', label: 'prothomalo.com' }],
  ['youtube e lofi song khojo', { type: 'search', site: 'youtube', query: 'lofi song' }],
  ['google e dhaka weather search koro', { type: 'search', site: 'google', query: 'dhaka weather' }],
  ['volume 40', { type: 'volume', action: 'set', value: 40 }],
  ['ভলিউম ৫০ করো', { type: 'volume', action: 'set', value: 50 }],
  ['volume barao', { type: 'volume', action: 'change', value: 10 }],
  ['volume 20 komao', { type: 'volume', action: 'change', value: -20 }],
  ['mute', { type: 'volume', action: 'mute' }],
  ['unmute koro', { type: 'volume', action: 'unmute' }],
  ['screenshot nao', { type: 'screenshot' }],
  ['pc lock koro', { type: 'lock' }],
  ['pc status', { type: 'system' }],
  ['koyta baje?', { type: 'time' }],
  ['30 min pore shutdown', { type: 'shutdown', seconds: 1800 }],
  ['shutdown cancel', { type: 'shutdown-cancel' }],
  ['constructor kholo', { type: 'app', name: 'constructor' }],
  ['dourao', { type: 'act', pose: 'run' }],
  ['bosho to', { type: 'act', pose: 'sit' }],
  ['দৌড়াও', { type: 'act', pose: 'run' }],
  ['window er upore bosho', { type: 'climb', where: 'top' }],
  ['window e bosho', { type: 'climb', where: 'top' }],
  ['window er bhitore bosho', { type: 'climb', where: 'inside' }],
  ['niche namo', { type: 'climb', where: 'down' }],
  ['উইন্ডোর উপরে বসো', { type: 'climb', where: 'top' }],
  ['rock paper scissors', { type: 'game', which: 'rps' }],
  ['cholo lukochuri kheli', { type: 'game', which: 'hide' }],
  ['লুকোচুরি', { type: 'game', which: 'hide' }],
  ['chocolate khao', { type: 'food', what: 'chocolate' }],
  ['চা খাও', { type: 'food', what: 'cha' }],
  ['bondhutto', { type: 'friend' }],
  ['nacho', { type: 'play', what: 'music' }],
  ['boi poro', { type: 'play', what: 'read' }],
  ['বই পড়ো', { type: 'play', what: 'read' }],
  ['sorry', { type: 'sorry' }],
  ['ami sorry go', { type: 'sorry' }],
  ['মাফ করো', { type: 'sorry' }],
  ['tumi pocha', { type: 'rude' }],
  ['tumi onek cute', { type: 'chat', topic: 'love' }],
  ['raag koro', { type: 'act', mood: 'angry' }],
  ['ভয় পাও', { type: 'act', mood: 'scared' }],
  ['ভলিউম বাড়াও', { type: 'volume', action: 'change', value: 10 }],
  ['amar mon valo na', { type: 'unknown' }],
];
for (const [text, want] of cases) test(`parse: ${text}`, () => assert.deepStrictEqual(parse(text), want));

const now = new Date(2026, 0, 10, 14, 0).getTime();
const at = (day, h, m = 0) => new Date(2026, 0, day, h, m).getTime();
const saved = [
  ['10 min pore pani khabo', { type: 'reminder', at: now + 600e3, text: 'pani khabo' }],
  ['2 ghonta pore meeting', { type: 'reminder', at: now + 7200e3, text: 'meeting' }],
  ['10 min pore', { type: 'unknown' }],
  ['10 min pore pani khabo mone koriyo', { type: 'reminder', at: now + 600e3, text: 'pani khabo' }],
  ['১০ মিনিট পরে পানি খাবো মনে করিয়ে দিও', { type: 'reminder', at: now + 600e3, text: 'পানি খাবো' }],
  ['remind me in 2 hours to call Rahim', { type: 'reminder', at: now + 7200e3, text: 'call Rahim' }],
  ['bikal 5 tay meeting reminder', { type: 'reminder', at: at(10, 17), text: 'meeting' }],
  ['shokal 8:30 tay class ache mone koriyo', { type: 'reminder', at: at(11, 8, 30), text: 'class ache' }],
  ['raat 10 tay ghumabo mone koriyo', { type: 'reminder', at: at(10, 22), text: 'ghumabo' }],
  ['raat 2 tay khela reminder', { type: 'reminder', at: at(11, 2), text: 'khela' }],
  ['5 pm meeting reminder', { type: 'reminder', at: at(10, 17), text: 'meeting' }],
  ['20 min pore pc shutdown korbo mone koriyo', { type: 'reminder', at: now + 1200e3, text: 'pc shutdown korbo' }],
  ['meeting reminder', { type: 'reminder-help' }],
  ['reminder dekhao', { type: 'reminder-list' }],
  ['reminder 2 delete', { type: 'reminder-delete', number: 2 }],
  ['note: Bazar korte hobe, dim 12 ta!', { type: 'note', text: 'Bazar korte hobe, dim 12 ta!' }],
  ['note koro Rahim ke call', { type: 'note', text: 'Rahim ke call' }],
  ['note dekhao', { type: 'note-list' }],
  ['note 1 delete koro', { type: 'note-delete', number: 1 }],
  ['notepad kholo', { type: 'app', name: 'notepad' }],
];
for (const [text, want] of saved) test(`parse: ${text}`, () => assert.deepStrictEqual(parse(text, now), want));

test('store keeps data across restarts and hands out due reminders once', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-')), 'data.json');
  const a = createStore(file);
  a.addReminder(200, 'later');
  a.addReminder(100, 'first');
  a.addNote('x');
  const b = createStore(file);
  assert.deepStrictEqual(b.takeDue(150), [{ at: 100, text: 'first' }]);
  assert.deepStrictEqual(b.takeDue(150), []);
  assert.strictEqual(b.removeNote(0), null);
  assert.strictEqual(b.removeNote(1).text, 'x');
  assert.deepStrictEqual(createStore(file).reminders(), [{ at: 200, text: 'later' }]);
});

test('shutdown runs only after an immediate yes', async () => {
  const calls = [];
  const reply = createBrain({ shutdown: async (s) => calls.push(s) });
  await reply('shutdown koro');
  await reply('na');
  await reply('ha');
  assert.deepStrictEqual(calls, []);
  await reply('shutdown koro');
  await reply('help');
  await reply('ha');
  assert.deepStrictEqual(calls, []);
  await reply('10 min pore shutdown');
  await reply('ha');
  assert.equal(calls.length, 1); assert.ok(calls[0] > 570 && calls[0] <= 600, `${calls[0]}`); // the time since the order is taken off
});

test('while angry she refuses orders about herself but still does PC work', async () => {
  const done = [];
  const reply = createBrain({ angry: () => true, act: (a) => done.push(a), climb: () => done.push('climb'), openApp: async (n) => { done.push(n); return n; } });
  assert.match(await reply('dourao'), /sorry/);
  assert.match(await reply('window er upore bosho'), /sorry/);
  assert.deepStrictEqual(done, []);
  await reply('notepad kholo');
  assert.deepStrictEqual(done, ['notepad']);
  assert.match(await reply('sorry'), /forgive you/);
  assert.deepStrictEqual(done.at(-1), { forgive: true });
});
test('good night sends her to bed', async () => {
  const acts = [], ask = require('../src/brain').createBrain({ act: (a) => acts.push(a) }, {});
  for (const text of ['good night', 'gn', 'shuvo ratri']) assert.match(await ask(text), /Good night/);
  assert.deepEqual(acts, [{ night: true }, { night: true }, { night: true }]);
});
