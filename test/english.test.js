const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../src/parser');
const { createBrain } = require('../src/brain');
const { findDue } = require('../src/due');
const { WORDS } = require('../src/renderer/words');

const now = new Date(2027, 0, 1, 10).getTime(); // a Friday
const day = (d, h, m = 0) => new Date(2027, 0, d, h, m).getTime();
const all = (list) => { for (const [text, want] of list) assert.deepEqual(parse(text, now), want, text); };

test('everything the help names is understood', async () => {
  const help = await createBrain({ act() {} }, {})('help');
  const lines = help.split('\n').slice(1).flatMap((l) => l.replace(/^• /, '').split(/ \/ |, (?=read|play|eat|write|draw)/)).map((s) => s.replace(/ \(.*$/, '').trim());
  assert.ok(lines.length > 120);
  for (const text of lines.filter((l) => !/\.\.\.$/.test(l))) assert.notEqual(parse(text, now).type, 'unknown', text);
});

test('asking for the time tells the time, and screen time is something else', async () => {
  for (const text of ['what time is it?', "what's the time", 'koyta baje']) assert.deepEqual(parse(text), { type: 'time' }, text);
  assert.deepEqual(parse('screen time'), { type: 'app-time', tab: 'apps' });
  const shown = [], ask = createBrain({ projects: { showTime: (t) => shown.push(t) } }, {});
  assert.match(await ask('what time is it'), /^It is \d/); assert.deepEqual(shown, []);
  await ask('screen time'); assert.deepEqual(shown, ['apps']);
});

test('polite and everyday forms', () => all([
  ['Please open the calculator', { type: 'app', name: 'calculator' }],
  ['can you open my downloads folder?', { type: 'folder', key: 'downloads' }],
  ['Friday, play chess', { type: 'game', which: 'chess' }],
  ["let's play", { type: 'game-list' }],
  ['play', { type: 'media', action: 'play' }],
  ['sit on the Chrome window', { type: 'climb', where: 'top', name: 'google chrome' }],
  ['take a walk', { type: 'act', pose: 'walk' }],
  ['give the cat some milk', { type: 'cat', what: 'dudh' }],
  ['put on the pink dress', { type: 'wear', what: 'pink' }],
  ['change the theme to dark', { type: 'theme', what: 'raat' }],
  ['turn the volume down by 20', { type: 'volume', action: 'change', value: -20 }],
  ['set the brightness to 40%', { type: 'brightness', action: 'set', value: 40 }],
  ['search for cats on YouTube', { type: 'search', site: 'youtube', query: 'cats' }],
  ['search for best pizza', { type: 'search', site: 'google', query: 'best pizza' }],
  ["what's the weather like in New York tomorrow?", { type: 'weather', tomorrow: true, place: 'New York' }],
  ['set a timer for half an hour for the cake', { type: 'timer', seconds: 1800, label: 'cake' }],
  ['start a 3-minute timer for tea', { type: 'timer', seconds: 180, label: 'tea' }],
  ['turn off the computer in an hour', { type: 'shutdown', seconds: 3600 }],
  ["don't shut down", { type: 'shutdown-cancel' }],
  ['start the shop project tomorrow using Vue and Node', { type: 'project-plan', name: 'shop', due: '2027-01-02', langs: 'Vue, Node' }],
  ['restart the pc', { type: 'unknown' }],
]));

test('the words of the user stay as they were typed', () => all([
  ['take a note: buy milk, eggs and Bread', { type: 'note', text: 'buy milk, eggs and Bread' }],
  ['note: open chrome', { type: 'note', text: 'open chrome' }],
  ['task: play chess with Ali', { type: 'todo', text: 'play chess with Ali' }],
  ['add buy milk to my to-do list', { type: 'todo', text: 'buy milk' }],
  ['close the door at 5 pm reminder', { type: 'reminder', at: day(1, 17), text: 'close the door' }],
  ['take a walk every 2 hours', { type: 'reminder', at: day(1, 12), text: 'take a walk', repeat: 2 * 3600e3 }],
]));

test('times of a reminder', () => {
  for (const [text, at, what, repeat] of [
    ['remind me to call Mom tomorrow morning', day(2, 9), 'call Mom'],
    ['remind me to call Mom tomorrow morning at 8', day(2, 8), 'call Mom'],
    ['remind me at 8 in the evening to call Mom', day(1, 20), 'call Mom'],
    ['remind me tonight at 9 to lock the door', day(1, 21), 'lock the door'],
    ['remind me this evening to call Anna', day(1, 19), 'call Anna'],
    ['remind me to sleep at midnight', day(2, 0), 'sleep'],
    ['remind me to eat at noon tomorrow', day(2, 12), 'eat'],
    ['remind me in half an hour to stretch', day(1, 10, 30), 'stretch'],
    ['remind me in two days to pay Bob', day(3, 9), 'pay Bob'],
    ['remind me at 5:30 to pay Bob', day(1, 17, 30), 'pay Bob'],
    ['remind me about the meeting on the 5th of January at 3 pm', day(5, 15), 'the meeting'],
    ['remind me every evening to walk the dog', day(1, 19), 'walk the dog', 'day'],
    ['remind me every other day to water the plants', day(2, 9), 'water the plants', { days: 2 }],
    ['set a reminder for 5 pm: call the bank', day(1, 17), 'call the bank'],
    ['drink water in 10 minutes', day(1, 10, 10), 'drink water'],
    ['in 20 minutes check the oven', day(1, 10, 20), 'check the oven'],
  ]) assert.deepEqual(parse(text, now), { type: 'reminder', at, text: what, ...(repeat ? { repeat } : {}) }, text);
});

test('the day of a task', () => {
  assert.deepEqual(findDue('write the report by friday', now), { text: 'write the report', due: '2027-01-01' });
  assert.deepEqual(findDue('pay the bill on 5 january', now), { text: 'pay the bill', due: '2027-01-05' });
  assert.deepEqual(findDue('pay the bill no date', now), { text: 'pay the bill', due: null });
});

test('the word game has plain words that can be solved', () => {
  const sorted = WORDS.map(([w]) => [...w].sort().join(''));
  assert.equal(new Set(sorted).size, WORDS.length); // no two of them from the same letters
  for (const [word, hint] of WORDS) { assert.match(word, /^[a-z]{4,}$/); assert.ok(hint && !hint.toLowerCase().includes(word), word); }
});
