// Friday's side of what renderer.js and together.js ask for: the same names as the 2D
// girl's character.js, passed on to the 3D picture (view.js) and to her body (body.js).
const girl = document.getElementById('girl');
const TOO_HIGH = Infinity; // she comes down by herself when the chat needs room
const GREETING = 'Assalamu alaikum! Ami Friday';

const SAY = {
  happy: 'Yay!', sad: 'Amar mon kharap...', angry: 'Hmph!', shy: 'Eheh...',
  surprised: 'Oma!', scared: 'Bhoy lagche!', bored: 'Bore lagche...', sleepy: 'Haaai... ghum pacche',
};
const ARMS = { read: 'book', game: 'pad', music: 'dance', listen: 'listen', dj: 'party', rock: 'rock', sadsong: 'sadsong', video: 'popcorn', social: 'phone', code: 'laptop', design: 'sketch' };
const MUSICAL = ['music', 'listen', 'dj', 'rock', 'sadsong']; // headphones on

let pose = 'stand'; // what she is doing, in the 2D girl's words
let activity = null;
let prop = null;
let propTimer;
let ringing = false;
let surface = 'floor';
let mood = 'normal';
let baseMood = 'normal';
let moodTimer;
let sitTimer;
let held = '';

let fear = 0; // of the height she is held at, 0 to 3
function setFear(n) { if (n !== fear) { fear = n; draw(); } }
function gesture(name) { view?.little(name); }
let withMochi = false; // her cat is in her arms, or being stroked
let view = null; // set by view.js once the model is loaded
function connect(v) { view = v; draw(); }
function draw() {
  if (withMochi && prop !== 'komla') { withMochi = false; window.assistant.bond('over'); } // her hands are needed for something else
  const settled = pose === 'stand' || pose === 'sit';
  const doing = settled && !prop && mood === 'normal' ? activity : null;
  window.assistant.busy(Boolean(prop || activity));
  view?.show({
    pose, arms: settled ? prop || ARMS[doing] || null : null, held,
    mood: pose === 'sleep' ? 'asleep' : mood,
    glasses: doing === 'read' || doing === 'code', headphones: MUSICAL.includes(doing), fear,
    bell: ringing && pose !== 'sleep',
  });
}
function setProp(next, picture = '', ms = 0) {
  clearTimeout(propTimer);
  prop = next;
  held = picture;
  if (next && pose === 'sit') window.assistant.seated(true); // up on her seat, not lying down
  draw();
  if (ms) propTimer = setTimeout(() => setProp(null), ms);
}
// Her cat: first she makes ready, then he is with her until `stop`.
window.assistant.onBond((d) => {
  if (d.prepare) {
    touch(); join();
    window.assistant.stopWalk();
    setPose(pose === 'sit' && d.prepare === 'carry' ? 'sit' : 'stand');
    setProp('komla');
    if (d.asked) remark(d.prepare === 'carry' ? 'Esho Mochi, kole esho!' : 'Mochi, edike esho!', 2500);
  } else if (d.go) {
    if (prop !== 'komla' || !view?.company(d)) { window.assistant.bond('over'); if (prop === 'komla') setProp(null); return; }
    withMochi = true;
    setMood('happy', 2600);
  } else if (d.stop) view?.company(d);
  else if (d.end) { withMochi = false; view?.company({ hide: true }); if (prop === 'komla') setProp(null); if (pose === 'sit') sit(20000); }
});
// Mochi's ball: she throws it that way.
window.assistant.onThrow((d) => {
  if (d.done) { setMood('happy', 2500); return; }
  touch(); join();
  if (pose !== 'stand') setPose('stand');
  if (mood !== 'normal') setMood('normal', 1);
  view?.little(d.dir < 0 ? 'throwR' : 'throwL');
});
function setRinging(value) { ringing = value; draw(); }
function setActivity(next) { activity = next; if (next && pose === 'sit') window.assistant.seated(true); draw(); }
function setPose(next) {
  clearTimeout(sitTimer);
  pose = next;
  draw();
  window.assistant.seated(pose === 'sit');
}
function setSurface(next) { surface = next; draw(); }
function setMood(next, ms = 4000) {
  clearTimeout(moodTimer);
  mood = next;
  draw();
  moodTimer = setTimeout(() => { mood = baseMood; draw(); }, ms);
}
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
function face() {} // her body turns by itself
function squash(height = 0) { view?.bump(0.45 + Math.min(0.4, height / 1600)); } // deeper knees after a long fall
function lookAt(x, y) { view?.look(x, y); }
function followBeat(found) { view?.beat(found); }
const overHead = (e) => Boolean(view?.overHead(e.clientX, e.clientY));
// Only her head shows while she hides.
const peekArea = () => view?.peekArea() || { x: 0, y: 0, width: 0, height: 0 };
draw();
