const api = window.assistant;
const bubble = document.getElementById('bubble');

let lastUser = Date.now(); // when the user last had to do with her
const line = createBag();
let bubbleTimer;

function say(text, ms = 4000) {
  clearTimeout(bubbleTimer);
  bubble.textContent = text;
  bubble.classList.remove('hidden');
  bubbleTimer = setTimeout(() => bubble.classList.add('hidden'), ms);
}

const feelings = createFeelings();
const stroke = createStroke();
const sorryChip = document.getElementById('sorry');
let sulking = false;

let playingBall = false; // she throws the ball for her cat
api.onCloseChat(() => toggleChat(false));
api.onBallGame((on) => { playingBall = on; });
function touch() {
  setBaseMood(sulking ? 'angry' : 'normal');
}

// Keeps the page and the main process in step with whether she is angry.
function syncAnger() {
  if (feelings.angry === sulking) return;
  sulking = !sulking;
  api.angry(sulking);
  sorryChip.classList.toggle('hidden', !sulking);
  document.getElementById('status').textContent = sulking ? 'I am angry' : 'Always by your side';
  setBaseMood(sulking ? 'angry' : 'normal');
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
function remark(text, ms = 2500) {
  if (chat.classList.contains('hidden')) say(text, ms);
}

function annoy(points, lines) {
  const result = feelings.annoy(points);
  syncAnger();
  if (result === 'angry') {
    api.friend('angry');
    api.stopWalk();
    own = null;
    nextAsk = Date.now() + 14000;
    setMood('angry', 5000);
    remark(line(MAD), 6000);
  } else if (result === 'still') {
    setMood('refuse', 2000);
    remark(line(SAY_SORRY), 3000);
  } else {
    setMood(result === 'annoyed' ? 'annoyed' : 'surprised', 1800);
    remark(line(lines[result]));
  }
}

const POKED = {
  fine: ['Hey!', 'What is it?', 'Hihi, that tickles!'],
  annoyed: ['Stop poking me!', 'Ugh, stop it!', 'One more and I get angry!'],
};
const THROWN = {
  fine: ['My head is spinning...', 'Wheee! What was that?!', 'Am I a rocket?!'],
  annoyed: ['Do not throw me!', 'Am I a ball?!', 'Throw me once more and I get really angry!'],
};

function poke() {
  if (pose === 'sleep') { api.wake(); remark('Huh? Who?!'); }
  girl.classList.remove('poked');
  void girl.offsetWidth; // restart the animation
  girl.classList.add('poked');
  annoy(1, POKED);
}

let lastPetWords = 0;
function pet() {
  if (!['stand', 'sit'].includes(pose)) return;
  touch();
  lastUser = Date.now();
  const result = feelings.pet();
  if (result === 'love') api.friend('pet');
  syncAnger();
  setMood({ love: 'love', refuse: 'refuse', soften: 'annoyed' }[result], 1800);
  const words = {
    love: pick(['Hehe...', 'More, please...', 'That feels so nice!']),
    refuse: line(NOT_ENOUGH),
    soften: line(NOT_ENOUGH),
  }[result];
  if (Date.now() - lastPetWords > 3500) {
    lastPetWords = Date.now();
    remark(words);
  }
}

// Stroking her head: moving the mouse back and forth over it without pressing.
girl.addEventListener('mousemove', (e) => {
  const head = overHead(e);
  if (pressed || !head) stroke.reset();
  else if (stroke.move(e.clientX, Date.now())) pet();
});
girl.addEventListener('mouseleave', () => stroke.reset());

const chat = document.getElementById('chat');
const log = document.getElementById('log');
chat.dataset.face = !location.pathname.includes('/friday/') ? 'flat' : location.search === '?tall' ? 'tall' : 'chibi'; // whose picture
const input = document.getElementById('input');
let pressed = null;

function reportHitAreas() {
  api.hitAreas([...document.querySelectorAll('.hit:not(.hidden)')].map((el) => {
    const r = el.getBoundingClientRect();
    if (el === girl && pose === 'peek') return peekArea(r); // only her head shows
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }));
}

// The window grows for the chat and shrinks again after it, which moves everything on the page.
window.addEventListener('resize', reportHitAreas);

function toggleChat(open) {
  chat.classList.toggle('hidden', !open);
  bubble.classList.add('hidden');
  reportHitAreas();
  api.chatOpen(open);
  if (open) input.focus();
}

let lastSaid = 0;
function addMessage(text, who) {
  if (Date.now() - lastSaid > 10 * 60 * 1000) {
    const at = document.createElement('time');
    at.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    log.append(at);
  }
  lastSaid = Date.now();
  const el = document.createElement('div');
  el.className = `msg ${who}`;
  el.textContent = text;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

async function ask(text) {
  text = text.trim();
  if (!text) return;
  lastUser = Date.now();
  if (pose === 'sleep') api.wake();
  touch();
  addMessage(text, 'me');
  const el = addMessage('', 'bot');
  el.classList.add('typing');
  for (let i = 0; i < 3; i++) el.append(Object.assign(document.createElement('i'), { textContent: '.' }));
  log.scrollTop = log.scrollHeight;
  setMood('think', 30000);
  try {
    const said = await api.ask(text);
    el.classList.remove('typing');
    el.textContent = said;
  } catch {
    el.classList.remove('typing');
    el.textContent = 'Something went wrong';
    setMood('sad');
  }
  remark(el.textContent, 3500); // only when the chat has closed meanwhile
  if (mood === 'think') setMood(sulking ? 'angry' : 'happy', 1500);
  log.scrollTop = log.scrollHeight;
}

document.getElementById('form').addEventListener('submit', (e) => {
  e.preventDefault();
  ask(input.value);
  input.value = '';
});
document.getElementById('chips').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { input.focus(); ask(b.dataset.ask || b.textContent); }
});
document.getElementById('close').addEventListener('click', () => toggleChat(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleChat(false); });

