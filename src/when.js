// Finds when a reminder is meant: "in 10 minutes", "tomorrow at 5 pm", "on friday", "every day at 10 am",
// and the same in Bangla: "10 min pore", "kal bikal 5 tay", "shukrobar", "protidin 10 tay".
// Pure text handling, so it can be tested.
const SECONDS = 'seconds?|sec|সেকেন্ড';
const HOURS = 'hours?|ghonta|ghanta|ঘণ্টা|ঘন্টা';
const UNIT = `${SECONDS}|minutes?|mins?|মিনিট|${HOURS}`;
const DAY_PART = { shokal: 'am', sokal: 'am', সকাল: 'am', dupur: 'pm', দুপুর: 'pm', bikal: 'pm', bikel: 'pm', বিকাল: 'pm', বিকেল: 'pm', shondha: 'pm', sondha: 'pm', সন্ধ্যা: 'pm', raat: 'night', rat: 'night', রাত: 'night' };
const PART_HOUR = [[/^(?:sh?okal|সকাল)/, 9], [/^(?:dupur|দুপুর)/, 13], [/^(?:bik[ae]l|বিক)/, 17], [/^(?:sh?ondha|সন্ধ্যা)/, 19], [/^(?:raa?t|রাত)/, 21]];
const WEEKDAYS = ['robibar|rabibar|sunday|রবিবার', 'sh?ombar|monday|সোমবার', 'mong[oa]lbar|tuesday|মঙ্গলবার', 'budh?bar|wednesday|বুধবার',
  'bri?ho?sh?potibar|bishudbar|bishshudbar|thursday|বৃহস্পতিবার', 'sh?ukr[oa]bar|jumm?abar|friday|শুক্রবার', 'sh?onibar|shanibar|saturday|শনিবার'];
const MONTHS = ['jan(?:uary)?|জানুয়ারি', 'feb(?:ruary)?|ফেব্রুয়ারি', 'mar(?:ch)?|মার্চ', 'apr(?:il)?|এপ্রিল', 'may|মে', 'june?|জুন', 'july?|জুলাই', 'aug(?:ust)?|আগস্ট', 'sept?(?:ember)?|সেপ্টেম্বর', 'oct(?:ober)?|অক্টোবর', 'nov(?:ember)?|নভেম্বর', 'dec(?:ember)?|ডিসেম্বর'];
const PARTS = { morning: ['am', 9], afternoon: ['pm', 15], evening: ['pm', 19], night: ['night', 21] };
const EN = Object.keys(PARTS).join('|');
const START = '(?:^|\\s)', END = '(?=\\s|$)', ENDING = '(?: ?(?:er|ke|te|e|র|এর|ে))?';
const MORNING = 9; // for a day without a time

const find = (text, pattern) => text.match(new RegExp(START + pattern + END, 'i'));

function unitMs(n, unit) {
  if (new RegExp(`^(?:${SECONDS})$`, 'i').test(unit)) return n * 1000;
  return n * (new RegExp(`^(?:${HOURS})$`, 'i').test(unit) ? 3600e3 : 60e3);
}

// "tomorrow morning", "in the evening", "tonight", "at 8 in the morning": { half, hour, clock, today, match }.
function findPart(text) {
  const m = find(text, `(?:(?:at )?(\\d{1,2})(?::(\\d{2}))?(?: ?o['\u2019]?clock)? )?(?:(tonight)|(this|in the|at) (${EN})|(?<=(?:every|tomorrow|${WEEKDAYS.join('|')}) )(${EN}))`);
  if (!m) return null;
  const [half, hour] = PARTS[(m[3] ? 'night' : m[5] || m[6]).toLowerCase()];
  return { half, hour, clock: m[1] ? readClock(m, m[1], m[2], half) : null, today: Boolean(m[3]) || /^this$/i.test(m[4] || ''), match: m[0] };
}
function readClock(m, hour, minute, half) {
  let h = Number(hour); const min = Number(minute || 0);
  if (h > 23 || min > 59) return { match: m[0], bad: true };
  const night = half === 'night';
  if (night) half = h >= 6 && h < 12 ? 'pm' : 'am';
  if (half === 'pm' && h < 12) h += 12;
  if (half === 'am' && h === 12) h = 0;
  return { hour: h, minute: min, bare: half === 'bare' && h >= 1 && h <= 12, night: night && h < 6, match: m[0] };
}

