const { app, BrowserWindow, clipboard, dialog, globalShortcut, Menu, Notification, Tray, ipcMain, nativeImage, powerMonitor, screen, shell, utilityProcess } = require('electron');
const fs = require('fs');
const path = require('path');
const actions = require('./actions');
const { createBrain } = require('./brain');
const { createStore } = require('./store');
const { spawn } = require('child_process');
const { createUpdater } = require('./updates');
const REPO = require('./repo.json').repo;
const { oftenOf } = require('./when');
const { createBody } = require('./body');
const { createFriend } = require('./friend');
const openWindows = require('./windows');
const { createWatcher } = require('./activity');
const { createBeat } = require('./beat');
const { createSongs, createJudge } = require('./songmood');
const { createMoments } = require('./moments');
const { createPomodoro } = require('./pomodoro');
const { createTrophies } = require('./trophies');
const sound = require('./sound');
const { createFriday } = require('./friday/body');
const { createPet } = require('./friday/pet-rules');
const { createLists, dayOf } = require('./lists');
const { createTidier, refuse } = require('./tidy');
const { runs } = require('./finder');
const { createDownloads, sayArrived, short } = require('./downloads');
const { createWorkMode, sayWork } = require('./workmode');
const { rename: renameFile, copyTo, WHY } = require('./fileops');
const { dayOfWork } = require('./diary');
const { createHistory, windowsClipboard } = require('./cliphistory');
const { createWeather, sayWeather } = require('./weather');
const { festivalOf } = require('./festival');
const { keyOf } = require('./due');
const { createHeat, createVolumeWatch } = require('./notice');
const { calc, sayNumber } = require('./calc');
const { THEMES, known: knownTheme } = require('./themes');
const backup = require('./backup');
const { sayLeft } = require('./timer');
const { createBall, RADIUS } = require('./friday/ball-rules');
const { createHelpers } = require('./helpers');
const { toBijoy, toUnicode } = require('./bangla');
const serveFriday = require('./protocol');

const WIDTH = 340;
const HEIGHT = 580; // the 2D girl's window
const FOOT = 7; // window pixels below her feet
const SEAT = 27; // window pixels below the edge she sits on: room for dangling legs
const CHAT_SPACE = 450; // for the chat above Friday's head
const CHAT_ROOM = 440; // screen height needed above her feet to show the chat

let win;
// Everything stops with her window, or closing the app ends in an error.
const clocks = [], every = (fn, ms) => clocks.push(setInterval(fn, ms));
let tray;
let dragging = false;
let walkForced = false; // she was told to walk, so hovering does not stop her
let sleeping = false;
let chatOpen = false;
let hovering = false;
let hitAreas = []; // parts of the window that take clicks, in window coordinates
let settings = { walk: true, onTop: true, react: true, aside: true, talk: true, brief: true, arrived: true, clips: true, notice: true, festive: true, project: true, render: true, times: true, series: true, commitAt: 22, updates: true, theme: 'golapi', place: null, hotkey: 'Control+Alt+F', breakEvery: 0, pet: true, x: null, y: null, look: 'chibi', size: 77, spot: null };

// Friday is measured in metres; `ppm` is pixels per metre at the chosen size.
const VIEW = { below: 0.74, above: 1.8, width: 2.2 }; // same as in friday/girl.js
const SIZES = { min: 40, max: 130 };
const fitSize = (n) => (Number.isFinite(n) ? Math.min(SIZES.max, Math.max(SIZES.min, Math.round(n))) : 77);
const ppmOf = () => 226 * settings.size / 100;
const is3d = () => settings.look !== '2d';
const isChibi = () => settings.look === 'chibi';
const NECK = { chibi: 0.83, '3d': 1.36 }; // where she is held, metres above her feet, same as in friday/girl.js

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) };
  } catch { /* first run */ }
  settings.size = fitSize(settings.size);
  if (!Number.isInteger(settings.breakEvery) || settings.breakEvery < 0) settings.breakEvery = 0; // off unless asked for in the chat
  delete settings.breakAfter;
  if (settings.look === '3d' && !settings.chibiSeen) settings.look = 'chibi'; // the new Friday, once; the tall one stays in the menu
  settings.chibiSeen = true;
}

function saveSettings() {
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
}

const send = (channel, data) => win && !win.isDestroyed() && win.webContents.send(channel, data);

const parts = {
  windows: openWindows.list,
  windowRect: openWindows.rect,
  area: (x, y) => {
    const a = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y - 60) }).workArea;
    return { left: a.x, top: a.y, right: a.x + a.width, bottom: a.y + a.height };
  },
  place,
  emit: (name, data) => {
    if (name === 'fall' && data.reason !== 'start') sleeping = false;
    if (name === 'fall' || name === 'land') walkForced = false;
    if (name === 'land' && data.flop && petWin && petReady) pet.startle(body.state);
    send(name, data);
  },
  // Only Friday uses these.
  below: (x, y) => { const b = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y - 20) }).bounds; return b.y + b.height; },
  cursor: () => screen.getCursorScreenPoint(),
  show: (data) => send('body', data),
};
let body; // the 2D girl's or Friday's, see createWindow

let placed = {};
let roomTop = 0;
// The window around someone standing or sitting at (x, y).
function frame(x, y, onEdge) {
  if (!is3d()) return { x: Math.round(x - WIDTH / 2), y: Math.round(y - HEIGHT + (onEdge ? SEAT : FOOT)), width: WIDTH, height: HEIGHT };
  const ppm = ppmOf(), width = Math.max(WIDTH, Math.round(VIEW.width * ppm));
  const above = Math.round(Math.max(VIEW.above * ppm + 70, chatOpen ? 1.74 * ppm + CHAT_SPACE : 0));
  return { x: Math.round(x - width / 2), y: Math.round(y) - above, width, height: above + Math.round(VIEW.below * ppm) };
}
function place(x, y, onEdge) {
  const next = frame(x, y, onEdge);
  if (next.x === placed.x && next.y === placed.y && next.width === placed.width && next.height === placed.height) return;
  placed = next;
  // Always pass the size: moving alone makes the window grow on scaled displays.
  win.setBounds(next);
  // Tell the page how much of the window is above the screen, so bubbles stay visible.
  const top = Math.max(0, screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y - 60) }).workArea.y - next.y);
  if (top !== roomTop) {
    roomTop = top;
    send('room', top);
  }
}