girl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (hiding) { if (hiding.since) found(); return; }
  touch();
  lastUser = Date.now();
  girl.setPointerCapture(e.pointerId);
  pressed = { x: e.screenX, y: e.screenY, grab: { x: e.clientX, y: e.clientY }, dragging: false, at: Date.now() };
});
// Held up: every time other words, and the higher the more scared.
const lift = { n: 0, at: 0, stage: 0, peak: 0, next: 0, on: false };
function lifted(stay) {
  const now = Date.now();
  Object.assign(lift, { n: now - lift.at > 10 * 60000 ? 1 : lift.n + (stay ? 0 : 1), at: now, stage: 0, peak: 0, on: !stay, next: 0 });
}
api.onHeight((high) => {
  if (!lift.on || pose !== 'drag') return;
  const now = Date.now(), before = lift.stage;
  lift.stage = fearOf(high, before);
  lift.peak = Math.max(lift.peak, lift.stage);
  if (lift.stage !== before) setFear(lift.stage);
  if (lift.stage >= 2) setMood('scared', 1500);
  const first = !lift.next;
  if (!first && now < (lift.stage > before ? Math.min(lift.next, lift.said + 1100) : lift.next)) return;
  lift.said = now;
  lift.next = now + (first ? 1700 : [9000, 5500, 3600, 2500][lift.stage]);
  remark(line(sulking ? CROSS_LIFT : first ? liftedLines(lift.n) : HEIGHT[lift.stage]), 2400);
});
function moved(e) {
  if (!pressed || pressed.dragging) return;
  if (Math.hypot(e.screenX - pressed.x, e.screenY - pressed.y) > 4) {
    pressed.dragging = true;
    setPose('drag');
    lifted(Boolean(pressed.stay));
    api.dragStart({ ...pressed.grab, age: Date.now() - pressed.at, stay: Boolean(pressed.stay) });
  }
}
girl.addEventListener('pointermove', moved);
function release(clicked) {
  if (!pressed) return;
  const wasDragging = pressed.dragging;
  pressed = null;
  setFear(0);
  if (wasDragging) api.dragEnd();
  else if (clicked) countClick();
}
girl.addEventListener('pointerup', () => release(true));
girl.addEventListener('pointercancel', () => release(false));
// Held by the title of the chat, she comes along with it.
const chatTitle = document.querySelector('#chat header');
chatTitle.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('button')) return;
  touch();
  chatTitle.setPointerCapture(e.pointerId);
  pressed = { x: e.screenX, y: e.screenY, grab: { x: e.clientX, y: e.clientY }, dragging: false, at: Date.now(), stay: true };
});
chatTitle.addEventListener('pointermove', moved);
chatTitle.addEventListener('pointerup', () => release(false));
chatTitle.addEventListener('pointercancel', () => release(false));
girl.addEventListener('contextmenu', (e) => { e.preventDefault(); touch(); api.menu(); });

