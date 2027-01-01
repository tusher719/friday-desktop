// The English sentences she understands. Each rule is a whole sentence, so a note or a reminder that only
// contains such words is left alone. A rule gives a command, or { again: text } to be read once more.
const { findDue } = require('./due');

const THE = '(?:(?:the|my|your|our|a|an|some|this) )?';
const CAT = '(?:mochi|kitty|(?:the |your )?cat)';
const PC = '(?:pc|computer|laptop|machine)';
const ROOMS = { document: 'documents', picture: 'pictures', photo: 'pictures', music: 'music', video: 'videos' };
const room = (word) => ROOMS[word.toLowerCase().replace(/s$/, '')] || 'music';

const POSES = { walk: 'walk|walk around|(?:take|go for) a walk', run: 'run|run around|go for a run', sit: 'sit|sit down|(?:take|have) a seat', lie: '(?:lie|lay) down', sleep: 'sleep|go to (?:sleep|bed)|take a nap', stand: 'stand|stand up|get up|wake up' };
const MOODS = { happy: 'happy|glad|cheerful', sad: 'sad|unhappy', angry: 'angry|mad', shy: 'shy', surprised: 'surprised', scared: 'scared|afraid', bored: 'bored', sleepy: 'sleepy|tired' };
const FACES = { happy: 'smile|laugh', sad: 'cry', shy: 'blush', sleepy: 'yawn' };
const GAMES = { rps: 'rps|rock,? paper,? scissors?', ttt: 'ttt|tic[ -]?tac[ -]?toe|noughts and crosses', memory: 'memory|matching pairs', word: 'word|words|word scramble', hide: 'hide and seek|hide-and-seek', chess: 'chess' };
const FOODS = { chocolate: 'chocolate', phuchka: 'wrap|phuchka|fuchka', icecream: 'ice ?cream', cha: 'tea|cup of tea' };
const CLOTHES = { pajama: 'pajamas?|pyjamas?', winter: 'winter|sweater|winter sweater', eid: 'eid', denim: 'denim|dungarees|overalls|denim dungarees', school: 'school', pink: 'pink', cat: 'cat|cat ears?', boishakh: 'boishakhi?|bengali new year', princess: 'princess' };
const PLAYS = { read: 'read(?: a book| something)?', music: 'dance', game: 'play (?:a )?video ?games?', video: '(?:eat|have) (?:some )?popcorn|watch a (?:movie|film)', social: '(?:use|check|look at) your phone', code: '(?:write|do) some code|write code|code|start coding', design: 'draw|draw something|draw a picture' };

const pick = (map, word) => Object.keys(map).find((k) => new RegExp(`^(?:${map[k]})$`, 'i').test(word.trim()));
const any = (map) => Object.values(map).join('|');
const bare = (name) => name.replace(/^(?:the|my|your) /i, '').replace(/ (?:window|app)$/i, '').trim();
const number = (n) => ({ a: 1, an: 1, one: 1, two: 2, three: 3 })[String(n).toLowerCase()] ?? Number(n);

