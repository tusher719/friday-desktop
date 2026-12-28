// When Friday says something by herself: about the time of day, breaks, coming back, birthdays.
const MINUTE = 60 * 1000;
const { partOfDay, hello } = require('./renderer/hello');

const BREAK_AFTER = 60; // minutes of work without a real pause
const span = (min) => (min % 60 ? (min > 60 ? `${Math.floor(min / 60)} ghonta ${min % 60} minute` : `${min} minute`) : `${min / 60} ghonta`);
const PAUSE = 5 * MINUTE;
const AWAY = 20 * MINUTE;
const pick = (list, random) => list[Math.floor(random() * list.length)];

function createMoments({ random = Math.random } = {}) {
  let working = 0;
  let last = null;
  let away = false;
  let warned = ''; // the night she already asked to sleep
  let cheered = ''; // the birthday already celebrated here
  return {
    // idle: ms since the user last touched the PC. busy: not a good time to talk.
    // birthday: { day, month } or null. Returns { id, say, mood } or null.
    next({ now, idle, busy = false, birthday = null, celebrated = '', breakAfter = BREAK_AFTER }) { // breakAfter: in minutes, 0 for never
      const passed = last === null ? 0 : now - last;
      last = now;
      // The PC slept or the user was gone.
      if (idle > PAUSE || passed > PAUSE) working = 0; else working += passed;
      if (idle > AWAY || passed > AWAY) away = true;
      if (idle > MINUTE || busy) return null;
      const d = new Date(now), hour = d.getHours();
      if (birthday && birthday.day === d.getDate() && birthday.month === d.getMonth() + 1) {
        const year = String(d.getFullYear());
        if (celebrated !== year && cheered !== year) { cheered = year; away = false; return { id: 'birthday', say: 'Happy Birthday!!\nAjker din ta tomar!', mood: 'happy', year }; }
      }
      if (away) { away = false; return { id: 'back', say: pick(['Phire esecho!', 'Kothay chile? Miss korechi!', 'Welcome back!'], random), mood: 'happy' }; }
      const night = d.toDateString();
      if (hour < 4 && warned !== night) { warned = night; return { id: 'late', say: 'Onek raat hoyeche... ghumabe na?', mood: 'sleepy' }; }
      if (breakAfter && working >= breakAfter * MINUTE) { working = 0; return { id: 'break', say: pick([`${span(breakAfter)} hoye gelo! Ektu uthe hato`, 'Pani kheyecho? Ektu break nao', 'Chokh ke ektu aram dao, dure takao'], random), mood: 'happy' }; }
      return null;
    },
    rested() { working = 0; },
  };
}

const MONTHS = [['jan', 'january', 'জানুয়ারি'], ['feb', 'february', 'ফেব্রুয়ারি'], ['mar', 'march', 'মার্চ'], ['apr', 'april', 'এপ্রিল'], ['may', 'মে'], ['jun', 'june', 'জুন'], ['jul', 'july', 'জুলাই'], ['aug', 'august', 'আগস্ট'], ['sep', 'sept', 'september', 'সেপ্টেম্বর'], ['oct', 'october', 'অক্টোবর'], ['nov', 'november', 'নভেম্বর'], ['dec', 'december', 'ডিসেম্বর']];
// "5 march", "march 5" or "5/3" -> { day, month }, or null.
function findDay(text) {
  const words = String(text).toLowerCase();
  let day, month;
  const slash = words.match(/(?:^|\s)(\d{1,2})[/-](\d{1,2})(?=\s|$|[/-])/);
  if (slash) [day, month] = [Number(slash[1]), Number(slash[2])];
  else {
    month = MONTHS.findIndex((names) => names.some((n) => words.split(/[\s,]+/).includes(n))) + 1;
    day = Number((words.match(/(?:^|\s)(\d{1,2})(?:st|nd|rd|th|e|i|ই|শে)?(?=[\s,]|$)/) || [])[1]);
  }
  if (!(month >= 1 && month <= 12 && day >= 1)) return null;
  return day <= new Date(2024, month, 0).getDate() ? { day, month } : null; // a leap year, so 29 February counts
}
const dayName = ({ day, month }) => `${day} ${MONTHS[month - 1][month === 5 ? 0 : 1].replace(/^./, (c) => c.toUpperCase())}`;

module.exports = { span, partOfDay, hello, createMoments, findDay, dayName };