// One click opens the chat; quick clicks one after another are pokes.
let clicks = 0;
let clickTimer;
function countClick() {
  if (prop === 'board') { seenBoard(); return; }
  clearTimeout(clickTimer);
  clicks += 1;
  if (clicks > 1) poke();
  const single = clicks === 1;
  clickTimer = setTimeout(() => {
    clicks = 0;
    if (single) onClick();
  }, 320);
}

function onClick() { setTalk(chat.classList.contains('hidden')); }
function setTalk(open) {
  if (pose === 'sleep') api.wake();
  toggleChat(open);
  log.scrollTop = log.scrollHeight;
  if (open && !log.childElementCount) addMessage('Hi! What can I do for you? Type "help" to see everything', 'bot');
  setMood(sulking ? 'refuse' : 'happy', 1800);
}

// dir: -1 left, 1 right, 0 stopped
api.onWalk(({ dir, run }) => {
  if (dir) {
    face(dir);
    setPose(run ? 'run' : 'walk');
  } else if (pose === 'walk' || pose === 'run') {
    face(1);
    setPose('stand');
    if (running) showBoard();
  }
});
api.onSleep((value) => {
  if (value) {
    touch();
    setPose('sleep');
  } else if (pose === 'sleep') {
    breakUntil = Math.min(breakUntil, Date.now() + 60000); // slept enough
    touch();
    setPose('stand');
    setMood('sleepy', 2500);
  }
});
// Falling, jumping and landing. Main decides where she is; this is how she takes it.
const COMPLAINTS = {
  gone: ['Hey! I was sitting there!', 'angry'],
  covered: ['Hey, you covered me!', 'surprised'],
  slipped: ['I slipped!', 'ouch'],
};
api.onSurface(setSurface);
api.onRoom((top) => {
  document.body.style.setProperty('--room', `${top}px`);
  // High up there is no space left for the chat panel.
  if (top > TOO_HIGH && !chat.classList.contains('hidden')) toggleChat(false);
  reportHitAreas();
});
api.onFall(({ reason, dir }) => {
  if (reason !== 'start') { touch(); stopHiding(); }
  if (reason === 'drop' && lift.peak >= 2) remark(line(FALLING), 1600);
  girl.classList.toggle('spin-left', dir < 0);
  setPose(reason === 'thrown' ? 'thrown' : 'fall');
});
// The first knock on the floor already makes her head spin, before she lies still.
api.onBounce(() => setMood('dizzy', 4000));
api.onJump(({ dir }) => {
  touch();
  face(dir);
  setPose('jump');
});
api.onLand(({ height, reason, on, flop }) => {
  face(1);
  if (flop) { sit(6500); doingUntil = Math.max(doingUntil, Date.now() + 16000); } // holds her head for a while, then gets up slowly and stays up
  else if (on === 'floor') setPose('stand');
  else sit(60000 + Math.random() * 60000);
  if (reason === 'start') return;
  squash(height);
  const quietly = !chat.classList.contains('hidden');
  if (reason === 'thrown') {
    setMood('dizzy', flop ? 6000 : 4000);
    setTimeout(() => { if (pose !== 'drag' && pose !== 'thrown') annoy(3, THROWN); }, flop ? 6000 : 3600);
    return;
  }
  if (reason === 'jump') setMood('happy', 2500);
  else if (height > 250) {
    setMood('dizzy', flop ? 6000 : 4000);
    if (!quietly && !COMPLAINTS[reason]) say(line(HARD), 2800);
  } else if (reason === 'drop' && lift.peak >= 2) {
    setMood('sad', 2200);
    remark(line(RELIEF), 3200);
  }
  if (!COMPLAINTS[reason]) return;
  const [text, feeling] = COMPLAINTS[reason];
  setTimeout(() => {
    if (pose === 'drag') return;
    setMood(feeling, 4000);
    if (chat.classList.contains('hidden')) say(text);
  }, flop ? 6000 : height > 250 ? 3600 : 0);
});
api.onRide(() => {
  if (pose === 'sleep') return;
  touch();
  setMood('scared', 1800);
});
api.onShake(() => {
  touch();
  setMood('dizzy', 3500);
  say(pick(['Spinning... I am dizzy!', 'Stop shaking me!', 'I see two of everything...']), 2600);
});
api.onCursor(({ x, y }) => lookAt(x, y));

