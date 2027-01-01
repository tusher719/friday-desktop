// The day a task belongs to: "send report tomorrow" is "send report" for tomorrow. Days are kept as "2026-12-26".
const { findDate, sayDay } = require('./when');
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayAt = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const latin = (text) => text.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)); // one letter for one, so places stay the same
const NONE = /(?:^|\s)(?:(?:no|without a?) ?(?:date|day)|remove the date)(?=\s|$)|(?:^|\s)(?:tarikh|date|তারিখ) ?(?:nai|nei|bad|chhara|chara|lagbe na|নেই|বাদ|ছাড়া)(?=\s|$)/i;

// { text, due } with due null for "no day any more" and undefined when no day is named.
function findDue(text, now) {
  text = text.normalize('NFC').replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df');
  const none = text.match(NONE);
  if (none) return { text: text.replace(none[0], ' ').replace(/\s+/g, ' ').trim() || null, due: null };
  const plain = latin(text), date = findDate(plain);
  if (!date || date.name || date.repeat) return { text };
  const start = plain.indexOf(date.match), after = plain.slice(start + date.match.length);
  const within = after.match(/^(?: ?(?:er|র|এর))? (?:modhe|moddhe|modhye|মধ্যে)(?=\s|$)/i);
  // "kalker meeting er note" tells which meeting, not when the task is.
  if (!within && /(?:[a-z](?:er)|\ser|র)$/i.test(date.match.trim()) && !/(?:september|october|november|december|শুক্রবার|শনিবার|রবিবার|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|ডিসেম্বর|নভেম্বর|অক্টোবর|সেপ্টেম্বর)$/i.test(date.match.trim())) return { text };
  const t = new Date(now), on = (add) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + add);
  let day;
  if (date.week !== undefined) { const add = (date.week - t.getDay() + 7) % 7; day = on(add === 0 && date.next ? 7 : add); }
  else if (date.month !== undefined) {
    for (let y = t.getFullYear(); y < t.getFullYear() + 9 && !day; y++) { const d = new Date(y, date.month, date.day); if (date.day > 0 && d.getMonth() === date.month && d >= on(0)) day = d; }
    if (!day) return { text };
  } else day = on(date.add);
  const cut = date.match.length + (within ? within[0].length : 0);
  const rest = `${text.slice(0, start).replace(/ (?:by|due|before|for|on)$/i, '')} ${text.slice(start + cut)}`.replace(/[ \t]+/g, ' ').trim();
  return { text: rest || text, due: keyOf(day) };
}

const sayDue = (due, now) => sayDay(dayAt(due).getTime(), now);
module.exports = { findDue, sayDue, keyOf };
