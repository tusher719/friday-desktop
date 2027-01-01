// Turns a typed sentence (English, Bangla, or Bangla in Latin letters) into a command object.
// English sentences are read in english.js first; the Bangla ones are here.
// Pure text handling: nothing here touches the PC.
const { parseEnglish } = require('./english');
const { parseProject } = require('./projectwords');
const { parseWords } = require('./morewords');
const { findDay } = require('./moments');
const { askedTheme } = require('./themes');
const { calc } = require('./calc');
const { findWhen } = require('./when');
const { parseTimer } = require('./timer');

const FOLDERS = {
  downloads: ['download', 'downloads', 'ডাউনলোড', 'ডাউনলোডস'],
  desktop: ['desktop', 'ডেস্কটপ'],
  documents: ['document', 'documents', 'ডকুমেন্ট', 'ডকুমেন্টস'],
  pictures: ['picture', 'pictures', 'chobi', 'ছবি'],
  music: ['music', 'মিউজিক'],
  videos: ['video', 'videos', 'ভিডিও'],
};
const SITES = {
  youtube: 'https://www.youtube.com', ইউটিউব: 'https://www.youtube.com',
  google: 'https://www.google.com', গুগল: 'https://www.google.com',
  facebook: 'https://www.facebook.com', ফেসবুক: 'https://www.facebook.com',
  gmail: 'https://mail.google.com', জিমেইল: 'https://mail.google.com',
  github: 'https://github.com', chatgpt: 'https://chatgpt.com', claude: 'https://claude.ai',
};
const APP_ALIASES = {
  chrome: 'google chrome', ক্রোম: 'google chrome', নোটপ্যাড: 'notepad', ক্যালকুলেটর: 'calculator',
  calc: 'calculator', vscode: 'visual studio code', 'vs code': 'visual studio code',
  explorer: 'file explorer', edge: 'microsoft edge', cmd: 'command prompt', সেটিংস: 'settings',
};

const folderOf = (word) => Object.keys(FOLDERS).find((k) => FOLDERS[k].includes(word));
const has = (text, words) => new RegExp(`(?:^|\\s)(?:${words})(?=\\s|$)`).test(text);

// NFC splits these three Bangla letters in two, so they are joined again.
const compose = (input) => String(input).normalize('NFC')
  .replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df');

function normalize(input) {
  return compose(input)
    .replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d))
    .toLowerCase().replace(/[?!।,]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
}

function parseOpen(text) {
  const before = text.match(/^(?:please )?(?:open|launch|start|run) (.+)$/);
  const after = text.match(/^(.+?) (?:khule? ?dao|khol|kholo|khulo|open koro|open|launch koro|chalu koro|start koro|খোল|খোলো|খুলো|খুলে দাও|চালু করো|ওপেন করো)$/);
  let name = (before || after || [])[1];
  if (!name) return null;
  name = name.replace(/ (?:ta|টা|app|অ্যাপ)$/, '').replace(/(?<=[ঀ-৿])টা$/, '').trim();
  const folderName = name.replace(/ (?:folder|ফোল্ডার)(?: ?(?:ta|টা))?$/, '');
  for (const [key, names] of Object.entries(FOLDERS)) if (names.includes(folderName)) return { type: 'folder', key };
  if (Object.hasOwn(SITES, name)) return { type: 'url', url: SITES[name], label: name };
  if (/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?$/.test(name)) {
    return { type: 'url', url: /^https?:/.test(name) ? name : `https://${name}`, label: name };
  }
  return { type: 'app', name: Object.hasOwn(APP_ALIASES, name) ? APP_ALIASES[name] : name };
}