// Joining in with what the user is doing. Orders from the user come first: after one
// she leaves the activity alone for a while.
const JOIN = {
  read: ['You read, I will read too', 'Shhh... reading time'],
  game: ['Game time! I will play too', 'You have to win!'],
  music: ['I like this song!', 'Let us dance!'],
  video: ['I brought popcorn', 'I want to watch too!'],
  social: ['I will scroll a bit too!', 'Watching videos? Show me too!'],
  code: ['I will write code too!', 'Any bugs? I will chase them away!'],
  dj: ['Drop the beat! Time to dance!', 'This one is made for dancing!', 'Hands up!'],
  rock: ['Heavy! Headbang time!', 'Listen to that guitar!', 'ROCK!'],
  sadsong: ['This song makes me sad...', 'Why such a sad song...', 'I will sit here and listen with you, okay?'],
  listen: ['What a lovely song... listening', 'Soft music, eyes closed', 'Keep the volume just like this'],
  design: ['So pretty! I will draw too', 'Those colours are great!'],
};
const CHEER = {
  game: [['happy', 'Great!'], ['happy', 'Go go go!'], ['surprised', 'Careful!']],
  video: [['surprised', 'Oh my!'], ['happy', 'Haha!']],
  social: [['happy', 'Hihi, this is fun!'], ['bored', 'That was a lot of scrolling... no work?'], ['surprised', 'Oh my, look at this!']],
  code: [['think', 'Hmm... where is that semicolon?'], ['happy', 'It works! It compiled']],
  design: [['love', 'This is looking so good!'], ['think', 'How about a bit bigger?']],
};
// A song's kind and what she does with it; the first ones on her feet.
const SONG = { dj: 'dj', rock: 'rock', happy: 'music', sad: 'sadsong', soft: 'listen' };
const DANCES = ['dj', 'rock', 'music'], SONGS = Object.values(SONG);
const SUNG = {
  dj: ['The drop is coming...', 'Mochi, you dance too!', 'Once more! Once more!'],
  rock: ['Wow, what a solo!', 'Louder!', 'I am dizzy but I will not stop!'],
  music: ['Look at this step!', 'La la la~'],
  sadsong: ['Something got in my eye...', 'Are you okay?', 'I might cry a little...'],
  listen: ['Hmm hmm~', 'I love this part', 'So calming'],
};
let song = null;
let resting = false; // she left the music for a while to do something else
api.onSong((kind) => {
  song = kind;
  if (kind && resting) { resting = false; breakUntil = 0; } // another kind of song calls her back
  join();
});
const RARELY = ['code', 'design', 'social']; // work: she talks much less
let userDoes = null;
let asked = null; // something the user told her to do for a while
let breakUntil = 0;
let nextCheer = 0;
const greeted = {};
let own = null, ownUntil = 0; // something she chose herself
let joinedAt = 0;

function join() {
  const can = !busyWithBoard() && !hiding && !prop && !sulking && !pressed;
  let told = can && Date.now() > breakUntil ? asked || userDoes : null;
  if (told === 'music') { const like = SONG[song]; told = asked ? (DANCES.includes(like) ? like : 'music') : like || 'listen'; }
  if (told) own = null;
  const next = told || (can ? own : null);
  if (next === activity) {
    if (next && pose === (DANCES.includes(next) ? 'sit' : 'stand')) settle(next);
    return;
  }
  const before = activity;
  setActivity(next);
  if (!next) { if (before && pose === 'sit' && can) setPose('stand'); return; }
  if (pose === 'sleep') api.wake();
  if (pose === 'walk' || pose === 'run') api.stopWalk();
  touch();
  settle(next);
  if (!told) return;
  joinedAt = Date.now();
  nextCheer = Date.now() + (RARELY.includes(next) ? 5 * 60000 : 30000);
  if (Date.now() - (greeted[next] || 0) < (SONGS.includes(next) ? 2 : 15) * 60 * 1000) return;
  greeted[next] = Date.now();
  remark(line(JOIN[next]), 3000);
}
function settle(kind) {
  if (pose !== 'stand' && pose !== 'sit') return;
  if (DANCES.includes(kind)) setPose('stand');
  else sit();
}
api.onBeat((found) => followBeat(found));
api.onActivity((kind) => { userDoes = kind; join(); });

let playTimer;
function play(kind) {
  clearTimeout(playTimer);
  breakUntil = 0;
  greeted[kind] = Date.now(); // the chat answers already
  asked = kind;
  join();
  playTimer = setTimeout(() => { asked = null; join(); }, 30000);
}