// The time of day: { hour, minute, bare, night, match }. `bare`: "5 tay" without morning or evening.
function findClock(text) {
  const read = readClock;
  const noon = find(text, 'at (?:(noon|midday)|midnight)');
  if (noon) return read(noon, 12, 0, noon[1] ? 'pm' : 'night');
  const part = find(text, `(${Object.keys(DAY_PART).join('|')})(?: ?e)? (\\d{1,2})(?::(\\d{2}))? ?(?:tay|tai|ta|টায়|টা)?(?: ?e)?`);
  if (part) return read(part, part[2], part[3], DAY_PART[part[1].toLowerCase()]);
  const half = find(text, '(?:at )?(\\d{1,2})(?::(\\d{2}))? ?(am|pm)(?: ?(?:e|te))?');
  if (half) return read(half, half[1], half[2], half[3].toLowerCase());
  const bare = find(text, '(\\d{1,2})(?::(\\d{2}))? ?(?:tay|tai|টায়)') || find(text, "(?:at )?(\\d{1,2})() ?o['\u2019]?clock") || find(text, 'at ([1-9]|1[0-2]):(\\d{2})') || find(text, 'at (\\d{1,2})()');
  if (bare) return read(bare, bare[1], bare[2], 'bare');
  const clock = find(text, '(?:at )?(\\d{1,2}):(\\d{2})(?: ?e)?');
  return clock ? read(clock, clock[1], clock[2], null) : null;
}

// The day: { add } days from today, { week } a weekday, { day, month } a date; `repeat` for every day or week.
function findDate(text) {
  const every = '(?:every|proti|protti|প্রতি) ?';
  const daily = find(text, `(?:prott?i ?din|roj|rojdin|daily|every ?day|each day|every(?= (?:morning|afternoon|evening|night)(?:\\s|$))|প্রতিদিন|রোজ)${ENDING}`);
  if (daily) return { add: 0, repeat: 'day', match: daily[0] };
  for (const [week, names] of WEEKDAYS.entries()) {
    const m = find(text, `${every}(?:${names})${ENDING}`);
    if (m) return { week, repeat: 'week', match: m[0] };
  }
  const later = find(text, '(\\d{1,3}) ?(?:din|days?|দিন) ?(?:pore|por|পরে|পর)') || find(text, `in (${NUMBER}) (?:days?|(weeks?))`);
  if (later) return { add: countOf(later[1]) * (later[2] ? 7 : 1), match: later[0] };
  for (const [words, add] of [['porsh?u|porshudin|day after tomorrow|পরশু', 2], ['agami ?kal|kalker|kal(?:ke)?|tomorrow|আগামীকাল|আগামী কাল|কালকে|কাল', 1], ['ajker|aj(?:ke)?|aaj|today|আজকে|আজ', 0]]) {
    const m = find(text, `(?:${words})${ENDING}`);
    if (m) return { add, today: add === 0, match: m[0] };
  }
  for (const [week, names] of WEEKDAYS.entries()) {
    const m = find(text, `((?:on |by )(?:next |this )?|next |this |agami |ei |আগামী |এই )?(${names})(${ENDING})`);
    if (!m) continue;
    // "Friday bikal 5 tay ..." calls her; it is only the day when said clearly.
    if (/^friday$/i.test(m[2]) && m.index === 0 && !m[1] && !m[3]) return { name: true };
    return { week, next: /next|agami|আগামী/i.test(m[1] || ''), match: m[0] };
  }
  for (const [i, names] of MONTHS.entries()) {
    const a = find(text, `(?:(?:on|by) )?(?:the )?(\\d{1,2})(?:st|nd|rd|th|ই|শে)?(?: of)? (?:${names})${ENDING}`), b = a || find(text, `(?:(?:on|by) )?(?:${names}) (?:the )?(\\d{1,2})(?:st|nd|rd|th|ই|শে)?${ENDING}`);
    if (b) return { day: Number(b[1]), month: i, match: b[0] };
  }
  return null;
}

