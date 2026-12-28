// The girl: what she is doing (pose) and how she feels (mood).
const girl = document.getElementById('girl');
const setFear = (n) => { document.getElementById('girl').dataset.fear = n; }; // of the height she is held at, 0 to 3
const gesture = () => squash();
const TOO_HIGH = 170; // no space left for the chat above her
const GREETING = 'Assalamu alaikum! Ami Friday';
const overHead = (e) => e.clientY - girl.getBoundingClientRect().top < 115;
const peekArea = (r) => ({ x: r.x + 10, y: r.bottom - 92, width: r.width - 20, height: 86 });

// Each mood picks its face parts, arm position and floating effects.
const MOODS = {
  normal: { eyes: 'open', mouth: 'smile' },
  happy: { eyes: 'smile', mouth: 'open', arms: 'up', blush: true },
  sad: { eyes: 'open', mouth: 'frown', brows: 'sad', fx: ['tears'] },
  angry: { eyes: 'open', mouth: 'pout', brows: 'angry', arms: 'cross', blush: true },
  shy: { eyes: 'closed', mouth: 'smile', brows: 'sad', arms: 'face', blush: true },
  surprised: { eyes: 'wide', mouth: 'o', brows: 'raised', arms: 'out' },
  scared: { eyes: 'wide', mouth: 'wavy', brows: 'sad', arms: 'face', fx: ['gloom'] },
  hot: { eyes: 'half', mouth: 'wavy', brows: 'sad' },
  bored: { eyes: 'half', mouth: 'flat' },
  sleepy: { eyes: 'half', mouth: 'yawn' },
  yawn: { eyes: 'closed', mouth: 'yawn' },
  ouch: { eyes: 'ouch', mouth: 'wavy', brows: 'sad', blush: true },
  love: { eyes: 'smile', mouth: 'smile', blush: true },
  annoyed: { eyes: 'half', mouth: 'pout', brows: 'angry' },
  refuse: { eyes: 'closed', mouth: 'pout', brows: 'angry', arms: 'cross', blush: true },
  dizzy: { eyes: 'spiral', mouth: 'wavy' },
  think: { eyes: 'open', mouth: 'flat', brows: 'raised' },
  asleep: { eyes: 'closed', mouth: 'smile', arms: 'pillow' },
};
// Joining in with what the user does. Shown while she has no other feeling.
const ACTIVITIES = {
  read: { eyes: 'open', mouth: 'smile', arms: 'book', fx: ['glasses'] },
  game: { eyes: 'open', mouth: 'flat', brows: 'angry', arms: 'pad' },
  music: { eyes: 'smile', mouth: 'open', arms: 'dance', fx: ['headphones'] },
  dj: { eyes: 'smile', mouth: 'open', arms: 'dance', fx: ['headphones'] },
  rock: { eyes: 'closed', mouth: 'open', brows: 'angry', arms: 'up', fx: ['headphones'] },
  sadsong: { eyes: 'half', mouth: 'frown', brows: 'sad', fx: ['headphones', 'tears'] },
  listen: { eyes: 'closed', mouth: 'smile', fx: ['headphones'] },
  video: { eyes: 'open', mouth: 'o', arms: 'popcorn' },
  social: { eyes: 'open', mouth: 'smile', arms: 'hold', held: '📱' },
  code: { eyes: 'open', mouth: 'smile', arms: 'hold', fx: ['glasses'], held: '💻' },
  design: { eyes: 'open', mouth: 'smile', arms: 'hold', held: '🎨' },
};
const SAY = {
  happy: 'Yay!', sad: 'Amar mon kharap...', angry: 'Hmph!', shy: 'Eheh...',
  surprised: 'Oma!', scared: 'Bhoy lagche!', bored: 'Bore lagche...', sleepy: 'Haaai... ghum pacche',
};

let pose = 'stand'; // stand, walk, run, sit, sleep, drag, fall, jump, thrown, peek, gone
let activity = null; // a key of ACTIVITIES
let prop = null; // something in her hands: 'board' or 'hold'
let propTimer;
let ringing = false;
let surface = 'floor'; // floor, top (of a window) or inside (one)
let mood = 'normal';
let baseMood = 'normal';
let moodTimer;
let sitTimer;
let facing = 1;
let tossing = null; // 'pet-l' or 'pet-r': the arm she throws his ball with
let withMochi = null; // her cat: 'komla' in her arms, 'pet-l' or 'pet-r' while she strokes him

const parts = [...girl.querySelectorAll('[data-part]')];