// "Good night": the chat closes, she yawns, and lies down to sleep until she is woken.
// Anything the user does meanwhile keeps her up.
function goodNight() {
  const since = lastUser, still = () => lastUser === since && !pressed && !busyWithBoard() && !input.value && ['stand', 'sit', 'walk', 'run'].includes(pose);
  api.stopWalk();
  setTimeout(() => {
    if (!still()) return;
    if (!chat.classList.contains('hidden')) toggleChat(false);
    setMood('yawn', 3400);
    remark('Yawn... Good Night!', 3400);
  }, 2200);
  setTimeout(() => {
    if (!still()) return;
    breakUntil = Date.now() + 10 * 60 * 60 * 1000; // no song wakes her
    api.nap('night');
  }, 5400);
}

// Orders from the menu or the chat, e.g. { pose: 'sit' } or { mood: 'angry' }.
api.onAct((act) => {
  if (act.chat) { // called with the keyboard
    if (act.chat === 'focus') input.focus(); else { stopHiding(); lastUser = Date.now(); setTalk(chat.classList.contains('hidden')); }
    return;
  }
  // The answer to something chosen in the menu: always shown, in the chat when that is open.
  if (act.answer) {
    if (chat.classList.contains('hidden')) say(act.answer, 8000); else addMessage(act.answer, 'bot');
    if (!sulking && pose !== 'sleep') setMood('happy', 3000);
    return;
  }
  // Something she says by herself waits for nobody, and never talks over anything.
  if (act.soft && (busyWithBoard() || hiding || pressed || sulking || !chat.classList.contains('hidden'))) return;
  touch();
  if (!act.soft) { lastUser = Date.now(); own = null; orderUntil = Date.now() + 15000; }
  if (hiding) stopHiding();
  if (act.eat) { eat(act.eat); return; }
  if (act.night) { goodNight(); return; }
  if (act.game) {
    if (sulking) { setMood('refuse', 2500); remark(line(SAY_SORRY)); } else if (act.game === 'hide') startHiding();
    return;
  }
  if (act.forgive) {
    if (feelings.sorry()) {
      remark('Okay, I forgive you');
      setMood('love', 3500);
    } else setMood('happy', 2000);
    syncAnger();
    return;
  }
  if (act.annoy) { annoy(act.annoy, POKED); return; }
  if (sulking && act.pose && act.pose !== 'sleep') {
    setMood('refuse', 2500);
    remark('Hmph! Say sorry first');
    return;
  }
  if (act.play) { play(act.play); return; }
  if (act.pose) {
    breakUntil = Date.now() + 60000;
    if (act.pose === 'sit' || act.pose === 'lie') orderUntil = Date.now() + 5 * 60000;
    asked = null;
    join();
  }
  if (act.pose === 'sleep') { breakUntil = Date.now() + 10 * 60 * 1000; api.nap(); return; }
  if (pose === 'sleep') api.wake();
  if (act.mood) {
    setMood(act.mood, 6000);
    if (act.cake) { setProp('hold', '🎂', 9000); ding(4); }
    if (act.say && chat.classList.contains('hidden')) say(act.say, act.soft ? 8000 : 4000);
    if (!act.quiet && chat.classList.contains('hidden')) say(SAY[act.mood]);
  } else if (act.pose === 'sit' || act.pose === 'lie') {
    api.stopWalk();
    sit(5 * 60 * 1000);
  } else if (act.pose === 'stand') {
    api.stopWalk();
    setPose('stand');
  } else {
    setPose('stand');
    api.walk({ run: act.pose === 'run', force: true });
  }
});