// "2 ghonta por por", "proti 30 minute", "every hour", "adha ghonta por por": a number of milliseconds.
const COUNT = { adha: 0.5, half: 0.5, আধা: 0.5, আধ: 0.5, ek: 1, এক: 1, der: 1.5, দেড়: 1.5, dui: 2, দুই: 2, arai: 2.5, আড়াই: 2.5, tin: 3, তিন: 3, char: 4, চার: 4, 'half an': 0.5, 'half a': 0.5, an: 1, a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, 'forty-five': 45, sixty: 60, pach: 5, panch: 5, পাঁচ: 5, choy: 6, ছয়: 6, dosh: 10, দশ: 10 };
for (const k of Object.keys(COUNT)) for (const form of [k.normalize('NFC'), k.replace(/\u09a1\u09bc/g, '\u09dc'), k.replace(/\u09dc/g, '\u09a1\u09bc')]) COUNT[form] = COUNT[k];
const NUMBER = `\\d{1,4}|${Object.keys(COUNT).filter((k) => /^[a-z -]+$/.test(k)).sort((a, b) => b.length - a.length).join('|')}`;
const countOf = (n) => COUNT[n.toLowerCase()] ?? Number(n);
const SHORTEST = 5 * 60e3;

// "shokal 9 ta theke raat 10 ta porjonto": { from, to } in minutes after midnight; `to` may be past 1440.
const HOUR = `(?:(${Object.keys(DAY_PART).join('|')})(?: ?e|ে)?\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?\\s*(?:tay|tai|tar|ta|টায়|টার|টা)?`;
function findSpan(text, ms) {
  const m = find(text, `(?:(?:from|between)\\s+)?${HOUR}\\s*(?:theke|to|till|until|and|-|থেকে)\\s*${HOUR}(?:\\s*(?:porjonto|porjonta|obdhi|পর্যন্ত))?`);
  if (!m) return null;
  const read = ([part, h, min = '00', half]) => findClock(part ? `${part} ${h}:${min} tay` : half ? `${h}:${min} ${half}` : `${h}:${min} tay`);
  const a = read(m.slice(1, 5)), b = read(m.slice(5, 9));
  if (!a || !b || a.bad || b.bad) return null;
  const hour = a.bare ? (a.hour % 12 < 6 ? a.hour % 12 + 12 : a.hour) : a.hour, from = hour * 60 + a.minute;
  // The first such time after the start that leaves room for ringing more than once.
  const ends = (b.bare ? [b.hour % 12, b.hour % 12 + 12] : [b.hour]).flatMap((h) => [h * 60 + b.minute, h * 60 + b.minute + 1440]);
  const to = ends.sort((x, y) => x - y).find((t) => t - from >= ms / 60e3);
  return to === undefined || to - from >= 1440 ? null : { from, to, match: m[0] };
}
// The next time after `now` of { every, from, to }.
function nextInSpan({ every, from, to }, now) {
  const d = new Date(now);
  for (let day = -1; ; day++) for (let min = from; min <= to; min += every / 60e3) {
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, 0, min).getTime();
    if (at > now) return at;
  }
}
function findEvery(text) {
  const n = `(?:(\\d+(?:\\.\\d+)?|${Object.keys(COUNT).join('|')}) ?)?`, unit = `(${UNIT}|din|days?|দিন)`, each = '(?:every|proti|protti|প্রতি) ?';
  const both = find(text, `(?:${each})?(\\d+) ?(?:${HOURS}) ?(\\d+) ?(?:minutes?|mins?|মিনিট) ?(?:por ?por|পর ?পর)`);
  const other = find(text, '(every other day)'), m = both || (other && [other[0], '2', 'day']) || find(text, `(?:${each})?${n}${unit} ?(?:por ?por|pore pore|পর ?পর|পরপর|পরে পরে)`) || find(text, `${each}${n}${unit}(?: ?(?:e|te|y|য়|ায়|়|ে))?`) || find(text, '()(ghonta)y ghontay');
  if (!m) return null;
  // Around "every so often" there may be hours of the day, and nothing else about time.
  const often = (ms, match) => {
    if (ms < SHORTEST) return { short: true };
    let left = text.replace(match, ' ');
    const daily = findDate(left), matches = [match];
    if (daily?.repeat === 'day') { matches.push(daily.match); left = left.replace(daily.match, ' '); }
    const span = findSpan(left, ms);
    if (span) { matches.push(span.match); left = left.replace(span.match, ' '); }
    if (findClock(left) || findDate(left)?.match) return { cannot: true };
    return { repeat: span ? { every: ms, from: span.from, to: span.to } : ms, matches };
  };
  if (both) return often(both[1] * 3600e3 + both[2] * 60e3, both[0]);
  const count = m[1] ? COUNT[m[1].toLowerCase()] ?? Number(m[1]) : 1, rest = text.replace(m[0], ' ');
  if (/^(?:din|day|দিন)/i.test(m[2])) {
    const days = count === 1 && m[1] && /(?:por|পর|পরে)\s*$/i.test(m[0]) ? 2 : count; // "ek din por por" is every other day
    if (days === 1) return null; // "proti din" is daily
    const clock = findClock(rest);
    return !Number.isInteger(days) || days < 1 || days > 60 || clock?.bad || findDate(rest)?.match ? { cannot: true } : { repeat: { days }, matches: [m[0]] };
  }
  return often(Math.round(unitMs(count, m[2])), m[0]);
}