// [pattern, command or (match, now) => command]
const RULES = [
  [/help me|show (?:me )?(?:the )?(?:help|commands)|commands|what can you do|what do you understand/, { type: 'help' }],
  [/yeah|yep|yup|sure|do it|go ahead/, { type: 'yes' }],
  [/nope|nah|never ?mind|don't|do not/, { type: 'no' }],

  // Lists
  [`(?:show |open |list )?(?:me )?${THE}(?:reminders|reminder list)|what are my reminders`, { type: 'reminder-list' }],
  [/(?:delete|remove|cancel) (?:the )?reminder(?: number)? (\d+)|reminder (\d+) (?:delete|remove|cancel)/, (m) => ({ type: 'reminder-delete', number: Number(m[1] || m[2]) })],
  [`(?:show |open |list )?(?:me )?${THE}(?:tasks|task list|to-?do(?:s| list)?|to do list)|what are my tasks|what (?:is|do i have) left to do`, { type: 'todo-list' }],
  [/(?:finish|complete|tick off|tick|check off|mark) (?:the )?task(?: number)? (\d+)(?: (?:as )?(?:done|finished|complete))?|task (\d+) (?:is )?(?:done|finished|complete|completed)/, (m) => ({ type: 'todo-done', number: Number(m[1] || m[2]) })],
  [/(?:delete|remove) (?:the )?task(?: number)? (\d+)|task (\d+) (?:delete|remove)/, (m) => ({ type: 'todo-delete', number: Number(m[1] || m[2]) })],
  [`(?:show |open |list )?(?:me )?${THE}(?:notes|note list)|what are my notes`, { type: 'note-list' }],
  [/(?:delete|remove) (?:the )?note(?: number)? (\d+)/, (m) => ({ type: 'note-delete', number: Number(m[1]) })],
  [`today|(?:show |open )?(?:me )?my day|what(?:'s| is) (?:on|up|planned|happening)(?: for)? today|what do i have (?:to do )?today|today's (?:tasks|plan|news)|plan for today`, { type: 'today' }],

  // Poses, moods and places
  [any(POSES), (m) => ({ type: 'act', pose: pick(POSES, m[0]) })],
  [`(?:be|get|look|act|feel) (?:very |really )?(${any(MOODS)})`, (m) => ({ type: 'act', mood: pick(MOODS, m[1]) })],
  [any(FACES), (m) => ({ type: 'act', mood: pick(FACES, m[0]) })],
  [/(?:come|get|climb|jump|go) (?:back )?(?:down|off)(?: here)?|sit on the (?:floor|ground|taskbar)/, { type: 'climb', where: 'down' }],
  [/(?:sit|climb|jump|go|get|stand) (?:(up )?on(?:to)?|on top of|up) (?:the |a |my )?window/, { type: 'climb', where: 'top' }],
  [/climb up|jump up/, { type: 'climb', where: 'top' }],
  [/(?:sit|climb|jump|go|get) (?:in|inside|into) (?:the |a |my )?window/, { type: 'climb', where: 'inside' }],
  [/(?:sit|climb|jump) (?:up )?(?:on top of|onto|on) (.+)/, (m) => ({ type: 'climb', where: 'top', name: bare(m[1]).toLowerCase() })],
  [/(?:sit|climb|jump) (?:inside|into|in) (.+)/, (m) => ({ type: 'climb', where: 'inside', name: bare(m[1]).toLowerCase() })],
  [any(PLAYS), (m) => ({ type: 'play', what: pick(PLAYS, m[0]) })],

  // Talking
  [/(?:(?:i'm|i am) )?(?:so |very |really )?sorry|(?:please )?forgive me|i apologi[sz]e|my apologies/, { type: 'sorry' }],
  [/(?:you're|you are) (?:so |very |really |a |an )*(?:stupid|dumb|bad|ugly|useless|annoying|idiot|boring)/, { type: 'rude' }],
  [/(?:you're|you are) (?:so |very |really |the )*(?:cute|pretty|beautiful|nice|sweet|adorable|lovely|good|great|best|awesome|amazing)/, { type: 'chat', topic: 'love' }],
  [/what(?:'s| is) your name|what are you|introduce yourself/, { type: 'chat', topic: 'who' }],
  [/goodnight|night night|sleep well/, { type: 'chat', topic: 'night' }],
  [/(?:show |what(?:'s| is) )?(?:our )?(?:friendship|level|friendship level)|how close are we|are we friends/, { type: 'friend' }],
  [`(?:show |open )?(?:me )?${THE}(?:achievements|trophies|badges)`, { type: 'trophies' }],

  // Games, food, the cat, clothes, themes
  [/play (?:a |some )?games?|(?:show |open )?(?:the )?games|play (?:something )?with me/, { type: 'game-list' }],
  [/(?:catch|chase|get) (?:the |my )?(?:cursor|mouse)(?: pointer)?|catch me/, { type: 'chase' }],
  [`play (?:a game of )?(${any(GAMES)})(?: game)?(?: with me)?|(${any(GAMES)}) game|(${GAMES.rps}|${GAMES.ttt}|${GAMES.hide}|chess)`, (m) => ({ type: 'game', which: pick(GAMES, m[1] || m[2] || m[3]) })],
  [`(?:(?:eat|drink|have|take|here(?:'s| is)) )?${THE}(?:piece of |cup of )?(${any(FOODS)})`, (m) => ({ type: 'food', what: pick(FOODS, m[1]) })],
  [`play (?:ball|fetch)(?: with ${CAT})?|play with ${CAT}|(?:give|get) ${CAT} (?:the|a|her) ball`, { type: 'cat', what: 'ball' }],
  [`(?:throw|toss) (?:the |a )?ball(?: (?:to|for) ${CAT})?`, { type: 'cat', what: 'ball-friday' }],
  [/(?:put|take) (?:the )?ball away|(?:put|take) away (?:the )?ball|stop playing ball/, { type: 'cat', what: 'ball-end' }],
  [`(?:pet|stroke|cuddle|hug) ${CAT}`, { type: 'cat', what: 'cuddle' }],
  [`(?:pick ${CAT} up|(?:pick up|carry|hold|lift) ${CAT})`, { type: 'cat', what: 'carry' }],
  [`(?:put ${CAT} down|put down ${CAT}|let ${CAT} go)`, { type: 'cat', what: 'down' }],
  [`(?:give|feed) ${CAT} (?:some |a |her |his )?(fish|milk|chicken|food)|(?:give|feed) (?:some |a )?(fish|milk|chicken|food) to ${CAT}|feed ${CAT}`, (m) => ({ type: 'cat', what: { milk: 'dudh', chicken: 'murgi' }[(m[1] || m[2] || '').toLowerCase()] || 'mach' })],
  [/change (?:your )?(?:clothes|outfit|dress)|(?:wear|put on) (?:something else|other clothes|another (?:dress|outfit))/, { type: 'wear', what: 'next' }],
  [/(?:show |list )?(?:me )?(?:your )?(?:clothes|outfits|dresses|wardrobe)|what (?:clothes|outfits|dresses) do you have/, { type: 'wear', what: 'list' }],
  [`(?:wear|put on|change into|dress in) ${THE}(${any(CLOTHES)})(?: (?:dress|clothes|outfit|uniform|costume|gown|set|hoodie))?`, (m) => ({ type: 'wear', what: pick(CLOTHES, m[1]) })],
  [/(?:change|switch)(?: the| your)? (?:theme|colou?r)|next theme|another theme/, { type: 'theme', what: 'next' }],
  [/(?:show |list )?(?:me )?(?:the )?themes/, { type: 'theme', what: 'list' }],
  [/(?:(?:change|switch|set)(?: the| your)? (?:theme|colou?r) to|(?:use|set|switch to|turn on)(?: the)?) (pink|red|orange|green|blue|purple|coffee|brown|dark)(?: (?:theme|mode|colou?r))?/, (m) => ({ again: `${m[1]} theme` })],

  // The project book. Before "start" and "open".
  [/(?:show |open )?(?:me )?(?:the |my )?project (?:book|notes?|tasks?)/, { type: 'projects' }],
  [/(?:show |list |find )?(?:me )?(?:all )?(?:my )?projects/, { type: 'project', query: '' }],
  [/(?:find|where is|where's|look for) (?:the |my )?(?:project (.+)|(.+) project)(?: folder)?/, (m) => ({ type: 'project', query: (m[1] || m[2]).slice(0, 100) })],
  [/what(?:'s| is) left (?:in|for|on|to do in) (?:the |my )?(.+?)(?: project)?/, (m) => ({ type: 'project-left', name: m[1].slice(0, 60) })],
  [/(?:start|open|continue|work on|begin) (?:the |my )?(.+?) project/, (m) => (/^(?:a|new|a new)$/i.test(m[1]) ? null : { type: 'project-start', name: m[1].slice(0, 60) })],
  [/(?:start|begin|plan) (?:the |my )?(.+?) project (.+)/, (m, now) => {
    const [, when, tools = ''] = m[2].match(/^(.*?)(?:(?:^| )(?:with|using) (.+))?$/), a = findDue(when, now), b = findDue(tools, now), due = a.due || b.due || null;
    const langs = (b.due ? b.text.replace(/ (?:on|by|from)$/i, '') : tools).replace(/,? and /gi, ', ').trim();
    return due || langs ? { type: 'project-plan', name: m[1].slice(0, 60), due, langs } : null;
  }],
  [/(?:(?:write|make|suggest|give me) )?(?:a |the )?(?:git )?commit (?:message|msg)(?: for (?:the |my )?(.+?)(?: project)?)?/, (m) => ({ type: 'commit', name: m[1]?.slice(0, 60) || null })],
  [/(?:show )?(?:the |my )?(?:pending|uncommitted|open) (?:commits|changes)|(?:what|which projects?) (?:needs?|haven't been|have pending|has pending) (?:a )?(?:commits?|committed)/, { type: 'commit-left' }],

  // Programs, files and the web
  [/(?:minimi[sz]e|hide) (?:all|everything)(?: (?:the )?windows)?/, { type: 'minimise', name: '' }],
  [/(?:quit|exit) (.+)/, (m) => ({ again: `close ${bare(m[1])}` })],
  [/(open|launch|start|run|close|minimi[sz]e) (?:the|my) (.+)/, (m) => (/\bremind|\bevery /i.test(m[2]) ? null : { again: `${m[1]} ${m[2]}` })],
  [/go to ((?:www\.)?(?:youtube|google|facebook|gmail|github|chatgpt|claude|\S+\.[a-z]{2,}(?:\/\S*)?))/, (m) => ({ again: `open ${m[1]}` })],
  [/(?:open|show) (?:me )?(?:the |my )?(?:last|latest|newest) download|where(?:'s| is) (?:the |my )?(?:last|latest|newest) download/, (m) => ({ type: 'last-download', show: !/^open/i.test(m[0]) })],
  [/(?:find|look for|search for|search) (?:a |my )?files?/, { type: 'find', query: '' }],
  [/(?:find|look for|search for|search|where is|where's) (?:the |my |a )?files? (?:called |named )?(.+)/, (m) => ({ type: 'find', query: m[1].slice(0, 100) })],
  [/(?:where is|where's|find|look for) (?:the |my )?(.+?) files?/, (m) => ({ type: 'find', query: m[1].slice(0, 100) })],
  [/(?:where is|where's|find|look for) (?:the |my )?(\S(?:.*\S)?\.[a-z0-9]{2,5})/, (m) => ({ type: 'find', query: m[1].slice(0, 100) })],
  [/(?:search|look on) (youtube|google) for (.+)/, (m) => ({ type: 'search', site: m[1].toLowerCase(), query: m[2].toLowerCase() })],
  [/(?:search for|search|look up|find|play) (.+) (?:on|in) (youtube|google)/, (m) => ({ type: 'search', site: m[2].toLowerCase(), query: m[1].toLowerCase() })],
  [/(?:search for|look up|search the web for) (.+)/, (m) => ({ type: 'search', site: 'google', query: m[1].toLowerCase() })],
  [/(?:tidy|organi[sz]e|clean|sort)(?: up)? (?:the |my )?(desktop|downloads?)(?: folder| files)?/, (m) => ({ type: 'tidy', where: /^desk/i.test(m[1]) ? 'desktop' : 'downloads' })],
  [/(?:tidy|organi[sz]e|clean|sort)(?: up)? (?:the |my )?(documents?|pictures?|photos?|music|videos?)(?: folder| files)?/, (m) => ({ type: 'tidy', where: 'folder', at: room(m[1]) })],
  [/(?:tidy|organi[sz]e|clean|sort)(?: up)? (?:a |another |any |some )?folder/, { type: 'tidy', where: 'folder' }],
  [/undo (?:tidying |tidy )?(?:the |my )?(desktop|downloads?)(?: folder)?(?: tidy)?/, (m) => ({ type: 'tidy-undo', where: /^desk/i.test(m[1]) ? 'desktop' : 'downloads' })],
  [/undo (?:tidying |tidy )?(?:the |my )?(documents?|pictures?|photos?|music|videos?) folder/, (m) => ({ type: 'tidy', where: 'folder', at: room(m[1]) })],
  [/undo (?:tidying |tidy )?(?:the |a )?folder/, { type: 'tidy-undo', where: 'folder' }],
  [/(?:shrink|resize|compress|convert|zip)(?: up)? (?:a |the |my |some |an )?(?:file|image|photo|picture|video)s?/, { type: 'convert' }],
  [/free up (?:some )?(?:disk )?space|clean up (?:the |my )?(?:disk|drive|pc)|(?:find |show )?(?:me )?(?:the )?(?:big|large|biggest|largest|duplicate) files|what is using my (?:disk )?space/, { type: 'space' }],
  [/convert (?:the )?(?:copied text|clipboard|text|it)?(?: ?to| into) (bijoy|unicode|avro)/, (m) => ({ type: 'bangla', to: /bijoy/i.test(m[1]) ? 'bijoy' : 'unicode' })],

  // What was done
  [/what (?:did i do|did i work on|have i done)(?: (today|yesterday|(?:2|two) days ago|the day before yesterday))?/, (m) => ({ type: 'diary', back: !m[1] || /^today/i.test(m[1]) ? 0 : /^yesterday/i.test(m[1]) ? 1 : 2 })],
  [/(?:show |open )?(?:the |my )?(?:copy|clipboard) history|what did i copy|what have i copied/, { type: 'tool', tab: 'clip' }],
  [/(?:show |open )?(?:me )?(?:the |my )?(?:screen ?time|app usage|(?:time|hours) (?:per|for each) app)|how much time did i spend(?: on (?:the )?(?:pc|apps))?/, { type: 'app-time', tab: 'apps' }],
  [/(?:show )?(?:the |my )?(?:project time|(?:time|hours) (?:per|for each) project)|how much time did i spend on (?:my )?projects/, { type: 'app-time', tab: 'projects' }],
  [/(?:show |list )?(?:me )?(?:the |my )?series|(?:what|which) episode am i on/, { type: 'series' }],
  [/(?:play |open )?(?:the )?next episode of (.+)/, (m) => ({ type: 'series', name: m[1].slice(0, 100) })],
  [/(start|stop|open|show) (?:the |a )?stop ?watch/, (m) => ({ type: 'tool', tab: 'watch', ...({ start: { turn: 'start' }, stop: { turn: 'stop' } }[m[1].toLowerCase()] || {}) })],

  // Work mode, pomodoro, breaks, backup, birthday
  [/(?:start|turn on|enter|begin) (?:the )?work ?mode|start working/, { type: 'work' }],
  [/(?:change|edit|set up|choose|configure) (?:the |my )?work ?mode(?: apps)?/, { type: 'work-edit' }],
  [/(?:how (?:long|much)(?: time)? is )?(?:left (?:on|in|of) )?(?:the |my )?pomodoro(?: (?:left|status))|how (?:long|much)(?: time)? is left (?:on|in|of) (?:the |my )?pomodoro/, { type: 'pomodoro-left' }],
  [/(?:(?:take|suggest) )?(?:a )?breaks? every (?:(\d+) ?(minutes?|mins?|hours?)|(half an hour|half hour|hour))/, (m) => ({ type: 'break', minutes: m[1] ? Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1) : /half/i.test(m[3]) ? 30 : 60 })],
  [/no (?:more )?breaks?(?: reminders?)?|(?:stop|turn off) (?:the )?breaks?(?: reminders?)?/, { type: 'break', minutes: 0 }],
  [/breaks?(?: status)?|when is (?:my|the) (?:next )?break|how often (?:do i|should i) take a break/, { type: 'break' }],
  [/(?:make|take|create|save|do) (?:a |the )?backup|back ?up(?: my data)?/, { type: 'backup' }],
  [/restore (?:from )?(?:the |my |a )?(?:back ?up|data)/, { type: 'backup-back' }],
  [/when(?:'s| is) my birthday|what is my birthday/, { type: 'birthday-when' }],

  // The PC
  [/(?:what's|what is|tell me) (?:the )?(?:current )?time|what time is it(?: now)?/, { type: 'time' }],
  [/(?:what's|what is) (?:the )?(?:date|day)(?: today)?|(?:what's|what is) today's date|what day is it(?: today)?|what day is today/, { type: 'date' }],
  [`lock (?:the |my )?(?:${PC}|screen)`, { type: 'lock' }],
  [/(?:cancel|stop|abort) (?:the )?shut ?down|(?:don't|do not) shut down(?: .+)?/, { type: 'shutdown-cancel' }],
  [`(?:turn|switch|power|shut) (?:off|down) (?:the |my )?${PC}(?: (.+))?|(?:turn|switch|power|shut) (?:the |my )?${PC} (?:off|down)(?: (.+))?`, (m) => ({ again: `shutdown ${m[1] || m[2] || ''}` })],
  [`how(?:'s| is) (?:the |my )?${PC}(?: doing)?|(?:show )?(?:the |my )?(?:${PC}|system) (?:status|info)`, { type: 'system' }],

  // Sound, light and music
  [/(?:make it )?(louder|quieter)/, (m) => ({ type: 'volume', action: 'change', value: /^l/i.test(m[1]) ? 10 : -10 })],
  [/(?:make (?:it|the screen) )?(brighter|dimmer|darker)/, (m) => ({ type: 'brightness', action: 'change', value: /^b/i.test(m[1]) ? 20 : -20 })],
  [/(?:set|change|turn|increase|raise|lower|decrease|reduce)(?: (?:up|down))? (?:the )?(volume|sound|brightness)(?: (?:up|down))? to (\d+) ?(?:%|percent)?/, (m) => ({ type: /^b/i.test(m[1]) ? 'brightness' : 'volume', action: 'set', value: Math.min(100, Number(m[2])) })],
  [/(?:(turn up|increase|raise)|(turn down|lower|decrease|reduce)) (?:the )?(volume|sound|brightness)(?: by)?(?: (\d+) ?(?:%|percent)?)?/, (m) => { const light = /^b/i.test(m[3]), by = Math.min(100, Number(m[4] || (light ? 20 : 10))); return { type: light ? 'brightness' : 'volume', action: 'change', value: m[1] ? by : -by }; }],
  [/turn (?:the )?(volume|sound|brightness) (up|down)(?: by)?(?: (\d+) ?(?:%|percent)?)?/, (m) => ({ again: `${m[1]} ${m[2]} ${m[3] || ''}` })],
  [/(?:pause|stop) (?:the |this )?(?:music|song|track|video|playback)/, { type: 'media', action: 'pause' }],
  [/(?:play|resume|continue|unpause) (?:the |some |my )?(?:music|song|track|video|songs)/, { type: 'media', action: 'play' }],
  [/(?:play |skip to )?(?:the )?next (?:song|track|video|one)|skip(?: (?:this|the))?(?: (?:song|track|video))?/, { type: 'media', action: 'next' }],
  [/(?:play |go back to )?(?:the )?(?:previous|last) (?:song|track|video|one)/, { type: 'media', action: 'previous' }],
  [/(?:what|which) (?:song|music|track) is (?:this|playing|that)(?: now)?|what(?:'s| is) (?:this song|playing|the name of this song|the song)(?: now)?|name of this song/, { type: 'media', action: 'what' }],
  [/take (?:a )?(?:screenshot|picture of (?:the|my) screen)|capture (?:the |my )?screen/, { type: 'screenshot' }],

  // The weather
  [/(?:will it|is it going to|is it) (?:rain|raining|snow|snowing)(?: (today|tomorrow))?(?: in (.+?))?(?: (today|tomorrow))?|do i need an umbrella(?: (today|tomorrow))?/, (m) => ({ type: 'weather', tomorrow: [m[1], m[3], m[4]].some((d) => /^tomorrow$/i.test(d || '')), place: m[2]?.slice(0, 60) || null })],
  [/(?:(?:what(?:'s| is| will)|how(?:'s| is| will)|show me|tell me) )?(?:the )?weather(?: forecast)?(?: be)?(?: like)?((?: (?:today|now|tomorrow))?)(?: (?:in|for|at) (.+?))?((?: (?:today|now|tomorrow))?)/, (m) => ({ type: 'weather', tomorrow: /tomorrow/i.test(m[1] + m[3]), place: m[2]?.slice(0, 60) || null })],
].map(([p, c]) => [new RegExp(`^(?:${p.source ?? p})$`, 'i'), c]);

// Sentences with words of the user in them: read before the commas are gone.
const SAID = [
  [/^(?:add|create|new)(?: an?| the)?(?: new)? (?:task|to-?do)\s*(?::|to |called )?\s*([\s\S]+)$/i, (m) => ({ type: 'todo', text: m[1].trim() })],
  [/^(?:add|put) ([\s\S]+?) (?:to|on|in) (?:the |my )?(?:tasks|task list|to-?do list|to-?dos|list)$/i, (m) => ({ type: 'todo', text: m[1].trim() })],
  [/^(?:take|make|write|add|create|save)(?: an?| the)?(?: new)? note\s*(?::|that |to |saying )?\s*([\s\S]+)$/i, (m) => ({ type: 'note', text: m[1].trim() })],
  [/^(?:set|create|add|make)(?: an?| the| my)?(?: new)? (?:reminder|alarm)\s*(?::|for )?\s*([\s\S]+)$/i, (m) => ({ again: `remind me ${m[1].replace(/:\s/, ' ')}` })],
  [/^wake me(?: up)? (.+)$/i, (m) => ({ again: `remind me ${m[1]} Wake up!` })],
];

// "set a timer for 10 minutes", "start a 3 minute timer for tea" -> "3 minute timer tea"
function timer(text) {
  if (!/\btimers?\b/i.test(text) || /\b(?:open|search|find|install|download)\b/i.test(text)) return null;
  if (/^(?:show |list )?(?:the |my )?timers?(?: (?:left|status))?$|^how (?:long|much)(?: time)? (?:is )?(?:left )?(?:on |in )?(?:the |my )?timer(?: (?:have )?left)?$/i.test(text) && !/^timer$/i.test(text)) return { type: 'timer-left' };
  const plain = text.replace(/^(?:set|start|create|make|run) /i, '').replace(/\bhalf an? hour\b/gi, '30 minute').replace(/\b(an?|one|two|three) (?=hours?\b|minutes?\b)/gi, (_m, n) => `${number(n)} `).replace(/(\d+)-(?=min|hour|sec)/gi, '$1 ')
    .replace(/\b(?:a|an|the|for|of|my)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return plain === text ? null : { again: plain };
}

// text: what was typed, in its own letters. Returns a command, { again }, or null.
function parseEnglish(text, now = Date.now()) {
  const said = String(text).normalize('NFC').replace(/[\u2018\u2019]/g, "'").trim();
  // These say by themselves what the rest is.
  if (/^(?:notes?|tasks?|to-?dos?|copy)\s*[:：]/i.test(said) || / project (?:tasks?|notes?|to-?do)\s*[:：-]/i.test(said)) return null;
  const order = said.replace(/^(?:(?:please|can you|could you|would you|will you|i want you to|just)(?: please)? )+/i, '').replace(/[\s,]+please(?=[.!?]*$)/i, '');
  const together = /^(?:let's|let us|shall we) /i.test(order), rest = order.replace(/^(?:let's|let us|shall we) /i, '');
  const read = (list, s) => { for (const [p, c] of list) { const m = s.match(p), cmd = m && (typeof c === 'function' ? c(m, now) : { ...c }); if (cmd) return cmd; } return null; };
  const plain = rest.replace(/[?!,]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
  if (together && /^play$/i.test(plain)) return { type: 'game-list' };
  const own = read(SAID, rest.replace(/[.!?]+$/, ''));
  if (own) return own;
  const cmd = read(RULES, plain) || (/\bremind/i.test(plain) ? null : timer(plain));
  return cmd || (rest !== said ? { again: rest } : null);
}
module.exports = { parseEnglish };