// ---- What she does on her own: one thing after another, never the same soon again.
const day = createDay();
let free = { still: true, quiet: true }; // from main: may she move about, may she talk
let doingUntil = Date.now() + 9000;
let orderUntil = 0; // told how to stand or sit: she stays like that for a while
let lastWords = 0;
let nextAsk = 0;
let napping = 0;
api.onFree((d) => { free = d; });
const atEase = () => !busyWithBoard() && !hiding && !pressed && !sulking && !prop && !playingBall && chat.classList.contains('hidden') && ['stand', 'sit', 'walk', 'run'].includes(pose);
const later = (ms, fn) => setTimeout(() => { if (atEase()) fn(); }, ms);
function chatter(kind, chance = 0.7) {
  if (free.quiet || Date.now() - lastWords < 16000 || Math.random() > chance) return;
  lastWords = Date.now();
  remark(line(OWN_WORDS[kind]), 3800);
}
function doOwn(what, ms) {
  doingUntil = Date.now() + ms + 3000 + Math.random() * 7000;
  if (THINGS[what].busy) {
    own = { dance: 'music' }[what] || what;
    ownUntil = Date.now() + ms;
    join();
    chatter(what);
    return;
  }
  chatter(what, what === 'walk' ? 0 : 0.75);
  if (what === 'walk') api.walk({});
  else if (what === 'run') { setMood('happy', 5000); api.walk({ run: true }); }
  else if (what === 'climb') { api.climb('top'); later(3000, () => { if (surface === 'floor' && pose === 'stand') doingUntil = Date.now(); }); } // no window near: something else
  else if (what === 'down') api.down();
  else if (what === 'ball') api.alone('ball');
  else if (what === 'sit') sit(ms);
  else if (what === 'hum') { setMood('happy', 6000); api.walk({}); }
  else if (what === 'ponder') {
    setMood('think', 8000);
    if (!free.still) api.walk({});
    later(8100, () => { if (Math.random() < 0.6) { setMood('happy', 2500); if (!free.quiet) remark(line(OWN_WORDS.idea), 2500); } });
  } else if (what === 'cross') { // only for a moment, not the real thing
    setMood('angry', 5500);
    if (Math.random() < 0.6) api.walk({});
    later(5700, () => { setMood('happy', 2500); remark(line(OWN_WORDS.calm), 2500); });
  } else if (what === 'fun') {
    if (Math.random() < 0.5) setMood('happy', 3500);
    gesture(pick(['giggle', 'sway', 'hello', 'stretch']));
  } else if (what === 'nap') { napping = Date.now() + ms; setMood('sleepy', 2600); setTimeout(() => { if (atEase()) api.nap(); else napping = 0; }, 2600); }
}

setInterval(() => {
  const now = Date.now(), wasSulking = sulking;
  syncAnger();
  if (wasSulking && !sulking) { setMood('annoyed', 3000); remark(line(COOLED), 4500); doingUntil = now + 8000; return; }
  if (pose === 'sleep') { if (napping && now > napping) api.alone('wake'); return; }
  napping = 0;
  if (busyWithBoard() || hiding || prop === 'komla' || playingBall) { doingUntil = Math.max(doingUntil, now + 6000); return; } // 'komla': her cat is with her
  if (pressed || !chat.classList.contains('hidden')) { doingUntil = Math.max(doingUntil, now + 8000); return; }
  if (sulking) { // nothing at all until she hears it
    if (now < nextAsk || free.quiet) return;
    nextAsk = now + 18000 + Math.random() * 12000;
    if (Math.random() < 0.4) setMood('refuse', 2200);
    remark(line(SAY_SORRY), 4500);
    return;
  }
  if (own && now > ownUntil) own = null;
  // With the user for some minutes, then she has things of her own to do.
  if (activity && activity !== own && !asked && !['game', 'video'].includes(activity) && now - joinedAt > (SONGS.includes(activity) ? 6 : 3) * 60000) {
    resting = SONGS.includes(activity);
    breakUntil = now + (resting ? 1.5 + Math.random() : 4 + Math.random() * 3) * 60000;
  }
  join();
  if (activity) {
    if (activity !== own && SUNG[activity] && now > nextCheer) {
      nextCheer = now + 60000 + Math.random() * 60000;
      if (!free.quiet) remark(line(SUNG[activity]), 3000);
    } else if (activity !== own && CHEER[activity] && now > nextCheer) {
      nextCheer = now + (40000 + Math.random() * 50000) * (RARELY.includes(activity) ? 12 : 1);
      const [feeling, text] = pick(CHEER[activity]);
      setMood(feeling, 1800);
      remark(text, 1800);
    }
    return;
  }
  if (now < doingUntil || now < orderUntil || mood !== baseMood || !['stand', 'sit'].includes(pose)) return;
  const hour = new Date().getHours();
  const { what, ms } = day.next({ floor: surface === 'floor', still: free.still, quiet: free.quiet, sleepy: now - lastUser > 12 * 60000, night: hour < 6 });
  doOwn(what, ms);
}, 2000);

reportHitAreas();
say(`${GREETING}\n${hello(new Date().getHours())}`, 6000);
setMood('happy', 2500);
