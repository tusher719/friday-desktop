// "5 min timer", "tea 3 min timer", "timer left", "stop timer"; also in Banglish and Bangla. Pure text handling, so it can be tested.
const UNITS = [['h', 'hours?|hrs?|ghonta|ghanta|ঘণ্টা|ঘন্টা', 3600], ['m', 'minutes?|minit|mins?|মিনিট', 60], ['s', 'seconds?|secs?|সেকেন্ড', 1]];
const LONGEST = 24 * 3600;
const WORD = '(?:timer|taimar|টাইমার)';

function parseTimer(text) {
  if (!new RegExp(`(?:^|\\s)${WORD}(?=\\s|$)`).test(text) || /(?:^|\s)(?:khojo|search|kholo|install|download|খোঁজো|খোলো)(?=\s|$)/.test(text)) return null;
  const is = (p) => new RegExp(`^(?:amar )?${WORD}(?: ?(?:ta|gulo|টা))?(?: (?:${p}))$`).test(text);
  if (is('(?:thamao|thamo|bondho|off|stop|cancel|batil|muche dao|থামাও|বন্ধ|বাতিল)(?: (?:koro|kore dao|dao|করো|করে দাও))?') || /^(?:stop|cancel) (?:the )?timer$/.test(text)) return { type: 'timer-stop' };
  if (is('(?:ar )?(?:koto(?: (?:baki|khon|somoy|min|minute))*|baki|status|কত|কত বাকি|বাকি)(?: ache)?') || is('(?:dekhao|list|দেখাও)')) return { type: 'timer-left' };
  let rest = text.replace(/(^|\s)(?:adha|আধা) ?(?:ghonta|ঘণ্টা|ঘন্টা)/, '$130 min').replace(/(^|\s)(?:der|দেড়|দেড়) ?(?:ghonta|ঘণ্টা|ঘন্টা)/, '$190 min').replace(/(^|\s)(?:ek|এক) ?(ghonta|minute|min|ঘণ্টা|ঘন্টা|মিনিট)/, '$11 $2');
  let seconds = 0, found = false;
  for (const [, words, size] of UNITS) rest = rest.replace(new RegExp(`(^|\\s)(\\d+(?:\\.\\d+)?) ?(?:${words})(?: ?(?:er|r|এর|ের))?(?=\\s|$)`), (_m, _s, n) => { seconds += Number(n) * size; found = true; return ' '; });
  // "timer 10" means minutes.
  if (!found) rest = rest.replace(new RegExp(`^(${WORD}) (\\d+)(?=\\s|$)`), (_m, w, n) => { seconds = Number(n) * 60; found = true; return w; });
  const label = rest.replace(new RegExp(`(^|\\s)${WORD}(?: ?(?:ta|টা))?(?=\\s|$)`, 'g'), ' ').replace(/(^|\s)(?:er|r) jonno(?=\s|$)|(^|\s)(?:er|jonno|ekta|ektu|amar|dao|deo|koro|kore|chalu|chalao|shuru|start|set|on|lagao|por|pore|একটা|জন্য|দাও|করো|চালু|শুরু|সেট)(?=\s|$)/g, ' ').replace(/(^|\s)(?:dao|koro|chalu|shuru|jonno)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!found) return label ? null : { type: 'timer-help' };
  seconds = Math.round(seconds);
  if (seconds < 1 || seconds > LONGEST) return { type: 'timer-help' };
  return { type: 'timer', seconds, ...(label ? { label: label.slice(0, 60) } : {}) };
}

const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// 5400 -> "1 hour 30 minutes"
function sayLength(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
  return [h && many(h, 'hour'), m && many(m, 'minute'), s && many(s, 'second')].filter(Boolean).join(' ');
}
// Time left as on a clock: "4:32", "1:04:05".
function sayLeft(ms) {
  const all = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(all / 3600), two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(Math.floor(all % 3600 / 60))}:${two(all % 60)}` : `${Math.floor(all / 60)}:${two(all % 60)}`;
}
const nameOf = ({ seconds, label }) => { const t = `${label ? `${label} ` : ''}${sayLength(seconds).replace(/s\b/g, '')} timer`; return t[0].toUpperCase() + t.slice(1); };
module.exports = { parseTimer, sayLength, sayLeft, nameOf };