// Mochi, her cat: a small window of his own that every click falls through.
const petPpm = () => (is3d() ? ppmOf() : 115); // beside the 2D girl, who has one size
const CAT = { unit: 0.34, wide: 2.4, tall: 1.8, floor: 0.15 }; // metres per unit of his body, and his window in units, same as in friday/cat-view.js
let petWin = null, pet = null, petReady = false, petPlace = '', petShown = '';
let petOver = false; // the mouse is on him
let nuzzled = null; // what he was last doing to her
const PURR = ['Hihi, that tickles!', 'Mochi wants cuddles', 'Aww, my sweet kitty!'];
function enjoyMochi() {
  if (sleeping || dragging || angry || chatOpen || busy || aside || pomodoro.phase === 'work' || ['game', 'video'].includes(watcher.current)) return;
  send('act', { mood: 'love', quiet: true, soft: true, ...(settings.talk && Math.random() < 0.35 ? { say: PURR[Math.floor(Math.random() * PURR.length)] } : {}) });
}
let petHold = 0; // while Friday hides he stays where he is
function setPet() {
  const wanted = settings.pet;
  if (!wanted) { breakBond(); endBall(); petWin?.destroy(); petWin = null; return; }
  if (petWin) return;
  petReady = petOver = false; petPlace = petShown = ''; pet = createPet({ area: parts.area });
  const mine = petWin = new BrowserWindow({
    width: 200, height: 160, show: false, title: 'Mochi', frame: false, transparent: true, resizable: false, maximizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mine.setAlwaysOnTop(settings.onTop, 'screen-saver');
  mine.setIgnoreMouseEvents(true);
  mine.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mine.webContents.on('will-navigate', (e) => e.preventDefault());
  mine.on('closed', () => { if (petWin === mine) petWin = null; });
  mine.loadURL('app://friday/src/friday/cat.html');
}
function tickPet(dt) {
  if (!petWin || !petReady) return;
  tickBond();
  if (together() && bond.taken) return; // he is in her arms
  const b = body.state, ppm = petPpm(), k = CAT.unit * ppm;
  if (pet.held) { const c = screen.getCursorScreenPoint(); pet.drag(c.x, c.y, dt / 1000, ppm); }
  const hiding = Date.now() < petHold;
  const fresh = pet.tick(dt / 1000, { x: b.x, y: b.y, pose: b.pose, dir: b.dir, mode: hiding ? 'hiding' : dragging ? 'drag' : b.mode, walking: b.mode === 'rest' && b.walk?.dir || 0, asleep: sleeping, near: petOver, snug: win.isVisible() && !bond }, ppm);
  if (pet.snug !== nuzzled) { nuzzled = pet.snug; if (nuzzled === 'lean') enjoyMochi(); }
  const s = pet.state, width = Math.round(CAT.wide * k), height = Math.round(CAT.tall * k);
  const next = { x: Math.round(s.x - width / 2), y: Math.round(s.y - height + CAT.floor * k), width, height };
  if (petPlace !== Object.values(next).join()) { petPlace = Object.values(next).join(); petWin.setBounds(next); }
  const look = { pose: s.pose, dir: s.dir, v: Math.round(s.v / CAT.unit * 20) / 20, swing: Math.round(s.swing * 100) / 100, joy: s.joy, food: s.food, lean: s.lean }, key = Object.values(look).join();
  if (fresh || key !== petShown) { petShown = key; petWin.webContents.send('pet', { ...look, fresh }); }
  if (!petWin.isVisible()) petWin.showInactive();
}

// His window takes the mouse only where he is.
// Mochi's ball. He plays on the screen he is on; the ball goes away when nobody throws it for a while.
const BALL_WAITS = 90e3;
let ball = null, ballWin = null, ballReady = false, ballOver = false, ballShown = '', ballPlace = '', ballTouched = 0;
function startBall() {
  if (!petWin || !petReady || !pet.home) return 'Mochi is not here. Bring him back in Settings.';
  if (ball) return 'The ball is right here. Grab it with the mouse and throw it!';
  if (together()) return 'Mochi is in my arms. Type "put mochi down" first, then we play.';
  breakBond();
  const ppm = petPpm(), s = pet.state, a = pet.home, side = s.x + s.dir * 0.5 * ppm > a.left + 40 && s.x + s.dir * 0.5 * ppm < a.right - 40 ? s.dir : -s.dir;
  const next = createBall({ x: s.x + side * 0.5 * ppm, y: s.y, area: parts.area, ppm });
  if (!pet.play(next)) return 'Mochi is busy, try again in a moment.';
  ball = next; ballReady = ballOver = false; ballShown = ballPlace = ''; ballTouched = Date.now();
  const mine = ballWin = new BrowserWindow({
    width: 64, height: 64, show: false, title: 'Ball', frame: false, transparent: true, resizable: false, maximizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mine.setAlwaysOnTop(settings.onTop, 'screen-saver');
  mine.setIgnoreMouseEvents(true);
  mine.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mine.webContents.on('will-navigate', (e) => e.preventDefault());
  mine.on('closed', () => { if (ballWin === mine) endBall(); });
  mine.loadURL('app://friday/src/friday/ball.html');
  return 'Here is the ball! Grab it with the mouse and throw it, Mochi will bring it back. When you are done, type "put the ball away".';
}
function endBall() {
  if (!ball) return false;
  const old = ballWin;
  ball = ballWin = null; pet?.play(null);
  if (old && !old.isDestroyed()) { old.setIgnoreMouseEvents(true); old.webContents.send('ball', { size: 0, angle: 0, height: 0, gone: true }); setTimeout(() => { if (!old.isDestroyed()) old.destroy(); }, 350); }
  return true;
}
function tickBall(dt) {
  if (!ball) return;
  const ppm = petPpm(), s = ball.state, c = screen.getCursorScreenPoint();
  if (s.mode === 'held') ball.drag(c.x, c.y, ppm, Date.now() / 1000);
  ball.tick(dt / 1000, ppm);
  if (s.mode !== 'rest' || pet.game?.phase !== 'watch') ballTouched = Date.now();
  if (Date.now() - ballTouched > BALL_WAITS) { endBall(); return; }
  if (!ballReady) return;
  const r = RADIUS * ppm, size = Math.max(64, Math.ceil(r * 3.4)), next = { x: Math.round(s.x - size / 2), y: Math.round(s.y - size / 2), width: size, height: size };
  if (ballPlace !== Object.values(next).join()) { ballPlace = Object.values(next).join(); ballWin.setBounds(next); }
  const look = { size: Math.round(r * 2 * 104 / 92), angle: Math.round(s.angle * 50) / 50, height: Math.round(Math.min(200, parts.area(s.x, s.y).bottom - r - s.y)) }, key = Object.values(look).join();
  if (key !== ballShown) { ballShown = key; ballWin.webContents.send('ball', look); }
  if (!ballWin.isVisible()) ballWin.showInactive();
  if (s.mode === 'held') return;
  const over = s.mode !== 'mouth' && s.mode !== 'hand' && Math.hypot(c.x - s.x, c.y - s.y) < r + 7;
  if (over !== ballOver) { ballOver = over; ballWin.setIgnoreMouseEvents(!over); }
}
ipcMain.on('ball-ready', (e) => { if (ballWin && e.sender === ballWin.webContents) ballReady = true; });
ipcMain.on('ball', (e, what) => {
  if (!ballWin || e.sender !== ballWin.webContents) return;
  if (what === 'grab') ball.grab();
  else if (what === 'release') ball.release();
  else if (what === 'kick') { const k = petPpm() / 115, away = ball.state.x < pet.state.x ? -1 : 1, a = parts.area(ball.state.x, ball.state.y), side = away < 0 ? ball.state.x - a.left : a.right - ball.state.x; ball.toss((side < 250 ? -away : away) * (420 + Math.random() * 260) * k, -(560 + Math.random() * 260)); } // a click: a little kick
  else if (what === 'menu') { win.focus(); Menu.buildFromTemplate([{ label: 'Put the ball away', click: endBall }]).popup({ window: win }); }
});
// Friday throws the ball and Mochi brings it back to her, a few times.
const HAND = { chibi: { x: 0.42, low: 0.5, y: 0.86 }, '3d': { x: 0.62, low: 0.75, y: 1.3 }, '2d': { x: 0.42, low: 0.4, y: 0.5 } }; // where the ball leaves her hand, metres
const SWING = 0.8; // seconds from the start of her swing
let solo = null; // { left, phase: 'wait' | 'swing', since, up, ready, at, dir, from }
function startSolo() {
  if (!petWin || !petReady || !pet.home) return 'Mochi is not here. Bring him back in Settings.';
  if (angry) return 'Hmph! Say sorry first';
  if (solo) return 'We are already playing!';
  if (bond) return 'Mochi is with me now. Type "put mochi down" first, then we play.';
  const b = body.state;
  if (b.support) return 'I am up on a window. Type "come down" first, then I will play';
  if (dragging || sleeping || b.mode !== 'rest' || !win.isVisible() || Date.now() < petHold || parts.area(b.x, b.y).left !== pet.home.left) return 'I cannot right now, ask me in a moment';
  if (!ball) startBall();
  if (!ball) return 'Mochi is busy, try again in a moment.';
  stopWalk();
  send('act', { pose: 'stand' });
  solo = { left: 4, phase: 'wait', since: Date.now(), up: Date.now(), ready: 0 };
  return 'Ready, Mochi? Here it comes! If you grab the ball, you throw next.';
}
let soloShown = false;
function tickSolo() {
  if (soloShown !== Boolean(solo)) { soloShown = Boolean(solo); send('ball-game', soloShown); } // meanwhile she does nothing else by herself
  if (!solo) return;
  const now = Date.now(), b = body.state, ppm = petPpm(), s = ball?.state, standing = poseNow() === 'stand' && !b.walk;
  if (!ball || s.mode === 'held') { solo = null; return; } // put away, or the user plays on
  if (standing) solo.up = now;
  if (dragging || sleeping || angry || bond || b.mode !== 'rest' || now < petHold || now - solo.up > 5000 || now - solo.since > 120e3) { solo = null; endBall(); return; }
  if (solo.phase === 'wait') {
    const ready = standing && s.mode === 'rest' && pet.game?.phase === 'watch' && pet.state.pose === 'sit';
    solo.ready = ready ? solo.ready || now : 0;
    if (!ready || now - solo.ready < 1100) return;
    if (!solo.left) { solo = null; endBall(); send('throw', { done: true }); return; }
    const a = parts.area(b.x, b.y), left = b.x - a.left, right = a.right - b.x, far = 3 * ppm;
    Object.assign(solo, { phase: 'swing', at: now, dir: left > far && right > far ? (Math.random() < 0.5 ? -1 : 1) : left > right ? -1 : 1, from: { x: s.x, y: s.y } });
    send('throw', { dir: solo.dir });
    return;
  }
  const h = HAND[settings.look], t = (now - solo.at) / 1000, k = Math.min(1, t / 0.4), up = Math.max(0, Math.min(1, (t - 0.45) / (SWING - 0.45)));
  const low = { x: b.x + solo.dir * h.x * 0.6 * ppm, y: b.y - h.low * ppm };
  const x = solo.from.x + (low.x - solo.from.x) * k + solo.dir * h.x * 0.4 * ppm * up, y = solo.from.y + (low.y - solo.from.y) * k - Math.sin(Math.PI * k) * 0.12 * ppm - (h.y - h.low) * ppm * up * up;
  ball.hand(x, y);
  if (t < SWING) return;
  ball.toss(solo.dir * (480 + Math.random() * 380) * ppm / 115, -(520 + Math.random() * 260));
  solo.left--; solo.phase = 'wait'; solo.ready = 0;
}
function watchPet(c) {
  if (!petWin || !petReady || pet.held) return;
  const s = pet.state, k = CAT.unit * petPpm(), x = Math.abs(c.x - s.x) / k, y = (s.y - c.y) / k;
  const inside = petWin.isVisible() && x < 0.62 && y > -0.04 && y < (s.pose === 'sleep' ? 1.02 : 1.42);
  if (inside === petOver) return;
  petOver = inside;
  petWin.setIgnoreMouseEvents(!inside);
}
// Friday and Mochi together: she calls him, then strokes him or takes him in her arms. While
// that lasts he is drawn in her window, so her arms go around him; his own window is away.
const BESIDE = 0.45; // metres between them
let bond = null; // { kind, phase: 'come' | 'with' | 'down', since, until, ms, pose }
let nextBond = Date.now() + 3 * 60e3;
const poseNow = () => body.state.pose || (body.state.seated ? 'sit' : 'stand'); // the 2D girl's body does not say
const together = () => Boolean(bond) && bond.phase !== 'come';
function startBond(kind, { asked = false, ms } = {}) {
  if (!petWin || !petReady || bond || dragging || sleeping || angry || Date.now() < petHold || !win.isVisible()) return false;
  if (ball && !asked) return false;
  const { mode, support } = body.state;
  if (support && !asked || !support && mode !== 'rest' || (endBall(), !pet.call(BESIDE))) { pet.call(null); return false; }
  bond = { kind, phase: 'come', since: Date.now(), ready: 0, ms: ms ?? (kind === 'stroke' ? 6000 : asked ? 45000 : 14000 + Math.random() * 10000) };
  send('bond', { prepare: kind, asked });
  return true;
}
function stopBond() { if (bond?.phase !== 'with') return Boolean(bond); bond.phase = 'down'; bond.since = Date.now(); send('bond', { stop: true }); return true; }
// Something came in between: he jumps out of her arms.
function breakBond() {
  if (!bond) return;
  const was = bond, b = body.state;
  bond = null; nextBond = Date.now() + 4 * 60e3;
  send('bond', { end: true });
  if (was.phase === 'come' || !was.taken) { pet?.call(null); return; }
  const floor = parts.area(b.x, b.y).bottom;
  if (was.kind === 'stroke') pet.put(was.x, floor); else pet.put(b.x + was.side * 0.2 * petPpm(), floor, Math.min(floor, b.y) - 0.3 * petPpm());
}
function tickBond() {
  const now = Date.now(), b = body.state;
  if (!bond) {
    if (now < nextBond) return;
    nextBond = now + (4 + Math.random() * 5) * 60e3;
    const calm = settings.walk && !busy && !chatOpen && !hovering && !petOver && !aside && b.mode === 'rest' && !b.walk && !b.support && ['stand', 'sit'].includes(poseNow()) && pet?.state.pose === 'sit'
      && pomodoro.phase !== 'work' && !['game', 'video'].includes(watcher.current);
    if (calm) startBond(Math.random() < 0.5 ? 'stroke' : 'carry');
    return;
  }
  if (sleeping || dragging || now - bond.since > { come: 16000, with: Infinity, down: 5000 }[bond.phase]) { breakBond(); return; }
  if (bond.phase === 'come') {
    // From a window she hops down first; standing up for him would call off a hop asked for sooner.
    if (b.support && b.mode === 'rest' && now - (bond.hop || bond.since) > 900) { bond.hop = now + 1500; body.down(); }
    const ready = pet.there && b.mode === 'rest' && !b.support && !b.walk && (poseNow() === 'stand' || (poseNow() === 'sit' && bond.kind === 'carry'));
    bond.ready = ready ? bond.ready || now : 0;
    if (!ready || now - bond.ready < (poseNow() === 'sit' ? 1700 : 500)) return;
    const x = pet.state.x;
    Object.assign(bond, { phase: 'with', until: now + bond.ms, pose: poseNow(), x, side: x < b.x ? -1 : 1 });
    send('bond', { go: bond.kind, side: bond.side, gap: Math.abs(x - b.x) / petPpm() });
    return;
  }
  if (b.mode !== 'rest' || poseNow() !== bond.pose) { breakBond(); return; }
  if (bond.phase === 'with' && now > bond.until) stopBond();
}
ipcMain.on('bond', (e, what) => {
  if (!bond || e.sender !== win.webContents) return;
  if (what === 'taken') { bond.taken = true; petWin?.hide(); }
  else if (what === 'stroked') pet.cuddle(); // the 2D girl strokes him where he sits
  else if (what === 'over') breakBond();
  else if (what === 'put' && bond.phase === 'down') {
    pet.put(bond.x, parts.area(body.state.x, body.state.y).bottom);
    bond = null; nextBond = Date.now() + (4 + Math.random() * 5) * 60e3;
    send('bond', { end: true });
  }
});
// What she answers in the chat.
function askCare(what) {
  if (what === 'ball') return startBall();
  if (what === 'ball-friday') return startSolo();
  if (what === 'ball-end') return endBall() ? 'Okay, the ball is away. Mochi had so much fun!' : 'The ball is not out. Type "play ball".';
  if (what === 'down') { if (!bond) return 'Mochi is already down'; stopBond(); return 'Okay, putting him down'; }
  if (!['cuddle', 'carry'].includes(what)) return careFor(what);
  if (!petWin || !petReady) return careFor(what);
  if (angry) return 'Hmph! Say sorry first';
  if (bond) return 'Mochi is already with me';
  if (startBond(what === 'carry' ? 'carry' : 'stroke', { asked: true })) return what === 'carry' ? 'Okay, picking Mochi up' : 'Okay, petting Mochi';
  return 'I cannot right now, ask me in a moment';
}

const PET_FOODS = { mach: ['Fish', '🐟'], dudh: ['Milk', '🥛'], murgi: ['Chicken', '🍗'] };
function careFor(what) {
  if (!petWin || !petReady) return 'Mochi is not here. Bring him back in Settings.';
  if (bond) return 'Mochi is with me right now';
  if (what === 'ball') return startBall();
  if (what === 'cuddle') return pet.cuddle() ? 'Mochi loves the cuddles' : 'Mochi is busy, try again in a moment.';
  const [name, picture] = PET_FOODS[what];
  return pet.feed(picture) ? `Mochi is having ${name.toLowerCase()}` : 'Mochi is busy, try again in a moment.';
}
const petItems = () => [
  ball ? { label: 'Put the ball away', click: endBall } : { label: 'Play ball', enabled: !together(), click: startBall },
  { label: 'Friday throws the ball', enabled: !together() && !solo, click: startSolo },
  ...(together() ? [{ label: 'Friday, put him down', click: stopBond }] : [
    { label: 'Friday pets him', enabled: !bond, click: () => askCare('cuddle') },
    { label: 'Friday picks him up', enabled: !bond, click: () => askCare('carry') },
  ]),
  { label: 'Rub against Friday', enabled: !bond && !ball, click: () => pet.wantHer() },
  { type: 'separator' },
  { label: 'Pet him', click: () => careFor('cuddle') },
  ...Object.entries(PET_FOODS).map(([id, [name]]) => ({ label: `Give ${name.toLowerCase()}`, click: () => careFor(id) })),
];

const stopWalk = () => { walkForced = false; body.stopWalk(); };

function startWalk({ run = false, force = false } = {}) {
  if (sleeping || dragging || solo) return;
  if (!force && (body.state.walk || chatOpen || hovering || !settings.walk)) return;
  if (body.walk({ run })) walkForced = force;
}

// How high she is held, for how scared she gets.
let heightAt = 0;
function tellHeight(now) {
  if (now < heightAt || grab.stay) return;
  heightAt = now + 150;
  const { x, y } = body.state, a = parts.area(x, y);
  send('height', Math.max(0, Math.min(1, (a.bottom - y) / (a.bottom - a.top))));
}
let lastTick = 0;
let topAt = 0;
let busy = false; // she has something in her hands
function tick() {
  const now = Date.now();
  const dt = Math.min(50, now - lastTick);
  lastTick = now;
  if (!running || !win.isVisible()) { endBall(); if (petWin?.isVisible()) { pet?.release(); petWin.hide(); } return; }
  if (dragging) { followCursor(); tellHeight(now); }
  if (!dragging || is3d()) body.tick(dt);
  tickPet(dt);
  tickSolo();
  tickBall(dt);
  if (!is3d()) return;
  body.setBusy(busy || Boolean(solo) || hovering || chatOpen);
  // The taskbar would cover her legs.
  if (body.low && !dragging && !sizer && settings.onTop && now > topAt) { topAt = now + 700; win.moveTop(); }
}

// On Eid and Pohela Boishakh she dresses up by herself; what the user picked before comes back afterwards.
let costume = null, feastDay = '';
const outfitNow = () => costume || friend.outfit;
// The user chose something else: no costume again on this day.
function undress() { if (costume) { costume = null; store.set('feastOff', keyOf(new Date())); } }
function watchFeast(now) {
  const day = keyOf(new Date(now));
  if (day === feastDay) return null;
  const feast = settings.festive ? festivalOf(new Date(now)) : null;
  const next = feast && store.get('feastOff') !== day && friend.outfits(isChibi()).some((o) => o.id === feast.outfit) ? feast.outfit : null;
  feastDay = day;
  if (next !== costume) { costume = next; send('outfit', outfitNow()); }
  return next && store.get('feastSaid') !== day ? { ...feast, day } : null;
}

// The colour of the chat and the popups: one for all, kept until the user picks another.
const themeNow = () => (knownTheme(settings.theme) ? settings.theme : 'golapi');
const themeName = (id) => THEMES.find(([t]) => t === id)[1];
function setTheme(id) {
  if (!knownTheme(id)) return;
  settings.theme = id; saveSettings();
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('theme', id);
}
ipcMain.on('theme', (e) => { e.returnValue = { theme: themeNow(), look: settings.look, list: THEMES }; });
ipcMain.on('set-theme', (_e, id) => setTheme(id));
function paint(what) {
  if (what === 'list') return `Colours: ${THEMES.map(([id, n]) => (id === themeNow() ? `${n} ✓` : n)).join(', ')}.\nType "blue theme", or press the colour button above.`;
  setTheme(what === 'next' ? THEMES[(THEMES.findIndex(([t]) => t === themeNow()) + 1) % THEMES.length][0] : what);
  return `${themeName(themeNow())} it is! I will remember that.`;
}

// Clothes asked for in the chat: an outfit's id, 'next' or 'list'.
function wear(what) {
  const dressed = costume;
  if (what !== 'list') undress();
  const all = friend.outfits(isChibi()), open = all.filter((o) => o.open);
  if (what === 'list') return 'My clothes:\n' + all.map((o) => (o.open ? `• ${o.name}${o.worn ? ' (wearing it now)' : ''}` : `${o.name} (unlocks at level ${o.level})`)).join('\n') + '\nType something like "wear pajamas"';
  const pick = what === 'next' ? open[(open.findIndex((o) => o.worn) + 1) % open.length] : all.find((o) => o.id === what);
  if (!pick) return 'Only Chibi Friday can wear this. Change me with right-click > Style > Character.';
  if (!pick.open) return `${pick.name} is still locked. It unlocks at level ${pick.level}.`;
  if (pick.worn && what !== 'next' && !dressed) return `I am already wearing: ${pick.name}`;
  if (open.length < 2) return 'I have only one outfit for now. Higher levels unlock more';
  friend.wear(pick.id); send('outfit', pick.id);
  return `Now wearing: ${pick.name}. How do I look?`;
}

// The icon on the desktop follows when this folder was moved or renamed: only when it leads nowhere.
function mendShortcut() {
  if (app.isPackaged) return; // the installer looks after its own
  const link = path.join(app.getPath('desktop'), 'Friday.lnk'), home = path.resolve(app.getAppPath());
  try {
    if (!fs.existsSync(link)) return;
    const was = shell.readShortcutLink(link), folder = (was.args || '').replace(/^"|"$/g, '');
    if (fs.existsSync(was.target) && fs.existsSync(folder)) return;
    shell.writeShortcutLink(link, 'replace', { ...was, target: process.execPath, args: `"${home}"`, cwd: home, icon: path.join(home, 'src', 'friday', 'assets', 'friday.ico'), iconIndex: 0 });
  } catch (e) { console.warn('shortcut', e.message); }
}

function setSleep(value) {
  sleeping = value;
  if (value) stopWalk();
  send('sleep', value);
  body.sleep?.(value);
}

// Transparent parts let clicks fall through. The cursor is polled because
// Electron's own mouse forwarding misses moves while the window is walking.
let lastCursor = {};
function watchCursor() {
  if (dragging || !win.isVisible()) return;
  const c = screen.getCursorScreenPoint();
  watchPet(c);
  const [wx, wy] = win.getPosition();
  const x = c.x - wx;
  const y = c.y - wy;
  if (x !== lastCursor.x || y !== lastCursor.y) {
    lastCursor = { x, y };
    send('cursor', lastCursor);
  }
  const inside = hitAreas.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
  if (inside && !walkForced) stopWalk();
  if (inside === hovering) return;
  hovering = inside;
  win.setIgnoreMouseEvents(!inside);
}

// Only the kind of activity reaches the page, never a program name or title.
const watcher = createWatcher();
let front = null; // the last kind seen in front
let dancedAt = 0;
function watchActivity() {
  stepAside();
  if (!win.isVisible()) return;
  const now = Date.now();
  let kind = null;
  try {
    if (settings.react) kind = openWindows.activity();
  } catch (err) { console.error('Activity check failed:', err.message); }
  if (kind !== undefined) front = kind;
  const playing = heard && !beat.quiet(now), clue = openWindows.clue();
  if (front === 'music' && heard && !playing) kind = null; // paused: nothing to dance to
  // A video that may be a song, in front or behind: her ears decide.
  wondering = settings.react && ((front === 'video' && clue.front) || (front === null && clue.behind));
  if (wondering) kind = judge.feed(playing ? songNumbers : null, now) && playing ? 'music' : front;
  else judge.clear();
  hearSong(now, kind === 'music' || (kind === undefined && front === 'music' && Boolean(earWin)), wondering && playing);
  const changed = watcher.feed(kind, now);
  if (changed === undefined) return;
  send('activity', changed);
  if (changed === 'music' && now - dancedAt > 10 * 60 * 1000) { dancedAt = now; did('music'); }
}

// What kind of song it is. A hidden page hears it, only while music is on, and tells a few
// numbers about it (renderer/ear.js); together with the title that decides her reaction.
const songs = createSongs(), judge = createJudge();
let wondering = false;
let earWin = null, earUntil = 0, earFailed = 0, songNumbers = null;
function hearSong(now, on, perhaps = false) {
  if (on || perhaps) {
    earUntil = now + 12000;
    if (songs.title(openWindows.song(), now)) { songNumbers = null; earWin?.webContents.send('new-song'); }
    if (!earWin && now - earFailed > 60000) openEar();
    const kind = on && songs.feed(songNumbers, now);
    if (kind) send('song', kind);
  } else if (now > earUntil && (earWin || songs.kind)) {
    earWin?.destroy();
    songs.clear(); songNumbers = null;
    send('song', null);
  }
}
function openEar() {
  const mine = earWin = new BrowserWindow({ show: false, width: 100, height: 100, skipTaskbar: true, focusable: false, title: 'Ear',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  const failed = (err) => { console.error('The song cannot be heard:', err.message); earFailed = Date.now(); if (!mine.isDestroyed()) mine.destroy(); };
  mine.on('closed', () => { if (earWin === mine) earWin = null; songNumbers = null; });
  mine.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mine.webContents.on('will-navigate', (e) => e.preventDefault());
  // Only this page gets the PC's sound, and its own empty picture instead of the screen.
  mine.webContents.session.setDisplayMediaRequestHandler((request, give) => {
    if (earWin && request.frame === earWin.webContents.mainFrame) give({ video: request.frame, audio: 'loopback' }); else give({});
  });
  mine.loadURL('app://friday/src/renderer/ear.html').then(() => mine.webContents.executeJavaScript('hear()', true)).catch(failed);
}
ipcMain.on('song-sound', (e, s) => {
  if (!earWin || e.sender !== earWin.webContents) return;
  songNumbers = s && Object.values(s).every(Number.isFinite) ? s : null;
});

// The beat of the music, for dancing. Only how loud it is gets read here.
let beat = createBeat();
let heard = false; // whether the loudness can be read on this PC
let danceUntil = 0; // she was asked to dance
ipcMain.on('dance', () => { danceUntil = Date.now() + 30000; });
let soundBroken = false;
function listen() {
  const now = Date.now();
  if (soundBroken || !running || !(settings.react && (front === 'music' || wondering)) && now > danceUntil) return;
  let level;
  try { level = sound.level(); } catch (err) { soundBroken = true; heard = false; console.error('Sound level failed:', err.message); return; }
  heard = level !== null;
  if (!heard) return;
  const found = beat.feed(level, now);
  if (found !== undefined) send('beat', found && { period: found.period, ago: Date.now() - found.last });
}

// A fullscreen game or video gets the screen for itself: she goes to another screen, or
// hides when there is only one, and comes back afterwards.
let aside = null; // { x, y } or { hidden: true } while she is away
let coveredSince = 0;
function stepAside() {
  if (!running || dragging) return;
  let covered = null;
  try { if (settings.aside) covered = openWindows.fullscreen(); } catch (err) { console.error('Fullscreen check failed:', err.message); }
  if (covered === null) {
    coveredSince = 0;
    if (!aside) return;
    const back = aside;
    aside = null;
    if (back.hidden) win.showInactive(); else if (back.x !== undefined && !chatOpen) appear(back);
    return;
  }
  coveredSince ||= Date.now();
  if (aside || !win.isVisible() || chatOpen || Date.now() - coveredSince < 1400) return;
  const here = screen.getDisplayNearestPoint({ x: Math.round(body.state.x), y: Math.round(body.state.y - 60) });
  if (here.id !== covered) return;
  const other = screen.getAllDisplays().find((d) => d.id !== covered);
  if (!other) { aside = { hidden: true }; win.hide(); return; }
  aside = { x: body.state.x, y: body.state.y };
  const a = other.workArea;
  appear({ x: a.x + a.width - 260, y: a.y + a.height });
}
function appear({ x, y }) {
  walkForced = false;
  body.start(x, y);
}

// What she says by herself.
const moments = createMoments();
const pomodoro = createPomodoro();
let trophies;
function did(what) {
  const won = trophies.add(what);
  if (won) send('trophy', won);
}
// Once a day, when the user is there: what today brings. In the popup, not in the chat.
const startedAt = Date.now();
function showBrief(now) {
  const day = dayOf(now);
  if (!day || store.get('briefed') === day) return false;
  store.set('briefed', day);
  const { say, any } = lists.brief(now, store.get('birthday'));
  if (any) showList('today', true);
  send('act', { mood: angry ? 'normal' : 'happy', say, quiet: true, soft: true });
  return true;
}
function watchClock() {
  if (!running) return;
  const now = Date.now();
  send('free', { still: !settings.walk, quiet: !settings.talk || !win.isVisible() || Boolean(aside) || pomodoro.phase === 'work' || ['game', 'video'].includes(watcher.current) });
  const next = pomodoro.tick(now);
  if (next) {
    if (next.phase === 'rest') { did('pomodoro'); moments.rested(); }
    if (!win.isVisible() && !aside) win.showInactive();
    setSleep(false);
    send('pomodoro', next);
    const text = next.phase === 'rest' ? `Great! Take a ${next.minutes} minute break.` : `Break is over. ${next.minutes} minutes of work.`;
    new Notification({ title: 'Pomodoro', body: text, silent: true }).show();
    return;
  }
  const feast = watchFeast(now);
  if (feast && settings.talk && Date.now() - startedAt > 9000 && !sleeping && !chatOpen && !aside && win.isVisible()) { store.set('feastSaid', feast.day); send('act', { mood: 'happy', say: feast.say, quiet: true, soft: true }); return; }
  if (feast) feastDay = ''; // said a little later
  if (settings.brief && !sleeping && !dragging && win.isVisible() && !chatOpen && !aside && pomodoro.phase !== 'work' && !['game', 'video'].includes(watcher.current) && powerMonitor.getSystemIdleTime() < 60 && Date.now() - startedAt > 14000 && showBrief(now)) return;
  const busyNow = !settings.talk || !win.isVisible() || chatOpen || Boolean(aside) || pomodoro.phase === 'work' || ['game', 'video'].includes(watcher.current);
  const moment = moments.next({ now, idle: powerMonitor.getSystemIdleTime() * 1000, busy: busyNow, birthday: store.get('birthday'), celebrated: store.get('celebrated'), breakAfter: settings.breakEvery });
  if (!moment) return;
  if (moment.year) { store.set('celebrated', moment.year); did('birthday'); }
  if (moment.id === 'late') did('late');
  send('act', { mood: moment.mood, say: moment.say, quiet: true, soft: true, cake: moment.id === 'birthday' });
}

// The popup beside her with tasks, reminders and notes; they are not shown in the chat.
const LIST = { width: 330, height: 440 };
const PRAISE = ['Well done! One task less', 'Great! On to the next one', 'Yay! Task done!', 'You can do it!'];
let helpers = null; // the project book, dropped files, room on the disks
let lists = null, listWin = null, listReady = false, listTab = 'todo', listQuiet = false;
// A window of its own beside her.
// Where the user last put it, else beside Friday.
const LIST_EDGE = 60; // so much of it has to be on a screen
function rememberedSpot(key, height) {
  const p = settings.popups?.[key];
  if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) return null;
  const on = screen.getAllDisplays().find(({ workArea: a }) => p.x + LIST.width > a.x + LIST_EDGE && p.x < a.x + a.width - LIST_EDGE && p.y >= a.y - 10 && p.y < a.y + a.height - LIST_EDGE);
  if (!on) return null; // that monitor is gone
  const a = on.workArea;
  return { x: Math.round(Math.max(a.x, Math.min(a.x + a.width - LIST.width, p.x))), y: Math.round(Math.max(a.y, Math.min(a.y + a.height - height, p.y))) };
}
function popup(title, key, height = LIST.height) {
  const b = body.state, a = parts.area(b.x, b.y), aside = (is3d() ? 0.6 * ppmOf() : WIDTH / 2) + 10;
  const right = b.x + aside + LIST.width <= a.right, x = right ? b.x + aside : b.x - aside - LIST.width;
  const mine = new BrowserWindow({
    ...LIST, x: Math.round(Math.max(a.left, Math.min(a.right - LIST.width, x))), y: Math.round(Math.max(a.top, Math.min(a.bottom, b.y) - height - 20)),
    ...rememberedSpot(key, height), height, show: false, title, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mine.setAlwaysOnTop(settings.onTop, 'screen-saver');
  mine.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mine.webContents.on('will-navigate', (e) => e.preventDefault());
  const [x0, y0] = mine.getPosition();
  let moved = false;
  mine.on('move', () => { const [px, py] = mine.getPosition(); if (!mine.isVisible() || (!moved && px === x0 && py === y0)) return; moved = true; settings.popups = { ...settings.popups, [key]: { x: px, y: py } }; });
  mine.on('close', () => { if (moved) saveSettings(); });
  return mine;
}
function showList(tab = 'todo', quiet = false) { // quiet: does not take the keyboard away from what the user is typing in
  listQuiet = quiet;
  listTab = tab;
  if (!quiet) send('close-chat');
  if (listWin) { if (listReady) sendLists(tab); if (quiet) listWin.showInactive(); else listWin.show(); return; }
  const mine = listWin = popup('Friday\'s list', 'list');
  mine.on('closed', () => { if (listWin === mine) { listWin = null; listReady = false; } });
  mine.loadURL('app://friday/src/friday/list.html');
}
function sendLists(tab) { if (listWin && listReady && !listWin.isDestroyed()) listWin.webContents.send('list', { lists: lists.all(), today: lists.today(Date.now(), store.get('birthday')), tab, quiet: listQuiet }); }
ipcMain.handle('list', (e, what) => {
  if (!listWin || e.sender !== listWin.webContents) return null;
  const kind = ['todo', 'reminder', 'note'].includes(what.kind) ? what.kind : 'todo', index = Number(what.index), text = String(what.text ?? '');
  switch (what.do) {
    case 'ready': listReady = true; sendLists(listTab); if (listQuiet) listWin.showInactive(); else listWin.show(); return null;
    case 'close': listWin.close(); return null;
    case 'add': { const r = lists.add(kind, text); if (r.added) did(r.added); return r; }
    case 'tick': return lists.tick(index, Boolean(what.done), text) ? { ok: true } : null;
    case 'remove': { const r = lists.remove(kind, index, text); return r && { ok: true, say: r.say, undo: true }; }
    case 'edit': return lists.edit(kind, index, text, String(what.next ?? ''));
    case 'skip': return lists.skip(index, text);
    case 'clear': return lists.clear();
    case 'undo': return lists.undo();
    default: return null;
  }
});
// The popup for tidying the desktop, Downloads or a folder the user picks: they see every file first.
let tidier = null, tidyWin = null, tidyWhere = 'downloads';
// Returns why the folder cannot be taken, or where it is shown.
function takeFolder(dir) {
  const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase(), home = app.getPath('home'), env = process.env;
  for (const where of ['downloads', 'desktop']) if (same(dir, app.getPath(where))) return { where };
  const why = refuse(dir, { own: [env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData, path.join(home, 'AppData'), app.getPath('userData')], whole: [home, path.dirname(home), path.parse(env.SystemRoot || home).root] });
  if (why) return { why };
  store.set('tidyFolder', path.resolve(dir));
  return { where: 'folder' };
}
function showTidy(where, at) {
  if (at) ({ where } = { where, ...takeFolder(app.getPath(at)) });
  tidyWhere = where;
  send('close-chat');
  if (tidyWin) { tidyWin.webContents.send('tidy', where); tidyWin.show(); return; }
  const mine = tidyWin = popup('Tidy up', 'tidy');
  mine.on('closed', () => { if (tidyWin === mine) tidyWin = null; });
  mine.loadURL('app://friday/src/friday/tidy.html');
}
ipcMain.handle('tidy', async (e, what) => {
  if (!tidyWin || e.sender !== tidyWin.webContents) return null;
  if (what.do === 'ready') { tidyWin.show(); return tidyWhere; }
  if (what.do === 'close') { tidyWin.close(); return null; }
  if (what.do === 'pick') {
    const now = store.get('tidyFolder'), { canceled, filePaths } = await dialog.showOpenDialog(tidyWin, { title: 'Which folder should I tidy?', buttonLabel: 'Tidy this one', defaultPath: now && fs.existsSync(now) ? now : app.getPath('documents'), properties: ['openDirectory'] });
    return canceled || !filePaths[0] ? {} : takeFolder(filePaths[0]);
  }
  if (!tidier.known(what.where)) return null;
  if (what.do === 'look') return tidier.look(what.where);
  if (what.do === 'undo') return tidier.undo(what.where);
  if (what.do !== 'run' || !Array.isArray(what.names)) return null;
  const done = await tidier.run(what.where, what.names.map(String));
  if (done?.moved && !sleeping) send('act', { mood: angry ? 'normal' : 'happy', quiet: true, soft: true, say: 'All tidy! Look how nice it is' });
  return done;
});
// The popup for finding files by name and for the apps of the work mode.
let findWin = null, findFirst = { tab: 'file' }, finder = null, findRest = null, work = null;
function showFind(first) {
  findFirst = first;
  send('close-chat');
  if (findWin) { findWin.webContents.send('find', first); findWin.show(); return; }
  clearTimeout(findRest);
  const mine = findWin = popup('Find', 'find');
  mine.on('closed', () => {
    if (findWin !== mine) return;
    findWin = null;
    findRest = setTimeout(() => finder?.stop(), 30 * 60000); // then the names are forgotten
  });
  mine.loadURL('app://friday/src/friday/find.html');
}
// The process that knows the names, started when it is first needed.
function startFinder() {
  const child = utilityProcess.fork(path.join(__dirname, 'find-worker.js'), [], { serviceName: 'Friday file search', env: { ...process.env, UV_THREADPOOL_SIZE: '16' } });
  const asked = new Map(), paths = new Map();
  let n = 0;
  const mine = {
    paths,
    find: (query, what = 'find') => new Promise((done) => { asked.set(++n, done); child.postMessage({ do: what, ask: n, query }); }),
    tell: (what) => child.postMessage(what),
    stop: () => { child.kill(); if (finder === mine) finder = null; },
  };
  child.on('message', ({ ask, ...r }) => { r.files.forEach((f) => paths.set(f.id, path.join(f.dir, f.name))); asked.get(ask)?.(r); asked.delete(ask); });
  child.on('exit', () => { if (finder === mine) finder = null; asked.forEach((done) => done(null)); asked.clear(); });
  const near = ['desktop', 'documents', 'downloads', 'pictures', 'videos', 'music'].map((d) => { try { return app.getPath(d); } catch { return null; } }).filter(Boolean);
  child.postMessage({ do: 'start', near, home: app.getPath('home')[0].toUpperCase() });
  return mine;
}
// Opens a file the way a double click does, but never starts a program: that is shown in its folder.
async function openFile(file, show = false) {
  if (!fs.existsSync(file)) return 'The file is not there any more';
  if (show || runs(file)) { shell.showItemInFolder(file); return show ? 'Opened the folder' : 'This is a program, so I show it in its folder. Double-click it yourself to run it.'; }
  return await shell.openPath(file) ? 'I could not open this. Maybe there is no app for it.' : `Opening ${short(path.basename(file))}`;
}
let worked = []; // the files of the day that is shown
const before = new Map(); // renamed files: what they were called
const pathOf = (id) => (/^h\d+$/.test(id) ? worked[Number(id.slice(1))] : finder?.paths.get(id)) || null;
function moved(id, file) { finder?.paths.set(id, file); finder?.tell({ do: 'renamed', id, name: path.basename(file) }); }
ipcMain.handle('find', async (e, what) => {
  if (!findWin || e.sender !== findWin.webContents) return null;
  switch (what.do) {
    case 'ready': finder ||= startFinder(); findWin.show(); return findFirst;
    case 'close': findWin.close(); return null;
    case 'find': finder ||= startFinder(); return finder.find(String(what.query ?? '').slice(0, 100));
    case 'open': case 'show': { const file = pathOf(what.id); return file ? { say: await openFile(file, what.do === 'show') } : null; }
    case 'folders': finder ||= startFinder(); return finder.find(String(what.query ?? '').slice(0, 100), 'folders');
    case 'diary': {
      const r = await dayOfWork({ recent: path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Recent'), back: Math.max(0, Math.min(6, Number(what.back) || 0)), todos: store.items('todos'), target: (l) => { try { return shell.readShortcutLink(l).target; } catch { return null; } } });
      worked = r.files.map((f) => f.file);
      return { ...r, total: 0, files: r.files.map(({ file, at, ...f }, i) => ({ id: `h${i}`, ...f })) };
    }
    case 'rename': {
      const file = pathOf(what.id);
      if (!file) return { say: WHY.gone };
      const r = await renameFile(file, what.name);
      if (r.why) return { say: WHY[r.why] };
      if (r.same) return { ok: true, say: '' };
      moved(what.id, r.file); before.set(what.id, path.basename(file));
      return { ok: true, undo: true, say: `Renamed to ${short(path.basename(r.file))}` };
    }
    case 'unname': {
      const file = pathOf(what.id), old = before.get(what.id);
      if (!file || !old) return null;
      const r = await renameFile(file, old);
      if (r.why) return { say: WHY[r.why] };
      before.delete(what.id); moved(what.id, r.file);
      return { say: 'The old name is back' };
    }
    case 'copy': {
      const file = pathOf(what.id);
      if (!file) return { say: WHY.gone };
      const { canceled, filePaths } = await dialog.showOpenDialog(findWin, { title: `Where should I copy it? ${short(path.basename(file))}`, buttonLabel: 'Copy here', properties: ['openDirectory', 'createDirectory'] });
      if (canceled || !filePaths?.[0]) return { none: true };
      const r = await copyTo(file, filePaths[0]);
      if (r.why) return { say: WHY[r.why] };
      finder?.tell({ do: 'added', dir: path.dirname(r.file), name: path.basename(r.file) });
      return { say: `Copied ${short(path.basename(r.file))}` };
    }
    case 'work': return { apps: await work.all(), chosen: work.chosen() };
    case 'choose': return { ...await work.choose(String(what.id), Boolean(what.on)), chosen: work.chosen() };
    case 'start': return { say: sayWork(await work.start()) };
    default: return null;
  }
});
// The popup with the calculator, the stopwatch and the copied texts.
let toolWin = null, toolTab = 'calc', copies = null;
function showTool(tab) {
  toolTab = tab;
  send('close-chat');
  if (toolWin) { toolWin.webContents.send('tool', tab); toolWin.show(); return; }
  const mine = toolWin = popup('Calculator', 'tools');
  mine.on('closed', () => { if (toolWin === mine) toolWin = null; });
  mine.loadURL('app://friday/src/friday/tools.html');
}
const stopwatch = { since: null, before: 0, laps: [] };
function watchTurn(what) {
  const s = stopwatch, now = Date.now();
  if (what === 'start') s.since ??= now;
  else if (what === 'stop' && s.since !== null) { s.before += now - s.since; s.since = null; } else if (what === 'lap' && s.since !== null) { if (s.laps.length < 200) s.laps.push(s.before + now - s.since); } else if (what === 'zero') Object.assign(s, { since: null, before: 0, laps: [] });
  return s;
}
ipcMain.handle('tool', (e, what) => {
  if (!toolWin || e.sender !== toolWin.webContents) return null;
  switch (what.do) {
    case 'ready': toolWin.show(); return toolTab;
    case 'close': toolWin.close(); return null;
    case 'calc': { const r = calc(String(what.text).slice(0, 120)), say = r && sayNumber(r.value); return say ? { say, plain: String(Number(r.value.toPrecision(12))) } : null; }
    case 'watch': return watchTurn(what.what);
    case 'bangla': { const r = (what.to === 'bijoy' ? toBijoy : toUnicode)(String(what.text ?? '').slice(0, 50000)); if (what.copy) clipboard.writeText(r); return r; }
    case 'clips': return { on: settings.clips, list: copies.list() };
    case 'copy': { const text = copies.text(what.id); if (text === null) return null; clipboard.writeText(text); return true; }
    case 'drop': copies.drop(what.id); return true;
    case 'clear': copies.clear(); return true;
    default: return null;
  }
});

// The weather, only when asked. The town is remembered in the settings.
const sky = createWeather();
async function weather({ place, tomorrow }) {
  try {
    if (place) {
      // "dhakar weather": the r may belong to the sentence.
      let found = /[aeiou]r$/.test(place) ? await sky.place(place.slice(0, -1)) : null;
      found ||= await sky.place(place);
      if (!found) return `I could not find a place called "${place}". Try the name of a city in English.`;
      settings.place = found; saveSettings();
    }
    if (!settings.place) return 'Which city? Type something like "weather London"\nOnly the name of the city is sent to open-meteo.com, nothing else.';
    return sayWeather(settings.place, await sky.at(settings.place), tomorrow);
  } catch (err) { console.error('Weather failed:', err.message); return 'I could not get the weather. Is the internet working?'; }
}

// She runs after the mouse pointer until she has it, or is out of breath.
let chase = null;
function startChase() {
  if (angry) return 'Hmph! Say sorry first';
  if (!running || solo || ball || together() || dragging) return 'One minute, let me finish this first';
  setSleep(false); send('close-chat');
  chase = { began: Date.now(), goal: null, high: false };
  if (body.state.support) body.down();
  return 'Bring the cursor down here, I will catch it!';
}
function tickChase() {
  if (!chase) return;
  const now = Date.now(), b = body.state, c = screen.getCursorScreenPoint();
  if (dragging || angry || sleeping || aside || !win.isVisible() || (chatOpen && now - chase.began > 1500)) { chase = null; body.stopWalk(); return; }
  if (now - chase.began > 25000) { chase = null; body.stopWalk(); send('act', { mood: 'dizzy', quiet: true, say: 'Phew... I give up. You are so fast!' }); return; }
  if (b.mode !== 'rest' || now - chase.began < 900) return;
  const dx = c.x - b.x, tall = (is3d() ? 1.15 : 1.5) * ppmOf(), low = c.y > b.y - tall && c.y < b.y + 40;
  if (Math.abs(dx) < 48) {
    if (low) { chase = null; body.stopWalk(); befriend('game'); send('act', { mood: 'love', quiet: true, say: 'Caught it! Hihi' }); return; }
    if (b.walk) body.stopWalk();
    if (!chase.high && !b.walk) { chase.high = true; send('act', { mood: 'surprised', quiet: true, say: 'So high up?! Come down here' }); }
    return;
  }
  if (!b.walk) { if (body.walk({ run: true, to: c.x })) { walkForced = true; chase.goal = c.x; } } else if (Math.abs(c.x - chase.goal) > 110 && (Math.sign(c.x - b.x) !== Math.sign(chase.goal - b.x) || Math.abs(b.x - chase.goal) < 60)) body.stopWalk();
}

// The PC working hard for long, and the volume being turned.
const heat = createHeat(), turned = createVolumeWatch();
const HOT = ['Phew, it is hot!\nThe PC is working hard...', 'The PC is getting hot\nI am sweating too!'];
const VOLUME = { loud: ['surprised', 'Whoa, so loud!'], up: ['happy', 'Louder is more fun!'], down: ['shy', 'Shhh... softly'], mute: ['think', 'Total silence?'] };
const mayRemark = () => running && settings.notice && settings.talk && win.isVisible() && !aside && !chatOpen && !sleeping && !dragging && !angry && !chase && pomodoro.phase !== 'work' && watcher.current !== 'game';
function watchHeat() { if (heat(actions.cpuBusy(), Date.now()) && mayRemark()) send('act', { mood: 'hot', quiet: true, soft: true, say: HOT[Math.floor(Math.random() * HOT.length)] }); }
function watchVolume() {
  let v = null; try { v = sound.volume(); } catch { return; }
  const what = turned(v, Date.now());
  if (what && mayRemark()) send('act', { mood: VOLUME[what][0], quiet: true, soft: true, say: VOLUME[what][1] });
}

async function startWork() {
  if (!work.chosen().length) { showFind({ tab: 'work' }); return 'First choose the apps you need in the popup'; }
  return sayWork(await work.start());
}
// New files in the Download folder: she tells once they are complete, but not in the middle of a game.
let arrivals = null, news = [], lastArrived = null;
async function watchDownloads() {
  if (!settings.arrived) { arrivals = null; news = []; return; }
  arrivals ||= createDownloads(app.getPath('downloads'));
  const fresh = await arrivals.check();
  if (win.isDestroyed()) return;
  if (fresh.length) { news.push(...fresh); lastArrived = path.join(app.getPath('downloads'), fresh.at(-1)); return; } // the next look, so that several come as one
  if (!news.length || !win.isVisible() || aside || dragging || watcher.current === 'game') return;
  send('act', { answer: `${sayArrived(news)}\nType "open last download" and I will open it` });
  news = [];
}
const lastDownload = (show) => (lastArrived ? openFile(lastArrived, show) : 'Nothing was downloaded since I started');

// Calling her from anywhere with the keyboard.
const HOTKEYS = { 'Control+Alt+F': 'Ctrl + Alt + F', 'Control+Alt+Space': 'Ctrl + Alt + Space', 'Alt+Shift+F': 'Alt + Shift + F' };
function callHer() {
  if (!running || dragging) return;
  if (aside) aside = {};
  if (!win.isVisible()) win.show();
  const focus = chatOpen && !win.isFocused();
  win.focus();
  send('act', { chat: focus ? 'focus' : 'toggle' });
}
function setHotkey(keys) {
  globalShortcut.unregisterAll();
  settings.hotkey = Object.hasOwn(HOTKEYS, keys) ? keys : '';
  if (!settings.hotkey) return true;
  try { return globalShortcut.register(settings.hotkey, callHer); } catch { return false; }
}

// The popup with the games.
const GAMES = ['rps', 'ttt', 'memory', 'word', 'chess'];
let gameWin = null, gameTab = 'rps';
function showGame(which) {
  if (angry) { send('act', { mood: 'refuse', quiet: true, say: 'Hmph! Say sorry first' }); return; }
  gameTab = GAMES.includes(which) ? which : 'rps';
  send('close-chat');
  if (gameWin) { gameWin.webContents.send('game', gameTab); gameWin.show(); return; }
  const mine = gameWin = popup('Games', 'games', 512);
  mine.on('closed', () => { if (gameWin === mine) gameWin = null; });
  mine.loadURL('app://friday/src/friday/games.html');
}
ipcMain.handle('game', (e, what) => {
  if (!gameWin || e.sender !== gameWin.webContents) return null;
  if (what.do === 'ready') { gameWin.show(); return gameTab; }
  if (what.do === 'close') gameWin.close();
  else if (what.do === 'feel') send('feel', { mood: String(what.mood), ms: Number(what.ms) || 2000, show: what.show ? String(what.show) : '' });
  else if (what.do === 'word') did('word');
  else if (what.do === 'over') { befriend('game'); if (['rps-win', 'ttt-win', 'memory-win', 'chess-win'].includes(what.win)) did(what.win); }
  return null;
});
// How long the user may work before she asks for a break; 0 for never.
function setBreak(minutes) { settings.breakEvery = minutes; saveSettings(); }
function finished(_task, all) {
  did('todo');
  if (sleeping) return;
  const say = angry ? 'Hmm... nice work, though' : all ? 'All tasks done! You are amazing!' : PRAISE[Math.floor(Math.random() * PRAISE.length)];
  send('act', { mood: angry ? 'normal' : all ? 'love' : 'happy', quiet: true, soft: true, say });
}

function setChat(open) {
  chatOpen = open;
  if (is3d()) { placed = {}; }
  body.setHalf(open ? WIDTH / 2 : 0); // the whole panel has to fit, not just her
  if (!open) return;
  stopWalk();
  setSleep(false);
  const { x, y, support } = body.state;
  const top = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y - 60) }).workArea.y;
  const room = is3d() ? (body.low ? 1.02 : 1.74) * ppmOf() + 250 : CHAT_ROOM;
  if (support && y - top < room) body.down(); // too high up for the panel
  win.focus();
}

let lastReminder = 0;
// ---- One file with the tasks, reminders and notes, where the user wants it.
const BACKUP_FILES = [{ name: 'Friday backup', extensions: ['json'] }];
async function saveBackup() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title: 'Where should the backup go?', defaultPath: path.join(app.getPath('documents'), `Friday backup ${day}.json`), filters: BACKUP_FILES });
  if (canceled || !filePath) return 'Okay, no backup.';
  try { fs.writeFileSync(filePath, backup.pack(store, Date.now(), friend, settings)); } catch (err) { console.error(err); return 'I could not save it there. Please choose another place.'; }
  return `Backup saved: ${path.basename(filePath)}`;
}
async function bringBackup() {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Which backup should I restore?', defaultPath: app.getPath('documents'), filters: BACKUP_FILES, properties: ['openFile'] });
  if (canceled || !filePaths?.length) return 'Okay, I restored nothing.';
  let data = null;
  try { if (fs.statSync(filePaths[0]).size < 50e6) data = backup.unpack(fs.readFileSync(filePaths[0], 'utf8')); } catch (err) { console.error(err); }
  if (!data) return 'This is not a Friday backup file';
  const n = backup.say(backup.bring(store, data, Date.now())), got = n ? [n] : [];
  if (friend.raise(data.points)) got.push(`friendship level ${friend.level}`);
  const won = trophies.raise(data.trophies);
  if (won.more) got.push(won.badges ? `${won.badges} achievement${won.badges === 1 ? '' : 's'}` : 'achievement progress');
  if (data.birthday && !store.get('birthday')) { store.set('birthday', data.birthday); got.push('birthday'); }
  const change = backup.other(data, settings), dress = data.outfit && data.outfit !== friend.outfit && friend.outfits(true).some((o) => o.id === data.outfit && o.open) ? data.outfit : null;
  if (dress || Object.keys(change).length) {
    const { response } = await dialog.showMessageBox(win, { type: 'question', title: 'Friday', message: 'Use the clothes and settings from the backup too?', detail: 'With "No", everything stays as it is now.', buttons: ['Yes', 'No'], defaultId: 1, cancelId: 1, noLink: true });
    if (response === 0) { takeOver(change, dress); got.push('clothes and settings'); }
  }
  return got.length ? `Restored: ${got.join(', ')}\nYour existing tasks, notes and reminders are still here.` : 'Everything in this backup is already here';
}
function takeOver({ look, ...change }, dress) {
  sizer?.close();
  Object.assign(settings, change);
  if (change.theme) setTheme(change.theme);
  settings.size = fitSize(settings.size);
  if (!settings.walk) stopWalk();
  setPet();
  applyOnTop();
  if (is3d() && change.size !== undefined) { body.setSize(ppmOf()); send('size', ppmOf()); }
  if (dress) { undress(); friend.wear(dress); send('outfit', dress); }
  saveSettings();
  if (look) setTimeout(() => setLook(look), 3000); // her page starts anew then: first her words
}
const tell = async (what) => { send('act', { answer: await what() }); };
function startTimer(minutes) { lists.timer({ seconds: minutes * 60 }); send('act', { answer: `${minutes} minute timer started!` }); }
function timerItem() {
  const on = lists.timers();
  return on.length
    ? { label: `Stop timer (${sayLeft(on[0].at - Date.now())} left${on.length > 1 ? `, ${on.length} in total` : ''})`, click: () => lists.stopTimers() }
    : { label: 'Timer', submenu: [5, 10, 15, 30, 60].map((m) => ({ label: `${m} minutes`, click: () => startTimer(m) })) };
}

function remind({ text, at, repeat, timer, title = 'Reminder', dance = false }) {
  if (timer) text += ' is over!';
  if (oftenOf(repeat) && powerMonitor.getSystemIdleTime() > 3600) return; // nobody is there: no ringing through the night
  const late = Date.now() - at > 60000;
  if (!win.isVisible()) win.showInactive();
  setSleep(false);
  const onHerWay = Date.now() - lastReminder < 10000; // already coming with another one
  lastReminder = Date.now();
  if (!onHerWay) stopWalk();
  // Run to the middle of the screen, unless she is on a window or the chat is open.
  const a = screen.getDisplayNearestPoint({ x: Math.round(body.state.x), y: Math.round(body.state.y - 60) }).workArea;
  const middle = a.x + a.width / 2;
  const far = Math.abs(body.state.x - middle) > 150;
  const run = !onHerWay && !chatOpen && !dragging && !body.state.support && body.state.mode === 'rest' && far;
  send('remind', { text, late, run, dance });
  if (run) setTimeout(() => { if (!win.isDestroyed() && body.walk({ run: true, to: middle })) walkForced = true; }, 1200); // rings first
  new Notification({ title, body: text, silent: true }).show();
}

let friend;
let store;
function befriend(kind) {
  const result = friend.add(kind);
  if (kind === 'pet' || kind === 'food' || (kind === 'visit' && result.counted)) did(kind);
  if (result.levelUp) {
    send('level-up', result.levelUp);
    costume = null;
    send('outfit', friend.outfit);
  }
  return result;
}
const FOODS = { chocolate: ['Chocolate', '🍫'], phuchka: ['Wrap', '🥙'], icecream: ['Ice cream', '🍦'], cha: ['Tea', '🍵'] };
function feed(what) {
  const [name, picture] = FOODS[what];
  setSleep(false);
  stopWalk();
  send('act', { eat: picture });
  return befriend('food').counted ? `${name}! My favourite (+3)` : `${name}! I am full, but I will have it anyway`;
}

// 'floating' would place the window just behind the taskbar, which can strip
// its topmost flag on Windows, so a higher level is used.
const applyOnTop = () => { for (const w of [win, petWin, ballWin, listWin, tidyWin, gameWin, findWin, toolWin, ...(helpers?.windows() || [])]) w?.setAlwaysOnTop(settings.onTop, 'screen-saver'); };

const MOODS = [['Happy', 'happy'], ['Sad', 'sad'], ['Angry', 'angry'], ['Shy', 'shy'], ['Surprised', 'surprised'], ['Scared', 'scared'], ['Bored', 'bored'], ['Sleepy', 'sleepy']];

// Returns false when there is no suitable window.
function climb(where, name) {
  if (name && !angry) return climbOnto(where, name);
  if (angry) { send('act', { pose: 'climb' }); return true; } // she answers that herself
  setSleep(false);
  if (where === 'down') return body.down();
  const ok = body.climb(where);
  if (!ok) send('act', { mood: 'sad', quiet: true, say: 'I found no window to sit on' });
  return ok;
}

// Onto the window of an app: 'going', 'here', or why not: 'closed', 'small' (minimised), 'busy', 'room'.
function climbOnto(where, name) {
  const found = openWindows.find(name).map((w) => w.id);
  if (!found.length) return 'closed';
  if (!found.some((id) => openWindows.rect(id))) return 'small';
  setSleep(false);
  const { mode, support } = body.state;
  if (support?.edge === where && found.includes(support.id)) return 'here';
  if (mode !== 'rest') return 'busy';
  return body.climb(where, true, found) ? 'going' : 'room';
}

const SIT_NAMES = ['Leaning on her hands', 'Hands in her lap', 'Swinging her legs', 'Hand on her cheek'];
const STAND_NAMES = ['Relaxed', 'One hand on her hip', 'Arms folded', 'Hand on her cheek', 'Hands behind her back', 'Hands in front', 'Hand on her forehead', 'Both hands on her hips'];
const act = (what) => {
  if (what.pose === 'lie') body.prefer?.({ lie: true });
  if (what.play === 'music') danceUntil = Date.now() + 30000;
  send('act', what);
};
const ways = (names, pose) => [{ label: 'Any way she likes', click: () => act({ pose }) }, ...names.map((label, i) => ({ label, click: () => { body.prefer({ [pose]: i }); act({ pose }); } }))];

// Starting with Windows is only switched on by the user, from the menu.
const startup = () => ({ path: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()] });
const toggle = (label, key, then) => ({ label, type: 'checkbox', checked: settings[key], click: (i) => { settings[key] = i.checked; then?.(i.checked); saveSettings(); } });

// ---- A newer Friday on GitHub: only for the installed app, and only after a yes.
let updater, updateSeen = 0;
function setUpdater() {
  if (!app.isPackaged) return;
  updater = createUpdater({
    version: app.getVersion(), repo: REPO, store, dir: path.join(app.getPath('temp'), 'friday-update'),
    say: (say) => send('act', { mood: 'happy', quiet: true, soft: true, say }),
    ask: async ({ version, size, notes }) => (await dialog.showMessageBox({ type: 'question', title: 'Friday', message: `Friday ${version} is available. Update now?`,
      detail: `You have ${app.getVersion()}. Download: ${Math.round(size / 1e6)} MB. Your tasks, notes, reminders and settings are kept.${notes ? `\n\n${notes}` : ''}`,
      buttons: ['Update', 'Not now'], defaultId: 0, cancelId: 1, noLink: true })).response === 0,
    install: (file) => { spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).once('spawn', () => app.quit()).once('error', (e) => console.error('update', e.message)).unref(); },
  });
  const look = async () => {
    const free = win.isVisible() && !aside && !sleeping && !dragging && !chatOpen && pomodoro.phase !== 'work' && !['game', 'video'].includes(watcher.current);
    if (!settings.updates || !free || Date.now() - updateSeen < 12 * 3600000) return;
    updateSeen = Date.now();
    const text = await updater.check();
    if (text) send('act', { mood: 'sad', quiet: true, soft: true, say: text });
  };
  setTimeout(look, 60000); setInterval(look, 10 * 60000);
}

let sizer;
function openSizer() {
  if (sizer) { sizer.focus(); return; }
  const { x, y } = body.state, a = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y - 60) }).workArea;
  const w = 280, h = 96, ppm = ppmOf();
  sizer = new BrowserWindow({
    x: Math.min(a.x + a.width - w - 8, Math.max(a.x + 8, Math.round(x + 0.45 * ppm))), y: Math.min(a.y + a.height - h - 8, Math.max(a.y + 8, Math.round(y - ppm))),
    width: w, height: h, title: 'Size', frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  sizer.setAlwaysOnTop(true, 'screen-saver');
  sizer.webContents.on('did-finish-load', () => sizer?.webContents.send('size', settings.size));
  sizer.on('blur', () => sizer?.close());
  sizer.on('closed', () => { sizer = null; saveSettings(); });
  sizer.loadURL('app://friday/src/friday/size.html');
}

// Shows Friday or the 2D girl. Chat, reminders and friendship are the same for both.
function setLook(look) {
  if (look === settings.look) return;
  settings.look = look;
  saveSettings();
  sizer?.close();
  loadLook();
}

function buildMenu() {
  const line = { type: 'separator' }, timerOn = lists.timers().length > 0, on = Boolean(pomodoro.phase);
  const pomo = on
    ? { label: `Stop Pomodoro (${pomodoro.phase === 'work' ? 'work' : 'break'}, ${pomodoro.left(Date.now()).minutes} min left)`, click: () => pomodoro.stop() }
    : { label: 'Start Pomodoro (25 min)', click: () => { pomodoro.start(Date.now()); send('act', { mood: 'happy', quiet: true, say: 'Pomodoro started! Stay focused.' }); } };
  return Menu.buildFromTemplate([
    // Only when there is something to do about it.
    ...(angry ? [{ label: 'Say sorry', click: () => send('act', { forgive: true }) }] : []),
    ...(timerOn ? [timerItem()] : []),
    ...(on ? [pomo] : []),
    ...(lastArrived ? [{ label: `${short(path.basename(lastArrived), 30).replace(/&/g, '&&')}`, submenu: [{ label: 'Open', click: () => tell(() => lastDownload(false)) }, { label: 'Show in folder', click: () => tell(() => lastDownload(true)) }] }] : []),
    ...(angry || timerOn || on || lastArrived ? [line] : []),
    { label: `Task list${lists.left() ? ` (${lists.left()} left)` : ''}`, click: () => showList('todo') },
    { label: 'Work tools', submenu: [
      { label: 'Today', click: () => showList('today') },
      ...helpers.startItems(),
      { label: 'Project book...', click: () => helpers.show() },
      { label: 'Weather', click: () => tell(() => weather({ place: null, tomorrow: false })) },
      line,
      { label: 'Find files...', click: () => showFind({ tab: 'file' }) },
      { label: 'Find projects...', click: () => showFind({ tab: 'project' }) },
      { label: 'What I did yesterday...', click: () => showFind({ tab: 'diary', back: 1 }) },
      line,
      { label: 'Tidy Downloads...', click: () => showTidy('downloads') },
      { label: 'Tidy desktop...', click: () => showTidy('desktop') },
      { label: 'Tidy another folder...', click: () => showTidy('folder') },
      { label: 'Free up space...', click: () => helpers.showSpace() },
      { label: 'Shrink or zip files...', click: () => helpers.showDrop() },
      line,
      { label: 'Calculator...', click: () => showTool('calc') },
      { label: 'Copied texts...', click: () => showTool('clip') },
      { label: 'Bijoy and Unicode (Bangla)...', click: () => showTool('bangla') },
      { label: 'Series...', click: () => helpers.showSeries() },
      line,
      { label: `Start work mode${work.chosen().length ? ` (${work.chosen().length} app${work.chosen().length === 1 ? '' : 's'})` : ''}`, click: () => tell(startWork) },
      { label: 'Choose work mode apps...', click: () => showFind({ tab: 'work' }) },
    ] },
    { label: 'Time', submenu: [...(timerOn ? [] : [timerItem()]), ...(on ? [] : [pomo]), { label: 'Stopwatch...', click: () => showTool('watch') }, { label: 'Time spent per app...', click: () => helpers.showTime() }] },
    { label: 'Play', submenu: [
      { label: 'Chess', click: () => showGame('chess') },
      { label: 'Tic-Tac-Toe', click: () => showGame('ttt') },
      { label: 'Memory', click: () => showGame('memory') },
      { label: 'Word game', click: () => showGame('word') },
      { label: 'Rock paper scissors', click: () => showGame('rps') },
      line,
      { label: 'Hide and seek', click: () => send('act', { game: 'hide' }) },
      { label: 'Catch the cursor', click: () => tell(startChase) },
    ] },
    line,
    { label: 'Friday', submenu: [
      { label: friend.describe().split('\n')[0], enabled: false },
      { label: `Achievements (${trophies.summary()})`, click: () => send('trophy', { list: trophies.describe() }) },
      line,
      { label: 'Feed her', submenu: Object.entries(FOODS).map(([id, [name]]) => ({ label: name, click: () => feed(id) })) },
      { label: 'Mood', submenu: MOODS.map(([label, mood]) => ({ label, click: () => send('act', { mood }) })) },
      line,
      { label: 'Walk', click: () => send('act', { pose: 'walk' }) },
      { label: 'Run', click: () => send('act', { pose: 'run' }) },
      is3d() ? { label: 'Stand', submenu: ways(STAND_NAMES, 'stand') } : { label: 'Stand up', click: () => act({ pose: 'stand' }) },
      is3d() ? { label: 'Sit', submenu: ways(SIT_NAMES, 'sit') } : { label: 'Sit', click: () => act({ pose: 'sit' }) },
      ...(is3d() ? [{ label: 'Lie down', click: () => act({ pose: 'lie' }) }] : []),
      line,
      { label: 'Sit on a window', click: () => climb('top') },
      { label: 'Sit inside a window', click: () => climb('inside') },
      { label: 'Come down', enabled: Boolean(body.state.support), click: () => climb('down') },
    ] },
    ...(petWin ? [{ label: 'Mochi', submenu: petItems() }] : []),
    { label: 'Style', submenu: [
      { label: 'Popup colours', submenu: THEMES.map(([id, label]) => ({ label, type: 'radio', checked: themeNow() === id, click: () => setTheme(id) })) },
      { label: 'Clothes', submenu: friend.outfits(isChibi()).map((o) => ({ label: o.open ? o.name : `${o.name} (unlocks at level ${o.level})`, type: 'radio', checked: o.worn, enabled: o.open, click: () => { undress(); if (friend.wear(o.id)) send('outfit', o.id); } })) },
      { label: 'Character', submenu: [['chibi', 'Chibi Friday (3D)'], ['3d', 'Tall Friday (3D)'], ['2d', '2D girl']].map(([id, label]) => ({ label, type: 'radio', checked: settings.look === id, click: () => setLook(id) })) },
      ...(is3d() ? [{ label: 'Size...', click: openSizer }] : []),
    ] },
    line,
    { label: 'Settings', submenu: [
      { label: 'What Friday does by herself', submenu: [
        toggle('Walk around', 'walk', (on) => { if (!on) stopWalk(); }),
        toggle('Talk now and then', 'talk'),
        toggle('React to what I am doing', 'react'),
        toggle('React to heat and volume', 'notice'),
        toggle('Step aside for fullscreen games and videos', 'aside'),
        toggle('Tell me about my day in the morning', 'brief'),
        toggle('Tell me when a download finishes', 'arrived'),
        toggle('Remind me of project tasks', 'project'),
        toggle('Tell me when a render finishes', 'render'),
        { label: 'Remind me of uncommitted changes', submenu: [[18, '6 PM'], [20, '8 PM'], [22, '10 PM'], [0, 'Never']].map(([h, label]) => ({ label, type: 'radio', checked: settings.commitAt === h, click: () => { settings.commitAt = h; saveSettings(); } })) },
        toggle('Dress up for Eid and Bengali New Year', 'festive', () => { feastDay = ''; }),
      ] },
      toggle('Keep Mochi the cat around', 'pet', setPet),
      toggle('Stay on top of all windows', 'onTop', applyOnTop),
      toggle('Track time spent per app', 'times'),
      toggle('Remember series episodes', 'series'),
      toggle('Remember copied texts', 'clips', (on) => { if (!on) copies.clear(); }),
      { label: 'Keyboard shortcut to call her', submenu: [...Object.entries(HOTKEYS), ['', 'Off']].map(([keys, label]) => ({ label, type: 'radio', checked: settings.hotkey === keys, click: () => { const before = settings.hotkey, ok = setHotkey(keys); if (!ok) setHotkey(before); saveSettings(); if (!ok) send('act', { answer: `Another app is using ${label}. Please choose a different one.` }); else if (keys) send('act', { answer: `Press ${label} and I will come ⌨️` }); } })) },
      { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings(startup()).openAtLogin, click: (i) => app.setLoginItemSettings({ ...startup(), openAtLogin: i.checked }) },
      line,
      ...(updater ? [toggle('Ask me about new versions', 'updates'), { label: `Check for updates (now ${app.getVersion()})`, click: () => tell(() => updater.check(true)) }, line] : []),
      { label: 'Backup', submenu: [{ label: 'Save backup...', click: () => tell(saveBackup) }, { label: 'Restore backup...', click: () => tell(bringBackup) }] },
    ] },
    { label: sleeping ? 'Wake up' : 'Sleep', click: () => setSleep(!sleeping) },
    { label: win.isVisible() ? 'Hide' : 'Show', click: () => { if (aside) aside = {}; if (win.isVisible()) win.hide(); else win.showInactive(); } },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

function trayIcon() {
  const s = 32;
  const buf = Buffer.alloc(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    if (x < 3 || x > 28 || y < 6 || y > 26) continue;
    const eye = y > 12 && y < 20 && ((x > 8 && x < 13) || (x > 18 && x < 23));
    buf.set(eye ? [60, 30, 45, 255] : y < 12 ? [192, 70, 116, 255] : [199, 224, 255, 255], (y * s + x) * 4); // BGRA
  }
  return nativeImage.createFromBitmap(buf, { width: s, height: s });
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: WIDTH, height: HEIGHT, show: false,
    title: 'Friday',
    frame: false, transparent: true, resizable: false, maximizable: false,
    skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' },
  });
  applyOnTop();
  win.setIgnoreMouseEvents(true);
  win.on('closed', () => { clocks.forEach(clearInterval); earWin?.destroy(); });
  every(watchCursor, 40);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('did-finish-load', () => { if (!is3d()) begin(area); });
  ipcMain.on('page-ready', (_e, ok) => {
    if (!is3d()) return;
    if (ok) { send('size', ppmOf()); begin(area); return; }
    settings.look = '2d'; // this PC cannot draw her: the 2D girl comes instead, for now
    loadLook();
  });
  loadLook();
}

function loadLook() {
  chatOpen = sleeping = dragging = angry = busy = hovering = walkForced = false;
  hitAreas = [];
  placed = {};
  roomTop = 0;
  running = false;
  win.setIgnoreMouseEvents(true);
  body = is3d() ? createFriday({ ...parts, ppm: ppmOf(), neck: NECK[settings.look] }) : createBody(parts);
  if (is3d()) win.loadURL('app://friday/src/friday/index.html' + (isChibi() ? '' : '?tall'));
  else win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  petHold = 0; bond = null; endBall();
  setPet();
}

// The page is there: she appears where she was last put down.
let running = false;
let begun = false;
function begin(area) {
  feastDay = '';
  send('outfit', outfitNow());
  const x = (settings.x ?? area.x + area.width - WIDTH - 40) + WIDTH / 2;
  const y = (settings.y ?? area.y + area.height - HEIGHT) + HEIGHT - FOOT;
  if (is3d() && settings.spot) body.start(settings.spot.x, settings.spot.y); else body.start(x, y);
  lastTick = Date.now();
  running = true;
  tick();
  win.showInactive();
  if (begun) return;
  begun = true;
  every(tick, 16);
  every(watchActivity, 1500);
  every(listen, 20);
  every(watchClock, 5000);
  every(watchDownloads, 3000);
  every(watchHeat, 5000);
  every(watchVolume, 400);
  every(() => helpers.tick(Date.now()), 1500);
  every(tickChase, 150);
  every(() => { copies.look(settings.clips).catch((err) => console.error('Clipboard failed:', err.message)); }, 700);
  if (!setHotkey(settings.hotkey)) console.error('Hotkey is taken:', settings.hotkey);
  befriend('visit');
  every(() => { if (running) store.takeDue(Date.now()).forEach(remind); }, 1000);
}

ipcMain.on('hit-areas', (_e, areas) => { hitAreas = Array.isArray(areas) ? areas : []; });
ipcMain.on('pet', (e, what) => {
  if (!petWin || e.sender !== petWin.webContents) return;
  if (what === 'grab') { breakBond(); const c = screen.getCursorScreenPoint(); pet.grab(c.x, c.y); }
  else if (what === 'release') pet.release();
  else if (what === 'cuddle') pet.cuddle();
  else if (what === 'menu') { win.focus(); Menu.buildFromTemplate(petItems()).popup({ window: win }); } // his own window never takes the focus, and a menu needs it to close again
});
ipcMain.on('pet-ready', (e) => { if (petWin && e.sender === petWin.webContents) petReady = true; });
ipcMain.on('chat-open', (_e, open) => setChat(Boolean(open)));
let reply;
ipcMain.handle('ask', (_e, text) => reply(String(text).slice(0, 500)));
ipcMain.on('menu', () => { stopWalk(); buildMenu().popup({ window: win }); });
ipcMain.on('wake', () => setSleep(false));
ipcMain.on('nap', (_e, how) => {
  if (how === 'night') endBall();
  setSleep(true);
  if (how === 'night') pet?.bed(); // he comes along
});
ipcMain.on('walk-request', (_e, options) => startWalk({ run: Boolean(options?.run), force: Boolean(options?.force) }));
ipcMain.on('walk-stop', stopWalk);
ipcMain.on('seated', (_e, value) => body.setSeated(Boolean(value)));
ipcMain.on('climb', (_e, where) => { if (settings.walk && !hovering) body.climb(where === 'inside' ? 'inside' : 'top', false); });
ipcMain.on('busy', (_e, value) => { busy = Boolean(value); });
ipcMain.on('size', (e, n) => {
  if (!sizer || e.sender !== sizer.webContents) return;
  settings.size = fitSize(Number(n));
  body.setSize(ppmOf());
  send('size', ppmOf());
});
ipcMain.on('down', () => body.down());
// Things she thought of herself: a game with her cat, or enough sleep. Not awake for an empty room.
ipcMain.on('alone', (_e, what) => {
  if (what === 'wake') { if (sleeping && powerMonitor.getSystemIdleTime() < 300) setSleep(false); }
  else if (what === 'ball' && settings.walk && !busy && !chatOpen && !hovering && !petOver && !aside && !ball && pet?.state.pose === 'sit') startSolo();
});
ipcMain.on('friend', (_e, what) => { if (what === 'game') petHold = 0; if (['pet', 'game', 'angry'].includes(what)) befriend(what); });
ipcMain.on('did', (_e, what) => { if (['found'].includes(what)) did(what); });
ipcMain.on('hide', () => { stopWalk(); breakBond(); petHold = Date.now() + 61000; send('hidden', body.hide()); });
let angry = false; // while she sulks she ignores orders about herself, never PC commands
ipcMain.on('angry', (_e, value) => { angry = Boolean(value); });

// `grab` is the point inside the window where the mouse went down.
let grab = null;
let trail = []; // the last moments of the drag, to know how hard she is thrown
function followCursor() {
  const c = screen.getCursorScreenPoint();
  const now = Date.now();
  trail = [...trail.filter((p) => now - p.t < 100), { x: c.x, y: c.y, t: now }];
  body.dragTo(c.x - grab.x + WIDTH / 2, c.y - grab.y + HEIGHT - FOOT);
}
ipcMain.on('drag-start', (_e, point) => {
  grab = { x: Number(point.x) || 0, y: Number(point.y) || 0, stay: Boolean(point.stay) };
  breakBond();
  dragging = true;
  // Begin where and when the button went down, so a very quick flick counts too.
  const [wx, wy] = win.getPosition();
  trail = [{ x: wx + grab.x, y: wy + grab.y, t: Date.now() - Math.max(0, Number(point.age) || 0) }];
  body.grab({ stay: Boolean(point.stay) });
  followCursor();
});
ipcMain.on('drag-end', () => {
  if (!dragging) return;
  followCursor();
  dragging = false;
  if (aside) aside = {}; // the user put her there
  if (is3d()) settings.spot = { x: Math.round(body.state.x), y: Math.round(body.state.y) };
  else [settings.x, settings.y] = win.getPosition();
  saveSettings();
  const [a, b] = [trail[0], trail.at(-1)];
  const time = Math.max(16, b.t - a.t);
  body.release((b.x - a.x) / time, (b.y - a.y) / time);
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win && win.showInactive());
  app.setAppUserModelId('desktop-assistant');
  app.whenReady().then(() => {
    loadSettings();
    serveFriday();
    mendShortcut();
    store = createStore(path.join(app.getPath('userData'), 'data.json'));
    lists = createLists(store, finished);
    store.onChange(() => sendLists());
    tidier = createTidier(store, (where) => (where === 'folder' ? store.get('tidyFolder') : app.getPath(where)));
    helpers = createHelpers({ store, popup, send, remind, actions, windows: openWindows, sounding: () => ['video', 'game'].includes(watcher.current), editorTitle: () => openWindows.editorTitle(), settings: () => settings,
      free: () => running && win.isVisible() && !aside && !sleeping && !dragging && !angry && watcher.current !== 'game', chatOpen: () => chatOpen, here: () => powerMonitor.getSystemIdleTime() < 60 });
    work = createWorkMode(store, { apps: actions.loadApps, count: openWindows.count, open: actions.startApp });
    copies = createHistory(windowsClipboard(clipboard));
    friend = createFriend(store);
    trophies = createTrophies(store);
    reply = createBrain({ ...actions, screenshot: () => actions.screenshot(win), act,
      count: openWindows.count, close: openWindows.close, minimise: openWindows.minimise, did, trophies: () => trophies.describe(),
      pomodoro: { start: (minutes) => pomodoro.start(Date.now(), minutes), stop: () => pomodoro.stop(), left: () => pomodoro.left(Date.now()) },
      showFind, lastDownload, startWork, showTool, watchTurn, paint, weather, chase: () => { const text = startChase(); if (chase) setTimeout(() => send('act', { answer: text }), 300); return text; },
      projects: helpers, showTidy, tidy: tidier, showGame, setBreak, breakAfter: () => settings.breakEvery, talks: () => settings.talk,
      showList, lists, backup: saveBackup, restore: bringBackup,
      wear, climb, feed, careFor: askCare, friendText: () => friend.describe(), angry: () => angry }, store);
    createWindow();
    setUpdater();
    actions.loadApps().catch((err) => console.error('App list failed:', err.message));
    tray = new Tray(trayIcon());
    tray.setToolTip('Friday');
    tray.on('click', () => win.showInactive());
    tray.on('right-click', () => tray.popUpContextMenu(buildMenu()));
  });
  app.on('will-quit', () => helpers?.save());
  app.on('window-all-closed', () => app.quit());
}
