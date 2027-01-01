// Things done together: reminders on a board, games, food and friendship.

// A little bell, made here so no sound file is needed.
let audio;
function ding(times = 3) {
  audio ||= new AudioContext();
  for (let i = 0; i < times; i++) {
    for (const [hz, volume] of [[1320, 0.16], [2640, 0.06]]) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + i * 0.38;
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.36);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.37);
    }
  }
}

// ---- Reminders: ring, run over, hold up a board until it is clicked.
const board = document.getElementById('board');
const reminders = []; // waiting to be seen
let running = false; // on her way with the board
let boardTimer;
const busyWithBoard = () => reminders.length > 0;

function showBoard() {
  running = false;
  clearTimeout(boardTimer);
  if (!reminders.length) return;
  const { text, late } = reminders[0];
  board.textContent = text;
  if (pose !== 'sit') setPose('stand');
  setProp('board');
  setMood('happy', 5000);
  ding(3);
  setRinging(true);
  setTimeout(() => setRinging(false), 3500);
  const whole = board.scrollHeight <= board.clientHeight + 1;
  if (chat.classList.contains('hidden')) {
    say(`${whole ? 'It is time!' : `${text}`}${late ? '\n(this reminder is late)' : ''}\nClick me when you have seen it.`, 5 * 60 * 1000);
  }
  boardTimer = setTimeout(seenBoard, 5 * 60 * 1000);
}
function seenBoard() {
  clearTimeout(boardTimer);
  const { dance } = reminders.shift() || {};
  setProp(null);
  setRinging(false);
  bubble.classList.add('hidden');
  if (reminders.length) { showBoard(); return; }
  setMood('happy', 1800);
  remark('Okay!', 1800);
  if (dance) { api.dance(); play('music'); }
}
api.onRemind(({ text, late, run, dance }) => {
  touch();
  stopHiding();
  addMessage(`${text}`, 'bot');
  reminders.push({ text, late, dance });
  if (reminders.length > 1) return;
  setProp(null);
  if (!run) { showBoard(); return; }
  running = true;
  if (pose === 'sit') setPose('stand');
  setRinging(true);
  ding(3);
  boardTimer = setTimeout(showBoard, 9000); // in case something stops her on the way
});

// ---- Games in their own popup: how she takes each move.
api.onFeel(({ mood: feeling, ms, show }) => {
  touch();
  if (busyWithBoard() || hiding || pressed || sulking || pose === 'sleep') return;
  setMood(feeling, ms);
  if (show && (!prop || prop === 'hold')) setProp('hold', show, ms);
});

// ---- Hide and seek.
let hiding = null; // { since } once she is hidden, {} while getting ready
let hideTimers = [];

function startHiding() {
  stopHiding();
  hiding = {};
  setTimeout(() => {
    if (!hiding) return;
    toggleChat(false);
    api.stopWalk();
    setPose('stand');
    setMood('happy', 2500);
    say('Close your eyes! 3... 2... 1...', 2400);
  }, 900);
  hideTimers = [setTimeout(() => { setPose('gone'); setTimeout(() => hiding && api.hide(), 200); }, 3500)];
}
api.onHidden((ok) => {
  if (!hiding) return;
  if (!ok) { stopHiding(); remark('I cannot hide right now'); return; }
  hiding.since = Date.now();
  setPose('peek');
  setMood('normal', 1);
  reportHitAreas();
  hideTimers = [25000, 42000].map((ms) => setTimeout(() => say('Hihi...', 1800), ms));
  hideTimers.push(setTimeout(() => {
    stopHiding();
    setMood('happy', 3000);
    say('You did not find me! I win!', 4000);
    api.friend('game');
  }, 60000));
});
function stopHiding() {
  if (!hiding) return;
  hiding = null;
  hideTimers.forEach(clearTimeout);
  if (pose === 'peek' || pose === 'gone') setPose('stand');
  reportHitAreas();
}
function found() {
  const seconds = Math.max(1, Math.round((Date.now() - hiding.since) / 1000));
  stopHiding();
  squash();
  setMood('surprised', 900);
  setTimeout(() => setMood('happy', 2500), 900);
  say(`You found me! It took ${seconds} second${seconds === 1 ? '' : 's'}.`, 4000);
  api.friend('game');
  api.did('found');
}

// ---- Food and friendship.
function eat(food) {
  setProp('hold', food, 4500);
  girl.classList.add('eating');
  setMood('normal', 1);
  setTimeout(() => {
    girl.classList.remove('eating');
    setProp(null);
    syncAnger();
    if (sulking) { remark('The food is good... but you have not said sorry!', 3500); setMood('annoyed', 3000); return; }
    remark('Yummy!');
    setMood('love', 3000);
  }, 3000);
}
api.onOutfit((name) => { girl.dataset.outfit = name; });
api.onLevelUp(({ number, name, outfitName }) => {
  const text = `Level ${number}: ${name}!\nNew outfit unlocked: ${outfitName}`;
  addMessage(text, 'bot');
  setTimeout(() => {
    setMood('happy', 5000);
    if (!busyWithBoard()) remark(text, 6000);
  }, 3500);
});

// ---- Achievements and Pomodoro.
api.onTrophy(({ list, name }) => {
  if (list) { toggleChat(true); addMessage(list, 'bot'); return; }
  const text = `Achievement unlocked! \n${name}`;
  addMessage(text, 'bot');
  setTimeout(() => {
    setMood('happy', 5000);
    if (busyWithBoard() || hiding) return;
    remark(text, 6000);
  }, 1800);
});
api.onPomodoro(({ phase, minutes, done }) => {
  touch();
  stopHiding();
  ding(phase === 'rest' ? 3 : 2);
  const text = phase === 'rest' ? `Great! ${done} Pomodoro${done === 1 ? '' : 's'} done\nTake a ${minutes} minute break` : `Break is over! ${minutes} minutes of work`;
  addMessage(text, 'bot');
  if (busyWithBoard()) return;
  setMood('happy', 5000);
  remark(text, 10000);
});