function draw() {
  if (withMochi && prop !== 'komla') { withMochi = null; window.assistant.bond('over'); } // her hands are needed for something else
  const holding = prop && (pose === 'stand' || pose === 'sit');
  const doing = !holding && mood === 'normal' && (pose === 'stand' || pose === 'sit') && ACTIVITIES[activity];
  const m = doing || MOODS[pose === 'sleep' ? 'asleep' : ['drag', 'fall', 'thrown'].includes(pose) ? 'scared' : mood];
  let arms = m.arms || 'down';
  if (['drag', 'fall', 'jump', 'thrown'].includes(pose)) arms = 'up';
  if (tossing) arms = tossing;
  if (holding) arms = prop === 'komla' ? withMochi || 'down' : prop;
  // Moving arms only make sense when they can swing.
  if ((pose === 'walk' || pose === 'run') && arms !== 'cross') arms = 'down';
  const on = new Set([`eyes:${m.eyes}`, `mouth:${m.mouth}`, `brows:${m.brows}`, `arms:${arms}`, ...(m.fx || []).map((f) => `fx:${f}`)]);
  if (doing?.held) document.getElementById('held').textContent = doing.held;
  if (m.blush) on.add('blush');
  if (ringing) on.add('fx:bell');
  for (const el of parts) el.classList.toggle('off', !el.dataset.part.split(' ').some((p) => on.has(p)));
  girl.dataset.pose = pose === 'sit' && surface === 'top' ? 'perch' : pose; // perch: legs over the edge
  girl.dataset.mood = ['sleep', 'drag', 'fall', 'jump', 'thrown', 'peek', 'gone'].includes(pose) ? 'none' : mood;
  girl.dataset.arms = arms;
  girl.dataset.activity = !doing ? 'none' : ['dj', 'rock'].includes(activity) ? 'music' : activity;
}

// Her cat: first she makes ready, then he is with her until `stop`.
window.assistant.onBond((d) => {
  if (d.prepare) {
    touch(); join();
    window.assistant.stopWalk();
    face(1);
    setPose(pose === 'sit' && d.prepare === 'carry' ? 'sit' : 'stand');
    setProp('komla');
    if (d.asked) remark(d.prepare === 'carry' ? 'Esho Mochi, kole esho!' : 'Mochi, edike esho!', 2500);
  } else if (d.go) {
    if (prop !== 'komla') { window.assistant.bond('over'); return; }
    withMochi = d.go === 'carry' ? 'komla' : d.side < 0 ? 'pet-l' : 'pet-r';
    setMood('love', d.go === 'carry' ? 2600 : 5500);
    // Two pictures later he is surely seen in her arms, and his own window can go.
    if (d.go === 'carry') requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => window.assistant.bond('taken'), 40)));
    else window.assistant.bond('stroked');
  } else if (d.stop) window.assistant.bond('put');
  else if (d.end) setTimeout(() => { withMochi = null; if (prop === 'komla') setProp(null); }, withMochi === 'komla' ? 130 : 0);
});

// Mochi's ball: she throws it that way.
window.assistant.onThrow((d) => {
  if (d.done) { setMood('happy', 2500); return; }
  touch(); join();
  if (pose !== 'stand') setPose('stand');
  setTimeout(() => { tossing = d.dir < 0 ? 'pet-l' : 'pet-r'; draw(); setTimeout(() => { tossing = null; draw(); }, 800); }, 350);
});

// `picture` is the emoji she holds; without `ms` she keeps it.
function setProp(next, picture = '', ms = 0) {
  clearTimeout(propTimer);
  prop = next;
  document.getElementById('held').textContent = picture;
  draw();
  if (ms) propTimer = setTimeout(() => setProp(null), ms);
}
function setRinging(value) {
  ringing = value;
  draw();
}

function setActivity(next) {
  activity = next;
  draw();
}

function setPose(next) {
  clearTimeout(sitTimer);
  pose = next;
  draw();
  window.assistant.seated(pose === 'sit');
}

function setSurface(next) {
  surface = next;
  draw();
}

function setMood(next, ms = 4000) {
  clearTimeout(moodTimer);
  mood = next;
  draw();
  moodTimer = setTimeout(() => { mood = baseMood; draw(); }, ms);
}

// The mood she returns to when nothing is happening.
function setBaseMood(next) {
  if (next === baseMood) return;
  const resting = mood === baseMood;
  baseMood = next;
  if (resting) { mood = next; draw(); }
}

function sit(ms) {
  setPose('sit');
  if (ms) sitTimer = setTimeout(() => setPose('stand'), ms);
}

function face(dir) {
  facing = dir < 0 ? -1 : 1;
  girl.classList.toggle('face-left', dir < 0);
}

// A quick squeeze when she touches down.
function squash() {
  girl.classList.remove('squash');
  void girl.offsetWidth; // restart the animation
  girl.classList.add('squash');
}

// Dances to the music's beat: { period } in ms, or null for her own pace.
function followBeat(found) {
  let ms = found ? found.period : 480;
  while (ms > 760) ms /= 2;
  girl.style.setProperty('--beat', `${Math.round(ms)}ms`);
}

// Eyes follow the mouse; x and y are window coordinates.
function lookAt(x, y) {
  const r = girl.getBoundingClientRect();
  const dx = x - (r.x + r.width / 2);
  const dy = y - (r.y + 75);
  const d = Math.max(60, Math.hypot(dx, dy));
  girl.style.setProperty('--lx', `${(facing * dx / d * 4).toFixed(1)}px`);
  girl.style.setProperty('--ly', `${(dy / d * 3).toFixed(1)}px`);
}

draw();