// Returns null, { past: true }, { every: 'cannot' or 'short' } or { at, repeat, matches, clock, name }.
// `repeat`: 'day', 'week', milliseconds, { every, from, to } within hours of the day, or { days }.
function findWhen(text, now) {
  const every = findEvery(text);
  if (every?.repeat?.days) {
    // At the time she is told, or in the morning: first when that comes next, then every so many days.
    const first = findWhen(`protidin ${every.matches.reduce((t, m) => t.replace(m, ' '), text)}`, now);
    return { at: first.at, repeat: every.repeat, matches: [...every.matches, ...first.matches.slice(1)], clock: true };
  }
  if (every?.repeat) return { at: every.repeat.every ? nextInSpan(every.repeat, now) : now + every.repeat, repeat: every.repeat, matches: every.matches, clock: true };
  if (every) return { every: every.short ? 'short' : 'cannot' };
  const rel = find(text, `(\\d+) ?(${UNIT}) ?(?:pore|por|পরে|পর)`) || find(text, `(?:in|after) (${NUMBER}) ?(${UNIT})(?: from now)?`);
  if (rel) return { at: now + unitMs(countOf(rel[1]), rel[2]), matches: [rel[0]], clock: true };
  let date = findDate(text);
  const name = Boolean(date?.name);
  if (name) date = null;
  const when = findPart(text); // a part of the day, in English
  let rest = date ? text.replace(date.match, ' ') : text;
  if (when) rest = rest.replace(when.match.trim(), ' ');
  if (when?.today && !date) date = { add: 0, today: true, match: '' };
  let clock = when?.clock || findClock(rest);
  // "tomorrow morning at 8", "at 8 tonight"
  if (clock && when && !when.clock && !clock.bad && clock.hour <= 12) clock = readClock([clock.match], clock.hour, clock.minute, when.half);
  if (clock?.bad || (!clock && !when && (!date || date.today))) return null;
  const said = Boolean(clock);
  if (!clock) {
    const part = when ? null : find(rest, `(?:${Object.keys(DAY_PART).join('|')})(?: ?e|ে)?`);
    const hour = when ? when.hour : part ? PART_HOUR.find(([word]) => word.test(part[0].trim().toLowerCase()))[1] : MORNING;
    clock = { hour, minute: 0, match: part ? part[0] : '' };
  }
  if (when && !when.clock) clock.more = when.match;
  const matches = [date?.match, clock.match, clock.more].filter(Boolean);
  const today = new Date(now);
  const on = (add, hour) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + add, hour, clock.minute).getTime();
  const done = (at) => ({ at, matches, clock: said, name, ...(date?.repeat ? { repeat: date.repeat } : {}) });
  // "5 tay" is the next 5 o'clock today; on other days 1 to 6 are after noon and 7 to 11 before.
  const twice = clock.bare ? [clock.hour % 12, clock.hour % 12 + 12] : [clock.hour];
  if (!date || date.today) {
    const at = twice.map((h) => on(0, h)).find((t) => t > now) || (clock.night || !date ? on(1, twice[0]) : 0);
    return at ? done(at) : { past: true };
  }
  const hour = clock.bare ? (clock.hour % 12 < 7 ? clock.hour % 12 + 12 : clock.hour) : clock.hour;
  const after = clock.night && !(date.repeat === 'day') ? 1 : 0; // "kal raat 1 tay" is after tomorrow's midnight
  if (date.repeat === 'day') return done(on(on(0, hour) > now ? 0 : 1, hour));
  if (date.week !== undefined) {
    let add = (date.week - today.getDay() + 7) % 7;
    if ((date.next && add === 0) || on(add + after, hour) <= now) add += 7;
    return done(on(add + after, hour));
  }
  if (date.month !== undefined) {
    const make = (year) => { const d = new Date(year, date.month, date.day); return d.getMonth() === date.month && date.day > 0 ? new Date(year, date.month, date.day + after, hour, clock.minute).getTime() : null; };
    for (let y = today.getFullYear(); y < today.getFullYear() + 9; y++) { const at = make(y); if (at && at > now) return done(at); }
    return null;
  }
  const at = on(date.add + after, hour);
  return at > now ? done(at) : { past: true };
}