// "file khojo: report", "report file khojo", "report.pdf khojo", "report file ta kothay". Words before a site name go to the web.
const LOOK = '(?:khojo|khujo|khoj|khuje dao|khuje ber koro|ber koro|search koro|search dao|find koro|খোঁজো|খুঁজো|খুঁজে দাও|বের করো)';
function parseFind(text, input) {
  if (/^(?:google|youtube|গুগল|ইউটিউব)(?: |$)/.test(text)) return null;
  if (new RegExp(`^(?:amar |ektu |ekta |akta )*(?:file|files|ফাইল)(?: ?(?:ta|gulo|টা))? ${LOOK}$|^(?:file (?:khoja|search)|find files?|ফাইল খোঁজা)$`).test(text)) return { type: 'find', query: '' };
  // The name as it was typed: commas and the like may be part of it.
  const typed = compose(input).trim().replace(/[?!।]+$/, '').replace(/\s+/g, ' ').trim(), file = '(?:file|files|ফাইল)';
  const m = typed.match(new RegExp(`^(?:amar |ektu )*${file} ${LOOK} ?:? (.+)$`, 'i')) || typed.match(/^find files? (.+)$/i)
    || typed.match(new RegExp(`^(?:amar |ektu )*(.+?)(?: (?:namer|naamer|name|নামের))? ${file}(?: ?(?:ta|gulo|gula|টা|গুলো))? (?:${LOOK}|kothay(?: (?:ache|rakhsi|rekhechi))?|koi|কোথায়(?: আছে)?)$`, 'i'))
    || typed.match(new RegExp(`^(?:amar |ektu )*(\\S(?:.*\\S)?\\.(?:pdf|docx?|xlsx?|pptx?|txt|csv|zip|rar|7z|jpe?g|png|gif|webp|mp3|wav|mp4|mkv|psd|ai|exe|apk|html?|json|py|js)) (?:${LOOK}|kothay|কোথায়)$`, 'i'));
  return m ? { type: 'find', query: m[1].replace(/^["']|["']$/g, '').slice(0, 100) } : null;
}
// "work mode", and "work mode bodlao" to choose its apps.
function parseWork(text) {
  const m = text.match(/^(?:amar )?(?:work ?mode|workmode|kajer mode|ওয়ার্ক মোড|কাজের মোড)(?: (.+))?$/);
  if (!m) return null;
  if (!m[1] || /^(?:ta )?(?:shuru|start|on|chalu|kholo|khulo|dao|শুরু|চালু)(?: (?:koro|kore dao|করো))?$/.test(m[1])) return { type: 'work' };
  return { type: 'work-edit' };
}
// The calculator, the stopwatch, what was copied, what was done, projects, the weather, the screens' light, chasing.
function parseMore(text, input) {
  const theme = askedTheme(text);
  if (theme) return { type: 'theme', what: theme };
  if (/^(?:hishab|hisab|calculator|friday calculator|হিসাব|ক্যালকুলেটর)(?: (?:popup|dekhao|দেখাও))?$/.test(text)) return { type: 'tool', tab: 'calc' };
  const watch = text.match(/^(?:stop ?watch|স্টপওয়াচ)(?: (?:ta )?(.+))?$/);
  if (watch) return { type: 'tool', tab: 'watch', ...(/^(?:shuru|start|chalu|on|শুরু)/.test(watch[1] || '') ? { turn: 'start' } : /^(?:thamao|stop|bondho|off|থামাও|বন্ধ)/.test(watch[1] || '') ? { turn: 'stop' } : {}) };
  if (/^(?:clipboard|copy|ক্লিপবোর্ড|কপি)(?: ?(?:er))? (?:history|list|gulo|gula|হিস্টরি|লিস্ট)(?: (?:dekhao|kholo|দেখাও))?$|^(?:ami )?(?:ki ki|কি কি) copy (?:korechi|korsi|korlam)$/.test(text)) return { type: 'tool', tab: 'clip' };
  const did = text.match(/^(?:ami )?(aj|aaj|ajke|today|kal|kalke|goto ?kal|yesterday|porshu|আজ|কাল|গতকাল|পরশু) (?:ami |আমি )?(?:ki ki|ki|কি কি|কী কী|কি|কী) ?(?:ki )?(?:kaj |kaaj |কাজ )?(?:korechi|korechilam|korlam|korsi|korsilam|করেছি|করেছিলাম|করলাম)$/);
  if (did) return { type: 'diary', back: /^(?:aj|aaj|today|আজ)/.test(did[1]) ? 0 : /^(?:porshu|পরশু)/.test(did[1]) ? 2 : 1 };
  const typed = compose(input).trim().replace(/[?!।]+$/, '').replace(/\s+/g, ' ').trim(), what = '(?:projects?|folder|প্রজেক্ট|ফোল্ডার)';
  if (/^(?:amar |shob )*(?:projects?|প্রজেক্ট)(?: ?(?:gulo|gula|গুলো))?(?: (?:khojo|khoja|dekhao|list|খোঁজো|দেখাও))?$/.test(text)) return { type: 'project', query: '' };
  const project = typed.match(new RegExp(`^(?:amar |ektu )*${what} ${LOOK} ?:? (.+)$`, 'i')) || typed.match(new RegExp(`^(?:amar |ektu )*(.+?)(?: (?:namer|name|নামের))? ${what}(?: ?(?:ta|টা))? (?:${LOOK}|kothay(?: ache)?|কোথায়(?: আছে)?)$`, 'i'));
  if (project) return { type: 'project', query: project[1].slice(0, 100) };
  if (has(text, '(?:brightness|ব্রাইটনেস)(?: ?(?:er|ta|টা))?|(?:screen|monitor) ?(?:er|r)? (?:alo|brightness)') && !/kholo|settings?/.test(text)) {
    const n = text.match(/\d+/), by = n ? Number(n[0]) : 20, value = Math.min(100, by);
    if (has(text, 'komao|kom|kome|komiye dao|komiye|down|কমাও|কমিয়ে')) return { type: 'brightness', action: 'change', value: -value };
    if (has(text, 'barao|bariye dao|bariye|beshi|up|বাড়াও|বাড়িয়ে')) return { type: 'brightness', action: 'change', value };
    return n ? { type: 'brightness', action: 'set', value } : { type: 'brightness', action: 'get' };
  }
  const later = has(text, 'kal|kalke|kalker|kaalke|agamikal|tomorrow|কাল|কালকে|কালকের|আগামীকাল');
  if (/^(?:(?:aj|ajke|kal|kalke|আজ|আজকে|কাল|কালকে) )?(?:ki |কি )?(?:brishti|bristi|rain|বৃষ্টি) (?:hobe|porbe|ashbe|হবে|পড়বে|আসবে)(?: (?:ki|naki|na|কি|নাকি))?$/.test(text)) return { type: 'weather', tomorrow: later, place: null };
  const sky = /(?:weather|abohawa|abhawa|aabohawa|আবহাওয়া)(?=\s|$)/;
  if (sky.test(text) && !/ (?:kholo|open|app|khojo|khuje|search|site|website)(?: |$)|^(?:open|search) /.test(text)) {
    const place = text.replace(sky, ' ').split(' ').filter((w) => w && !/^(?:aj|ajke|ajker|ekhon|ekhonkar|ekhn|kal|kalke|kalker|kaalke|agamikal|tomorrow|today|kemon|ki|koto|bolo|dekhao|janao|ta|er|r|e|te|amar|hobe|ache|in|the|please|friday|আজ|আজকে|আজকের|এখন|কাল|কালকে|কালকের|আগামীকাল|কেমন|কি|কী|কত|বলো|দেখাও|হবে|এর|র|আমার)$/.test(w)).join(' ');
    return { type: 'weather', tomorrow: later, place: place.slice(0, 60) || null };
  }
  if (/^(?:(?:cholo |ektu )*(?:cursor|mouse|মাউস|কার্সর)(?: ?(?:ta|ke|টা|কে))? (?:dhoro|dhor|taara koro|tara koro|dhawa koro|ধরো)|amake dhoro|dhora ?dhori(?: (?:kheli|khelo))?|আমাকে ধরো)$/.test(text)) return { type: 'chase' };
  if (/^(?:cholo |ektu |চলো )?(?:chess|daba|দাবা)(?: (?:khela|game|খেলা))?(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'chess' };
  return null;
}
function parseSearch(text) {
  const m = text.match(/^(?:(google|youtube|গুগল|ইউটিউব)(?: ?(?:e|a|te|এ|তে))? )?(.+?) (?:search koro|search dao|khojo|khuje dao|সার্চ করো|খোঁজো|খুঁজে দাও)$/)
    || text.match(/^(?:(google|youtube) )?(?:search for|search) (.+)$/);
  if (!m) return null;
  const site = /youtube|ইউটিউব/.test(m[1] || '') ? 'youtube' : 'google';
  return { type: 'search', site, query: m[2] };
}

function parseVolume(text) {
  if (has(text, 'unmute|আনমিউট')) return { type: 'volume', action: 'unmute' };
  if (has(text, 'mute|মিউট')) return { type: 'volume', action: 'mute' };
  if (!has(text, 'volume|sound|awaj|আওয়াজ|ভলিউম|সাউন্ড')) return null;
  const n = text.match(/\d+/);
  const amount = n ? Number(n[0]) : 10;
  if (has(text, 'komao|kom|kome|komiye|down|কমাও|কমিয়ে')) return { type: 'volume', action: 'change', value: -amount };
  if (has(text, 'barao|bariye|up|বাড়াও|বাড়িয়ে')) return { type: 'volume', action: 'change', value: amount };
  if (has(text, 'bondho|off|বন্ধ')) return { type: 'volume', action: 'mute' };
  if (has(text, 'on|chalu|চালু')) return { type: 'volume', action: 'unmute' };
  return n ? { type: 'volume', action: 'set', value: amount } : { type: 'volume', action: 'get' };
}

// "pc bondho koro", "10 min pore pc bondho koro", "raat 11 tay computer off koro".
function parsePower(text, now) {
  const said = text.replace(/(?:adha|আধা) ?(?:ghonta|ঘণ্টা|ঘন্টা)/, '30 min').replace(/(^|\s)(?:ek|এক) ?(ghonta|ঘণ্টা|ঘন্টা)/, '$11 $2');
  const when = findWhen(said, now);
  const order = (when?.matches || []).reduce((t, m) => t.replace(m, ' '), said).replace(/\s+/g, ' ').trim();
  const off = /^(?:(?:amar|ektu|আমার|একটু) )?(?:pc|computer|laptop|পিসি|কম্পিউটার|ল্যাপটপ)(?: ?(?:ta|টা))? (?:bondho|off|বন্ধ)(?: (?:koro|kore dao|kore dio|kore diyo|korba|korbe|করো|করে দাও|করে দিও))?$/.test(order);
  if (!off && !has(text, 'shutdown|shut down|শাটডাউন')) return null;
  if (has(text, 'cancel|batil|বাতিল')) return { type: 'shutdown-cancel' };
  if (when?.repeat || when?.every) return { type: 'shutdown', cannot: 'repeat' };
  if (when?.past) return { type: 'shutdown', cannot: 'past' };
  if (when) return { type: 'shutdown', seconds: Math.max(30, Math.round((when.at - now) / 1000)) };
  const m = said.match(/(\d+) ?(second|sec|minute|min|hour|ghonta|মিনিট|ঘণ্টা)/);
  const unit = m && (/^sec/.test(m[2]) ? 1 : /^(?:hour|ghonta|ঘণ্টা)/.test(m[2]) ? 3600 : 60);
  return { type: 'shutdown', seconds: m ? Math.max(30, Number(m[1]) * unit) : 60 };
}

const SHOW = 'dekhao|dekhau|list|show|দেখাও';
const DELETE = 'delete|muche|muchho|mucho|remove|bad|মুছে|মুছো';
const REMIND = 'mone koriye dio|mone koriye dao|mone koriye diyo|mone koriyo|mone korao|remind me to|remind me|remind koro|remind|reminder dao|reminder|alarm dao|alarm|মনে করিয়ে দিও|মনে করিয়ে দাও|মনে করিও|রিমাইন্ডার';

function parseReminder(text, original, now) {
  const time = findWhen(original, now), asked = has(text, REMIND);
  const every = ['number', 'object'].includes(typeof time?.repeat);
  if (!asked && !every && !time?.every) return null; // "2 ghonta por por pani" is clear enough
  if (/^reminders?$/.test(text) || (has(text, SHOW) && !time?.clock)) return { type: 'reminder-list' };
  if (has(text, DELETE)) return { type: 'reminder-delete', number: Number((text.match(/\d+/) || [0])[0]) };
  if (!time) return { type: 'reminder-help' };
  if (time.every) return { type: 'reminder-every', why: time.every };
  if (time.past) return { type: 'reminder-past' };
  const rest = time.matches.reduce((t, m) => t.replace(m, ' '), original)
    .replace(new RegExp(`(?:^|\\s)(?:${REMIND})(?=\\s|$)`, 'gi'), ' ')
    .replace(/\s+/g, ' ').trim().replace(/^(?:amake|to|about|that|আমাকে) /i, '').replace(/(?<=\S) (?:on|at|by|from)$/i, '').replace(every ? /^friday(?: |$)/i : /^$/, '');
  if (!asked && !rest) return { type: 'reminder-help' };
  return { type: 'reminder', at: time.at, text: rest || 'Reminder!', ...(time.repeat ? { repeat: time.repeat } : {}), ...(time.name ? { named: true } : {}) };
}

// Music or a video that is playing in any program.
function parseMedia(text) {
  const it = '(?:(?:ei |এই )?(?:gaan|gan|music|song|video|গান|মিউজিক|ভিডিও)(?: ?(?:ta|টা))?)', koro = '(?: (?:koro|kore dao|dao|করো|দাও))?';
  const is = (p) => new RegExp(`^(?:${p})$`).test(text);
  if (is(`${it} (?:thamao|thamo|pause|bondho|off|stop|থামাও|বন্ধ)${koro}|(?:pause|stop)(?: ${it})?${koro}`)) return { type: 'media', action: 'pause' };
  if (is(`(?:porer|next|পরের) ${it}?${koro}|(?:porer|next|পরের) ${it} (?:chalao|play|চালাও)${koro}|next|${it} (?:bodlao|change|skip|বদলাও)${koro}`)) return { type: 'media', action: 'next' };
  if (is(`(?:ager|previous|prev|আগের) ${it}(?: (?:chalao|play|চালাও))?${koro}`)) return { type: 'media', action: 'previous' };
  if (is(`(?:ki|kon|কি|কী|কোন) ${it} (?:cholche|choltese|bajche|চলছে|বাজছে)|(?:ei |এই )?(?:gaan|gan|song|গান)(?: ?(?:er|ta|tar|টার|ের))? (?:nam|name|নাম)(?: (?:ki|কি|কী))?`)) return { type: 'media', action: 'what' };
  if (is(`(?:abar )?${it} (?:abar )?(?:chalao|chalu|play|resume|on|চালাও|চালু)${koro}|(?:play|resume)(?: ${it})?${koro}`)) return { type: 'media', action: 'play' };
  return null;
}

// Tasks: "kaj: report lekha", "kaj 2 shesh", "kajer list".
function parseTodo(text, input) {
  const word = '(?:kaj|kaaj|todo|to-do|to do|task|কাজ)';
  const add = String(input).match(new RegExp(`^\\s*(?:notun |নতুন )?${word}\\s*[:：]\\s*([\\s\\S]+)$`, 'i'))
    || String(input).match(/^\s*(.+?)\s+(?:kajer list|kaajer list|todo list|to-do list|কাজের লিস্ট)(?: ?(?:e|te|এ|ে))?\s+(?:rakho|likho|add koro|jog koro|রাখো|লেখো|যোগ করো)[.!]?\s*$/i);
  if (add && add[1].trim()) return { type: 'todo', text: add[1].trim() };
  if (new RegExp(`^(?:amar |আমার )?(?:(?:kajer|kaajer|todo|to-do|to do|task|কাজের) (?:list|লিস্ট)|todo|to-do|to do|${word} (?:gulo |গুলো )?(?:dekhao|dekhau|দেখাও|list)|(?:ki ki|koyta) kaj (?:baki|ache)(?: ache)?|কি কি কাজ বাকি)(?: (?:dekhao|kholo|khulo|দেখাও|খোলো))?:?$`).test(text)) return { type: 'todo-list' };
  if (/^(?:(?:ajker|aajker|shokaler|diner|আজকের|সকালের) (?:khobor|খবর)|(?:aj|aaj|আজ) (?:ki ki|কি কি) (?:ache|kaj|reminder|kaj ache|reminder ache|আছে|কাজ))(?: (?:dekhao|bolo|dao|দেখাও|বলো|দাও))?$/.test(text)) return { type: 'today' };
  const m = text.match(new RegExp(`^${word} (\\d+)(?: (?:number|no|nombor|নম্বর))?(?: (?:ta|টা))? (.+)$`));
  if (!m) return null;
  if (/^(?:shesh|sesh|done|hoyeche|hoye geche|complete|tik|tick|শেষ|হয়েছে|হয়ে গেছে|টিক)(?: (?:koro|korechi|dao|hoyeche|করো|করেছি|দাও))?$/.test(m[2])) return { type: 'todo-done', number: Number(m[1]) };
  if (new RegExp(`^(?:${DELETE})(?: (?:koro|dao|দাও))?$`).test(m[2])) return { type: 'todo-delete', number: Number(m[1]) };
  return null;
}

function parseNote(text, input) {
  if (!/^(?:notes?|নোট)(?=[\s:]|$)/.test(text)) return null;
  if (/^(?:notes|note|নোট)(?: (?:gulo )?(?:dekhao|dekhau|list|show|দেখাও))?$/.test(text)) return { type: 'note-list' };
  const del = text.match(new RegExp(`^(?:notes?|নোট) (\\d+) (?:ta )?(?:${DELETE})(?: (?:koro|dao|দাও))?$`));
  if (del) return { type: 'note-delete', number: Number(del[1]) };
  const body = String(input).trim().replace(/^(?:notes?|নোট)\s*:?\s*(?:(?:koro|rakho|nao|করো|রাখো)(?=[\s:]|$)\s*:?\s*)?/i, '').trim();
  return body ? { type: 'note', text: body } : { type: 'note-list' };
}

// Closing or minimising a program that is open.
function parseWindow(text) {
  if (/^(?:shob|sob|all|সব) ?(?:gulo |gula )?(?:window |app |উইন্ডো )?(?:minimi[sz]e|namao|নামাও)(?: ?(?:koro|kore dao|করো))?$|^(?:minimi[sz]e all|show desktop|desktop (?:dekhao|dekhau)|ডেস্কটপ দেখাও)$/.test(text)) return { type: 'minimise', name: '' };
  const after = text.match(/^(.+?) (minimi[sz]e|bondho|close|off|বন্ধ|মিনিমাইজ)(?: ?(?:koro|kore dao|করো|করে দাও))?$/);
  const before = text.match(/^(minimi[sz]e|close) (.+)$/);
  if (!after && !before) return null;
  const verb = before ? before[1] : after[2];
  const name = (before ? before[2] : after[1]).replace(/ (?:ta|টা|app|অ্যাপ|window|er window)$/, '').replace(/(?<=[ঀ-৿])টা$/, '').trim();
  return { type: /^minimi|মিনিমাইজ/.test(verb) ? 'minimise' : 'close', name: Object.hasOwn(APP_ALIASES, name) ? APP_ALIASES[name] : name };
}

function parseClipboard(text, input) {
  const m = String(input).trim().match(/^(?:copy|কপি)(?: ?(?:koro|করো))?\s*:\s*([\s\S]+)$/i);
  if (m) return { type: 'copy', text: m[1].trim() };
  if (!has(text, 'clipboard|clip board|ক্লিপবোর্ড')) return null;
  if (has(text, 'muche|mucho|muchho|clear|khali|মুছো|মুছে')) return { type: 'copy', text: '' };
  if (has(text, 'note|rakho|নোট|রাখো')) return { type: 'clipboard-note' };
  return { type: 'clipboard' };
}

function parsePomodoro(text) {
  if (!has(text, 'pomodoro|pomo|পোমোডোরো')) return null;
  if (has(text, 'thamao|thamo|bondho|stop|cancel|shesh|batil|থামাও|বন্ধ|শেষ')) return { type: 'pomodoro-stop' };
  if (has(text, 'koto|baki|status|কত|বাকি')) return { type: 'pomodoro-left' };
  const n = Number((text.match(/\d+/) || [25])[0]);
  return { type: 'pomodoro', minutes: Math.min(120, Math.max(1, n)) };
}

function parseBirthday(text) {
  if (!/^(?:(?:amar|my|আমার) )?(?:jonmodin|jonmo din|birthday|জন্মদিন)(?= |$)/.test(text)) return null;
  const day = findDay(text);
  return day ? { type: 'birthday', ...day } : { type: 'birthday-when' };
}

const POSES = [
  ['walk', 'hato|hata|hatahati|walk|হাঁটো'], ['run', 'dourao|doura|dourau|daurao|dour|run|দৌড়াও'],
  ['sit', 'bosho|boso|bosh|bose poro|sit|sit down|বসো|বসে পড়ো'], ['stand', 'uthe darao|darao|uthe poro|stand|stand up|দাঁড়াও|উঠে দাঁড়াও'],
  ['lie', 'shuye thako|shue thako|shuye poro|shue poro|lie down|শুয়ে থাকো|শুয়ে পড়ো'],
  ['sleep', 'ghumao|ghumau|ghumiye poro|sleep|ঘুমাও|ঘুমিয়ে পড়ো'],
];
const MOODS = [
  ['happy', 'khushi|happy|hasho|hashi|খুশি|হাসো'], ['sad', 'sad|dukkho|kado|kanna|mon kharap|দুঃখ|কাঁদো|মন খারাপ'],
  ['angry', 'angry|raag|rag|রাগ'], ['shy', 'shy|lojja|লজ্জা'], ['surprised', 'surprised|surprise|obak|অবাক'],
  ['scared', 'scared|bhoy|voy|ভয়'], ['bored', 'bored|bore|বোরড'], ['sleepy', 'sleepy|ghum ghum|ঘুম ঘুম'],
];

// A window, or the window of an app: "notepad er upore bosho", "chrome e bosho".
// Her clothes: "pajama poro", "jama bodlao", "ki ki jama ache".
const CLOTHES = [['pajama', 'pajama|payjama|paijama|raat er pajama|রাতের পাজামা|পাজামা'], ['winter', 'sweater|shiter sweater|shiter jama|winter|সোয়েটার|শীতের জামা'], ['eid', 'eid|eid er|ঈদের'], ['denim', 'denim|denim dungaree|dungaree|ডেনিম'],
  ['school', 'school|school er|স্কুল|স্কুলের'], ['pink', 'golapi|pink|গোলাপি'], ['cat', 'biral kan|বিড়াল কান'], ['boishakh', 'boishakhi|boishakh|boishakhi shaj|বৈশাখী'], ['princess', 'rajkonna|rajkumari|princess|রাজকন্যা']];
function parseWear(text) {
  if (/^(?:tomar )?(?:ki ki |kon kon |কি কি |কী কী )?(?:jama|dress|outfit|জামা)(?: gulo| gula)? (?:ache|dekhao|list|আছে|দেখাও)$/.test(text)) return { type: 'wear', what: 'list' };
  if (/^(?:ektu |onno )*(?:jama|dress|outfit|জামা)(?: ta| টা)? (?:bodlao|bodle felo|change koro|change|বদলাও)$|^onno (?:jama|dress) (?:poro|pore felo)$/.test(text)) return { type: 'wear', what: 'next' };
  const found = CLOTHES.find(([, words]) => new RegExp(`^(?:ektu )?(?:${words})(?: ?(?:jama|dress|জামা|ড্রেস))?(?: ?(?:ta|টা))? (?:poro|pore felo|pore nao|porio|পরো|পড়ো|পরে নাও)$`).test(text));
  return found ? { type: 'wear', what: found[0] } : null;
}

function parseClimb(text) {
  if (/^(?:niche )?(?:namo|neme (?:asho|eso|poro))$|^(?:নিচে )?(?:নামো|নেমে (?:আসো|এসো))$/.test(text)) return { type: 'climb', where: 'down' };
  const sit = '(?:bosho|boso|otho|uthe bosho|jao|dhoko|বসো|ওঠো|উঠে বসো|যাও|ঢোকো)';
  if (new RegExp(`^(?:window|উইন্ডো) ?(?:er|র)? (?:bhitore|vitore|bhetore|ভিতরে|ভেতরে) ${sit}$`).test(text)) return { type: 'climb', where: 'inside' };
  if (new RegExp(`^(?:(?:window|উইন্ডো) ?(?:er|র)? )?(?:upore|upor|opore|উপরে|ওপরে) ${sit}$`).test(text) || /^(?:(?:window|উইন্ডো) ?(?:e|te|তে) )?(?:laf dao|lafao|লাফ দাও)$/.test(text) || /^(?:window|উইন্ডো) ?(?:e|te|তে) (?:bosho|boso|otho|বসো|ওঠো)$/.test(text)) return { type: 'climb', where: 'top' };
  const go = '(?:giye |uthe |ektu |গিয়ে |উঠে |একটু )*(?:bosho|boso|otho|jao|dhoko|laf dao|lafao|বসো|ওঠো|যাও|ঢোকো|লাফ দাও)', of = '(?: (?:er|r)|er| ?(?:এর|ের|র))';
  const m = text.match(new RegExp(`^(.+?)${of} (upore|upor|opore|উপরে|ওপরে|bhitore|vitore|bhetore|ভিতরে|ভেতরে) ${go}$`))
    || text.match(/^(.+?)(?: (?:e|te)| ?(?:এ|তে|ে))( )(?:giye |uthe |গিয়ে |উঠে )?(?:bosho|boso|otho|laf dao|lafao|বসো|ওঠো|লাফ দাও)$/);
  if (!m) return null;
  const where = /^(?:bh?|v|ভ)/.test(m[2]) ? 'inside' : 'top';
  const name = m[1].replace(/^(?:ei|oi|amar|tumi|এই|ওই|আমার|তুমি) /, '').replace(/(?: (?:er|r))? (?:window|উইন্ডো|app|অ্যাপ)(?: ?(?:ta|টা))?$/, '').replace(/ (?:ta|tar|টা)$/, '').trim();
  if (/^(?:window|উইন্ডো)(?: ?(?:ta|টা))?$/.test(name)) return { type: 'climb', where };
  if (name && !/^(?:niche|floor|taskbar|mati|নিচে)$/.test(name)) return { type: 'climb', where, name: Object.hasOwn(APP_ALIASES, name) ? APP_ALIASES[name] : name };
  return null;
}

function parseAct(text) {
  const find = (list, tail) => (list.find(([, words]) => new RegExp(`^(?:${words})(?: (?:${tail}))?$`).test(text)) || [])[0];
  text = text.replace(/^(?:ektu|একটু) /, '');
  const pose = find(POSES, 'koro|to|ektu|করো|তো');
  if (pose) return { type: 'act', pose };
  const mood = find(MOODS, 'hou|hao|koro|pao|dekhao|mood|হও|করো|পাও|দেখাও');
  return mood ? { type: 'act', mood } : null;
}

// "Friday, chrome kholo": her name in front is only a call. Without a comma it stays when it
// may belong to a reminder or note ("Friday meeting 5 pm reminder").
function parse(input, now = Date.now()) {
  const call = String(input).match(/^\s*((?:hey|hi|hello|ei|o|ogo) )?(?:friday|ফ্রাইডে)(?=[\s,!?:.]|$)\s*([,!?:.]*)\s*/i);
  if (!call) return understand(input, now);
  const rest = String(input).slice(call[0].length);
  if (!rest.trim()) return { type: 'chat', topic: 'called' };
  const cmd = understand(rest, now);
  if (!call[1] && !call[2] && ['reminder', 'note'].includes(cmd.type)) return understand(input, now);
  if (cmd.what === 'ball' && /(?:khelo|খেলো)\s*$/i.test(rest)) return { type: 'cat', what: 'ball-friday' }; // "Friday, ball khelo": she is the one to play
  return cmd.type === 'empty' ? { type: 'chat', topic: 'called' } : cmd;
}
function understand(input, now) {
  const text = normalize(input);
  if (!text) return { type: 'empty' };
  if (/^(?:ha|haa|hae|yes|y|ok|হ্যাঁ|হ্যা)$/.test(text)) return { type: 'yes' };
  if (/^(?:na|no|n|cancel|না|বাতিল)$/.test(text)) return { type: 'no' };
  if (/^(?:help|ki ki paro|ki korte paro|tumi ki ki paro|সাহায্য|কি কি পারো)$/.test(text)) return { type: 'help' };
  const english = parseEnglish(input, now);
  if (english?.again !== undefined) return english.again.trim() === String(input).trim() ? { type: 'unknown' } : understand(english.again, now);
  if (english) return english.type === 'climb' && Object.hasOwn(APP_ALIASES, english.name || '') ? { ...english, name: APP_ALIASES[english.name] } : english;
  const original = compose(input).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[?!।,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const book = parseProject(input, now);
  if (book) return book;
  const word = parseWords(input);
  if (word) return word;
  const sum = calc(input);
  if (sum) return { type: 'calc', value: sum.value };
  const rest = text.match(/^(?:(\d+) ?(min|mins|minute|minit|মিনিট|ghonta|hour|ঘণ্টা|ঘন্টা) (?:por por|পর পর) (?:break|ব্রেক)(?: (?:dio|dibe|bolio|bolo|mone koriyo|nite bolo|দিও))?|(?:break|ব্রেক) (?:(bondho|off|lagbe na|বন্ধ)(?: koro)?|(?:koto|kotokkhon|কত) ?(?:khon)?(?: por(?: por)?)?))$/);
  if (rest) return { type: 'break', ...(rest[1] ? { minutes: Number(rest[1]) * (/^(?:g|h|ঘ)/.test(rest[2]) ? 60 : 1) } : rest[3] ? { minutes: 0 } : {}) };
  // Notes and reminders first: their text may contain words like "shutdown".
  const work = parseWork(text);
  if (work) return work;
  const saved = parseTodo(text, input) || parseNote(text, input) || parseReminder(text, original, now);
  if (saved) return saved;
  if (/^(?:amar |ektu )?(?:backup|ব্যাকআপ) ?(?:ta |টা )?(?:rakho|nao|koro|kore rakho|banao|save koro|রাখো|নাও|করো)$|^backup$/.test(text)) return { type: 'backup' };
  if (/^(?:amar |ektu )?(?:backup|ব্যাকআপ) ?(?:ta |টা )?(?:theke |থেকে )?(?:ferot (?:ano|nao|dao)|firiye (?:ano|dao)|restore|restore koro|ano|ফেরত আনো|ফিরিয়ে আনো)$|^restore backup$/.test(text)) return { type: 'backup-back' };
  const extra = parseTimer(text) || parseClipboard(text, input) || parsePomodoro(text) || parseBirthday(text);
  if (extra) return extra;
  if (/^(?:file|chobi|photo|image|picture)s?(?: ?(?:er|ta|gulo|gula))?(?: size)? (?:chhoto|choto|zip|convert|resize|compress)(?: (?:koro|kore dao|korbo))?$|^(?:resize|compress|convert|zip)(?: (?:file|chobi|image))?$/.test(text)) return { type: 'convert' };
  if (/^(?:(?:disk|drive|pc)(?: ?(?:er|r|e))? )?(?:jayga|space) (?:khali|free|clean)(?: (?:koro|kore dao|korbo))?$|^(?:boro|duplicate|double|same) files?(?: (?:gulo|gula))?(?: (?:khojo|dekhao))?$/.test(text)) return { type: 'space' };
  const more = parseMore(text, input);
  if (more) return more;
  if (/^(?:achievements?|trophy|trophies|badges?|medals?|অর্জন|ব্যাজ)(?: (?:dekhao|list|koyta|দেখাও))?$/.test(text)) return { type: 'trophies' };
  if (/^(?:ami |i am |i'm )?(?:onek )?(?:sorry|sry|maaf koro|maf koro|maaf kore dao|maf kore dao|khoma koro|সরি|দুঃখিত|মাফ করো|মাফ করে দাও|ক্ষমা করো)(?: |$)/.test(text)) return { type: 'sorry' };
  if (/^(?:tumi|tui|তুমি) (?:ekta |onek |khub )?(?:pocha|boka|faltu|baje|পচা|বোকা|ফালতু|বাজে)$/.test(text)) return { type: 'rude' };
  if (has(text, 'valobashi|bhalobashi|love you|ভালোবাসি') || /^(?:tumi|তুমি) (?:onek |khub )?(?:cute|sundor|valo|bhalo|কিউট|সুন্দর|ভালো)$/.test(text)) return { type: 'chat', topic: 'love' };
  if (/^(?:(?:cholo |ektu )?(?:rps|rock paper scissors?|pathor kagoj kachi|patthor kagoj kanchi)|(?:চলো )?পাথর কাগজ কাঁচি)(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'rps' };
  if (/^(?:(?:cholo |ektu )?(?:lukochuri|luko churi|hide and seek)|(?:চলো )?লুকোচুরি)(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'hide' };
  if (/^(?:cholo |ektu |চলো )?(?:tic ?tac ?toe|ttt|kata ?kuti|kata ?gol(?:la)?|কাটাকুটি)(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'ttt' };
  if (/^(?:cholo |ektu |চলো )?(?:memory|memori|card milano|মেমরি|মেমোরি)(?: (?:game|khela|গেম|খেলা))?(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'memory' };
  const place = '(desktop|downloads?|ডেস্কটপ|ডাউনলোডস?)(?: (?:folder|ফোল্ডার))?(?: ?(?:er|ta|ti|r|টা|ের))?(?: (?:file|files|ফাইল)(?: ?(?:gulo|gula|গুলো))?)?', where = (m) => (/^(?:desk|ডেস্ক)/.test(m[1]) ? 'desktop' : 'downloads');
  const neat = text.match(new RegExp(`^(?:amar |ektu |আমার )?${place} (?:gochao|guchao|gochiye dao|guchiye dao|gochiye rakho|gochano|organi[sz]e(?: koro)?|porishkar koro|clean koro|গোছাও|গুছিয়ে দাও|পরিষ্কার করো)$`));
  if (neat) return { type: 'tidy', where: where(neat) };
  const other = text.match(/^(?:amar |ektu |আমার )?(?:(documents?|pictures?|chobi|music|videos?|ডকুমেন্টস?|ছবি|মিউজিক|ভিডিও)(?: ?(?:er|র|এর))? |(?:onno |ekta |je kono |onno ekta |অন্য |একটা )?)(?:folder|ফোল্ডার)(?: ?(?:ta|টা))? (gochao|guchao|gochiye dao|guchiye dao|gochiye rakho|gochano|organi[sz]e(?: koro)?|গোছাও|গুছিয়ে দাও|ager moto koro|ager moto kore dao|undo|আগের মতো করো)$/);
  if (other) {
    if (/^(?:ager|undo|আগের)/.test(other[2])) return other[1] ? { type: 'tidy', where: 'folder', at: folderOf(other[1]) } : { type: 'tidy-undo', where: 'folder' };
    return { type: 'tidy', where: 'folder', ...(other[1] ? { at: folderOf(other[1]) } : {}) };
  }
  const back = text.match(new RegExp(`^(?:amar |আমার )?${place} (?:ager moto koro|ager moto kore dao|ferot nao|firiye dao|undo|undo koro|আগের মতো করো|ফিরিয়ে দাও)$`));
  if (back) return { type: 'tidy-undo', where: where(back) };
  if (/^(?:cholo |ektu |চলো )?(?:shobdo|sobdo|word|শব্দ)(?: ?(?:er|এর|ের))? ?(?:khela|game|খেলা|গেম)(?: (?:kheli|khelo|khelbo|খেলি|খেলো))?$/.test(text)) return { type: 'game', which: 'word' };
  if (/^(?:cholo (?:kheli|khelbo)|khelbo|khelba|kheli|চলো খেলি|খেলবে)$/.test(text)) return { type: 'game-list' };
  if (/^(?:(?:tumi|tomra|ar|তুমি|তোমরা) (?:o )?)(?:ektu |একটু )?(?:(?:mochi|komla|মোচি|কমলা) ?(?:r|র)? ?(?:shathe|sathe|সাথে)? ?)?(?:ball|বল) ?(?:ta |টা )?(?:khelo|chhuro|churo|chhure dao|chhure maro|খেলো|ছোড়ো|ছুড়ে দাও)$/.test(text) || /^(?:ektu )?(?:(?:mochi|komla|মোচি|কমলা) ?(?:ke|r|র|কে)? ?(?:shathe |sathe )?)?(?:ball|বল) ?(?:ta |টা )?(?:chhuro|churo|chhure dao|chhure maro|ছোড়ো|ছুড়ে দাও)$/.test(text)) return { type: 'cat', what: 'ball-friday' };
  // Her cat: "komla ke mach dao", "biral ke ador koro".
  const cat = text.match(/^(?:mochi|komla|biral|মোচি|কমলা|বিড়াল|বিড়াল)(?: ?(?:ke|কে))? (?:ektu |একটু )?(ador|kole nao|kole tolo|kole|koley? nao|namao|namiye dao|chere dao|কোলে নাও|নামাও|নামিয়ে দাও|mach|maach|fish|dudh|milk|murgi|chicken|khabar|আদর|মাছ|দুধ|মুরগি|খাবার)(?: (?:koro|kore dao|dao|khaoao|khete dao|করো|দাও|খাওয়াও))?$/);
  if (/^(?:ball|bol|বল) ?(?:ta |টা )?(?:rekhe dao|tule rakho|rakho|shorao|shoriye dao|bondho|bondho koro|রেখে দাও|তুলে রাখো|সরাও)$/.test(text)) return { type: 'cat', what: 'ball-end' };
  if (/^(?:(?:cholo |ektu |চলো )*(?:(?:mochi|komla|biral|মোচি|কমলা|বিড়াল|বিড়াল) ?(?:r|er|ke|র|এর|কে)? ?(?:shathe|sathe|songe|সাথে|সঙ্গে)? ?)?(?:ball|বল) ?(?:ta |টা )?(?:khela|kheli|khelo|khelbo|khelao|dao|ano|chhuro|khelte dao|খেলা|খেলি|খেলো|খেলব|খেলবো|দাও|আনো))$/.test(text)) return { type: 'cat', what: 'ball' };
  if (cat && /^(?:kol|কোল)/.test(cat[1])) return { type: 'cat', what: 'carry' };
  if (cat && /^(?:nam|chere|নাম)/.test(cat[1])) return { type: 'cat', what: 'down' };
  if (cat) return { type: 'cat', what: { ador: 'cuddle', আদর: 'cuddle', dudh: 'dudh', milk: 'dudh', দুধ: 'dudh', murgi: 'murgi', chicken: 'murgi', মুরগি: 'murgi' }[cat[1]] || 'mach' };
  const food = [['chocolate', 'chocolate|choco|চকলেট'], ['phuchka', 'phuchka|fuchka|ফুচকা'], ['icecream', 'ice ?cream|আইসক্রিম'], ['cha', 'cha|চা']].find(([, words]) => new RegExp(`^(?:nao |ei nao |নাও )?(?:${words})(?: (?:khao|nao|khabe|khaba|dilam|খাও|নাও|খাবে|দিলাম))?$`).test(text));
  if (food) return { type: 'food', what: food[0] };
  if (/^(?:bondhutto|bondhutto level|friendship|level|amader bondhutto|বন্ধুত্ব)(?: (?:dekhao|koto|দেখাও|কত))?$/.test(text)) return { type: 'friend' };
  const play = [['read', /^(?:ektu )?(?:boi poro|বই পড়ো)$/], ['music', /^(?:ektu )?(?:nacho|naach|dance|dance koro|নাচো)$/], ['game', /^(?:ektu )?(?:game khelo|গেম খেলো)$/], ['video', /^(?:ektu )?(?:popcorn khao|পপকর্ন খাও)$/], ['social', /^(?:ektu )?(?:phone dekho|phone chalao|reel dekho|ফোন দেখো)$/], ['code', /^(?:ektu )?(?:code koro|coding koro|কোড করো)$/], ['design', /^(?:ektu )?(?:chobi ako|aka aki koro|draw koro|ছবি আঁকো)$/]].find(([, re]) => re.test(text));
  if (play) return { type: 'play', what: play[0] };
  const wear = parseWear(text);
  if (wear) return wear;
  const act = parseClimb(text) || parseAct(text);
  if (act) return act;
  const special = parseMedia(text) || parsePower(text, now) || parseVolume(text);
  if (special) return special;
  if (has(text, 'screenshot|screen shot|স্ক্রিনশট')) return { type: 'screenshot' };
  if (/^(?:pc |computer |screen )?lock(?: koro| pc| screen)?$|লক করো$/.test(text)) return { type: 'lock' };
  const fetched = text.match(/^(?:amar )?(?:shesh|sesh|last|notun|latest|শেষ|নতুন) (?:download|ডাউনলোড)(?: ?(?:er file|ta|টা))? (?:kholo|khulo|khule dao|open koro|open|(?:folder e )?dekhao|kothay|খোলো|দেখাও)$/);
  if (fetched) return { type: 'last-download', show: /dekhao|kothay|দেখাও/.test(text) };
  const action = parseFind(text, input) || parseSearch(text) || parseWindow(text) || parseOpen(text);
  if (action) return action;
  if (has(text, 'cpu|ram|gpu|disk|battery|system|pc r obostha|pc status|ব্যাটারি|র‍্যাম')) return { type: 'system' };
  if (/^(?:good night|gn|(?:shuvo|shubho) (?:ratri|rat)|শুভ রাত্রি)$/.test(text)) return { type: 'chat', topic: 'night' };
  if (/^(?:good (?:morning|afternoon|evening|noon)|gm|(?:shuvo|shubho) (?:sh?okal|dupur|bikal|bikel|sh?ondha|sh?onda)|শুভ (?:সকাল|দুপুর|বিকাল|সন্ধ্যা))$/.test(text)) return { type: 'chat', topic: 'day' };
  if (has(text, 'koyta baje|kota baje|somoy|shomoy|time|কয়টা বাজে|সময়')) return { type: 'time' };
  if (has(text, 'aj ki bar|aj koto tarikh|tarikh|date|আজ কি বার|তারিখ')) return { type: 'date' };
  if (/^(?:hi|hello|hey|salam|assalamu alaikum|হাই|হ্যালো|সালাম)(?: |$)/.test(text)) return { type: 'chat', topic: 'hello' };
  if (has(text, 'kemon acho|kemon aso|how are you|কেমন আছো')) return { type: 'chat', topic: 'how' };
  if (/^(?:ke|who)$/.test(text) || has(text, 'tumi ke|ke tumi|tomar nam|who are you|তুমি কে')) return { type: 'chat', topic: 'who' };
  if (has(text, 'dhonnobad|thanks|thank you|thank|ধন্যবাদ')) return { type: 'chat', topic: 'thanks' };
  // "10 min pore pani khabo", "drink water in 10 minutes": a time and something to do, and no order she knows, so she reminds.
  if (/^\d+ ?(?:min|mins|minute|minit|মিনিট|ghonta|hour|ঘণ্টা|ঘন্টা) (?:pore|por|পরে|পর) (?!por |পর )\S/.test(text)) { const later = parse(`${input} mone koriyo`, now); if (later.type === 'reminder') return later; }
  if (/^in (?:\S+|half an) ?(?:min|mins|minutes?|hours?) \S|\S in (?:\S+|half an) ?(?:min|mins|minutes?|hours?)$/.test(text)) { const later = parse(`remind me ${input}`, now); if (later.type === 'reminder') return later; }
  return { type: 'unknown' };
}

module.exports = { parse, normalize };