// The next time of a repeating reminder after `now`: at the same time of day, or so long after the last.
function nextTime(at, repeat, now) {
  if (typeof repeat === 'number') return now - at > 60e3 ? now + repeat : at + repeat; // counts anew after the PC was off
  if (repeat.every) return nextInSpan(repeat, now);
  const d = new Date(at), days = repeat.days || (repeat === 'week' ? 7 : 1);
  while (d.getTime() <= now) d.setDate(d.getDate() + days);
  return d.getTime();
}

// The first time after today of a repeating reminder: today is left out, the rest goes on.
function afterToday(at, repeat, now) {
  const d = new Date(now), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return typeof repeat === 'number' ? at + Math.max(0, Math.ceil((end - at) / repeat)) * repeat : nextTime(at, repeat, end - 1);
}

function sayEvery(ms) {
  const min = Math.round(ms / 60e3), h = Math.floor(min / 60), m = min % 60;
  const many = (n, word) => n && (n === 1 ? `1 ${word}` : `${n} ${word}s`);
  return `Every ${min === 60 ? 'hour' : [many(h, 'hour'), many(m, 'minute')].filter(Boolean).join(' ')}`;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// "Sat 26 Dec", with the year when it is not this one or when asked for.
function sayDate(at, now = Date.now(), year = false) {
  const d = new Date(at);
  return `${DAY_NAMES[d.getDay()].slice(0, 3)} ${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}${year || d.getFullYear() !== new Date(now).getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}
// A day as seen from today: "Today", "Tomorrow", "3 days ago"; farther than a week ahead or a month back, its date.
function sayDay(at, now = Date.now()) {
  const d = new Date(at), t = new Date(now), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
  const near = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[days];
  if (near) return near;
  if (days < 0 && days >= -30) return `${-days} days ago`;
  return `${days > 0 && days < 7 ? `In ${days} days, ` : ''}${sayDate(at, now)}`;
}
function sayWhen({ at, repeat }, now = Date.now()) {
  const d = new Date(at), time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (typeof repeat === 'number') return `${sayEvery(repeat)} (next ${time})`;
  if (repeat?.every) {
    const hour = (min) => new Date(2000, 0, 1, 0, min).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${sayEvery(repeat.every)}, ${hour(repeat.from)} - ${hour(repeat.to)} (next ${sayWhen({ at }, now).replace(/^(?:Today|In \d+ days), /, '')})`;
  }
  if (repeat?.days) return `Every ${repeat.days} days ${time} (next ${sayWhen({ at }, now).replace(/^(?:Today|In \d+ days), /, '')})`;
  if (repeat === 'day') return `Every day ${time}`;
  if (repeat === 'week') return `Every ${DAY_NAMES[d.getDay()]} ${time}`;
  return `${sayDay(at, now)}, ${time}`;
}

// How often it rings, in milliseconds, when it is "every so often"; otherwise undefined.
const oftenOf = (repeat) => (typeof repeat === 'number' ? repeat : repeat?.every);

module.exports = { findDate, findWhen, nextTime, afterToday, sayWhen, sayDay, sayDate, oftenOf };
